import { useCallback, useEffect, useRef, useState } from 'react';
import {
  addDoc,
  collection,
  doc,
  onSnapshot,
  serverTimestamp,
  setDoc,
  updateDoc,
} from 'firebase/firestore';
import { db, handleFirestoreError, OperationType } from '../firebase';
import type {
  AppSettings,
  CallSession,
  CallStatus,
  CallType,
  RegisteredUser,
} from '../types';

const RTC_CONFIG: RTCConfiguration = {
  iceServers: [
    { urls: 'stun:stun.l.google.com:19302' },
    { urls: 'stun:stun1.l.google.com:19302' },
    { urls: 'stun:stun2.l.google.com:19302' },
  ],
};

function safePhoto(photo?: string): string | undefined {
  if (!photo) return undefined;
  return photo.length <= 115000 ? photo : undefined;
}

export interface WebRTCCallController {
  activeCall: CallSession | null;
  callStatus: CallStatus | 'connecting' | 'idle';
  isCaller: boolean;
  muted: boolean;
  camOn: boolean;
  facingMode: 'user' | 'environment';
  switchingCamera: boolean;
  callSeconds: number;
  mediaError: string | null;
  localStream: MediaStream | null;
  remoteStream: MediaStream | null;
  startCall: (peer: RegisteredUser, callType: CallType) => Promise<void>;
  acceptCall: (incoming: CallSession) => Promise<void>;
  declineCall: (incoming: CallSession) => Promise<void>;
  hangUp: () => Promise<void>;
  toggleMute: () => void;
  toggleCamera: () => void;
  switchCamera: () => Promise<void>;
}

