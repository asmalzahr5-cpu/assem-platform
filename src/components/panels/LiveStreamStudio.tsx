import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  BarChart2,
  Bell,
  BookOpen,
  CalendarClock,
  Camera,
  CameraOff,
  Check,
  Copy,
  Eye,
  Film,
  FlipHorizontal2,
  FlipVertical2,
  Gift,
  Grid,
  Heart,
  ImageDown,
  Layers,
  LayoutGrid,
  Maximize2,
  Mic,
  MicOff,
  Minimize2,
  Palette,
  Pin,
  Radio,
  RotateCcw,
  RotateCw,
  Send,
  Settings,
  SlidersHorizontal,
  Sparkles,
  Square,
  Star,
  SwitchCamera,
  UserMinus,
  UserPlus,
  Users,
  Video,
  Volume2,
  VolumeX,
  X,
  ZoomIn,
  ZoomOut,
} from 'lucide-react';
import {
  acceptGuestAsCoHost,
  AUDIO_LIVE_THEMES,
  cancelLiveGuestRequest,
  closeLivePoll,
  createLivePoll,
  createLiveStream,
  declineGuestRequest,
  DEFAULT_LIVE_ADJUSTMENTS,
  DEFAULT_LIVE_SETTINGS,
  deleteWebRTCSignal,
  drawSafeRoundRect,
  endLiveStream,
  joinLiveStreamViewer,
  LIVE_FILTER_CATEGORIES,
  LIVE_FILTERS,
  LIVE_GIFTS,
  LIVE_LENSES,
  LIVE_SOUNDBOARD_EFFECTS,
  notifyFriendsGoingLive,
  playLiveSoundEffect,
  removeCoHost,
  renderLiveLensOverlay,
  sendLiveChatMessage,
  sendLiveGift,
  sendLiveGuestRequest,
  sendLiveReaction,
  sendWebRTCSignal,
  subscribeLiveChatMessages,
  subscribeLiveReactions,
  subscribeLiveStreams,
  subscribeWebRTCSignals,
  updateCoHostState,
  updateLiveStreamMeta,
  voteLivePoll,
  type LiveChatMsgDoc,
  type LiveCoHost,
  type LiveFilterCategory,
  type LiveFitMode,
  type LiveImageAdjustments,
  type LiveLensId,
  type LiveStreamDoc,
  type LiveStreamSettings,
  type WebRTCSignalDoc,
} from '../../utils/liveStreamEngine';
import {
  loadLiveReminders,
  loadLiveReplays,
  saveLiveReminders,
  saveLiveReplays,
  type LiveReminderItem,
  type LiveReplayEntry,
} from '../../utils/superSuiteStore';

interface LiveStreamStudioProps {
  currentUid: string;
  userName: string;
  photoUrl?: string;
  onToast: (msg: string) => void;
}

type StudioStage = 'lobby' | 'setup' | 'live';
type ToolTab = 'framing' | 'filters' | 'lenses' | 'beauty' | 'audio' | 'advanced';
type LiveDrawer = 'none' | ToolTab | 'gifts' | 'guests' | 'poll';
type QualityPreset = '480p' | '720p' | '1080p';

interface FloatingHeart {
  id: string;
  emoji: string;
  rightPercent: number;
  risen: boolean;
}

const STREAM_CATEGORIES = ['دردشة', 'روايات وأدب', 'موسيقى', 'سؤال وجواب', 'ألعاب', 'تعليم'];
const QUICK_REACTIONS = ['❤️', '🔥', '😂', '👏', '😍', '👑'];
const FILL_LIGHT_COLORS = [
  { color: '#ffffff', label: 'أبيض' },
  { color: '#ffe4b5', label: 'دافئ' },
  { color: '#ffb6c1', label: 'وردي' },
  { color: '#a5f3fc', label: 'سماوي' },
];

function getCanvasDims(qual: QualityPreset, ratio: LiveStreamSettings['aspectRatio']): { w: number; h: number } {
  const base = qual === '480p' ? 480 : qual === '1080p' ? 1080 : 720;
  if (ratio === '1:1') return { w: base, h: base };
  if (ratio === '16:9') return { w: Math.round((base * 16) / 9), h: base };
  return { w: base, h: Math.round((base * 16) / 9) };
}

const RTC_CONFIG: RTCConfiguration = {
  iceServers: [
    { urls: 'stun:stun.l.google.com:19302' },
    { urls: 'stun:stun1.l.google.com:19302' },
  ],
};

function formatTimer(totalSec: number): string {
  const hrs = Math.floor(totalSec / 3600);
  const mins = Math.floor((totalSec % 3600) / 60);
  const secs = totalSec % 60;
  const mm = String(mins).padStart(2, '0');
  const ss = String(secs).padStart(2, '0');
  return hrs > 0 ? `${hrs}:${mm}:${ss}` : `${mm}:${ss}`;
}

function clamp(val: number, min: number, max: number): number {
  return Math.max(min, Math.min(max, val));
}

/** Binds a MediaStream reliably to a video element without flickering across React renders. */
const RemoteStreamVideo: React.FC<{
  stream: MediaStream | null;
  muted?: boolean;
  className?: string;
  mirror?: boolean;
}> = ({ stream, muted = false, className = 'w-full h-full object-contain', mirror = false }) => {
  const videoRef = useRef<HTMLVideoElement | null>(null);
  useEffect(() => {
    const el = videoRef.current;
    if (!el) return;
    if (el.srcObject !== stream) {
      el.srcObject = stream;
    }
    if (stream) {
      el.play().catch(() => {});
    }
  }, [stream]);

  return (
    <video
      ref={videoRef}
      playsInline
      autoPlay
      muted={muted}
      className={`${className} ${mirror ? '-scale-x-100' : ''}`}
    />
  );
};