export function useWebRTCCall(
  currentUser: { uid: string; displayName: string; photoUrl?: string } | null,
  settings: AppSettings,
  onToast: (msg: string) => void
): WebRTCCallController {
  const [activeCall, setActiveCall] = useState<CallSession | null>(null);
  const [callStatus, setCallStatus] = useState<
    CallStatus | 'connecting' | 'idle'
  >('idle');
  const [isCaller, setIsCaller] = useState(false);
  const [muted, setMuted] = useState(false);
  const [camOn, setCamOn] = useState(true);
  const [facingMode, setFacingMode] = useState<'user' | 'environment'>('user');
  const [switchingCamera, setSwitchingCamera] = useState(false);
  const [callSeconds, setCallSeconds] = useState(0);
  const [mediaError, setMediaError] = useState<string | null>(null);
  const [localStream, setLocalStream] = useState<MediaStream | null>(null);
  const [remoteStream, setRemoteStream] = useState<MediaStream | null>(null);

  const pcRef = useRef<RTCPeerConnection | null>(null);
  const localStreamRef = useRef<MediaStream | null>(null);
  const remoteStreamRef = useRef<MediaStream | null>(null);
  const callUnsubRef = useRef<(() => void) | null>(null);
  const candUnsubRef = useRef<(() => void) | null>(null);
  const activeCallIdRef = useRef<string | null>(null);

  const cleanupPeer = useCallback(() => {
    callUnsubRef.current?.();
    callUnsubRef.current = null;
    candUnsubRef.current?.();
    candUnsubRef.current = null;

    if (pcRef.current) {
      pcRef.current.onicecandidate = null;
      pcRef.current.ontrack = null;
      pcRef.current.onconnectionstatechange = null;
      pcRef.current.close();
      pcRef.current = null;
    }

    localStreamRef.current?.getTracks().forEach((t) => t.stop());
    localStreamRef.current = null;
    setLocalStream(null);

    remoteStreamRef.current?.getTracks().forEach((t) => t.stop());
    remoteStreamRef.current = null;
    setRemoteStream(null);

    activeCallIdRef.current = null;
    setActiveCall(null);
    setCallStatus('idle');
    setCallSeconds(0);
    setMuted(false);
    setFacingMode('user');
    setSwitchingCamera(false);
  }, []);

  useEffect(() => {
    return () => {
      cleanupPeer();
    };
  }, [cleanupPeer]);

  // Live timer when active
  useEffect(() => {
    if (callStatus !== 'active') {
      setCallSeconds(0);
      return;
    }
    const timer = window.setInterval(() => {
      setCallSeconds((s) => s + 1);
    }, 1000);
    return () => window.clearInterval(timer);
  }, [callStatus]);

  const acquireUserMedia = useCallback(
    async (callType: CallType): Promise<MediaStream | null> => {
      setMediaError(null);
      if (!navigator.mediaDevices?.getUserMedia) {
        setMediaError('متصفحك لا يدعم الوصول المباشر للميكروفون أو الكاميرا.');
        return null;
      }

      const audioConstraints: MediaTrackConstraints = {
        echoCancellation: settings.echoCancellation,
        noiseSuppression: settings.noiseSuppression,
        ...(settings.preferredMicId
          ? { deviceId: { exact: settings.preferredMicId } }
          : {}),
      };

      const resMap = {
        low: { width: 640, height: 360 },
        medium: { width: 1280, height: 720 },
        high: { width: 1920, height: 1080 },
      };
      const res = resMap[settings.videoQuality] ?? resMap.high;

      const videoConstraints: boolean | MediaTrackConstraints =
        callType === 'video'
          ? {
              width: { ideal: res.width },
              height: { ideal: res.height },
              facingMode: { ideal: 'user' },
              ...(settings.preferredCamId
                ? { deviceId: { exact: settings.preferredCamId } }
                : {}),
            }
          : false;

      try {
        const stream = await navigator.mediaDevices.getUserMedia({
          audio: audioConstraints,
          video: videoConstraints,
        });
        if (callType === 'video' && !settings.autoEnableCamera) {
          stream.getVideoTracks().forEach((t) => {
            t.enabled = false;
          });
          setCamOn(false);
        } else {
          setCamOn(callType === 'video');
        }
        return stream;
      } catch (err) {
        // Retry without strict deviceId if device changed
        try {
          const fallback = await navigator.mediaDevices.getUserMedia({
            audio: true,
            video: callType === 'video',
          });
          setCamOn(callType === 'video');
          return fallback;
        } catch {
          const msg =
            err instanceof Error && err.name === 'NotAllowedError'
              ? 'يرجى السماح بصلاحية الميكروفون والكاميرا من المتصفح لإجراء المكالمة.'
              : 'تعذر تشغيل الميكروفون أو الكاميرا على هذا الجهاز.';
          setMediaError(msg);
          onToast(msg);
          return null;
        }
      }
    },
    [settings, onToast]
  );

  const attachPeerListeners = useCallback(
    (
      pc: RTCPeerConnection,
      callId: string,
      myUid: string,
      amCaller: boolean
    ) => {
      const remStream = new MediaStream();
      remoteStreamRef.current = remStream;
      setRemoteStream(remStream);

      pc.ontrack = (event) => {
        const pushTrack = (track: MediaStreamTrack) => {
          if (!remStream.getTracks().some((t) => t.id === track.id)) {
            remStream.addTrack(track);
          }
          track.onunmute = () => {
            setRemoteStream(new MediaStream(remStream.getTracks()));
          };
          track.onended = () => {
            setRemoteStream(new MediaStream(remStream.getTracks()));
          };
        };

        if (event.streams && event.streams.length > 0) {
          event.streams[0].getTracks().forEach(pushTrack);
        } else if (event.track) {
          pushTrack(event.track);
        }
        setRemoteStream(new MediaStream(remStream.getTracks()));
      };

      const candidateCol = amCaller ? 'callerCandidates' : 'calleeCandidates';
      pc.onicecandidate = (event) => {
        if (!event.candidate) return;
        const candJson = event.candidate.toJSON();
        void addDoc(collection(db, 'calls', callId, candidateCol), {
          senderId: myUid,
          candidate: candJson.candidate ?? '',
          sdpMid: candJson.sdpMid ?? '',
          sdpMLineIndex: candJson.sdpMLineIndex ?? 0,
          createdAt: serverTimestamp(),
        }).catch(() => {});
      };

      pc.onconnectionstatechange = () => {
        if (pc.connectionState === 'connected') {
          setCallStatus('active');
        } else if (
          pc.connectionState === 'failed' ||
          pc.connectionState === 'disconnected'
        ) {
          onToast('تأثر اتصال الشبكة بالمكالمة');
        }
      };

      // Listen for remote ICE candidates
      const remoteCol = amCaller ? 'calleeCandidates' : 'callerCandidates';
      const seenCands = new Set<string>();
      candUnsubRef.current = onSnapshot(
        collection(db, 'calls', callId, remoteCol),
        (snap) => {
          snap.docChanges().forEach((change) => {
            if (change.type !== 'added' || seenCands.has(change.doc.id)) return;
            seenCands.add(change.doc.id);
            const data = change.doc.data();
            if (data.candidate) {
              void pc
                .addIceCandidate(
                  new RTCIceCandidate({
                    candidate: String(data.candidate),
                    sdpMid: data.sdpMid ? String(data.sdpMid) : null,
                    sdpMLineIndex:
                      typeof data.sdpMLineIndex === 'number'
                        ? data.sdpMLineIndex
                        : 0,
                  })
                )
                .catch(() => {});
            }
          });
        },
        () => {}
      );
    },
    [onToast]
  );

  const startCall = useCallback(
    async (peer: RegisteredUser, callType: CallType) => {
      if (!currentUser) {
        onToast('يرجى تسجيل الدخول لإجراء المكالمات');
        return;
      }
      if (peer.allowIncomingCalls === 'none') {
        onToast('هذا المستخدم أغلق استقبال المكالمات من إعدادات الخصوصية');
        return;
      }

      cleanupPeer();
      const stream = await acquireUserMedia(callType);
      if (!stream) return;

      localStreamRef.current = stream;
      setLocalStream(stream);
      setIsCaller(true);
      setCallStatus('ringing');

      const pc = new RTCPeerConnection(RTC_CONFIG);
      pcRef.current = pc;
      stream.getTracks().forEach((t) => pc.addTrack(t, stream));

      const callId = `call_${Date.now()}_${Math.random().toString(36).slice(2, 8)}`;
      activeCallIdRef.current = callId;
      attachPeerListeners(pc, callId, currentUser.uid, true);

      try {
        const offer = await pc.createOffer();
        await pc.setLocalDescription(offer);

        const payload: Record<string, unknown> = {
          callId,
          callerId: currentUser.uid,
          callerName: currentUser.displayName.slice(0, 80),
          calleeId: peer.uid,
          calleeName: peer.displayName.slice(0, 80),
          callType,
          status: 'ringing',
          offerType: offer.type ?? 'offer',
          offerSdp: (offer.sdp ?? '').slice(0, 31500),
          createdAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
        };
        const cPhoto = safePhoto(currentUser.photoUrl || settings.photoUrl);
        const pPhoto = safePhoto(peer.photoDataUrl);
        if (cPhoto) payload.callerPhoto = cPhoto;
        if (pPhoto) payload.calleePhoto = pPhoto;

        await setDoc(doc(db, 'calls', callId), payload);

        setActiveCall({
          callId,
          callerId: currentUser.uid,
          callerName: currentUser.displayName,
          callerPhoto: cPhoto,
          calleeId: peer.uid,
          calleeName: peer.displayName,
          calleePhoto: pPhoto,
          callType,
          status: 'ringing',
          offerType: offer.type ?? 'offer',
          offerSdp: offer.sdp ?? '',
          createdAtMs: Date.now(),
        });

        let appliedAnswer = false;
        callUnsubRef.current = onSnapshot(doc(db, 'calls', callId), (snap) => {
          if (!snap.exists()) return;
          const data = snap.data();
          const st = String(data.status) as CallStatus;

          if (data.answerSdp && !appliedAnswer && pc.signalingState !== 'closed') {
            appliedAnswer = true;
            void pc
              .setRemoteDescription(
                new RTCSessionDescription({
                  type: (data.answerType as RTCSdpType) || 'answer',
                  sdp: String(data.answerSdp),
                })
              )
              .then(() => setCallStatus('active'))
              .catch(() => {});
          }

          if (st === 'declined') {
            onToast(`رفض ${peer.displayName} المكالمة`);
            cleanupPeer();
          } else if (st === 'ended' || st === 'missed') {
            onToast('انتهت المكالمة');
            cleanupPeer();
          }
        },
        () => {}
      );
      } catch (err) {
        onToast('تعذر بدء المكالمة عبر الشبكة');
        cleanupPeer();
        try {
          handleFirestoreError(err, OperationType.WRITE, `calls/${callId}`);
        } catch {
          // Logged
        }
      }
    },
    [
      currentUser,
      settings.photoUrl,
      acquireUserMedia,
      attachPeerListeners,
      cleanupPeer,
      onToast,
    ]
  );

  const acceptCall = useCallback(
    async (incoming: CallSession) => {
      if (!currentUser) return;
      cleanupPeer();

      const stream = await acquireUserMedia(incoming.callType);
      if (!stream) {
        await updateDoc(doc(db, 'calls', incoming.callId), {
          status: 'declined',
          updatedAt: serverTimestamp(),
        }).catch(() => {});
        return;
      }

      localStreamRef.current = stream;
      setLocalStream(stream);
      setIsCaller(false);
      setCallStatus('connecting');
      setActiveCall(incoming);
      activeCallIdRef.current = incoming.callId;

      const pc = new RTCPeerConnection(RTC_CONFIG);
      pcRef.current = pc;
      stream.getTracks().forEach((t) => pc.addTrack(t, stream));
      attachPeerListeners(pc, incoming.callId, currentUser.uid, false);

      try {
        await pc.setRemoteDescription(
          new RTCSessionDescription({
            type: (incoming.offerType as RTCSdpType) || 'offer',
            sdp: incoming.offerSdp,
          })
        );
        const answer = await pc.createAnswer();
        await pc.setLocalDescription(answer);

        await updateDoc(doc(db, 'calls', incoming.callId), {
          status: 'active',
          answerType: answer.type ?? 'answer',
          answerSdp: (answer.sdp ?? '').slice(0, 31500),
          updatedAt: serverTimestamp(),
        });
        setCallStatus('active');

        callUnsubRef.current = onSnapshot(
          doc(db, 'calls', incoming.callId),
          (snap) => {
            if (!snap.exists()) return;
            const st = String(snap.data().status) as CallStatus;
            if (st === 'ended' || st === 'declined' || st === 'missed') {
              onToast('انتهت المكالمة');
              cleanupPeer();
            }
          },
          () => {}
        );
      } catch {
        onToast('حدث خطأ أثناء الاتصال بالمكالمة');
        cleanupPeer();
      }
    },
    [currentUser, acquireUserMedia, attachPeerListeners, cleanupPeer, onToast]
  );

  const declineCall = useCallback(
    async (incoming: CallSession) => {
      try {
        await updateDoc(doc(db, 'calls', incoming.callId), {
          status: 'declined',
          updatedAt: serverTimestamp(),
        });
      } catch {
        // Ignore if already ended
      }
      if (activeCallIdRef.current === incoming.callId) {
        cleanupPeer();
      }
    },
    [cleanupPeer]
  );

  const hangUp = useCallback(async () => {
    const callId = activeCallIdRef.current;
    cleanupPeer();
    if (callId) {
      try {
        await updateDoc(doc(db, 'calls', callId), {
          status: 'ended',
          updatedAt: serverTimestamp(),
        });
      } catch {
        // Ignore if already terminal
      }
    }
  }, [cleanupPeer]);

  const toggleMute = useCallback(() => {
    setMuted((prev) => {
      const next = !prev;
      localStreamRef.current?.getAudioTracks().forEach((t) => {
        t.enabled = !next;
      });
      return next;
    });
  }, []);

  const toggleCamera = useCallback(() => {
    setCamOn((prev) => {
      const next = !prev;
      localStreamRef.current?.getVideoTracks().forEach((t) => {
        t.enabled = next;
      });
      return next;
    });
  }, []);

  const switchCamera = useCallback(async () => {
    if (switchingCamera || !navigator.mediaDevices?.getUserMedia) return;
    const nextMode: 'user' | 'environment' =
      facingMode === 'user' ? 'environment' : 'user';
    setSwitchingCamera(true);
    setMediaError(null);

    const replaceVideoTrackInCall = async (newTrack: MediaStreamTrack) => {
      newTrack.enabled = camOn;
      const currentStream = localStreamRef.current;
      if (currentStream) {
        currentStream.getVideoTracks().forEach((oldTrack) => {
          oldTrack.stop();
          currentStream.removeTrack(oldTrack);
        });
        currentStream.addTrack(newTrack);
        const refreshed = new MediaStream(currentStream.getTracks());
        localStreamRef.current = refreshed;
        setLocalStream(refreshed);
      } else {
        const created = new MediaStream([newTrack]);
        localStreamRef.current = created;
        setLocalStream(created);
      }

      const pc = pcRef.current;
      if (pc) {
        const videoSender = pc
          .getSenders()
          .find((s) => s.track?.kind === 'video');
        if (videoSender) {
          await videoSender.replaceTrack(newTrack);
        } else if (localStreamRef.current) {
          pc.addTrack(newTrack, localStreamRef.current);
        }
      }
    };

    try {
      const resMap = {
        low: { width: 640, height: 360 },
        medium: { width: 1280, height: 720 },
        high: { width: 1920, height: 1080 },
      };
      const res = resMap[settings.videoQuality] ?? resMap.high;

      const freshStream = await navigator.mediaDevices.getUserMedia({
        video: {
          facingMode: { exact: nextMode },
          width: { ideal: res.width },
          height: { ideal: res.height },
        },
        audio: false,
      });
      const newTrack = freshStream.getVideoTracks()[0];
      if (newTrack) {
        await replaceVideoTrackInCall(newTrack);
        setFacingMode(nextMode);
        onToast(
          nextMode === 'environment'
            ? 'تم التبديل إلى الكاميرا الخلفية'
            : 'تم التبديل إلى الكاميرا الأمامية'
        );
      }
    } catch {
      // Fallback: try cycling available videoinput devices (works across laptops & mobile webviews)
      try {
        const devices = await navigator.mediaDevices.enumerateDevices();
        const cams = devices.filter((d) => d.kind === 'videoinput');
        if (cams.length > 1) {
          const activeDeviceId = localStreamRef.current
            ?.getVideoTracks()[0]
            ?.getSettings().deviceId;
          const idx = cams.findIndex((c) => c.deviceId === activeDeviceId);
          const targetCam = cams[(idx + 1) % cams.length];
          const altStream = await navigator.mediaDevices.getUserMedia({
            video: { deviceId: { exact: targetCam.deviceId } },
            audio: false,
          });
          const altTrack = altStream.getVideoTracks()[0];
          if (altTrack) {
            await replaceVideoTrackInCall(altTrack);
            setFacingMode(nextMode);
            onToast(
              nextMode === 'environment'
                ? 'تم التبديل إلى الكاميرا الخلفية'
                : 'تم التبديل إلى الكاميرا الأمامية'
            );
            return;
          }
        }
        onToast('يوجد كاميرا واحدة متصلة فقط أو تعذر التبديل');
      } catch {
        onToast('تعذر تبديل الكاميرا — تأكد من أذونات الجهاز');
      }
    } finally {
      setSwitchingCamera(false);
    }
  }, [camOn, facingMode, onToast, settings.videoQuality, switchingCamera]);

  return {
    activeCall,
    callStatus,
    isCaller,
    muted,
    camOn,
    facingMode,
    switchingCamera,
    callSeconds,
    mediaError,
    localStream,
    remoteStream,
    startCall,
    acceptCall,
    declineCall,
    hangUp,
    toggleMute,
    toggleCamera,
    switchCamera,
  };
}