export const LiveStreamStudio: React.FC<LiveStreamStudioProps> = ({
  currentUid,
  userName,
  photoUrl,
  onToast,
}) => {
  // Stage & lobby
  const [stage, setStage] = useState<StudioStage>('lobby');
  const [lobbyFilter, setLobbyFilter] = useState<'all' | 'video' | 'audio'>('all');
  const [streams, setStreams] = useState<LiveStreamDoc[]>([]);

  // Broadcast setup state
  const [mode, setMode] = useState<'video' | 'audio'>('video');
  const [title, setTitle] = useState('');
  const [topicBanner, setTopicBanner] = useState('');
  const [category, setCategory] = useState('دردشة');
  const [quality, setQuality] = useState<QualityPreset>('720p');
  const [facingMode, setFacingMode] = useState<'user' | 'environment'>('user');
  const [filterCategory, setFilterCategory] = useState<LiveFilterCategory>('all');
  const [filterId, setFilterId] = useState('normal');
  const [lensId, setLensId] = useState<LiveLensId>('none');
  const [audioThemeId, setAudioThemeId] = useState('cosmic');
  const [adjustments, setAdjustments] = useState<LiveImageAdjustments>(DEFAULT_LIVE_ADJUSTMENTS);
  const [settings, setSettings] = useState<LiveStreamSettings>(DEFAULT_LIVE_SETTINGS);
  const [setupToolTab, setSetupToolTab] = useState<ToolTab>('framing');
  const [countdown, setCountdown] = useState<number | null>(null);
  const [mediaError, setMediaError] = useState<string | null>(null);
  const [micEnabled, setMicEnabled] = useState(true);
  const [camEnabled, setCamEnabled] = useState(true);

  // Active live state
  const [isHost, setIsHost] = useState(false);
  const [activeStreamId, setActiveStreamId] = useState<string | null>(null);
  const [chatMessages, setChatMessages] = useState<LiveChatMsgDoc[]>([]);
  const [chatInput, setChatInput] = useState('');
  const [lastChatSentAt, setLastChatSentAt] = useState(0);
  const [floatingHearts, setFloatingHearts] = useState<FloatingHeart[]>([]);
  const [liveSeconds, setLiveSeconds] = useState(0);
  const [liveDrawer, setLiveDrawer] = useState<LiveDrawer>('none');
  const [giftBanner, setGiftBanner] = useState<string | null>(null);
  const [isRecording, setIsRecording] = useState(false);
  const [recSeconds, setRecSeconds] = useState(0);
  const [audioBars, setAudioBars] = useState<number[]>(() => Array.from({ length: 24 }, () => 0.12));
  const [hostRemoteStream, setHostRemoteStream] = useState<MediaStream | null>(null);
  const [coHostStreams, setCoHostStreams] = useState<Record<string, MediaStream>>({});
  const [myCoHostLocalStream, setMyCoHostLocalStream] = useState<MediaStream | null>(null);
  const [viewerMuted, setViewerMuted] = useState(false);
  const [copiedInvite, setCopiedInvite] = useState(false);
  const [startingLive, setStartingLive] = useState(false);
  const [localHeartsBonus, setLocalHeartsBonus] = useState(0);
  const [notifiedCount, setNotifiedCount] = useState<number | null>(null);

  // Live Poll form state (for Host)
  const [pollQuestion, setPollQuestion] = useState('');
  const [pollOpt1, setPollOpt1] = useState('');
  const [pollOpt2, setPollOpt2] = useState('');
  const [pollOpt3, setPollOpt3] = useState('');

  // Guest request mode selector
  const [guestJoinMode, setGuestJoinMode] = useState<'video' | 'audio'>('video');
  const [showGuestPrompt, setShowGuestPrompt] = useState(false);

  // Super Suite Live upgrades: 3rd mode (reading), goal bar, reminders & replays
  const [streamFlavor, setStreamFlavor] = useState<'video' | 'audio' | 'reading'>('video');
  const [liveGoalTarget, setLiveGoalTarget] = useState<number>(100);
  const [liveReminders, setLiveReminders] = useState<LiveReminderItem[]>(() => loadLiveReminders());
  const [liveReplays, setLiveReplays] = useState<LiveReplayEntry[]>(() => loadLiveReplays());
  const [reminderTitle, setReminderTitle] = useState('');
  const [reminderMinutes, setReminderMinutes] = useState(60);

  // Media / WebRTC refs
  const localVideoRef = useRef<HTMLVideoElement | null>(null);
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const localStreamRef = useRef<MediaStream | null>(null);
  const coHostLocalRef = useRef<MediaStream | null>(null);
  const audioCtxRef = useRef<AudioContext | null>(null);
  const analyserRef = useRef<AnalyserNode | null>(null);
  const rafRef = useRef<number | null>(null);
  const hostOutPeersRef = useRef<Map<string, RTCPeerConnection>>(new Map());
  const coHostOutPeersRef = useRef<Map<string, RTCPeerConnection>>(new Map());
  const viewerInPeersRef = useRef<Map<string, RTCPeerConnection>>(new Map());
  const pendingIceRef = useRef<Map<string, RTCIceCandidateInit[]>>(new Map());
  const recorderRef = useRef<MediaRecorder | null>(null);
  const toggleRecordingRef = useRef<() => void>(() => {});
  const recChunksRef = useRef<Blob[]>([]);
  const chatScrollRef = useRef<HTMLDivElement | null>(null);
  const giftTimerRef = useRef<number | null>(null);
  const countdownTimerRef = useRef<number | null>(null);
  const lastBarUpdateRef = useRef<number>(0);

  // Pinch & drag zoom/pan refs
  const pinchStartDistRef = useRef<number | null>(null);
  const pinchStartZoomRef = useRef<number>(1);
  const dragStartRef = useRef<{ x: number; y: number; panX: number; panY: number } | null>(null);

  // Refs synced for 30/60fps canvas loop
  const filterIdRef = useRef(filterId);
  const lensIdRef = useRef(lensId);
  const adjustmentsRef = useRef(adjustments);
  const settingsRef = useRef(settings);
  const camEnabledRef = useRef(camEnabled);
  const modeRef = useRef(mode);
  const titleRef = useRef(title);
  const userNameRef = useRef(userName);

  useEffect(() => {
    filterIdRef.current = filterId;
  }, [filterId]);
  useEffect(() => {
    lensIdRef.current = lensId;
  }, [lensId]);
  useEffect(() => {
    adjustmentsRef.current = adjustments;
  }, [adjustments]);
  useEffect(() => {
    settingsRef.current = settings;
  }, [settings]);
  useEffect(() => {
    camEnabledRef.current = camEnabled;
  }, [camEnabled]);
  useEffect(() => {
    modeRef.current = mode;
  }, [mode]);
  useEffect(() => {
    titleRef.current = title;
  }, [title]);
  useEffect(() => {
    userNameRef.current = userName;
  }, [userName]);

  // Keep localVideoRef attached to the active local camera stream across stage changes (lobby -> setup -> live)
  useEffect(() => {
    const vid = localVideoRef.current;
    const stream = localStreamRef.current;
    if (!vid || !stream || mode !== 'video') return;
    if (vid.srcObject !== stream) {
      vid.srcObject = stream;
    }
    if (vid.paused) {
      vid.play().catch(() => {});
    }
  }, [stage, mode, isHost]);

  // Subscribe to all active live streams
  useEffect(() => {
    const unsub = subscribeLiveStreams(setStreams);
    return () => unsub();
  }, []);

  const activeStream = useMemo(
    () => streams.find((s) => s.id === activeStreamId) || null,
    [streams, activeStreamId]
  );

  const isMyGuestRequestPending = useMemo(
    () => Boolean(activeStream?.guestRequests.some((g) => g.uid === currentUid)),
    [activeStream, currentUid]
  );

  const myCoHostEntry = useMemo(
    () => activeStream?.activeCoHosts.find((c) => c.uid === currentUid) || null,
    [activeStream, currentUid]
  );

  const isActiveCoHost = Boolean(myCoHostEntry && !isHost);

  const filteredLobbyStreams = useMemo(() => {
    if (lobbyFilter === 'all') return streams;
    return streams.filter((s) => s.mode === lobbyFilter);
  }, [streams, lobbyFilter]);

  const filteredPresets = useMemo(() => {
    if (filterCategory === 'all') return LIVE_FILTERS;
    return LIVE_FILTERS.filter((f) => f.category === filterCategory);
  }, [filterCategory]);

  const activeAudioTheme = useMemo(
    () =>
      AUDIO_LIVE_THEMES.find(
        (t) => t.id === (isHost || stage === 'setup' ? audioThemeId : activeStream?.audioThemeId || 'cosmic')
      ) || AUDIO_LIVE_THEMES[0],
    [activeStream?.audioThemeId, audioThemeId, isHost, stage]
  );

  const spawnFloatingEmoji = useCallback((emoji: string) => {
    const id = `${Date.now()}_${Math.random().toString(36).slice(2, 6)}`;
    const rightPercent = 8 + Math.random() * 24;
    setFloatingHearts((prev) => [...prev.slice(-18), { id, emoji, rightPercent, risen: false }]);
    window.setTimeout(() => {
      setFloatingHearts((prev) => prev.map((h) => (h.id === id ? { ...h, risen: true } : h)));
    }, 30);
    window.setTimeout(() => {
      setFloatingHearts((prev) => prev.filter((h) => h.id !== id));
    }, 2400);
  }, []);

  const stopCoHostCapture = useCallback(() => {
    coHostOutPeersRef.current.forEach((pc) => {
      try {
        pc.close();
      } catch {
        // ignore
      }
    });
    coHostOutPeersRef.current.clear();
    if (coHostLocalRef.current) {
      coHostLocalRef.current.getTracks().forEach((tr) => {
        try {
          tr.stop();
        } catch {
          // ignore
        }
      });
      coHostLocalRef.current = null;
    }
    setMyCoHostLocalStream(null);
  }, []);

  const stopAllMedia = useCallback(() => {
    if (rafRef.current !== null) {
      cancelAnimationFrame(rafRef.current);
      rafRef.current = null;
    }
    if (recorderRef.current && recorderRef.current.state !== 'inactive') {
      try {
        recorderRef.current.stop();
      } catch {
        // ignore
      }
    }
    recorderRef.current = null;
    setIsRecording(false);
    setRecSeconds(0);

    hostOutPeersRef.current.forEach((pc) => {
      try {
        pc.close();
      } catch {
        // ignore
      }
    });
    hostOutPeersRef.current.clear();

    viewerInPeersRef.current.forEach((pc) => {
      try {
        pc.close();
      } catch {
        // ignore
      }
    });
    viewerInPeersRef.current.clear();
    pendingIceRef.current.clear();

    stopCoHostCapture();

    if (localStreamRef.current) {
      localStreamRef.current.getTracks().forEach((tr) => {
        try {
          tr.stop();
        } catch {
          // ignore
        }
      });
      localStreamRef.current = null;
    }

    if (audioCtxRef.current) {
      audioCtxRef.current.close().catch(() => {});
      audioCtxRef.current = null;
      analyserRef.current = null;
    }

    if (localVideoRef.current) {
      localVideoRef.current.srcObject = null;
    }
    setHostRemoteStream(null);
    setCoHostStreams({});
  }, [stopCoHostCapture]);

  const setupAudioAnalyser = useCallback((stream: MediaStream) => {
    try {
      const audioTracks = stream.getAudioTracks();
      if (audioTracks.length === 0) return;
      if (audioCtxRef.current) {
        audioCtxRef.current.close().catch(() => {});
      }
      const Ctx =
        window.AudioContext ||
        (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
      if (!Ctx) return;
      const ctx = new Ctx();
      const source = ctx.createMediaStreamSource(stream);
      const analyser = ctx.createAnalyser();
      analyser.fftSize = 64;
      analyser.smoothingTimeConstant = 0.78;
      source.connect(analyser);
      audioCtxRef.current = ctx;
      analyserRef.current = analyser;
    } catch {
      // optional
    }
  }, []);

  const startLocalCapture = useCallback(
    async (
      targetMode: 'video' | 'audio',
      facing: 'user' | 'environment',
      qual: QualityPreset,
      s: LiveStreamSettings
    ) => {
      setMediaError(null);
      if (localStreamRef.current) {
        localStreamRef.current.getTracks().forEach((tr) => tr.stop());
        localStreamRef.current = null;
      }
      if (!navigator.mediaDevices || !navigator.mediaDevices.getUserMedia) {
        setMediaError('المتصفح لا يدعم الوصول إلى الكاميرا أو الميكروفون.');
        return null;
      }

      const audioConstraints: MediaTrackConstraints = {
        echoCancellation: s.echoCancellation,
        noiseSuppression: s.noiseSuppression,
        autoGainControl: s.autoGainControl,
      };

      // Use natural camera aspect ratio (don't force tight vertical crop on landscape webcams!)
      const videoIdealW = qual === '480p' ? 640 : qual === '1080p' ? 1920 : 1280;
      const videoIdealH = qual === '480p' ? 480 : qual === '1080p' ? 1080 : 720;

      try {
        const constraints: MediaStreamConstraints =
          targetMode === 'video'
            ? {
                video: {
                  facingMode: { ideal: facing },
                  width: { ideal: videoIdealW },
                  height: { ideal: videoIdealH },
                  frameRate: { ideal: s.fps, max: 60 },
                },
                audio: audioConstraints,
              }
            : { audio: audioConstraints };

        const stream = await navigator.mediaDevices.getUserMedia(constraints);
        localStreamRef.current = stream;

        stream.getAudioTracks().forEach((t) => {
          t.enabled = micEnabled;
        });
        if (targetMode === 'video') {
          stream.getVideoTracks().forEach((t) => {
            t.enabled = camEnabled;
          });
          if (localVideoRef.current) {
            localVideoRef.current.srcObject = stream;
            await localVideoRef.current.play().catch(() => {});
          }
        }
        setupAudioAnalyser(stream);
        return stream;
      } catch {
        if (targetMode === 'video') {
          try {
            const audioOnly = await navigator.mediaDevices.getUserMedia({ audio: audioConstraints });
            localStreamRef.current = audioOnly;
            setupAudioAnalyser(audioOnly);
            setMediaError('تعذّر تشغيل الكاميرا. تم تفعيل الميكروفون فقط — يمكنك المتابعة كبث صوتي مباشر.');
            return audioOnly;
          } catch {
            setMediaError('يرجى السماح بالوصول إلى الكاميرا والميكروفون من إعدادات المتصفح لبدء البث.');
            return null;
          }
        } else {
          setMediaError('يرجى السماح بالوصول إلى الميكروفون لبدء البث الصوتي المباشر.');
          return null;
        }
      }
    },
    [camEnabled, micEnabled, setupAudioAnalyser]
  );

  // Canvas compositor loop with CONTAIN / COVER / STRETCH + FREE ZOOM (0.5x..3.0x) + PAN + ROTATE + BLURRED BG
  useEffect(() => {
    const needsLoop = stage === 'setup' || (stage === 'live' && isHost);
    if (!needsLoop) return;

    let freqBuf = new Uint8Array(32);

    const drawFrame = (nowMs: number) => {
      const t = nowMs / 1000;

      // Update audio spectrum meter
      let avgLevel = 0.08 + Math.abs(Math.sin(t * 2.5)) * 0.08;
      if (analyserRef.current) {
        if (freqBuf.length !== analyserRef.current.frequencyBinCount) {
          freqBuf = new Uint8Array(analyserRef.current.frequencyBinCount);
        }
        analyserRef.current.getByteFrequencyData(freqBuf);
        let sum = 0;
        for (let i = 0; i < freqBuf.length; i++) sum += freqBuf[i];
        avgLevel = Math.min(1, sum / (freqBuf.length * 165));
        if (nowMs - lastBarUpdateRef.current > 75) {
          lastBarUpdateRef.current = nowMs;
          const bars: number[] = [];
          for (let i = 0; i < 24; i++) {
            const idx = i % freqBuf.length;
            bars.push(Math.max(0.08, Math.min(1, freqBuf[idx] / 215)));
          }
          setAudioBars(bars);
        }
      } else if (nowMs - lastBarUpdateRef.current > 110) {
        lastBarUpdateRef.current = nowMs;
        setAudioBars(Array.from({ length: 24 }, (_, i) => 0.1 + Math.abs(Math.sin(t * 3 + i * 0.45)) * 0.25));
      }

      const canvas = canvasRef.current;
      const vid = localVideoRef.current;
      if (canvas && modeRef.current === 'video') {
        const ctx = canvas.getContext('2d');
        if (ctx) {
          const w = canvas.width;
          const h = canvas.height;
          const adj = adjustmentsRef.current;
          const st = settingsRef.current;
          const preset = LIVE_FILTERS.find((f) => f.id === filterIdRef.current) || LIVE_FILTERS[0];
          const lens = lensIdRef.current;

          ctx.save();
          ctx.fillStyle = '#070b18';
          ctx.fillRect(0, 0, w, h);

          const hasVideoFrame = vid && vid.readyState >= 2 && vid.videoWidth > 0 && camEnabledRef.current;
          if (hasVideoFrame) {
            const filterParts: string[] = [];
            if (preset.cssFilter && preset.cssFilter !== 'none') filterParts.push(preset.cssFilter);
            if (adj.brightness !== 100) filterParts.push(`brightness(${adj.brightness}%)`);
            if (adj.contrast !== 100) filterParts.push(`contrast(${adj.contrast}%)`);
            if (adj.saturation !== 100) filterParts.push(`saturate(${adj.saturation}%)`);
            if (adj.warmth > 0) filterParts.push(`sepia(${(adj.warmth / 100).toFixed(2)})`);
            if (adj.softSkinGlow) filterParts.push('blur(0.45px) brightness(1.04)');
            const baseFilter = filterParts.length > 0 ? filterParts.join(' ') : 'none';

            // 1) Draw soft blurred ambient backdrop whenever image is zoomed OUT or in contain mode!
            if (adj.fitMode === 'contain' || adj.zoom < 1) {
              ctx.save();
              const vRatio = vid.videoWidth / vid.videoHeight;
              const cRatio = w / h;
              let bgW = w;
              let bgH = h;
              if (vRatio > cRatio) bgW = h * vRatio;
              else bgH = w / vRatio;
              ctx.filter = 'blur(26px) brightness(0.45) saturate(1.25)';
              ctx.drawImage(vid, (w - bgW) / 2, (h - bgH) / 2, bgW, bgH);
              ctx.restore();
            }

            // 2) Compute main frame fit dimensions
            const rotated90 = adj.rotation === 90 || adj.rotation === 270;
            const srcW = rotated90 ? vid.videoHeight : vid.videoWidth;
            const srcH = rotated90 ? vid.videoWidth : vid.videoHeight;
            const vRatio = srcW / srcH;
            const cRatio = w / h;

            let drawW = w;
            let drawH = h;
            if (adj.fitMode === 'contain') {
              if (vRatio > cRatio) {
                drawW = w;
                drawH = w / vRatio;
              } else {
                drawH = h;
                drawW = h * vRatio;
              }
            } else if (adj.fitMode === 'cover') {
              if (vRatio > cRatio) {
                drawH = h;
                drawW = h * vRatio;
              } else {
                drawW = w;
                drawH = w / vRatio;
              }
            }
            // If rotated 90/270 we swap destination draw dimensions inside the rotated frame
            const destW = (rotated90 ? drawH : drawW) * adj.zoom;
            const destH = (rotated90 ? drawW : drawH) * adj.zoom;
            const offsetX = (adj.panX / 100) * w;
            const offsetY = (adj.panY / 100) * h;

            const drawVideoTransformed = () => {
              ctx.save();
              ctx.filter = baseFilter;
              ctx.translate(w / 2 + offsetX, h / 2 + offsetY);
              if (adj.rotation !== 0) ctx.rotate((adj.rotation * Math.PI) / 180);
              ctx.scale(adj.mirror ? -1 : 1, adj.flipV ? -1 : 1);
              ctx.drawImage(vid, -destW / 2, -destH / 2, destW, destH);
              ctx.restore();
            };

            if (lens === 'mirror_split') {
              ctx.save();
              ctx.beginPath();
              ctx.rect(0, 0, w / 2, h);
              ctx.clip();
              drawVideoTransformed();
              ctx.restore();

              ctx.save();
              ctx.translate(w, 0);
              ctx.scale(-1, 1);
              ctx.drawImage(canvas, 0, 0, w / 2, h, 0, 0, w / 2, h);
              ctx.restore();

              ctx.filter = 'none';
              ctx.strokeStyle = 'rgba(34,211,238,0.5)';
              ctx.lineWidth = 2;
              ctx.beginPath();
              ctx.moveTo(w / 2, 0);
              ctx.lineTo(w / 2, h);
              ctx.stroke();
            } else {
              drawVideoTransformed();
            }

            ctx.filter = 'none';
            if (preset.tintColor) {
              ctx.fillStyle = preset.tintColor;
              ctx.fillRect(0, 0, w, h);
            }
          } else {
            const bg = ctx.createLinearGradient(0, 0, w, h);
            bg.addColorStop(0, '#0f172a');
            bg.addColorStop(0.5, '#1e1b4b');
            bg.addColorStop(1, '#090d1a');
            ctx.fillStyle = bg;
            ctx.fillRect(0, 0, w, h);
            ctx.fillStyle = 'rgba(226,232,240,0.85)';
            ctx.font = 'bold 26px sans-serif';
            ctx.textAlign = 'center';
            ctx.fillText(camEnabledRef.current ? 'جاري فتح الكاميرا...' : 'الكاميرا متوقفة مؤقتاً', w / 2, h / 2);
          }

          // Rule of thirds guide (host preview only!)
          if (adj.gridGuide && stage === 'setup') {
            ctx.strokeStyle = 'rgba(255,255,255,0.28)';
            ctx.lineWidth = 1.5;
            ctx.beginPath();
            ctx.moveTo(w / 3, 0);
            ctx.lineTo(w / 3, h);
            ctx.moveTo((w * 2) / 3, 0);
            ctx.lineTo((w * 2) / 3, h);
            ctx.moveTo(0, h / 3);
            ctx.lineTo(w, h / 3);
            ctx.moveTo(0, (h * 2) / 3);
            ctx.lineTo(w, (h * 2) / 3);
            ctx.stroke();
          }

          // Vignette
          if (adj.vignette > 0) {
            const vGrad = ctx.createRadialGradient(w / 2, h / 2, Math.min(w, h) * 0.3, w / 2, h / 2, Math.max(w, h) * 0.72);
            vGrad.addColorStop(0, 'rgba(0,0,0,0)');
            vGrad.addColorStop(1, `rgba(0,0,0,${(adj.vignette / 100).toFixed(2)})`);
            ctx.fillStyle = vGrad;
            ctx.fillRect(0, 0, w, h);
          }

          // Watermark & live clock burned cleanly into stream canvas
          if (st.showWatermark) {
            ctx.fillStyle = 'rgba(2,6,23,0.45)';
            drawSafeRoundRect(ctx, 14, h - 38, 128, 26, 8);
            ctx.fill();
            ctx.fillStyle = '#fde68a';
            ctx.font = 'bold 12px sans-serif';
            ctx.textAlign = 'center';
            ctx.fillText('منصة عاصم • مباشر', 78, h - 21);
          }
          if (st.showClock) {
            const nowStr = new Date().toLocaleTimeString('ar-EG', { hour: '2-digit', minute: '2-digit' });
            ctx.fillStyle = 'rgba(2,6,23,0.45)';
            drawSafeRoundRect(ctx, w - 86, h - 38, 72, 26, 8);
            ctx.fill();
            ctx.fillStyle = '#e2e8f0';
            ctx.font = 'bold 12px monospace';
            ctx.textAlign = 'center';
            ctx.fillText(nowStr, w - 50, h - 21);
          }

          // Animated AR lens overlay
          renderLiveLensOverlay(ctx, w, h, lens, t, avgLevel, userNameRef.current, titleRef.current);

          ctx.restore();
        }
      }

      rafRef.current = requestAnimationFrame(drawFrame);
    };

    rafRef.current = requestAnimationFrame(drawFrame);
    return () => {
      if (rafRef.current !== null) {
        cancelAnimationFrame(rafRef.current);
        rafRef.current = null;
      }
    };
  }, [stage, isHost]);

  // Cleanup on unmount
  useEffect(() => {
    return () => {
      stopAllMedia();
      if (giftTimerRef.current !== null) window.clearTimeout(giftTimerRef.current);
      if (countdownTimerRef.current !== null) window.clearInterval(countdownTimerRef.current);
    };
  }, [stopAllMedia]);

  // Live duration timer
  useEffect(() => {
    if (stage !== 'live') {
      setLiveSeconds(0);
      return;
    }
    const id = window.setInterval(() => setLiveSeconds((s) => s + 1), 1000);
    return () => window.clearInterval(id);
  }, [stage]);

  // Recording timer
  useEffect(() => {
    if (!isRecording) {
      setRecSeconds(0);
      return;
    }
    const id = window.setInterval(() => setRecSeconds((s) => s + 1), 1000);
    return () => window.clearInterval(id);
  }, [isRecording]);

  // Subscribe to chat & reactions while inside an active stream
  useEffect(() => {
    if (stage !== 'live' || !activeStreamId) {
      setChatMessages([]);
      return;
    }
    const unsubChat = subscribeLiveChatMessages(activeStreamId, (msgs) => {
      setChatMessages(msgs);
      window.setTimeout(() => {
        if (chatScrollRef.current) {
          chatScrollRef.current.scrollTop = chatScrollRef.current.scrollHeight;
        }
      }, 40);
    });
    const unsubRx = subscribeLiveReactions(activeStreamId, (rx) => {
      spawnFloatingEmoji(rx.emoji);
    });
    return () => {
      unsubChat();
      unsubRx();
    };
  }, [stage, activeStreamId, spawnFloatingEmoji]);

  // Gift banner listener
  useEffect(() => {
    if (!activeStream?.lastGiftText) return;
    setGiftBanner(activeStream.lastGiftText);
    if (giftTimerRef.current !== null) window.clearTimeout(giftTimerRef.current);
    giftTimerRef.current = window.setTimeout(() => setGiftBanner(null), 4200);
  }, [activeStream?.lastGiftText]);

  // CO-HOST LOCAL CAPTURE when host accepts me onto the stage!
  useEffect(() => {
    if (stage !== 'live' || !activeStreamId || !isActiveCoHost || !myCoHostEntry) {
      if (coHostLocalRef.current) {
        stopCoHostCapture();
      }
      return;
    }

    let cancelled = false;
    const startGuestMedia = async () => {
      try {
        const stream = await navigator.mediaDevices.getUserMedia(
          myCoHostEntry.mode === 'video'
            ? { video: { facingMode: 'user', width: { ideal: 640 }, height: { ideal: 480 } }, audio: true }
            : { audio: true }
        );
        if (cancelled) {
          stream.getTracks().forEach((tr) => tr.stop());
          return;
        }
        coHostLocalRef.current = stream;
        setMyCoHostLocalStream(stream);
        onToast('أنت الآن ضيف مباشر مع المذيع على الهواء! 🎤');

        // Send join announce to host so host initiates receiving track immediately
        if (activeStream?.hostId) {
          void sendWebRTCSignal(activeStreamId, currentUid, activeStream.hostId, 'join', {
            role: 'cohost_ready',
          });
        }
      } catch {
        onToast('يرجى السماح بالكاميرا والميكروفون للظهور كضيف في البث.');
      }
    };

    void startGuestMedia();
    return () => {
      cancelled = true;
    };
  }, [stage, activeStreamId, isActiveCoHost, myCoHostEntry?.mode, activeStream?.hostId, currentUid, onToast, stopCoHostCapture]);

  // SYNC co-host local tracks enabled state with myCoHostEntry.muted / camOn
  useEffect(() => {
    if (!myCoHostEntry || !coHostLocalRef.current) return;
    coHostLocalRef.current.getAudioTracks().forEach((t) => {
      t.enabled = !myCoHostEntry.muted;
    });
    coHostLocalRef.current.getVideoTracks().forEach((t) => {
      t.enabled = myCoHostEntry.camOn;
    });
  }, [myCoHostEntry]);

  // UNIFIED MESH WEBRTC SIGNALING (Host <-> Viewers <-> Co-Hosts!)
  useEffect(() => {
    if (stage !== 'live' || !activeStreamId || !activeStream) return;

    const hostUid = activeStream.hostId;
    const amHost = hostUid === currentUid;
    const amCoHost = !amHost && activeStream.activeCoHosts.some((c) => c.uid === currentUid);

    const getHostBroadcastStream = (): MediaStream => {
      const out = new MediaStream();
      if (modeRef.current === 'video' && canvasRef.current) {
        try {
          canvasRef.current
            .captureStream(settingsRef.current.fps)
            .getVideoTracks()
            .forEach((tr) => out.addTrack(tr));
        } catch {
          localStreamRef.current?.getVideoTracks().forEach((tr) => out.addTrack(tr));
        }
      }
      localStreamRef.current?.getAudioTracks().forEach((tr) => out.addTrack(tr));
      return out;
    };

    const sendOfferToPeer = async (targetUid: string, outgoingStream: MediaStream, map: Map<string, RTCPeerConnection>) => {
      const old = map.get(targetUid);
      if (old) {
        try {
          old.close();
        } catch {
          // ignore
        }
      }
      const pc = new RTCPeerConnection(RTC_CONFIG);
      map.set(targetUid, pc);

      outgoingStream.getTracks().forEach((tr) => pc.addTrack(tr, outgoingStream));
      pc.onicecandidate = (e) => {
        if (e.candidate) {
          void sendWebRTCSignal(activeStreamId, currentUid, targetUid, 'ice', {
            dir: 'out',
            candidate: e.candidate.toJSON(),
          });
        }
      };
      pc.onconnectionstatechange = () => {
        if (pc.connectionState === 'failed' || pc.connectionState === 'closed') {
          map.delete(targetUid);
        }
      };

      try {
        const offer = await pc.createOffer();
        await pc.setLocalDescription(offer);
        await sendWebRTCSignal(activeStreamId, currentUid, targetUid, 'offer', {
          sdp: offer,
          role: amHost ? 'host' : 'cohost',
        });
      } catch {
        // ignore
      }
    };

    const ensureIncomingConnection = (senderUid: string, role: 'host' | 'cohost') => {
      const existing = viewerInPeersRef.current.get(senderUid);
      if (existing) {
        try {
          existing.close();
        } catch {
          // ignore
        }
      }
      const pc = new RTCPeerConnection(RTC_CONFIG);
      viewerInPeersRef.current.set(senderUid, pc);

      pc.ontrack = (event) => {
        const [remoteStream] = event.streams;
        if (!remoteStream) return;
        if (role === 'host') {
          setHostRemoteStream(remoteStream);
        } else {
          setCoHostStreams((prev) => ({ ...prev, [senderUid]: remoteStream }));
        }
      };
      pc.onicecandidate = (e) => {
        if (e.candidate) {
          void sendWebRTCSignal(activeStreamId, currentUid, senderUid, 'ice', {
            dir: 'in',
            candidate: e.candidate.toJSON(),
          });
        }
      };
      return pc;
    };

    const unsub = subscribeWebRTCSignals(activeStreamId, currentUid, async (sig: WebRTCSignalDoc) => {
      void deleteWebRTCSignal(activeStreamId, sig.id);
      const fromUid = sig.fromUid;
      if (!fromUid || fromUid === currentUid) return;

      let parsed: Record<string, unknown> = {};
      try {
        parsed = JSON.parse(sig.payload) as Record<string, unknown>;
      } catch {
        return;
      }

      if (sig.kind === 'join') {
        if (amHost) {
          await sendOfferToPeer(fromUid, getHostBroadcastStream(), hostOutPeersRef.current);
          if (parsed.role === 'cohost_ready') {
            // Host also asks the co-host for their outgoing stream!
            void sendWebRTCSignal(activeStreamId, currentUid, fromUid, 'join', { role: 'host_request_cohost' });
          }
        } else if (amCoHost && coHostLocalRef.current) {
          await sendOfferToPeer(fromUid, coHostLocalRef.current, coHostOutPeersRef.current);
        }
      } else if (sig.kind === 'offer') {
        const role: 'host' | 'cohost' = parsed.role === 'host' ? 'host' : 'cohost';
        const sdp = (parsed.sdp || parsed) as RTCSessionDescriptionInit;
        const pc = ensureIncomingConnection(fromUid, role);
        try {
          await pc.setRemoteDescription(sdp);
          const qKey = `in_${fromUid}`;
          const queued = pendingIceRef.current.get(qKey) || [];
          pendingIceRef.current.delete(qKey);
          for (const c of queued) {
            await pc.addIceCandidate(c).catch(() => {});
          }
          const answer = await pc.createAnswer();
          await pc.setLocalDescription(answer);
          await sendWebRTCSignal(activeStreamId, currentUid, fromUid, 'answer', answer);
        } catch {
          // ignore
        }
      } else if (sig.kind === 'answer') {
        const outPc = hostOutPeersRef.current.get(fromUid) || coHostOutPeersRef.current.get(fromUid);
        if (!outPc) return;
        try {
          const desc = parsed as unknown as RTCSessionDescriptionInit;
          if (outPc.signalingState !== 'stable') {
            await outPc.setRemoteDescription(desc);
            const qKey = `out_${fromUid}`;
            const queued = pendingIceRef.current.get(qKey) || [];
            pendingIceRef.current.delete(qKey);
            for (const c of queued) {
              await outPc.addIceCandidate(c).catch(() => {});
            }
          }
        } catch {
          // ignore
        }
      } else if (sig.kind === 'ice') {
        const candidate = (parsed.candidate || parsed) as RTCIceCandidateInit;
        const dir = parsed.dir;
        const isIncoming = dir === 'out';
        const targetPc = isIncoming
          ? viewerInPeersRef.current.get(fromUid)
          : hostOutPeersRef.current.get(fromUid) || coHostOutPeersRef.current.get(fromUid);
        if (targetPc && targetPc.remoteDescription) {
          try {
            await targetPc.addIceCandidate(candidate);
          } catch {
            // ignore
          }
        } else {
          const qKey = `${isIncoming ? 'in' : 'out'}_${fromUid}`;
          const list = pendingIceRef.current.get(qKey) || [];
          if (list.length < 30) {
            list.push(candidate);
            pendingIceRef.current.set(qKey, list);
          }
        }
      }
    });

    // Viewers/co-hosts request host stream when entering
    if (!amHost) {
      void sendWebRTCSignal(activeStreamId, currentUid, hostUid, 'join', { role: 'viewer' });
    }
    return () => unsub();
  }, [stage, activeStreamId, activeStream?.hostId, isActiveCoHost, currentUid]);

  // Ask every active co-host to send me their stream (for viewers & host)
  const coHostUidKey = (activeStream?.activeCoHosts || []).map((c) => c.uid).sort().join(',');
  useEffect(() => {
    if (stage !== 'live' || !activeStreamId || !coHostUidKey) return;
    const ids = coHostUidKey.split(',').filter((id) => id && id !== currentUid);
    ids.forEach((cid) => {
      void sendWebRTCSignal(activeStreamId, currentUid, cid, 'join', { role: 'watch_cohost' });
    });
    // Clean up removed co-host streams
    setCoHostStreams((prev) => {
      const next: Record<string, MediaStream> = {};
      let changed = false;
      Object.entries(prev).forEach(([uid, st]) => {
        if (ids.includes(uid)) next[uid] = st;
        else changed = true;
      });
      return changed ? next : prev;
    });
  }, [stage, activeStreamId, coHostUidKey, currentUid]);

  // Pinch-to-zoom & wheel zoom + drag-to-pan handlers
  const handleStageWheel = (e: React.WheelEvent<HTMLDivElement>) => {
    if (!isHost && stage !== 'setup') return;
    if (mode !== 'video') return;
    e.preventDefault();
    const delta = e.deltaY < 0 ? 0.1 : -0.1;
    setAdjustments((prev) => ({
      ...prev,
      zoom: Number(clamp(prev.zoom + delta, 0.5, 3.0).toFixed(2)),
    }));
  };

  const handleStageTouchStart = (e: React.TouchEvent<HTMLDivElement>) => {
    if ((!isHost && stage !== 'setup') || mode !== 'video') return;
    if (e.touches.length === 2) {
      const dx = e.touches[0].clientX - e.touches[1].clientX;
      const dy = e.touches[0].clientY - e.touches[1].clientY;
      pinchStartDistRef.current = Math.hypot(dx, dy);
      pinchStartZoomRef.current = adjustments.zoom;
    } else if (e.touches.length === 1 && adjustments.zoom > 1.05) {
      dragStartRef.current = {
        x: e.touches[0].clientX,
        y: e.touches[0].clientY,
        panX: adjustments.panX,
        panY: adjustments.panY,
      };
    }
  };

  const handleStageTouchMove = (e: React.TouchEvent<HTMLDivElement>) => {
    if ((!isHost && stage !== 'setup') || mode !== 'video') return;
    if (e.touches.length === 2 && pinchStartDistRef.current) {
      const dx = e.touches[0].clientX - e.touches[1].clientX;
      const dy = e.touches[0].clientY - e.touches[1].clientY;
      const dist = Math.hypot(dx, dy);
      const scale = dist / pinchStartDistRef.current;
      const nextZoom = Number(clamp(pinchStartZoomRef.current * scale, 0.5, 3.0).toFixed(2));
      setAdjustments((prev) => ({ ...prev, zoom: nextZoom }));
    } else if (e.touches.length === 1 && dragStartRef.current) {
      const dx = ((e.touches[0].clientX - dragStartRef.current.x) / 300) * 100;
      const dy = ((e.touches[0].clientY - dragStartRef.current.y) / 300) * 100;
      setAdjustments((prev) => ({
        ...prev,
        panX: Math.round(clamp(dragStartRef.current!.panX + dx, -50, 50)),
        panY: Math.round(clamp(dragStartRef.current!.panY + dy, -50, 50)),
      }));
    }
  };

  const handleStageTouchEnd = () => {
    pinchStartDistRef.current = null;
    dragStartRef.current = null;
  };

  // Open pre-live setup
  const openSetup = async (targetMode: 'video' | 'audio', flavor?: 'video' | 'audio' | 'reading') => {
    setMode(targetMode);
    setStreamFlavor(flavor ?? targetMode);
    if (flavor === 'reading') {
      setCategory('روايات وأدب');
      setTitle((prev) => prev || `جلسة قراءة تفاعلية مع ${userName}`);
    }
    setSetupToolTab(targetMode === 'audio' ? 'audio' : 'framing');
    setCamEnabled(targetMode === 'video');
    setMicEnabled(true);
    setNotifiedCount(null);
    setStage('setup');
    await startLocalCapture(targetMode, facingMode, quality, settings);
  };

  const handleSwitchCamera = async () => {
    const next = facingMode === 'user' ? 'environment' : 'user';
    setFacingMode(next);
    setAdjustments((prev) => ({ ...prev, mirror: next === 'user' }));
    if (mode === 'video') {
      const newStream = await startLocalCapture('video', next, quality, settings);
      if (newStream && stage === 'live' && isHost) {
        const audioTrack = newStream.getAudioTracks()[0];
        if (audioTrack) {
          hostOutPeersRef.current.forEach((pc) => {
            const sender = pc.getSenders().find((s) => s.track?.kind === 'audio');
            if (sender) sender.replaceTrack(audioTrack).catch(() => {});
          });
        }
      }
    }
    onToast(next === 'user' ? 'تم التبديل للكاميرا الأمامية' : 'تم التبديل للكاميرا الخلفية');
  };

  const toggleMic = () => {
    const next = !micEnabled;
    setMicEnabled(next);
    localStreamRef.current?.getAudioTracks().forEach((tr) => {
      tr.enabled = next;
    });
  };

  const toggleCam = () => {
    const next = !camEnabled;
    setCamEnabled(next);
    localStreamRef.current?.getVideoTracks().forEach((tr) => {
      tr.enabled = next;
    });
  };

  // Launch live & notify friends automatically!
  const launchLiveNow = async () => {
    if (startingLive) return;
    setStartingLive(true);
    try {
      const finalTitle =
        title.trim() || (mode === 'video' ? `بث مباشر مع ${userName}` : `مساحة صوتية مع ${userName}`);
      const id = await createLiveStream({
        hostId: currentUid,
        hostName: userName,
        hostPhoto: photoUrl,
        title: finalTitle,
        category,
        mode,
        filterId,
        lensId,
        audioThemeId,
        settings,
        topicBanner,
      });
      setActiveStreamId(id);
      setIsHost(true);
      setLiveDrawer('none');
      setLocalHeartsBonus(0);
      setStage('live');
      void sendLiveChatMessage(id, currentUid, userName, 'مرحباً بالجميع! بدأ البث المباشر الآن 🎉', 'system');

      // Notify friends / followers automatically!
      if (settings.notifyFriends || settings.notifyOnlineUsers) {
        void notifyFriendsGoingLive({
          hostId: currentUid,
          hostName: userName,
          hostPhoto: photoUrl,
          streamId: id,
          title: finalTitle,
          mode,
          notifyOnlineUsers: settings.notifyOnlineUsers,
        }).then((count) => {
          setNotifiedCount(count);
          if (count > 0) {
            onToast(`🔴 بدأ البث! تم إرسال إشعار لـ ${count} من أصدقائك ومتابعيك بأنك متصل الآن.`);
          } else {
            onToast('أنت الآن على الهواء مباشرة! 🔴');
          }
        });
      } else {
        onToast('أنت الآن على الهواء مباشرة! 🔴');
      }

      if (settings.autoRecord) {
        window.setTimeout(() => toggleRecordingRef.current(), 900);
      }
    } catch {
      onToast('تعذّر إنشاء البث المباشر، تحقق من الاتصال.');
    } finally {
      setStartingLive(false);
    }
  };

  const startCountdownAndGoLive = () => {
    if (countdown !== null || startingLive) return;
    if (countdownTimerRef.current !== null) {
      window.clearInterval(countdownTimerRef.current);
      countdownTimerRef.current = null;
    }
    setCountdown(3);
    let current = 3;
    countdownTimerRef.current = window.setInterval(() => {
      current -= 1;
      if (current <= 0) {
        if (countdownTimerRef.current !== null) {
          window.clearInterval(countdownTimerRef.current);
          countdownTimerRef.current = null;
        }
        setCountdown(null);
        void launchLiveNow();
      } else {
        setCountdown(current);
      }
    }, 850);
  };

  const watchStream = (stream: LiveStreamDoc) => {
    stopAllMedia();
    const amStreamHost = stream.hostId === currentUid;
    setActiveStreamId(stream.id);
    setMode(stream.mode);
    setIsHost(amStreamHost);
    setTitle(stream.title);
    setCategory(stream.category);
    setLiveDrawer('none');
    setViewerMuted(false);
    setLocalHeartsBonus(0);
    setStage('live');
    if (amStreamHost) {
      void startLocalCapture(stream.mode, facingMode, quality, settings);
    }
    void joinLiveStreamViewer(stream, currentUid);
    if (!amStreamHost && stream.autoWelcome !== false) {
      void sendLiveChatMessage(stream.id, currentUid, userName, `انضم ${userName} إلى البث 👋`, 'system');
    }
  };

  const leaveOrEndLive = async () => {
    const id = activeStreamId;
    const wasHost = isHost;
    const snapshotTitle = activeStream?.title || title || 'بث مباشر';
    const snapshotViewers = activeStream?.viewersCount || 1;
    const snapshotDuration = liveSeconds;
    const snapshotFlavor: 'video' | 'audio' | 'reading' = streamFlavor;
    if (activeStream && isActiveCoHost) {
      void removeCoHost(activeStream, currentUid).catch(() => {});
    }
    stopAllMedia();
    setActiveStreamId(null);
    setIsHost(false);
    setLiveDrawer('none');
    setShowGuestPrompt(false);
    setStage('lobby');
    if (wasHost && id) {
      await endLiveStream(id);
      const nextReplay: LiveReplayEntry = {
        id: `replay_${Date.now()}`,
        title: snapshotTitle,
        hostName: userName,
        mode: snapshotFlavor,
        durationSec: snapshotDuration,
        peakViewers: snapshotViewers,
        savedAtMs: Date.now(),
      };
      const updatedReplays = [nextReplay, ...loadLiveReplays()].slice(0, 40);
      saveLiveReplays(updatedReplays);
      setLiveReplays(updatedReplays);
      onToast('تم إنهاء البث وحفظ ملخّص الإعادة في الأرشيف بنجاح.');
    }
  };

  const cancelSetup = () => {
    setCountdown(null);
    stopAllMedia();
    setStage('lobby');
  };

  // Sync live updates to Firestore
  const applyFilter = (id: string) => {
    setFilterId(id);
    if (stage === 'live' && isHost && activeStreamId) {
      void updateLiveStreamMeta(activeStreamId, { filterId: id }).catch(() => {});
    }
  };

  const applyLens = (id: LiveLensId) => {
    setLensId(id);
    if (stage === 'live' && isHost && activeStreamId) {
      void updateLiveStreamMeta(activeStreamId, { lensId: id }).catch(() => {});
    }
  };

  const applyAudioTheme = (id: string) => {
    setAudioThemeId(id);
    if (stage === 'live' && isHost && activeStreamId) {
      void updateLiveStreamMeta(activeStreamId, { audioThemeId: id }).catch(() => {});
    }
  };

  const updateSetting = <K extends keyof LiveStreamSettings>(key: K, val: LiveStreamSettings[K]) => {
    setSettings((prev) => {
      const next = { ...prev, [key]: val };
      if (stage === 'live' && isHost && activeStreamId) {
        if (
          key === 'chatMode' ||
          key === 'slowModeSeconds' ||
          key === 'allowGuestRequests' ||
          key === 'allowGifts' ||
          key === 'allowHearts' ||
          key === 'coHostLayout' ||
          key === 'privacy'
        ) {
          void updateLiveStreamMeta(activeStreamId, { [key]: val }).catch(() => {});
        }
      }
      return next;
    });
  };

  const updateAdj = <K extends keyof LiveImageAdjustments>(key: K, val: LiveImageAdjustments[K]) => {
    setAdjustments((prev) => ({ ...prev, [key]: val }));
  };

  // Chat with slow-mode & blocked-words moderation
  const handleSendChat = async () => {
    const txt = chatInput.trim();
    if (!txt || !activeStreamId || !activeStream) return;
    if (!isHost && activeStream.chatMode === 'closed') {
      onToast('أغلق المذيع الدردشة مؤقتاً.');
      return;
    }
    if (!isHost && activeStream.chatMode === 'slow') {
      const waitMs = (activeStream.slowModeSeconds || 5) * 1000;
      const elapsed = Date.now() - lastChatSentAt;
      if (elapsed < waitMs) {
        onToast(`الوضع البطيء مفعّل — انتظر ${Math.ceil((waitMs - elapsed) / 1000)} ثانية.`);
        return;
      }
    }
    const blocked = (isHost ? settings.blockedWords : '')
      .split(/[,،]/)
      .map((w) => w.trim().toLowerCase())
      .filter(Boolean);
    if (blocked.some((w) => txt.toLowerCase().includes(w))) {
      onToast('يحتوي التعليق على كلمة محظورة في إعدادات البث.');
      return;
    }

    setChatInput('');
    setLastChatSentAt(Date.now());
    try {
      await sendLiveChatMessage(activeStreamId, currentUid, userName, txt, 'chat');
    } catch {
      onToast('تعذّر إرسال التعليق.');
    }
  };

  const handleQuickReaction = (emoji: string) => {
    if (!isHost && activeStream?.allowHearts === false) return;
    spawnFloatingEmoji(emoji);
    setLocalHeartsBonus((b) => b + 1);
    if (activeStreamId) {
      void sendLiveReaction(activeStreamId, currentUid, emoji).catch(() => {});
    }
  };

  const handleSendGift = async (giftIdx: number) => {
    const gift = LIVE_GIFTS[giftIdx];
    if (!gift || !activeStreamId) return;
    spawnFloatingEmoji(gift.emoji);
    setLiveDrawer('none');
    try {
      await sendLiveGift(activeStreamId, currentUid, userName, gift);
      playLiveSoundEffect('sparkle');
      onToast(`أرسلت ${gift.emoji} ${gift.label}!`);
    } catch {
      onToast('تعذّر إرسال الهدية.');
    }
  };

  const handlePinComment = async (text: string) => {
    if (!isHost || !activeStreamId) return;
    const nextPin = activeStream?.pinnedComment === text ? '' : text;
    try {
      await updateLiveStreamMeta(activeStreamId, { pinnedComment: nextPin });
      onToast(nextPin ? 'تم تثبيت التعليق أعلى البث.' : 'تم إلغاء تثبيت التعليق.');
    } catch {
      onToast('تعذّر تحديث التثبيت.');
    }
  };

  const handleSendGuestRequest = async (joinMode: 'video' | 'audio') => {
    if (!activeStream || isHost || isMyGuestRequestPending || isActiveCoHost) return;
    try {
      await sendLiveGuestRequest(activeStream, {
        uid: currentUid,
        name: userName,
        photo: photoUrl,
        mode: joinMode,
      });
      setShowGuestPrompt(false);
      void sendLiveChatMessage(
        activeStream.id,
        currentUid,
        userName,
        `طلب ${userName} الصعود كضيف (${joinMode === 'video' ? 'فيديو وصوت' : 'صوت فقط'}) 🎤`,
        'system'
      );
      onToast('تم إرسال طلبك للصعود مع المذيع! بانتظار القبول.');
    } catch {
      onToast('تعذّر إرسال الطلب.');
    }
  };

  const handleAcceptGuest = async (req: LiveStreamDoc['guestRequests'][number], forcedMode: 'video' | 'audio') => {
    if (!activeStream) return;
    try {
      await acceptGuestAsCoHost(activeStream, req, forcedMode);
      playLiveSoundEffect('chime');
      void sendLiveChatMessage(
        activeStream.id,
        currentUid,
        userName,
        `صعد ${req.name} ضيفاً مباشراً مع ${userName} (${forcedMode === 'video' ? 'فيديو' : 'صوت'}) 🎉`,
        'system'
      );
      onToast(`تم قبول ${req.name} للصعود معك في البث!`);
    } catch {
      onToast('تعذّر قبول الضيف.');
    }
  };

  const handleCopyInvite = async () => {
    const url = window.location.href;
    const text = `شاهد البث المباشر الآن: ${activeStream?.title || title || 'بث مباشر'} عبر منصة عاصم ${url}`;
    try {
      await navigator.clipboard.writeText(text);
      setCopiedInvite(true);
      onToast('تم نسخ رابط الدعوة للبث المباشر!');
      window.setTimeout(() => setCopiedInvite(false), 2000);
    } catch {
      onToast('تعذّر النسخ التلقائي.');
    }
  };

  const handleLaunchPoll = async () => {
    if (!activeStreamId) return;
    const opts = [pollOpt1, pollOpt2, pollOpt3].filter((x) => x.trim());
    if (!pollQuestion.trim() || opts.length < 2) {
      onToast('اكتب سؤالاً وخيارين على الأقل لإطلاق الاستطلاع.');
      return;
    }
    try {
      await createLivePoll(activeStreamId, pollQuestion, opts);
      setPollQuestion('');
      setPollOpt1('');
      setPollOpt2('');
      setPollOpt3('');
      setLiveDrawer('none');
      onToast('تم إطلاق الاستطلاع المباشر للجمهور! 📊');
    } catch {
      onToast('تعذّر إطلاق الاستطلاع.');
    }
  };

  // Recording .webm clip
  const toggleRecording = () => {
    if (isRecording && recorderRef.current) {
      recorderRef.current.stop();
      setIsRecording(false);
      onToast('تم حفظ مقطع التسجيل!');
      return;
    }
    const streamToRecord = new MediaStream();
    if (mode === 'video' && canvasRef.current) {
      try {
        canvasRef.current.captureStream(settings.fps).getVideoTracks().forEach((t) => streamToRecord.addTrack(t));
      } catch {
        // ignore
      }
    }
    localStreamRef.current?.getAudioTracks().forEach((t) => streamToRecord.addTrack(t));
    if (streamToRecord.getTracks().length === 0) {
      onToast('لا يوجد مصدر فيديو أو صوت متاح للتسجيل.');
      return;
    }
    try {
      const candidates = [
        'video/webm;codecs=vp9,opus',
        'video/webm;codecs=vp8,opus',
        'video/webm',
        'video/mp4',
      ];
      const chosenMime =
        typeof MediaRecorder !== 'undefined' && typeof MediaRecorder.isTypeSupported === 'function'
          ? candidates.find((m) => MediaRecorder.isTypeSupported(m))
          : undefined;
      const rec = chosenMime
        ? new MediaRecorder(streamToRecord, { mimeType: chosenMime })
        : new MediaRecorder(streamToRecord);
      const finalMime = rec.mimeType || chosenMime || 'video/webm';
      const ext = finalMime.includes('mp4') ? 'mp4' : 'webm';
      recChunksRef.current = [];
      rec.ondataavailable = (ev) => {
        if (ev.data.size > 0) recChunksRef.current.push(ev.data);
      };
      rec.onstop = () => {
        const blob = new Blob(recChunksRef.current, { type: finalMime });
        if (blob.size === 0) return;
        const url = URL.createObjectURL(blob);
        const a = document.createElement('a');
        a.href = url;
        a.download = `asem-live-${Date.now()}.${ext}`;
        a.click();
        window.setTimeout(() => URL.revokeObjectURL(url), 5000);
      };
      rec.start(1000);
      recorderRef.current = rec;
      setIsRecording(true);
      onToast('بدأ تسجيل البث مباشرةً 🔴');
    } catch {
      onToast('المتصفح لا يدعم تسجيل الفيديو حالياً.');
    }
  };
  toggleRecordingRef.current = toggleRecording;

  const handleSnapshot = () => {
    const canvas = canvasRef.current;
    if (!canvas || mode !== 'video') {
      onToast('التقاط الصورة متاح في بث الفيديو.');
      return;
    }
    try {
      const dataUrl = canvas.toDataURL('image/png');
      const a = document.createElement('a');
      a.href = dataUrl;
      a.download = `asem-snapshot-${Date.now()}.png`;
      a.click();
      onToast('تم التقاط لقطة بالفلتر والعدسة وحفظها! 📸');
    } catch {
      onToast('تعذّر التقاط الصورة.');
    }
  };

  // =========================================================================
  // REUSABLE TOOL PANELS
  // =========================================================================
  const renderFramingPanel = () => (
    <div className="space-y-2.5 text-xs">
      <div className="grid grid-cols-3 gap-1.5">
        {(
          [
            ['contain', 'ملائم (كامل الصورة)'],
            ['cover', 'ملء الشاشة'],
            ['stretch', 'تمديد'],
          ] as Array<[LiveFitMode, string]>
        ).map(([fm, label]) => (
          <button
            key={fm}
            type="button"
            onClick={() => updateAdj('fitMode', fm)}
            className={`px-2 py-2 rounded-xl font-bold border cursor-pointer text-[11px] ${
              adjustments.fitMode === fm
                ? 'bg-cyan-500/30 border-cyan-400 text-white'
                : 'bg-white/5 border-white/10 text-slate-300'
            }`}
          >
            {label}
          </button>
        ))}
      </div>

      <div className="grid grid-cols-3 gap-1.5">
        {(
          [
            ['9:16', 'عمودي 9:16'],
            ['1:1', 'مربع 1:1'],
            ['16:9', 'عرضي 16:9'],
          ] as Array<[LiveStreamSettings['aspectRatio'], string]>
        ).map(([ar, label]) => (
          <button
            key={ar}
            type="button"
            onClick={() => updateSetting('aspectRatio', ar)}
            className={`px-2 py-1.5 rounded-xl font-bold border cursor-pointer text-[11px] ${
              settings.aspectRatio === ar
                ? 'bg-fuchsia-500/30 border-fuchsia-400 text-white'
                : 'bg-white/5 border-white/10 text-slate-300'
            }`}
          >
            {label}
          </button>
        ))}
      </div>

      <div className="bg-white/5 rounded-xl p-2.5 border border-white/10 space-y-2">
        <div className="flex items-center justify-between font-bold text-slate-200">
          <span>التقريب والإبعاد الحر (Zoom)</span>
          <div className="flex items-center gap-1">
            <button
              type="button"
              onClick={() => updateAdj('zoom', Number(clamp(adjustments.zoom - 0.15, 0.5, 3.0).toFixed(2)))}
              className="px-2 py-0.5 rounded bg-white/10 hover:bg-white/20 cursor-pointer"
            >
              −
            </button>
            <span className="text-cyan-300 min-w-[44px] text-center">{adjustments.zoom.toFixed(2)}×</span>
            <button
              type="button"
              onClick={() => updateAdj('zoom', Number(clamp(adjustments.zoom + 0.15, 0.5, 3.0).toFixed(2)))}
              className="px-2 py-0.5 rounded bg-white/10 hover:bg-white/20 cursor-pointer"
            >
              +
            </button>
          </div>
        </div>
        <input
          type="range"
          min={0.5}
          max={3.0}
          step={0.05}
          value={adjustments.zoom}
          onChange={(e) => updateAdj('zoom', Number(e.target.value))}
          className="w-full accent-cyan-400 cursor-pointer"
        />
        <div className="flex justify-between text-[10px] text-slate-400">
          <span>أبعد 0.5×</span>
          <button
            type="button"
            onClick={() => {
              updateAdj('zoom', 1);
              updateAdj('panX', 0);
              updateAdj('panY', 0);
            }}
            className="text-cyan-300 underline cursor-pointer"
          >
            إعادة 1.0× والمركز
          </button>
          <span>أقرب 3.0×</span>
        </div>
      </div>

      <div className="grid grid-cols-2 gap-2">
        <label className="block bg-white/5 rounded-xl p-2 border border-white/10">
          <div className="flex justify-between text-[11px] font-bold mb-1">
            <span>تحريك أفقي</span>
            <span className="text-amber-300">{adjustments.panX}%</span>
          </div>
          <input
            type="range"
            min={-50}
            max={50}
            value={adjustments.panX}
            onChange={(e) => updateAdj('panX', Number(e.target.value))}
            className="w-full accent-amber-400 cursor-pointer"
          />
        </label>
        <label className="block bg-white/5 rounded-xl p-2 border border-white/10">
          <div className="flex justify-between text-[11px] font-bold mb-1">
            <span>تحريك عمودي</span>
            <span className="text-amber-300">{adjustments.panY}%</span>
          </div>
          <input
            type="range"
            min={-50}
            max={50}
            value={adjustments.panY}
            onChange={(e) => updateAdj('panY', Number(e.target.value))}
            className="w-full accent-amber-400 cursor-pointer"
          />
        </label>
      </div>

      <div className="flex flex-wrap items-center gap-1.5">
        <button
          type="button"
          onClick={() => updateAdj('mirror', !adjustments.mirror)}
          className={`px-2.5 py-1.5 rounded-xl border font-bold inline-flex items-center gap-1 cursor-pointer ${
            adjustments.mirror ? 'bg-cyan-500/25 border-cyan-400 text-cyan-100' : 'bg-white/5 border-white/10 text-slate-300'
          }`}
        >
          <FlipHorizontal2 className="w-3.5 h-3.5" /> مرآة
        </button>
        <button
          type="button"
          onClick={() => updateAdj('flipV', !adjustments.flipV)}
          className={`px-2.5 py-1.5 rounded-xl border font-bold inline-flex items-center gap-1 cursor-pointer ${
            adjustments.flipV ? 'bg-cyan-500/25 border-cyan-400 text-cyan-100' : 'bg-white/5 border-white/10 text-slate-300'
          }`}
        >
          <FlipVertical2 className="w-3.5 h-3.5" /> قلب عمودي
        </button>
        <button
          type="button"
          onClick={() => updateAdj('rotation', (((adjustments.rotation + 90) % 360) as 0 | 90 | 180 | 270))}
          className="px-2.5 py-1.5 rounded-xl border bg-white/5 border-white/10 text-slate-200 font-bold inline-flex items-center gap-1 cursor-pointer"
        >
          <RotateCw className="w-3.5 h-3.5" /> تدوير {adjustments.rotation}°
        </button>
        <button
          type="button"
          onClick={() => updateAdj('gridGuide', !adjustments.gridGuide)}
          className={`px-2.5 py-1.5 rounded-xl border font-bold inline-flex items-center gap-1 cursor-pointer ${
            adjustments.gridGuide ? 'bg-amber-500/25 border-amber-400 text-amber-100' : 'bg-white/5 border-white/10 text-slate-300'
          }`}
        >
          <Grid className="w-3.5 h-3.5" /> شبكة الأثلاث
        </button>
      </div>
    </div>
  );

  const renderFiltersSelector = (compact = false) => (
    <div className="space-y-2.5">
      <div className="flex items-center gap-1.5 overflow-x-auto pb-0.5 cosmic-scroll">
        {LIVE_FILTER_CATEGORIES.map((c) => (
          <button
            key={c.id}
            type="button"
            onClick={() => setFilterCategory(c.id)}
            className={`shrink-0 px-2.5 py-1 rounded-lg text-[11px] font-bold cursor-pointer border transition-colors ${
              filterCategory === c.id
                ? 'bg-cyan-500/30 border-cyan-400 text-cyan-100'
                : 'bg-white/5 border-white/10 text-slate-300 hover:bg-white/10'
            }`}
          >
            {c.label}
          </button>
        ))}
      </div>
      <div className={`flex items-center gap-2 overflow-x-auto pb-1 cosmic-scroll ${compact ? '' : 'flex-wrap'}`}>
        {filteredPresets.map((preset) => {
          const active = filterId === preset.id;
          return (
            <button
              key={preset.id}
              type="button"
              onClick={() => applyFilter(preset.id)}
              className={`shrink-0 flex items-center gap-1.5 px-3 py-2 rounded-xl text-xs font-bold border cursor-pointer transition-all ${
                active
                  ? 'bg-gradient-to-l from-fuchsia-500/40 to-cyan-500/40 border-cyan-300 text-white shadow-md scale-[1.03]'
                  : 'bg-slate-900/80 border-white/10 text-slate-200 hover:border-white/30'
              }`}
            >
              <span className="text-base">{preset.emoji}</span>
              <span>{preset.label}</span>
            </button>
          );
        })}
      </div>
    </div>
  );

  const renderLensesSelector = (compact = false) => (
    <div className={`flex items-center gap-2 overflow-x-auto pb-1 cosmic-scroll ${compact ? '' : 'flex-wrap'}`}>
      {LIVE_LENSES.map((lens) => {
        const active = lensId === lens.id;
        return (
          <button
            key={lens.id}
            type="button"
            onClick={() => applyLens(lens.id)}
            className={`shrink-0 flex items-center gap-1.5 px-3 py-2 rounded-xl text-xs font-bold border cursor-pointer transition-all ${
              active
                ? 'bg-gradient-to-l from-amber-500/40 to-rose-500/40 border-amber-300 text-white shadow-md scale-[1.03]'
                : 'bg-slate-900/80 border-white/10 text-slate-200 hover:border-white/30'
            }`}
          >
            <span className="text-base">{lens.emoji}</span>
            <span>{lens.label}</span>
          </button>
        );
      })}
    </div>
  );

  const renderBeautySliders = () => (
    <div className="space-y-2.5 text-xs">
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
        <label className="block bg-white/5 rounded-xl p-2 border border-white/10">
          <div className="flex justify-between mb-1 font-bold text-slate-200">
            <span>السطوع</span>
            <span className="text-cyan-300">{adjustments.brightness}%</span>
          </div>
          <input type="range" min={60} max={160} value={adjustments.brightness} onChange={(e) => updateAdj('brightness', Number(e.target.value))} className="w-full accent-cyan-400 cursor-pointer" />
        </label>
        <label className="block bg-white/5 rounded-xl p-2 border border-white/10">
          <div className="flex justify-between mb-1 font-bold text-slate-200">
            <span>التباين</span>
            <span className="text-cyan-300">{adjustments.contrast}%</span>
          </div>
          <input type="range" min={60} max={160} value={adjustments.contrast} onChange={(e) => updateAdj('contrast', Number(e.target.value))} className="w-full accent-fuchsia-400 cursor-pointer" />
        </label>
        <label className="block bg-white/5 rounded-xl p-2 border border-white/10">
          <div className="flex justify-between mb-1 font-bold text-slate-200">
            <span>تشبّع الألوان</span>
            <span className="text-cyan-300">{adjustments.saturation}%</span>
          </div>
          <input type="range" min={0} max={200} value={adjustments.saturation} onChange={(e) => updateAdj('saturation', Number(e.target.value))} className="w-full accent-emerald-400 cursor-pointer" />
        </label>
        <label className="block bg-white/5 rounded-xl p-2 border border-white/10">
          <div className="flex justify-between mb-1 font-bold text-slate-200">
            <span>الدفء الذهبي</span>
            <span className="text-amber-300">{adjustments.warmth}%</span>
          </div>
          <input type="range" min={0} max={60} value={adjustments.warmth} onChange={(e) => updateAdj('warmth', Number(e.target.value))} className="w-full accent-amber-400 cursor-pointer" />
        </label>
        <label className="block bg-white/5 rounded-xl p-2 border border-white/10">
          <div className="flex justify-between mb-1 font-bold text-slate-200">
            <span>الظل السينمائي</span>
            <span className="text-cyan-300">{adjustments.vignette}%</span>
          </div>
          <input type="range" min={0} max={85} value={adjustments.vignette} onChange={(e) => updateAdj('vignette', Number(e.target.value))} className="w-full accent-indigo-400 cursor-pointer" />
        </label>
        <label className="block bg-white/5 rounded-xl p-2 border border-white/10">
          <div className="flex justify-between mb-1 font-bold text-slate-200">
            <span>قوة إضاءة الوجه</span>
            <span className="text-amber-300">{adjustments.fillLightIntensity}%</span>
          </div>
          <input type="range" min={20} max={100} value={adjustments.fillLightIntensity} onChange={(e) => updateAdj('fillLightIntensity', Number(e.target.value))} className="w-full accent-amber-300 cursor-pointer" />
        </label>
      </div>

      <div className="flex flex-wrap items-center gap-2 pt-0.5">
        <button
          type="button"
          onClick={() => updateAdj('softSkinGlow', !adjustments.softSkinGlow)}
          className={`px-3 py-1.5 rounded-xl border font-bold cursor-pointer ${
            adjustments.softSkinGlow ? 'bg-pink-500/25 border-pink-400 text-pink-100' : 'bg-white/5 border-white/10 text-slate-300'
          }`}
        >
          تنعيم ناعم: {adjustments.softSkinGlow ? 'مفعّل' : 'مغلق'}
        </button>
        <button
          type="button"
          onClick={() => updateAdj('fillLight', !adjustments.fillLight)}
          className={`px-3 py-1.5 rounded-xl border font-bold cursor-pointer ${
            adjustments.fillLight ? 'bg-amber-400/25 border-amber-300 text-amber-100' : 'bg-white/5 border-white/10 text-slate-300'
          }`}
        >
          💡 حلقة الإضاءة: {adjustments.fillLight ? 'مفعّلة' : 'مغلقة'}
        </button>
        {FILL_LIGHT_COLORS.map((fc) => (
          <button
            key={fc.color}
            type="button"
            onClick={() => {
              updateAdj('fillLightColor', fc.color);
              updateAdj('fillLight', true);
            }}
            className={`px-2 py-1 rounded-lg border text-[10px] font-bold cursor-pointer ${
              adjustments.fillLightColor === fc.color ? 'border-amber-300 bg-white/15 text-white' : 'border-white/10 bg-white/5 text-slate-300'
            }`}
          >
            {fc.label}
          </button>
        ))}
        <button
          type="button"
          onClick={() => setAdjustments(DEFAULT_LIVE_ADJUSTMENTS)}
          className="px-3 py-1.5 rounded-xl bg-white/5 hover:bg-white/10 border border-white/15 text-slate-200 font-bold flex items-center gap-1 cursor-pointer"
        >
          <RotateCcw className="w-3.5 h-3.5" /> إعادة ضبط
        </button>
      </div>
    </div>
  );

  const renderAudioAndSoundboardPanel = () => (
    <div className="space-y-3 text-xs">
      <div>
        <p className="font-bold text-cyan-200 mb-1.5">ثيمات الخلفية الصوتية (5)</p>
        <div className="flex items-center gap-2 overflow-x-auto pb-1 cosmic-scroll">
          {AUDIO_LIVE_THEMES.map((th) => {
            const active = audioThemeId === th.id;
            return (
              <button
                key={th.id}
                type="button"
                onClick={() => applyAudioTheme(th.id)}
                className={`shrink-0 px-3.5 py-2 rounded-xl border text-xs font-extrabold cursor-pointer bg-gradient-to-br ${th.grad} ${
                  active ? 'border-amber-300 ring-2 ring-amber-400/50 text-white' : 'border-white/15 text-slate-200'
                }`}
              >
                {th.label}
              </button>
            );
          })}
        </div>
      </div>

      <div>
        <p className="font-bold text-amber-200 mb-1.5">لوحة المؤثرات الصوتية الحية</p>
        <div className="grid grid-cols-3 sm:grid-cols-6 gap-1.5">
          {LIVE_SOUNDBOARD_EFFECTS.map((ef) => (
            <button
              key={ef.id}
              type="button"
              onClick={() => {
                playLiveSoundEffect(ef.id);
                onToast(`تم تشغيل مؤثر: ${ef.emoji} ${ef.label}`);
              }}
              className="rounded-xl bg-white/5 hover:bg-amber-500/20 border border-white/10 hover:border-amber-300/60 p-2 flex flex-col items-center gap-0.5 cursor-pointer"
            >
              <span className="text-lg">{ef.emoji}</span>
              <span className="text-[10px] font-bold text-slate-200">{ef.label}</span>
            </button>
          ))}
        </div>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
        {(
          [
            ['noiseSuppression', 'عزل الضوضاء'],
            ['echoCancellation', 'إلغاء الصدى'],
            ['autoGainControl', 'توازن الصوت التلقائي'],
          ] as Array<[keyof LiveStreamSettings, string]>
        ).map(([k, lbl]) => (
          <button
            key={k}
            type="button"
            onClick={() => updateSetting(k, !settings[k])}
            className={`px-3 py-2 rounded-xl border font-bold cursor-pointer ${
              settings[k] ? 'bg-emerald-500/20 border-emerald-400 text-emerald-100' : 'bg-white/5 border-white/10 text-slate-300'
            }`}
          >
            {lbl}: {settings[k] ? 'مفعّل' : 'مغلق'}
          </button>
        ))}
      </div>
    </div>
  );

  const renderAdvancedSettingsPanel = () => (
    <div className="space-y-3 text-xs">
      <div className="grid grid-cols-2 sm:grid-cols-3 gap-2">
        <label className="block bg-white/5 rounded-xl p-2 border border-white/10">
          <span className="block text-[10px] text-slate-300 mb-1">الخصوصية</span>
          <select
            value={settings.privacy}
            onChange={(e) => updateSetting('privacy', e.target.value as LiveStreamSettings['privacy'])}
            className="w-full bg-slate-900 border border-white/15 rounded-lg px-2 py-1 text-white outline-none"
          >
            <option value="public">عام (للجميع)</option>
            <option value="friends">الأصدقاء فقط</option>
          </select>
        </label>

        <label className="block bg-white/5 rounded-xl p-2 border border-white/10">
          <span className="block text-[10px] text-slate-300 mb-1">إطارات الفيديو (FPS)</span>
          <select
            value={settings.fps}
            onChange={(e) => updateSetting('fps', Number(e.target.value) as LiveStreamSettings['fps'])}
            className="w-full bg-slate-900 border border-white/15 rounded-lg px-2 py-1 text-white outline-none"
          >
            <option value={24}>24 fps (سينمائي)</option>
            <option value={30}>30 fps (متوازن)</option>
            <option value={60}>60 fps (فائق السلاسة)</option>
          </select>
        </label>

        <label className="block bg-white/5 rounded-xl p-2 border border-white/10">
          <span className="block text-[10px] text-slate-300 mb-1">وضع الدردشة</span>
          <select
            value={settings.chatMode}
            onChange={(e) => updateSetting('chatMode', e.target.value as LiveStreamSettings['chatMode'])}
            className="w-full bg-slate-900 border border-white/15 rounded-lg px-2 py-1 text-white outline-none"
          >
            <option value="open">مفتوح للجميع</option>
            <option value="slow">وضع بطيء ({settings.slowModeSeconds}ث)</option>
            <option value="closed">مغلق مؤقتاً</option>
          </select>
        </label>

        <label className="block bg-white/5 rounded-xl p-2 border border-white/10">
          <span className="block text-[10px] text-slate-300 mb-1">هدف الإعجابات بالبث</span>
          <input
            type="number"
            min={10}
            max={100000}
            step={10}
            value={liveGoalTarget}
            onChange={(e) => setLiveGoalTarget(Math.max(10, Number(e.target.value) || 100))}
            className="w-full bg-slate-900 border border-white/15 rounded-lg px-2 py-1 text-white outline-none"
          />
        </label>
      </div>

      {settings.chatMode === 'slow' && (
        <label className="block bg-white/5 rounded-xl p-2 border border-white/10">
          <div className="flex justify-between mb-1 font-bold">
            <span>الفاصل الزمني في الوضع البطيء</span>
            <span className="text-amber-300">{settings.slowModeSeconds} ثانية</span>
          </div>
          <input
            type="range"
            min={3}
            max={30}
            value={settings.slowModeSeconds}
            onChange={(e) => updateSetting('slowModeSeconds', Number(e.target.value))}
            className="w-full accent-amber-400 cursor-pointer"
          />
        </label>
      )}

      <div className="grid grid-cols-2 sm:grid-cols-3 gap-1.5">
        {(
          [
            ['notifyFriends', '🔔 إشعار الأصدقاء'],
            ['notifyOnlineUsers', '🌐 إشعار المتصلين'],
            ['allowGuestRequests', '🎤 طلبات الضيوف'],
            ['allowGifts', '🎁 الهدايا والنجوم'],
            ['allowHearts', '❤️ القلوب والتفاعل'],
            ['autoWelcome', '👋 ترحيب تلقائي'],
            ['showClock', '🕒 ساعة على البث'],
            ['showWatermark', '🏷️ علامة المنصة'],
            ['autoRecord', '⏺ تسجيل تلقائي'],
          ] as Array<[keyof LiveStreamSettings, string]>
        ).map(([k, lbl]) => (
          <button
            key={k}
            type="button"
            onClick={() => updateSetting(k, !settings[k])}
            className={`px-2.5 py-2 rounded-xl border text-[11px] font-bold cursor-pointer ${
              settings[k]
                ? 'bg-emerald-500/20 border-emerald-400/70 text-emerald-100'
                : 'bg-white/5 border-white/10 text-slate-400'
            }`}
          >
            {lbl}: {settings[k] ? 'نعم' : 'لا'}
          </button>
        ))}
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
        <label className="block">
          <span className="block text-[11px] font-bold text-cyan-200 mb-1">شريط موضوع أعلى البث</span>
          <input
            type="text"
            value={topicBanner}
            onChange={(e) => {
              setTopicBanner(e.target.value);
              if (stage === 'live' && isHost && activeStreamId) {
                void updateLiveStreamMeta(activeStreamId, { topicBanner: e.target.value.slice(0, 140) }).catch(() => {});
              }
            }}
            maxLength={140}
            placeholder="مثال: سؤال الحلقة — ما أفضل كتاب قرأته؟"
            className="w-full rounded-xl bg-slate-900 border border-white/15 px-3 py-1.5 text-white outline-none focus:border-cyan-400"
          />
        </label>
        <label className="block">
          <span className="block text-[11px] font-bold text-rose-200 mb-1">كلمات محظورة (افصل بفاصلة)</span>
          <input
            type="text"
            value={settings.blockedWords}
            onChange={(e) => updateSetting('blockedWords', e.target.value)}
            placeholder="مثال: سبام، إعلان"
            className="w-full rounded-xl bg-slate-900 border border-white/15 px-3 py-1.5 text-white outline-none focus:border-rose-400"
          />
        </label>
      </div>
    </div>
  );

  // Audio Spectrum Visualizer component
  const renderAudioStage = (displayName: string, displayTitle: string, displayPhoto?: string) => (
    <div className={`w-full h-full flex flex-col items-center justify-center p-6 text-center bg-gradient-to-br ${activeAudioTheme.grad} relative overflow-hidden`}>
      <div className="w-24 h-24 sm:w-32 sm:h-32 rounded-full border-4 border-white/30 shadow-2xl overflow-hidden bg-slate-900 flex items-center justify-center mb-3">
        {displayPhoto ? (
          <img src={displayPhoto} alt={displayName} className="w-full h-full object-cover" />
        ) : (
          <Radio className="w-12 h-12 text-cyan-200" />
        )}
      </div>
      <h3 className="text-base sm:text-xl font-black text-white drop-shadow">{displayName}</h3>
      <p className="text-xs sm:text-sm text-cyan-100/90 mt-1 max-w-sm">{displayTitle || 'مساحة صوتية مباشرة'}</p>
      <div className="mt-5 flex items-end justify-center gap-1 h-14">
        {audioBars.map((val, idx) => (
          <span
            key={idx}
            className={`w-1.5 sm:w-2 rounded-full transition-all duration-100 bg-gradient-to-t from-cyan-400 via-fuchsia-400 to-amber-300 ${
              val > 0.72 ? 'h-14' : val > 0.56 ? 'h-11' : val > 0.42 ? 'h-8' : val > 0.28 ? 'h-5' : val > 0.16 ? 'h-3.5' : 'h-2'
            }`}
          />
        ))}
      </div>
    </div>
  );

  const renderCoHostCard = (c: LiveCoHost, isPiP: boolean) => {
    const stream = c.uid === currentUid ? myCoHostLocalStream : coHostStreams[c.uid] || null;
    return (
      <div
        key={c.uid}
        className={`relative overflow-hidden bg-slate-900 border border-cyan-400/60 shadow-2xl ${
          isPiP ? 'w-32 sm:w-40 aspect-[3/4] rounded-2xl' : 'w-full h-full rounded-xl'
        }`}
      >
        {c.mode === 'video' && c.camOn && stream ? (
          <RemoteStreamVideo
            stream={stream}
            muted={c.uid === currentUid || viewerMuted}
            mirror={c.uid === currentUid}
            className="w-full h-full object-cover"
          />
        ) : (
          <div className="w-full h-full flex flex-col items-center justify-center bg-gradient-to-br from-indigo-950 to-slate-950 p-2 text-center gap-1.5">
            <div className="w-12 h-12 rounded-full border-2 border-cyan-300 overflow-hidden bg-slate-800 flex items-center justify-center">
              {c.photo ? <img src={c.photo} alt={c.name} className="w-full h-full object-cover" /> : <Mic className="w-5 h-5 text-cyan-200" />}
            </div>
            <span className="text-[11px] font-bold text-cyan-100 truncate max-w-full">{c.name}</span>
          </div>
        )}

        <div className="absolute top-2 right-2 flex items-center gap-1">
          <span className="px-2 py-0.5 rounded-full bg-black/65 border border-cyan-300/40 text-[10px] font-black text-white flex items-center gap-1">
            {c.muted ? <MicOff className="w-2.5 h-2.5 text-rose-400" /> : <Mic className="w-2.5 h-2.5 text-emerald-300" />}
            {c.name}
          </span>
          {isHost && activeStream && (
            <button
              type="button"
              onClick={() => void removeCoHost(activeStream, c.uid)}
              title="إنزال الضيف"
              className="w-6 h-6 rounded-full bg-rose-600/90 hover:bg-rose-500 text-white flex items-center justify-center cursor-pointer"
            >
              <X className="w-3.5 h-3.5" />
            </button>
          )}
        </div>
      </div>
    );
  };

  // Hidden video feed for local camera
  const hiddenVideoEl = <video ref={localVideoRef} playsInline muted autoPlay className="hidden" />;

  // =========================================================================
  // VIEW 1: LOBBY
  // =========================================================================
  if (stage === 'lobby') {
    return (
      <div dir="rtl" className="space-y-4">
        {hiddenVideoEl}
        <div className="rounded-2xl bg-gradient-to-br from-rose-950/90 via-indigo-950/90 to-slate-950 border border-rose-400/35 p-4 sm:p-5 shadow-xl">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
            <div className="space-y-1.5">
              <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-rose-500/20 border border-rose-400/50 text-rose-200 text-[11px] font-black">
                <span className="w-2 h-2 rounded-full bg-rose-500 animate-ping" />
                استوديو البث المباشر • فيديو وصوت
              </div>
              <h3 className="text-lg sm:text-xl font-black text-white">
                انطلق مباشرة ببث مباشر
              </h3>
              <p className="text-xs text-slate-300 max-w-xl leading-relaxed">
                تحكم كامل بحجم الكاميرا والزووم الحر، إشعار تلقائي لأصدقائك فور الاتصال، استضافة ضيوف مباشرين بشاشة مقسّمة، 18 فلتراً و14 عدسة، استطلاعات فورية، هدايا ونجوم، وتسجيل البث.
              </p>
            </div>
            <div className="flex flex-col sm:flex-row gap-2 shrink-0 flex-wrap">
              <button
                type="button"
                onClick={() => void openSetup('video', 'video')}
                className="px-4 py-3 rounded-xl bg-gradient-to-l from-rose-500 via-fuchsia-500 to-indigo-500 hover:brightness-110 text-white font-black text-sm flex items-center justify-center gap-2 shadow-lg cursor-pointer"
              >
                <Video className="w-4 h-4" />
                ابدأ بث فيديو
              </button>
              <button
                type="button"
                onClick={() => void openSetup('audio', 'audio')}
                className="px-4 py-3 rounded-xl bg-gradient-to-l from-cyan-600 to-teal-500 hover:brightness-110 text-white font-black text-sm flex items-center justify-center gap-2 shadow-lg cursor-pointer"
              >
                <Radio className="w-4 h-4" />
                مساحة صوتية
              </button>
              <button
                type="button"
                onClick={() => void openSetup('video', 'reading')}
                className="px-4 py-3 rounded-xl bg-gradient-to-l from-amber-500 to-orange-500 hover:brightness-110 text-white font-black text-sm flex items-center justify-center gap-2 shadow-lg cursor-pointer"
              >
                <BookOpen className="w-4 h-4" />
                قراءة تفاعلية
              </button>
            </div>
          </div>
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-2 mt-4 text-center text-[11px] font-bold">
            <div className="rounded-xl bg-white/5 border border-white/10 py-2 text-cyan-200">🔍 زووم وإبعاد حر 0.5×–3×</div>
            <div className="rounded-xl bg-white/5 border border-white/10 py-2 text-amber-200">🎤 صعود ضيف مباشر</div>
            <div className="rounded-xl bg-white/5 border border-white/10 py-2 text-rose-200">🔔 إشعار تلقائي للأصدقاء</div>
            <div className="rounded-xl bg-white/5 border border-white/10 py-2 text-emerald-200">🎨 18 فلتراً + 14 عدسة</div>
          </div>
        </div>

        <div className="flex items-center justify-between gap-2 flex-wrap">
          <div className="flex items-center gap-1.5">
            {(
              [
                ['all', `الكل (${streams.length})`],
                ['video', 'فيديو مباشر'],
                ['audio', 'صوت مباشر'],
              ] as const
            ).map(([id, label]) => (
              <button
                key={id}
                type="button"
                onClick={() => setLobbyFilter(id)}
                className={`px-3 py-1.5 rounded-xl text-xs font-bold border cursor-pointer transition-colors ${
                  lobbyFilter === id
                    ? 'bg-rose-500/30 border-rose-400 text-rose-100'
                    : 'bg-white/5 border-white/10 text-slate-300 hover:bg-white/10'
                }`}
              >
                {label}
              </button>
            ))}
          </div>
          <span className="text-xs font-bold text-emerald-300">
            {streams.length > 0 ? `${streams.length} بث مباشر نشط الآن` : 'لا يوجد بث نشط — كن أول من يبث!'}
          </span>
        </div>

        {filteredLobbyStreams.length === 0 ? (
          <div className="rounded-2xl border border-dashed border-white/15 bg-slate-950/60 p-10 text-center space-y-3">
            <div className="w-16 h-16 mx-auto rounded-2xl bg-rose-500/15 border border-rose-400/30 flex items-center justify-center">
              <Video className="w-8 h-8 text-rose-300" />
            </div>
            <h4 className="text-base font-black text-white">الساحة جاهزة لك!</h4>
            <p className="text-xs text-slate-400 max-w-md mx-auto">
              اضغط «ابدأ بث فيديو مباشر» أو «ابدأ بث صوتي مباشر» لضبط الكاميرا والزووم والإعدادات قبل الظهور على الهواء.
            </p>
          </div>
        ) : (
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
            {filteredLobbyStreams.map((s) => {
              const theme = AUDIO_LIVE_THEMES.find((t) => t.id === s.audioThemeId) || AUDIO_LIVE_THEMES[0];
              const lens = LIVE_LENSES.find((l) => l.id === s.lensId);
              return (
                <div
                  key={s.id}
                  className="rounded-2xl overflow-hidden border border-white/15 bg-slate-950/80 shadow-lg flex flex-col"
                >
                  <div className={`relative h-40 p-3 flex flex-col justify-between bg-gradient-to-br ${s.mode === 'audio' ? theme.grad : 'from-fuchsia-950 via-slate-900 to-cyan-950'}`}>
                    <div className="flex items-center justify-between gap-2">
                      <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-rose-600 text-white text-[10px] font-black">
                        <span className="w-1.5 h-1.5 rounded-full bg-white animate-pulse" />
                        مباشر • {s.mode === 'audio' ? 'صوت' : 'فيديو'}
                      </span>
                      <span className="inline-flex items-center gap-1 px-2 py-1 rounded-full bg-black/50 text-white text-[10px] font-bold">
                        <Eye className="w-3 h-3" />
                        {s.viewersCount}
                      </span>
                    </div>
                    <div className="flex items-center gap-2.5">
                      <div className="w-12 h-12 rounded-full border-2 border-rose-400/80 overflow-hidden bg-slate-800 flex items-center justify-center shrink-0">
                        {s.hostPhoto ? (
                          <img src={s.hostPhoto} alt={s.hostName} className="w-full h-full object-cover" />
                        ) : s.mode === 'audio' ? (
                          <Radio className="w-6 h-6 text-cyan-300" />
                        ) : (
                          <Video className="w-6 h-6 text-rose-300" />
                        )}
                      </div>
                      <div className="min-w-0">
                        <p className="text-sm font-black text-white truncate">{s.title}</p>
                        <p className="text-[11px] text-slate-200 truncate">
                          {s.hostName} • {s.category}
                          {s.activeCoHosts.length > 0 ? ` • +${s.activeCoHosts.length} ضيف` : ''}
                        </p>
                      </div>
                    </div>
                  </div>
                  <div className="p-3 flex items-center justify-between gap-2 bg-slate-950">
                    <div className="flex items-center gap-2.5 text-[11px] font-bold text-slate-300">
                      <span className="inline-flex items-center gap-1 text-rose-300">
                        <Heart className="w-3.5 h-3.5" /> {s.heartsCount}
                      </span>
                      <span className="inline-flex items-center gap-1 text-amber-300">
                        <Star className="w-3.5 h-3.5" /> {s.starsCount}
                      </span>
                      {lens && lens.id !== 'none' && <span>{lens.emoji}</span>}
                    </div>
                    <button
                      type="button"
                      onClick={() => watchStream(s)}
                      className="px-3.5 py-1.5 rounded-xl bg-rose-500 hover:bg-rose-400 text-white text-xs font-black cursor-pointer"
                    >
                      {s.hostId === currentUid ? 'دخول كبثّي' : 'مشاهدة'}
                    </button>
                  </div>
                </div>
              );
            })}
          </div>
        )}

        {/* Upcoming Reminders & Saved Replays */}
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-3 pt-2">
          <div className="rounded-2xl bg-slate-950/75 border border-cyan-400/25 p-3.5 space-y-2.5">
            <div className="flex items-center justify-between gap-2">
              <h4 className="text-xs font-black text-cyan-200 flex items-center gap-1.5">
                <CalendarClock className="w-4 h-4" />
                تذكيرات البث القادمة ({liveReminders.length})
              </h4>
            </div>
            <div className="flex items-center gap-1.5">
              <input
                type="text"
                value={reminderTitle}
                onChange={(e) => setReminderTitle(e.target.value)}
                placeholder="عنوان بث قادم (مثل: أمسية قراءة)..."
                className="flex-1 min-w-0 rounded-xl bg-slate-900 border border-white/15 px-2.5 py-1.5 text-xs text-white placeholder:text-slate-400 outline-none focus:border-cyan-400"
              />
              <select
                value={reminderMinutes}
                onChange={(e) => setReminderMinutes(Number(e.target.value))}
                className="rounded-xl bg-slate-900 border border-white/15 px-2 py-1.5 text-[11px] text-white outline-none"
              >
                <option value={30}>بعد 30د</option>
                <option value={60}>بعد ساعة</option>
                <option value={180}>بعد 3س</option>
                <option value={1440}>غداً</option>
              </select>
              <button
                type="button"
                onClick={() => {
                  const trimmed = reminderTitle.trim();
                  if (!trimmed) return;
                  const nextItem: LiveReminderItem = {
                    id: `rem_${Date.now()}`,
                    streamTitle: trimmed,
                    hostName: userName,
                    startsAtMs: Date.now() + reminderMinutes * 60 * 1000,
                    reminded: false,
                  };
                  const nextList = [nextItem, ...liveReminders].slice(0, 40);
                  setLiveReminders(nextList);
                  saveLiveReminders(nextList);
                  setReminderTitle('');
                  onToast('تمت إضافة تذكير «ذكّرني» للبث القادم');
                }}
                className="px-3 py-1.5 rounded-xl bg-cyan-600 hover:bg-cyan-500 text-white text-xs font-black cursor-pointer shrink-0"
              >
                ذكّرني
              </button>
            </div>
            {liveReminders.length === 0 ? (
              <p className="text-[11px] text-slate-400">لا توجد تذكيرات حالياً — أضف موعد بثك القادم.</p>
            ) : (
              <div className="space-y-1.5 max-h-36 overflow-y-auto cosmic-scroll">
                {liveReminders.map((r) => (
                  <div
                    key={r.id}
                    className="flex items-center justify-between gap-2 rounded-xl bg-white/5 border border-white/10 px-2.5 py-1.5 text-[11px]"
                  >
                    <div className="min-w-0">
                      <p className="font-bold text-white truncate">{r.streamTitle}</p>
                      <p className="text-[10px] text-slate-400">
                        {new Date(r.startsAtMs).toLocaleString('ar', {
                          hour: '2-digit',
                          minute: '2-digit',
                          month: 'short',
                          day: 'numeric',
                        })}
                      </p>
                    </div>
                    <button
                      type="button"
                      onClick={() => {
                        const nextList = liveReminders.filter((x) => x.id !== r.id);
                        setLiveReminders(nextList);
                        saveLiveReminders(nextList);
                      }}
                      className="text-slate-400 hover:text-rose-300 cursor-pointer shrink-0"
                      title="حذف التذكير"
                    >
                      <X className="w-3.5 h-3.5" />
                    </button>
                  </div>
                ))}
              </div>
            )}
          </div>

          <div className="rounded-2xl bg-slate-950/75 border border-amber-400/25 p-3.5 space-y-2.5">
            <h4 className="text-xs font-black text-amber-200 flex items-center gap-1.5">
              <Film className="w-4 h-4" />
              أرشيف الإعادات المحفوظة ({liveReplays.length})
            </h4>
            {liveReplays.length === 0 ? (
              <p className="text-[11px] text-slate-400">
                عند إنهاء أي بث تستضيفه سيُحفظ ملخّص الإعادة تلقائياً هنا مع المدة وعدد المشاهدين.
              </p>
            ) : (
              <div className="space-y-1.5 max-h-44 overflow-y-auto cosmic-scroll">
                {liveReplays.map((rp) => (
                  <div
                    key={rp.id}
                    className="flex items-center justify-between gap-2 rounded-xl bg-white/5 border border-white/10 px-2.5 py-2 text-[11px]"
                  >
                    <div className="min-w-0">
                      <p className="font-bold text-white truncate">
                        {rp.mode === 'reading' ? '📚 ' : rp.mode === 'audio' ? '🎙️ ' : '🎥 '}
                        {rp.title}
                      </p>
                      <p className="text-[10px] text-slate-300">
                        {rp.hostName} • {formatTimer(rp.durationSec)} • {rp.peakViewers} مشاهد
                      </p>
                    </div>
                    <button
                      type="button"
                      onClick={() => {
                        const nextList = liveReplays.filter((x) => x.id !== rp.id);
                        setLiveReplays(nextList);
                        saveLiveReplays(nextList);
                      }}
                      className="text-slate-400 hover:text-rose-300 cursor-pointer shrink-0"
                      title="إزالة من الأرشيف"
                    >
                      <X className="w-3.5 h-3.5" />
                    </button>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      </div>
    );
  }

  // =========================================================================
  // VIEW 2: PRE-LIVE SETUP STUDIO
  // =========================================================================
  if (stage === 'setup') {
    const dims = getCanvasDims(quality, settings.aspectRatio);
    const frameAspectClass =
      settings.aspectRatio === '16:9'
        ? 'aspect-video'
        : settings.aspectRatio === '1:1'
        ? 'aspect-square'
        : 'aspect-[9/14] max-h-[520px]';

    return (
      <div dir="rtl" className="space-y-3">
        {hiddenVideoEl}
        <div className="flex items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={cancelSetup}
              className="px-3 py-1.5 rounded-xl bg-white/10 hover:bg-white/15 text-xs font-bold flex items-center gap-1 cursor-pointer"
            >
              <X className="w-4 h-4" />
              إلغاء
            </button>
            <h3 className="text-sm sm:text-base font-black text-white">
              إعداد {mode === 'video' ? 'البث المباشر بالفيديو' : 'البث الصوتي المباشر'}
            </h3>
          </div>
          <div className="flex items-center gap-1.5">
            <button
              type="button"
              onClick={() => void openSetup('video', 'video')}
              className={`px-2.5 py-1.5 rounded-xl text-[11px] font-bold border cursor-pointer ${
                streamFlavor === 'video' ? 'bg-rose-500/30 border-rose-400 text-white' : 'bg-white/5 border-white/10 text-slate-300'
              }`}
            >
              فيديو
            </button>
            <button
              type="button"
              onClick={() => void openSetup('audio', 'audio')}
              className={`px-2.5 py-1.5 rounded-xl text-[11px] font-bold border cursor-pointer ${
                streamFlavor === 'audio' ? 'bg-cyan-500/30 border-cyan-400 text-white' : 'bg-white/5 border-white/10 text-slate-300'
              }`}
            >
              صوت فقط
            </button>
            <button
              type="button"
              onClick={() => void openSetup('video', 'reading')}
              className={`px-2.5 py-1.5 rounded-xl text-[11px] font-bold border cursor-pointer ${
                streamFlavor === 'reading' ? 'bg-amber-500/30 border-amber-400 text-white' : 'bg-white/5 border-white/10 text-slate-300'
              }`}
            >
              قراءة
            </button>
          </div>
        </div>

        {mediaError && (
          <div className="rounded-xl bg-amber-500/20 border border-amber-400/50 px-3 py-2 text-xs font-bold text-amber-100">
            {mediaError}
          </div>
        )}

        <div className="grid grid-cols-1 lg:grid-cols-12 gap-3">
          {/* Live Preview Stage with Pinch/Wheel Zoom */}
          <div
            onWheel={handleStageWheel}
            onTouchStart={handleStageTouchStart}
            onTouchMove={handleStageTouchMove}
            onTouchEnd={handleStageTouchEnd}
            className={`lg:col-span-5 relative rounded-2xl overflow-hidden bg-slate-950 ${frameAspectClass} w-full mx-auto border border-white/15 shadow-2xl touch-none`}
          >
            {mode === 'video' ? (
              <canvas ref={canvasRef} width={dims.w} height={dims.h} className="w-full h-full object-contain" />
            ) : (
              renderAudioStage(userName, title || 'معاينة البث الصوتي المباشر', photoUrl)
            )}

            {/* Fill-light ring */}
            {adjustments.fillLight && (
              <div
                style={{
                  borderColor: adjustments.fillLightColor,
                  opacity: adjustments.fillLightIntensity / 100,
                }}
                className="pointer-events-none absolute inset-0 rounded-2xl border-[12px]"
              />
            )}

            {/* Floating quick camera controls */}
            <div className="absolute top-3 left-3 flex flex-col gap-2">
              {mode === 'video' && (
                <>
                  <button
                    type="button"
                    onClick={() => void handleSwitchCamera()}
                    title="تبديل الكاميرا"
                    className="w-9 h-9 rounded-full bg-black/60 hover:bg-black/80 border border-white/25 flex items-center justify-center text-white cursor-pointer"
                  >
                    <SwitchCamera className="w-4 h-4" />
                  </button>
                  <button
                    type="button"
                    onClick={() => updateAdj('fillLight', !adjustments.fillLight)}
                    title="إضاءة الوجه"
                    className={`w-9 h-9 rounded-full border flex items-center justify-center cursor-pointer ${
                      adjustments.fillLight ? 'bg-amber-400 border-white text-slate-950' : 'bg-black/60 border-white/25 text-white'
                    }`}
                  >
                    <Sparkles className="w-4 h-4" />
                  </button>
                  <button
                    type="button"
                    onClick={toggleCam}
                    title="تشغيل/إيقاف الكاميرا"
                    className={`w-9 h-9 rounded-full border flex items-center justify-center cursor-pointer ${
                      camEnabled ? 'bg-black/60 border-white/25 text-white' : 'bg-rose-600 border-rose-300 text-white'
                    }`}
                  >
                    {camEnabled ? <Camera className="w-4 h-4" /> : <CameraOff className="w-4 h-4" />}
                  </button>
                </>
              )}
              <button
                type="button"
                onClick={toggleMic}
                title="كتم/فتح الميكروفون"
                className={`w-9 h-9 rounded-full border flex items-center justify-center cursor-pointer ${
                  micEnabled ? 'bg-black/60 border-white/25 text-white' : 'bg-rose-600 border-rose-300 text-white'
                }`}
              >
                {micEnabled ? <Mic className="w-4 h-4" /> : <MicOff className="w-4 h-4" />}
              </button>
            </div>

            {/* Quick Zoom & Fit Pill directly on preview! */}
            {mode === 'video' && (
              <div className="absolute bottom-3 left-1/2 -translate-x-1/2 flex items-center gap-1 rounded-full bg-black/70 backdrop-blur-md border border-white/20 px-2 py-1 text-[11px] font-bold text-white">
                <button
                  type="button"
                  onClick={() => updateAdj('zoom', Number(clamp(adjustments.zoom - 0.15, 0.5, 3.0).toFixed(2)))}
                  title="إبعاد الصورة"
                  className="p-1 hover:text-cyan-300 cursor-pointer"
                >
                  <ZoomOut className="w-3.5 h-3.5" />
                </button>
                <span className="min-w-[38px] text-center text-cyan-200">{adjustments.zoom.toFixed(1)}×</span>
                <button
                  type="button"
                  onClick={() => updateAdj('zoom', Number(clamp(adjustments.zoom + 0.15, 0.5, 3.0).toFixed(2)))}
                  title="تقريب الصورة"
                  className="p-1 hover:text-cyan-300 cursor-pointer"
                >
                  <ZoomIn className="w-3.5 h-3.5" />
                </button>
                <button
                  type="button"
                  onClick={() => updateAdj('fitMode', adjustments.fitMode === 'contain' ? 'cover' : 'contain')}
                  className="mr-1 px-2 py-0.5 rounded-full bg-white/15 hover:bg-white/25 text-[10px] cursor-pointer flex items-center gap-1"
                >
                  {adjustments.fitMode === 'contain' ? <Minimize2 className="w-3 h-3" /> : <Maximize2 className="w-3 h-3" />}
                  {adjustments.fitMode === 'contain' ? 'ملائم' : 'ملء'}
                </button>
              </div>
            )}

            <div className="absolute top-3 right-3 px-2.5 py-1 rounded-full bg-black/55 border border-white/20 text-[10px] font-bold text-white">
              {mode === 'video' ? `معاينة ${quality} • ${settings.aspectRatio}` : 'معاينة صوتية'}
            </div>

            {countdown !== null && (
              <div className="absolute inset-0 bg-black/60 backdrop-blur-sm flex items-center justify-center">
                <span className="text-8xl font-black text-amber-300 animate-ping">{countdown}</span>
              </div>
            )}
          </div>

          {/* Right Controls & Detailed Tools */}
          <div className="lg:col-span-7 flex flex-col gap-3">
            <div className="rounded-2xl bg-slate-950/75 border border-white/15 p-3.5 space-y-3">
              <div>
                <label className="block text-xs font-bold text-cyan-200 mb-1">عنوان البث المباشر</label>
                <input
                  type="text"
                  value={title}
                  onChange={(e) => setTitle(e.target.value)}
                  maxLength={100}
                  placeholder="مثال: سهرة أدبية مباشرة ودردشة مع الأصدقاء..."
                  className="w-full rounded-xl bg-slate-900 border border-white/15 px-3 py-2 text-sm text-white outline-none focus:border-cyan-400"
                />
              </div>

              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="flex flex-wrap items-center gap-1.5">
                  {STREAM_CATEGORIES.map((cat) => (
                    <button
                      key={cat}
                      type="button"
                      onClick={() => setCategory(cat)}
                      className={`px-2.5 py-1 rounded-lg text-[11px] font-bold border cursor-pointer ${
                        category === cat ? 'bg-amber-500/30 border-amber-400 text-amber-100' : 'bg-white/5 border-white/10 text-slate-300'
                      }`}
                    >
                      {cat}
                    </button>
                  ))}
                </div>

                {mode === 'video' && (
                  <div className="flex items-center gap-1">
                    {(['480p', '720p', '1080p'] as QualityPreset[]).map((qp) => (
                      <button
                        key={qp}
                        type="button"
                        onClick={() => setQuality(qp)}
                        className={`px-2 py-1 rounded-lg text-[10px] font-black border cursor-pointer ${
                          quality === qp ? 'bg-cyan-500/30 border-cyan-400 text-cyan-100' : 'bg-white/5 border-white/10 text-slate-400'
                        }`}
                      >
                        {qp}
                      </button>
                    ))}
                  </div>
                )}
              </div>

              <div className="flex flex-wrap items-center gap-2 text-[11px] font-bold text-emerald-200 bg-emerald-500/10 border border-emerald-400/30 rounded-xl px-3 py-1.5">
                <Bell className="w-3.5 h-3.5" />
                <span>
                  {settings.notifyFriends
                    ? 'سيصل إشعار تلقائياً لأصدقائك ومتابعيك فور بدء البث بأنك متصل الآن.'
                    : 'تم تعطيل إشعار الأصدقاء (يمكنك تفعيله من تبويب المتقدمة).'}
                </span>
              </div>
            </div>

            {/* Studio Tool Tabs (6 full sections!) */}
            <div className="rounded-2xl bg-slate-950/75 border border-white/15 p-3.5 space-y-3 flex-1">
              <div className="flex items-center gap-1.5 overflow-x-auto pb-1 cosmic-scroll">
                {mode === 'video' && (
                  <>
                    <button
                      type="button"
                      onClick={() => setSetupToolTab('framing')}
                      className={`shrink-0 px-3 py-1.5 rounded-xl text-xs font-bold border flex items-center gap-1 cursor-pointer ${
                        setupToolTab === 'framing' ? 'bg-cyan-500/30 border-cyan-400 text-white' : 'bg-white/5 border-white/10 text-slate-300'
                      }`}
                    >
                      <ZoomOut className="w-3.5 h-3.5" /> الإطار والزووم
                    </button>
                    <button
                      type="button"
                      onClick={() => setSetupToolTab('filters')}
                      className={`shrink-0 px-3 py-1.5 rounded-xl text-xs font-bold border flex items-center gap-1 cursor-pointer ${
                        setupToolTab === 'filters' ? 'bg-fuchsia-500/30 border-fuchsia-400 text-white' : 'bg-white/5 border-white/10 text-slate-300'
                      }`}
                    >
                      <Palette className="w-3.5 h-3.5" /> الفلترات (18)
                    </button>
                    <button
                      type="button"
                      onClick={() => setSetupToolTab('lenses')}
                      className={`shrink-0 px-3 py-1.5 rounded-xl text-xs font-bold border flex items-center gap-1 cursor-pointer ${
                        setupToolTab === 'lenses' ? 'bg-amber-500/30 border-amber-400 text-white' : 'bg-white/5 border-white/10 text-slate-300'
                      }`}
                    >
                      <Layers className="w-3.5 h-3.5" /> العدسات (14)
                    </button>
                    <button
                      type="button"
                      onClick={() => setSetupToolTab('beauty')}
                      className={`shrink-0 px-3 py-1.5 rounded-xl text-xs font-bold border flex items-center gap-1 cursor-pointer ${
                        setupToolTab === 'beauty' ? 'bg-pink-500/30 border-pink-400 text-white' : 'bg-white/5 border-white/10 text-slate-300'
                      }`}
                    >
                      <SlidersHorizontal className="w-3.5 h-3.5" /> التجميل والإضاءة
                    </button>
                  </>
                )}
                <button
                  type="button"
                  onClick={() => setSetupToolTab('audio')}
                  className={`shrink-0 px-3 py-1.5 rounded-xl text-xs font-bold border flex items-center gap-1 cursor-pointer ${
                    setupToolTab === 'audio' ? 'bg-emerald-500/30 border-emerald-400 text-white' : 'bg-white/5 border-white/10 text-slate-300'
                  }`}
                >
                  <Radio className="w-3.5 h-3.5" /> الصوت والمؤثرات
                </button>
                <button
                  type="button"
                  onClick={() => setSetupToolTab('advanced')}
                  className={`shrink-0 px-3 py-1.5 rounded-xl text-xs font-bold border flex items-center gap-1 cursor-pointer ${
                    setupToolTab === 'advanced' ? 'bg-indigo-500/30 border-indigo-400 text-white' : 'bg-white/5 border-white/10 text-slate-300'
                  }`}
                >
                  <Settings className="w-3.5 h-3.5" /> إعدادات متقدمة
                </button>
              </div>

              <div className="max-h-72 overflow-y-auto cosmic-scroll pr-0.5">
                {setupToolTab === 'framing' && mode === 'video' && renderFramingPanel()}
                {setupToolTab === 'filters' && mode === 'video' && renderFiltersSelector(false)}
                {setupToolTab === 'lenses' && mode === 'video' && renderLensesSelector(false)}
                {setupToolTab === 'beauty' && mode === 'video' && renderBeautySliders()}
                {setupToolTab === 'audio' && renderAudioAndSoundboardPanel()}
                {setupToolTab === 'advanced' && renderAdvancedSettingsPanel()}
              </div>
            </div>

            <button
              type="button"
              disabled={countdown !== null || startingLive}
              onClick={startCountdownAndGoLive}
              className="w-full py-3.5 rounded-2xl bg-gradient-to-l from-rose-600 via-fuchsia-600 to-indigo-600 hover:brightness-110 disabled:opacity-60 text-white font-black text-base shadow-xl cursor-pointer flex items-center justify-center gap-2"
            >
              <span className="w-2.5 h-2.5 rounded-full bg-white animate-pulse" />
              {countdown !== null ? `جاري البدء (${countdown})...` : startingLive ? 'جاري فتح البث وإشعار أصدقائك...' : 'انطلق مباشرة ببث مباشر 🔴'}
            </button>
          </div>
        </div>
      </div>
    );
  }

  // =========================================================================
  // VIEW 3: ACTIVE LIVE BROADCAST (HOST + CO-HOSTS + VIEWERS)
  // =========================================================================
  const dims = getCanvasDims(quality, settings.aspectRatio);
  const displayTitle = activeStream?.title || title || 'بث مباشر';
  const displayHost = activeStream?.hostName || userName;
  const displayPhoto = activeStream?.hostPhoto || (isHost ? photoUrl : undefined);
  const displayMode = activeStream?.mode || mode;
  const activeCoHosts = activeStream?.activeCoHosts || [];
  const hasCoHosts = activeCoHosts.length > 0;
  const coHostLayout = activeStream?.coHostLayout || settings.coHostLayout;
  const totalHearts = (activeStream?.heartsCount || 0) + (isHost ? 0 : localHeartsBonus);
  const displayTopic = activeStream?.topicBanner || topicBanner;
  const activePoll = activeStream?.activePoll || null;
  const pollTotalVotes = activePoll ? activePoll.options.reduce((acc, o) => acc + o.votes, 0) : 0;

  return (
    <div
      dir="rtl"
      className="relative rounded-2xl overflow-hidden bg-black border border-white/15 shadow-2xl h-[78vh] min-h-[560px] max-h-[840px] flex flex-col"
    >
      {hiddenVideoEl}

      {/* Main Live Stage (supports Split-Screen & PiP Co-Hosts! Pinch/wheel zoom scoped ONLY to video layer so chat/drawers scroll smoothly!) */}
      <div
        onWheel={handleStageWheel}
        onTouchStart={handleStageTouchStart}
        onTouchMove={handleStageTouchMove}
        onTouchEnd={handleStageTouchEnd}
        className="absolute inset-0 touch-none"
      >
        {hasCoHosts && coHostLayout === 'split' ? (
          <div className={`w-full h-full grid gap-1 bg-black p-1 ${activeCoHosts.length >= 2 ? 'grid-cols-2 grid-rows-2' : 'grid-cols-1 sm:grid-cols-2'}`}>
            {/* Host Tile */}
            <div className={`relative overflow-hidden rounded-xl bg-slate-950 ${activeCoHosts.length >= 2 ? 'col-span-2' : ''}`}>
              {isHost ? (
                displayMode === 'video' ? (
                  <canvas ref={canvasRef} width={dims.w} height={dims.h} className="w-full h-full object-contain" />
                ) : (
                  renderAudioStage(displayHost, displayTitle, displayPhoto)
                )
              ) : displayMode === 'audio' ? (
                renderAudioStage(displayHost, displayTitle, displayPhoto)
              ) : (
                <RemoteStreamVideo stream={hostRemoteStream} muted={viewerMuted} className="w-full h-full object-contain" />
              )}
              <span className="absolute top-2 right-2 px-2 py-0.5 rounded-full bg-rose-600/90 text-white text-[10px] font-black">
                المضيف: {displayHost}
              </span>
            </div>

            {/* Co-Host Tiles */}
            {activeCoHosts.map((c) => renderCoHostCard(c, false))}
          </div>
        ) : (
          <>
            {isHost ? (
              displayMode === 'video' ? (
                <canvas ref={canvasRef} width={dims.w} height={dims.h} className="w-full h-full object-contain" />
              ) : (
                renderAudioStage(displayHost, displayTitle, displayPhoto)
              )
            ) : displayMode === 'audio' ? (
              renderAudioStage(displayHost, displayTitle, displayPhoto)
            ) : (
              <div className="relative w-full h-full bg-slate-950">
                <RemoteStreamVideo stream={hostRemoteStream} muted={viewerMuted} className="w-full h-full object-contain" />
                {!hostRemoteStream && (
                  <div className="absolute inset-0 flex flex-col items-center justify-center bg-gradient-to-br from-slate-950 via-indigo-950 to-slate-950 p-6 text-center gap-3">
                    <div className="w-16 h-16 rounded-full border-4 border-rose-500/40 border-t-rose-400 animate-spin" />
                    <p className="text-sm font-black text-white">جاري الاتصال ببث {displayHost}...</p>
                    <p className="text-[11px] text-slate-300 max-w-xs">
                      يمكنك التفاعل الآن أو طلب الصعود مع المذيع في البث المباشر!
                    </p>
                  </div>
                )}
              </div>
            )}

            {/* PiP Co-Host Floating Tiles */}
            {hasCoHosts && coHostLayout === 'pip' && (
              <div className="absolute top-24 left-3 z-20 flex flex-col gap-2">
                {activeCoHosts.map((c) => renderCoHostCard(c, true))}
              </div>
            )}
          </>
        )}

        {/* Fill-light ring on host screen */}
        {isHost && adjustments.fillLight && (
          <div
            style={{ borderColor: adjustments.fillLightColor, opacity: adjustments.fillLightIntensity / 100 }}
            className="pointer-events-none absolute inset-0 border-[10px]"
          />
        )}

        <div className="pointer-events-none absolute inset-x-0 bottom-0 h-2/3 bg-gradient-to-t from-black/90 via-black/35 to-transparent" />
        <div className="pointer-events-none absolute inset-x-0 top-0 h-24 bg-gradient-to-b from-black/80 to-transparent" />
      </div>

      {/* Top HUD Bar */}
      <div className="relative z-20 p-3 flex items-start justify-between gap-2">
        <div className="flex items-center gap-2 bg-black/45 backdrop-blur-md border border-white/15 rounded-full pl-3 pr-1.5 py-1 max-w-[60%]">
          <div className="w-9 h-9 rounded-full border-2 border-rose-500 overflow-hidden bg-slate-800 shrink-0 flex items-center justify-center">
            {displayPhoto ? <img src={displayPhoto} alt={displayHost} className="w-full h-full object-cover" /> : <span className="text-xs font-black text-white">{displayHost.slice(0, 1)}</span>}
          </div>
          <div className="min-w-0">
            <div className="flex items-center gap-1.5">
              <p className="text-xs font-black text-white truncate">{displayHost}</p>
              <span className="px-1.5 py-0.5 rounded bg-rose-600 text-[9px] font-black text-white shrink-0">
                {streamFlavor === 'reading' ? 'قراءة مباشرة' : mode === 'audio' ? 'صوت مباشر' : 'مباشر'}
              </span>
            </div>
            <p className="text-[10px] text-slate-200 truncate">{displayTitle}</p>
          </div>
        </div>

        <div className="flex items-center gap-1.5 flex-wrap justify-end">
          <span className="px-2 py-1 rounded-full bg-black/55 backdrop-blur-md border border-white/15 text-[10px] font-bold text-white inline-flex items-center gap-1">
            <Eye className="w-3 h-3 text-cyan-300" />
            {activeStream?.viewersCount || 1}
          </span>
          <span className="px-2 py-1 rounded-full bg-black/55 backdrop-blur-md border border-white/15 text-[10px] font-bold text-rose-200 inline-flex items-center gap-1">
            <Heart className="w-3 h-3 text-rose-400" />
            {totalHearts}
          </span>
          <span className="px-2 py-1 rounded-full bg-black/55 backdrop-blur-md border border-white/15 text-[10px] font-bold text-amber-200 inline-flex items-center gap-1">
            <Star className="w-3 h-3 text-amber-400" />
            {activeStream?.starsCount || 0}
          </span>
          <span className="hidden sm:inline-flex px-2 py-1 rounded-full bg-black/55 backdrop-blur-md border border-white/15 text-[10px] font-mono text-white">
            {formatTimer(liveSeconds)}
          </span>
          {isRecording && (
            <span className="px-2 py-1 rounded-full bg-rose-600 text-white text-[10px] font-black inline-flex items-center gap-1 animate-pulse">
              REC {formatTimer(recSeconds)}
            </span>
          )}
          <button
            type="button"
            onClick={() => void leaveOrEndLive()}
            className="px-3 py-1 rounded-full bg-rose-600 hover:bg-rose-500 text-white text-[11px] font-black cursor-pointer"
          >
            {isHost ? 'إنهاء' : 'خروج'}
          </button>
        </div>
      </div>

      {/* Topic Banner / Pinned Comment / Friends Notified / Gift / Active Poll */}
      <div className="relative z-20 px-3 space-y-1.5 max-w-md">
        {isHost && notifiedCount !== null && notifiedCount > 0 && (
          <div className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-emerald-600/35 backdrop-blur-md border border-emerald-400/50 text-emerald-100 text-[10px] font-bold">
            <Bell className="w-3 h-3" /> تم إشعار {notifiedCount} من أصدقائك بأنك متصل
          </div>
        )}
        {/* Live Hearts Goal Bar */}
        <div className="rounded-xl bg-black/55 backdrop-blur-md border border-rose-400/35 px-2.5 py-1.5 space-y-1 max-w-[260px]">
          <div className="flex items-center justify-between gap-2 text-[10px] font-black">
            <span className="text-rose-200">🎯 هدف الإعجابات</span>
            <span className="text-white tabular-nums">
              {totalHearts} / {liveGoalTarget}
            </span>
          </div>
          <div className="h-1.5 rounded-full bg-white/15 overflow-hidden">
            <div
              className="h-full bg-gradient-to-l from-amber-400 via-rose-500 to-fuchsia-500 transition-all duration-300"
              style={{ width: `${Math.min(100, Math.round((totalHearts / Math.max(1, liveGoalTarget)) * 100))}%` }}
            />
          </div>
        </div>
        {isHost && !activePoll && (
          <button
            type="button"
            onClick={() => setLiveDrawer('poll')}
            className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full bg-cyan-600/75 hover:bg-cyan-500 backdrop-blur-md border border-cyan-200/40 text-white text-[10px] font-black cursor-pointer"
          >
            <BarChart2 className="w-3 h-3" />
            أطلق استطلاعاً سريعاً
          </button>
        )}
        {displayTopic && (
          <div className="px-3 py-1 rounded-xl bg-indigo-600/45 backdrop-blur-md border border-indigo-300/50 text-indigo-50 text-[11px] font-bold">
            📌 {displayTopic}
          </div>
        )}
        {activeStream?.pinnedComment && (
          <div className="inline-flex items-center gap-1.5 px-3 py-1 rounded-xl bg-amber-500/25 backdrop-blur-md border border-amber-300/60 text-amber-100 text-[11px] font-bold max-w-full">
            <Pin className="w-3.5 h-3.5 shrink-0" />
            <span className="truncate">{activeStream.pinnedComment}</span>
            {isHost && (
              <button type="button" onClick={() => void handlePinComment(activeStream.pinnedComment || '')} className="text-amber-200 hover:text-white cursor-pointer">
                <X className="w-3 h-3" />
              </button>
            )}
          </div>
        )}
        {giftBanner && (
          <div className="rounded-xl bg-gradient-to-l from-amber-500/90 via-rose-500/90 to-fuchsia-600/90 px-3.5 py-2 text-xs font-black text-white shadow-xl border border-amber-200/60 animate-bounce w-fit">
            🎉 {giftBanner}
          </div>
        )}
        {activePoll && activePoll.active && (
          <div className="rounded-2xl bg-slate-950/85 backdrop-blur-md border border-cyan-400/50 p-2.5 space-y-1.5 shadow-xl">
            <div className="flex items-center justify-between gap-2">
              <p className="text-xs font-black text-cyan-100">📊 {activePoll.question}</p>
              {isHost && activeStreamId && (
                <button
                  type="button"
                  onClick={() => void closeLivePoll(activeStreamId)}
                  className="text-[10px] text-rose-300 hover:text-rose-200 font-bold cursor-pointer"
                >
                  إغلاق
                </button>
              )}
            </div>
            <div className="space-y-1">
              {activePoll.options.map((opt) => {
                const pct = pollTotalVotes > 0 ? Math.round((opt.votes / pollTotalVotes) * 100) : 0;
                const voted = activePoll.voters[currentUid] === opt.id;
                return (
                  <button
                    key={opt.id}
                    type="button"
                    onClick={() => activeStream && void voteLivePoll(activeStream, currentUid, opt.id)}
                    className={`w-full relative overflow-hidden rounded-xl border px-2.5 py-1.5 text-[11px] font-bold flex items-center justify-between cursor-pointer ${
                      voted ? 'border-cyan-300 text-white' : 'border-white/15 text-slate-200'
                    }`}
                  >
                    <span
                      style={{ width: `${pct}%` }}
                      className="absolute inset-y-0 right-0 bg-cyan-500/35 transition-all"
                    />
                    <span className="relative z-10">{opt.text}</span>
                    <span className="relative z-10 text-cyan-200">{pct}% ({opt.votes})</span>
                  </button>
                );
              })}
            </div>
          </div>
        )}
      </div>

      {/* Co-Host Self Control Bar when I'm on stage as a guest! */}
      {isActiveCoHost && activeStream && myCoHostEntry && (
        <div className="relative z-20 mx-3 mt-2 inline-flex items-center gap-2 rounded-full bg-cyan-600/85 backdrop-blur-md border border-cyan-200/60 px-3 py-1.5 w-fit text-xs font-black text-white shadow-lg">
          <span>🎤 أنت ضيف مباشر الآن</span>
          <button
            type="button"
            onClick={() => void updateCoHostState(activeStream, currentUid, { muted: !myCoHostEntry.muted })}
            className="p-1 rounded-full bg-black/30 hover:bg-black/50 cursor-pointer"
          >
            {myCoHostEntry.muted ? <MicOff className="w-3.5 h-3.5 text-rose-300" /> : <Mic className="w-3.5 h-3.5" />}
          </button>
          {myCoHostEntry.mode === 'video' && (
            <button
              type="button"
              onClick={() => void updateCoHostState(activeStream, currentUid, { camOn: !myCoHostEntry.camOn })}
              className="p-1 rounded-full bg-black/30 hover:bg-black/50 cursor-pointer"
            >
              {myCoHostEntry.camOn ? <Camera className="w-3.5 h-3.5" /> : <CameraOff className="w-3.5 h-3.5 text-rose-300" />}
            </button>
          )}
          <button
            type="button"
            onClick={() => {
              stopCoHostCapture();
              void removeCoHost(activeStream, currentUid);
              onToast('غادرت منصة الضيف وعدت للمشاهدة.');
            }}
            className="px-2 py-0.5 rounded-full bg-rose-600 text-[10px] font-black cursor-pointer"
          >
            نزول
          </button>
        </div>
      )}

      {/* Floating Hearts Layer */}
      <div className="pointer-events-none absolute inset-0 z-10 overflow-hidden">
        {floatingHearts.map((h) => (
          <span
            key={h.id}
            style={{ right: `${h.rightPercent}%` }}
            className={`absolute bottom-24 text-3xl transition-all duration-[2200ms] ease-out ${
              h.risen ? '-translate-y-[420px] opacity-0 scale-125' : 'translate-y-0 opacity-100 scale-90'
            }`}
          >
            {h.emoji}
          </span>
        ))}
      </div>

      {/* Side Action Rail */}
      <div className="absolute left-3 bottom-24 z-20 flex flex-col items-center gap-1.5">
        <button
          type="button"
          onClick={() => void handleCopyInvite()}
          title="نسخ رابط الدعوة"
          className="w-9 h-9 rounded-full bg-black/55 backdrop-blur-md border border-white/20 flex items-center justify-center text-white cursor-pointer hover:bg-black/75"
        >
          {copiedInvite ? <Check className="w-4 h-4 text-emerald-300" /> : <Copy className="w-4 h-4" />}
        </button>

        {!isHost && displayMode === 'video' && (
          <button
            type="button"
            onClick={() => setViewerMuted((m) => !m)}
            title="كتم/تشغيل الصوت"
            className="w-9 h-9 rounded-full bg-black/55 backdrop-blur-md border border-white/20 flex items-center justify-center text-white cursor-pointer"
          >
            {viewerMuted ? <VolumeX className="w-4 h-4 text-rose-300" /> : <Volume2 className="w-4 h-4 text-cyan-300" />}
          </button>
        )}

        {(isHost || activeStream?.allowGifts !== false) && (
          <button
            type="button"
            onClick={() => setLiveDrawer((d) => (d === 'gifts' ? 'none' : 'gifts'))}
            title="الهدايا والنجوم"
            className="w-9 h-9 rounded-full bg-gradient-to-br from-amber-500 to-rose-500 border border-amber-200/70 flex items-center justify-center text-white shadow-lg cursor-pointer"
          >
            <Gift className="w-4 h-4" />
          </button>
        )}

        {/* Guest Join Request Button (for viewers) */}
        {!isHost && !isActiveCoHost && activeStream?.allowGuestRequests !== false && (
          <button
            type="button"
            onClick={() => {
              if (isMyGuestRequestPending && activeStream) {
                void cancelLiveGuestRequest(activeStream, currentUid);
                onToast('تم إلغاء طلب الصعود.');
              } else {
                setShowGuestPrompt((v) => !v);
              }
            }}
            title={isMyGuestRequestPending ? 'إلغاء طلب الصعود' : 'اطلب الصعود معي في البث'}
            className={`w-9 h-9 rounded-full border flex items-center justify-center cursor-pointer ${
              isMyGuestRequestPending ? 'bg-amber-500/90 border-amber-200 text-slate-950' : 'bg-cyan-600/80 border-cyan-200/70 text-white'
            }`}
          >
            <UserPlus className="w-4 h-4" />
          </button>
        )}

        {isHost && (
          <>
            <button
              type="button"
              onClick={() => setLiveDrawer((d) => (d === 'guests' ? 'none' : 'guests'))}
              title="الضيوف وطلبات الصعود"
              className="relative w-9 h-9 rounded-full bg-black/55 backdrop-blur-md border border-white/20 flex items-center justify-center text-white cursor-pointer"
            >
              <Users className="w-4 h-4" />
              {(activeStream?.guestRequests.length || 0) > 0 && (
                <span className="absolute -top-1 -right-1 w-4 h-4 rounded-full bg-rose-500 text-[9px] font-black flex items-center justify-center animate-pulse">
                  {activeStream?.guestRequests.length}
                </span>
              )}
            </button>

            {hasCoHosts && (
              <button
                type="button"
                onClick={() => updateSetting('coHostLayout', coHostLayout === 'split' ? 'pip' : 'split')}
                title="تبديل تخطيط الضيف"
                className="w-9 h-9 rounded-full bg-cyan-600/70 border border-cyan-200/60 flex items-center justify-center text-white cursor-pointer"
              >
                <LayoutGrid className="w-4 h-4" />
              </button>
            )}

            <button
              type="button"
              onClick={() => setLiveDrawer((d) => (d === 'poll' ? 'none' : 'poll'))}
              title="إطلاق استطلاع مباشر"
              className="w-9 h-9 rounded-full bg-black/55 backdrop-blur-md border border-white/20 flex items-center justify-center text-cyan-200 cursor-pointer"
            >
              <BarChart2 className="w-4 h-4" />
            </button>

            <button
              type="button"
              onClick={toggleMic}
              title="الميكروفون"
              className={`w-9 h-9 rounded-full border flex items-center justify-center cursor-pointer ${
                micEnabled ? 'bg-black/55 border-white/20 text-white' : 'bg-rose-600 border-rose-300 text-white'
              }`}
            >
              {micEnabled ? <Mic className="w-4 h-4" /> : <MicOff className="w-4 h-4" />}
            </button>

            {displayMode === 'video' && (
              <>
                <button
                  type="button"
                  onClick={toggleCam}
                  title="الكاميرا"
                  className={`w-9 h-9 rounded-full border flex items-center justify-center cursor-pointer ${
                    camEnabled ? 'bg-black/55 border-white/20 text-white' : 'bg-rose-600 border-rose-300 text-white'
                  }`}
                >
                  {camEnabled ? <Camera className="w-4 h-4" /> : <CameraOff className="w-4 h-4" />}
                </button>
                <button
                  type="button"
                  onClick={() => void handleSwitchCamera()}
                  title="تبديل الكاميرا"
                  className="w-9 h-9 rounded-full bg-black/55 backdrop-blur-md border border-white/20 flex items-center justify-center text-white cursor-pointer"
                >
                  <SwitchCamera className="w-4 h-4" />
                </button>
                <button
                  type="button"
                  onClick={handleSnapshot}
                  title="التقاط صورة"
                  className="w-9 h-9 rounded-full bg-black/55 backdrop-blur-md border border-white/20 flex items-center justify-center text-cyan-200 cursor-pointer"
                >
                  <ImageDown className="w-4 h-4" />
                </button>
              </>
            )}

            <button
              type="button"
              onClick={toggleRecording}
              title="تسجيل المقطع"
              className={`w-9 h-9 rounded-full border flex items-center justify-center cursor-pointer ${
                isRecording ? 'bg-rose-600 border-white text-white animate-pulse' : 'bg-black/55 border-white/20 text-white'
              }`}
            >
              {isRecording ? <Square className="w-4 h-4" /> : <Film className="w-4 h-4" />}
            </button>
          </>
        )}
      </div>

      {/* Viewer Guest Join Mode Prompt */}
      {showGuestPrompt && !isHost && (
        <div className="absolute left-14 bottom-40 z-30 rounded-2xl bg-slate-950/95 backdrop-blur-xl border border-cyan-400/60 p-3 shadow-2xl space-y-2 w-56">
          <div className="flex items-center justify-between">
            <span className="text-xs font-black text-cyan-200">اطلع معي في البث</span>
            <button type="button" onClick={() => setShowGuestPrompt(false)} className="text-slate-400 hover:text-white cursor-pointer">
              <X className="w-3.5 h-3.5" />
            </button>
          </div>
          <div className="grid grid-cols-2 gap-1.5 text-[11px] font-bold">
            <button
              type="button"
              onClick={() => setGuestJoinMode('video')}
              className={`py-1.5 rounded-xl border cursor-pointer ${
                guestJoinMode === 'video' ? 'bg-rose-500/30 border-rose-400 text-white' : 'bg-white/5 border-white/10 text-slate-300'
              }`}
            >
              فيديو وصوت
            </button>
            <button
              type="button"
              onClick={() => setGuestJoinMode('audio')}
              className={`py-1.5 rounded-xl border cursor-pointer ${
                guestJoinMode === 'audio' ? 'bg-cyan-500/30 border-cyan-400 text-white' : 'bg-white/5 border-white/10 text-slate-300'
              }`}
            >
              صوت فقط
            </button>
          </div>
          <button
            type="button"
            onClick={() => void handleSendGuestRequest(guestJoinMode)}
            className="w-full py-2 rounded-xl bg-gradient-to-l from-cyan-500 to-indigo-500 text-white text-xs font-black cursor-pointer"
          >
            إرسال طلب الصعود 🎤
          </button>
        </div>
      )}

      {/* Bottom Interactive Overlay */}
      <div className="relative z-20 mt-auto p-3 space-y-2">
        <div ref={chatScrollRef} className="max-h-36 overflow-y-auto cosmic-scroll space-y-1.5 pl-14 pr-1">
          {chatMessages.map((msg) => (
            <div
              key={msg.id}
              onClick={() => {
                if (isHost && msg.kind === 'chat') void handlePinComment(`${msg.authorName}: ${msg.text}`);
              }}
              className={`w-fit max-w-[92%] rounded-2xl px-3 py-1.5 text-xs backdrop-blur-md border ${
                msg.kind === 'gift'
                  ? 'bg-gradient-to-l from-amber-500/45 to-rose-500/45 border-amber-300/70 text-amber-100 font-black'
                  : msg.kind === 'system'
                  ? 'bg-cyan-500/25 border-cyan-300/40 text-cyan-100 font-bold'
                  : 'bg-black/45 border-white/10 text-white'
              } ${isHost && msg.kind === 'chat' ? 'cursor-pointer hover:border-amber-300' : ''}`}
            >
              {msg.kind === 'chat' && <span className="font-black text-amber-300 ml-1.5">{msg.authorName}:</span>}
              <span>{msg.text}</span>
            </div>
          ))}
        </div>

        {/* Host Live Quick Tools Bar */}
        {isHost && (
          <div className="flex items-center gap-1.5 overflow-x-auto pb-0.5 cosmic-scroll">
            {displayMode === 'video' && (
              <>
                <button
                  type="button"
                  onClick={() => updateAdj('zoom', Number(clamp(adjustments.zoom - 0.15, 0.5, 3.0).toFixed(2)))}
                  className="shrink-0 px-2 py-1 rounded-xl bg-black/60 border border-white/20 text-[11px] font-bold text-cyan-200 cursor-pointer"
                >
                  − إبعاد
                </button>
                <span className="shrink-0 text-[10px] font-black text-white px-1">{adjustments.zoom.toFixed(1)}×</span>
                <button
                  type="button"
                  onClick={() => updateAdj('zoom', Number(clamp(adjustments.zoom + 0.15, 0.5, 3.0).toFixed(2)))}
                  className="shrink-0 px-2 py-1 rounded-xl bg-black/60 border border-white/20 text-[11px] font-bold text-cyan-200 cursor-pointer"
                >
                  + تقريب
                </button>
                <button
                  type="button"
                  onClick={() => updateAdj('fitMode', adjustments.fitMode === 'contain' ? 'cover' : 'contain')}
                  className="shrink-0 px-2.5 py-1 rounded-xl bg-black/60 border border-white/20 text-[11px] font-bold text-amber-200 cursor-pointer"
                >
                  {adjustments.fitMode === 'contain' ? 'ملائم ✓' : 'ملء ✓'}
                </button>
              </>
            )}

            {(
              [
                ...(displayMode === 'video'
                  ? ([
                      ['framing', '🖼️ الإطار'],
                      ['filters', '🎨 الفلترات (18)'],
                      ['lenses', '👑 العدسات (14)'],
                      ['beauty', '✨ التجميل'],
                    ] as Array<[LiveDrawer, string]>)
                  : []),
                ['audio', '🔊 الصوت والمؤثرات'],
                ['guests', `🎤 الضيوف (${activeStream?.guestRequests.length || 0})`],
                ['advanced', '⚙️ الإعدادات'],
              ] as Array<[LiveDrawer, string]>
            ).map(([dId, label]) => (
              <button
                key={dId}
                type="button"
                onClick={() => setLiveDrawer((d) => (d === dId ? 'none' : dId))}
                className={`shrink-0 px-2.5 py-1 rounded-xl text-[11px] font-bold border cursor-pointer ${
                  liveDrawer === dId ? 'bg-cyan-500/40 border-cyan-300 text-white' : 'bg-black/55 border-white/20 text-slate-200'
                }`}
              >
                {label}
              </button>
            ))}
          </div>
        )}

        {/* Active Drawer Overlay */}
        {liveDrawer !== 'none' && (
          <div className="rounded-2xl bg-slate-950/94 backdrop-blur-xl border border-white/20 p-3 max-h-60 overflow-y-auto cosmic-scroll space-y-2">
            <div className="flex items-center justify-between">
              <span className="text-xs font-black text-amber-200">
                {liveDrawer === 'framing'
                  ? 'ضبط الإطار والزووم الحر'
                  : liveDrawer === 'filters'
                  ? 'الفلترات السينمائية (18)'
                  : liveDrawer === 'lenses'
                  ? 'العدسات التفاعلية (14)'
                  : liveDrawer === 'beauty'
                  ? 'التجميل والإضاءة'
                  : liveDrawer === 'audio'
                  ? 'الصوت ولوحة المؤثرات'
                  : liveDrawer === 'advanced'
                  ? 'إعدادات البث المتقدمة'
                  : liveDrawer === 'poll'
                  ? 'إطلاق استطلاع مباشر'
                  : liveDrawer === 'gifts'
                  ? 'أرسل هدية ونجوماً للمذيع'
                  : 'إدارة الضيوف وطلبات الصعود'}
              </span>
              <button type="button" onClick={() => setLiveDrawer('none')} className="text-slate-300 hover:text-white cursor-pointer">
                <X className="w-4 h-4" />
              </button>
            </div>

            {liveDrawer === 'framing' && renderFramingPanel()}
            {liveDrawer === 'filters' && renderFiltersSelector(true)}
            {liveDrawer === 'lenses' && renderLensesSelector(true)}
            {liveDrawer === 'beauty' && renderBeautySliders()}
            {liveDrawer === 'audio' && renderAudioAndSoundboardPanel()}
            {liveDrawer === 'advanced' && renderAdvancedSettingsPanel()}

            {liveDrawer === 'poll' && (
              <div className="space-y-2 text-xs">
                <input
                  type="text"
                  value={pollQuestion}
                  onChange={(e) => setPollQuestion(e.target.value)}
                  placeholder="سؤال الاستطلاع..."
                  className="w-full rounded-xl bg-slate-900 border border-white/15 px-3 py-1.5 text-white outline-none"
                />
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-1.5">
                  <input type="text" value={pollOpt1} onChange={(e) => setPollOpt1(e.target.value)} placeholder="خيار 1" className="rounded-xl bg-slate-900 border border-white/15 px-2.5 py-1.5 text-white outline-none" />
                  <input type="text" value={pollOpt2} onChange={(e) => setPollOpt2(e.target.value)} placeholder="خيار 2" className="rounded-xl bg-slate-900 border border-white/15 px-2.5 py-1.5 text-white outline-none" />
                  <input type="text" value={pollOpt3} onChange={(e) => setPollOpt3(e.target.value)} placeholder="خيار 3 (اختياري)" className="rounded-xl bg-slate-900 border border-white/15 px-2.5 py-1.5 text-white outline-none" />
                </div>
                <button
                  type="button"
                  onClick={() => void handleLaunchPoll()}
                  className="w-full py-2 rounded-xl bg-cyan-600 hover:bg-cyan-500 text-white font-black cursor-pointer"
                >
                  نشر الاستطلاع المباشر للجميع
                </button>
              </div>
            )}

            {liveDrawer === 'gifts' && (
              <div className="grid grid-cols-3 sm:grid-cols-6 gap-2">
                {LIVE_GIFTS.map((g, idx) => (
                  <button
                    key={g.id}
                    type="button"
                    onClick={() => void handleSendGift(idx)}
                    className={`rounded-xl p-2 bg-gradient-to-br ${g.color} text-white flex flex-col items-center gap-0.5 cursor-pointer hover:scale-105 transition-transform shadow-md`}
                  >
                    <span className="text-2xl">{g.emoji}</span>
                    <span className="text-[10px] font-black">{g.label}</span>
                    <span className="text-[9px] text-amber-100">+{g.stars} ⭐</span>
                  </button>
                ))}
              </div>
            )}

            {liveDrawer === 'guests' && activeStream && (
              <div className="space-y-2.5 text-xs">
                {activeStream.activeCoHosts.length > 0 && (
                  <div className="space-y-1">
                    <p className="font-bold text-emerald-300">الضيوف المتصلون معك الآن ({activeStream.activeCoHosts.length}/2)</p>
                    {activeStream.activeCoHosts.map((c) => (
                      <div key={c.uid} className="flex items-center justify-between bg-emerald-500/10 border border-emerald-400/30 rounded-xl px-3 py-1.5">
                        <span className="font-bold text-white">
                          {c.mode === 'video' ? '🎥' : '🎤'} {c.name}
                        </span>
                        <button
                          type="button"
                          onClick={() => void removeCoHost(activeStream, c.uid)}
                          className="px-2.5 py-1 rounded-lg bg-rose-600 text-white text-[10px] font-black inline-flex items-center gap-1 cursor-pointer"
                        >
                          <UserMinus className="w-3 h-3" /> إنزال
                        </button>
                      </div>
                    ))}
                  </div>
                )}

                <div className="space-y-1">
                  <p className="font-bold text-cyan-200">طلبات الصعود ({activeStream.guestRequests.length})</p>
                  {activeStream.guestRequests.length === 0 ? (
                    <p className="text-slate-400 text-center py-2">لا توجد طلبات صعود حالياً — عند طلب أي مشاهد الصعود سيظهر هنا فوراً.</p>
                  ) : (
                    activeStream.guestRequests.map((g) => (
                      <div key={g.uid} className="flex flex-wrap items-center justify-between gap-2 bg-white/5 border border-white/10 rounded-xl px-3 py-2">
                        <span className="font-bold text-white">
                          {g.mode === 'video' ? '🎥' : '🎤'} {g.name}
                        </span>
                        <div className="flex items-center gap-1">
                          <button
                            type="button"
                            onClick={() => void handleAcceptGuest(g, 'video')}
                            className="px-2 py-1 rounded-lg bg-emerald-600 text-white text-[10px] font-black cursor-pointer"
                          >
                            قبول فيديو
                          </button>
                          <button
                            type="button"
                            onClick={() => void handleAcceptGuest(g, 'audio')}
                            className="px-2 py-1 rounded-lg bg-cyan-600 text-white text-[10px] font-black cursor-pointer"
                          >
                            قبول صوت
                          </button>
                          <button
                            type="button"
                            onClick={() => void declineGuestRequest(activeStream, g.uid)}
                            className="px-2 py-1 rounded-lg bg-rose-600/80 text-white text-[10px] font-black cursor-pointer"
                          >
                            رفض
                          </button>
                        </div>
                      </div>
                    ))
                  )}
                </div>
              </div>
            )}
          </div>
        )}

        {/* Chat Input + Quick Reactions */}
        <div className="flex items-center gap-2">
          <div className="flex-1 flex items-center gap-1.5 rounded-full bg-black/60 backdrop-blur-md border border-white/20 px-3 py-1.5">
            <input
              type="text"
              value={chatInput}
              onChange={(e) => setChatInput(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === 'Enter') void handleSendChat();
              }}
              disabled={!isHost && activeStream?.chatMode === 'closed'}
              placeholder={
                !isHost && activeStream?.chatMode === 'closed'
                  ? 'الدردشة مغلقة مؤقتاً...'
                  : 'اكتب تعليقاً مباشراً...'
              }
              className="flex-1 bg-transparent text-xs text-white placeholder-slate-300 outline-none disabled:opacity-50"
            />
            <button
              type="button"
              onClick={() => void handleSendChat()}
              className="w-7 h-7 rounded-full bg-rose-600 hover:bg-rose-500 flex items-center justify-center text-white cursor-pointer shrink-0"
            >
              <Send className="w-3.5 h-3.5" />
            </button>
          </div>

          {(isHost || activeStream?.allowHearts !== false) && (
            <div className="flex items-center gap-1 shrink-0">
              {QUICK_REACTIONS.slice(0, 4).map((em) => (
                <button
                  key={em}
                  type="button"
                  onClick={() => handleQuickReaction(em)}
                  className="w-8 h-8 rounded-full bg-black/55 hover:scale-115 active:scale-95 border border-white/15 flex items-center justify-center text-base transition-transform cursor-pointer"
                >
                  {em}
                </button>
              ))}
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
