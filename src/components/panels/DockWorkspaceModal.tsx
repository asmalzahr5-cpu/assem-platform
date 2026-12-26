import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  Phone,
  PhoneOff,
  Mic,
  MicOff,
  Video,
  VideoOff,
  UploadCloud,
  FileText,
  Film,
  Music,
  Image as ImageIcon,
  Trash2,
  Send,
  HelpCircle,
  Bell,
  Mail,
  CheckCheck,
  Radio,
  Users,
  Sparkles,
  SwitchCamera,
} from 'lucide-react';
import type {
  AppMessage,
  AppNotification,
  AppSettings,
  MediaFileItem,
  PanelId,
  RegisteredUser,
} from '../../types';
import type { WebRTCCallController } from '../../hooks/useWebRTCCall';
import { UserAvatar } from '../Artwork';

interface DockWorkspaceModalProps {
  panelId: PanelId;
  files: MediaFileItem[];
  notifications: AppNotification[];
  messages: AppMessage[];
  settings: AppSettings;
  currentUid: string;
  registeredUsers: RegisteredUser[];
  rtc: WebRTCCallController;
  onUploadFile: (file: File) => void;
  onOpenPdfPicker?: () => void;
  onOpenFile?: (file: MediaFileItem) => void;
  onDeleteFile: (id: string) => void;
  onMarkAllRead: () => void;
  onToggleNotificationRead?: (id: string) => void;
  onReplyMessage: (msgId: string, text: string) => void;
}

export const DockWorkspaceModal: React.FC<DockWorkspaceModalProps> = ({
  panelId,
  files,
  notifications,
  messages,
  settings,
  currentUid,
  registeredUsers,
  rtc,
  onUploadFile,
  onOpenPdfPicker,
  onOpenFile,
  onDeleteFile,
  onMarkAllRead,
  onToggleNotificationRead,
  onReplyMessage,
}) => {
  // Real WebRTC video/audio DOM refs
  const remoteVideoRef = useRef<HTMLVideoElement | null>(null);
  const localVideoRef = useRef<HTMLVideoElement | null>(null);
  const remoteAudioRef = useRef<HTMLAudioElement | null>(null);

  // Solo Camera / Mic local test preview when not in peer call
  const [soloPreviewOn, setSoloPreviewOn] = useState(false);
  const [soloFacingMode, setSoloFacingMode] = useState<'user' | 'environment'>('user');
  const soloVideoRef = useRef<HTMLVideoElement | null>(null);
  const soloStreamRef = useRef<MediaStream | null>(null);
  const [notifFilter, setNotifFilter] = useState<'all' | 'unread' | 'comments' | 'reactions'>('all');

  // Real Audio Analyser bars
  const [audioLevels, setAudioLevels] = useState<number[]>(
    Array.from({ length: 14 }, () => 12)
  );

  // Support Chat State
  const [supportMessages, setSupportMessages] = useState([
    {
      id: 's1',
      from: 'support',
      text: 'أهلاً بك في مركز الدعم الفني لمنصة عاصم! كيف يمكننا مساعدتك اليوم؟',
    },
  ]);
  const [supportInput, setSupportInput] = useState('');
  const [replyDrafts, setReplyDrafts] = useState<Record<string, string>>({});
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  const peers = useMemo(
    () =>
      registeredUsers
        .filter((u) => u.uid !== currentUid)
        .sort((a, b) => Number(b.isOnline) - Number(a.isOnline)),
    [registeredUsers, currentUid]
  );

  // Attach live WebRTC streams to media elements & kick off playback cleanly
  useEffect(() => {
    if (remoteVideoRef.current && rtc.remoteStream) {
      remoteVideoRef.current.srcObject = rtc.remoteStream;
      void remoteVideoRef.current.play().catch(() => {});
    }
    if (remoteAudioRef.current && rtc.remoteStream) {
      remoteAudioRef.current.srcObject = rtc.remoteStream;
      void remoteAudioRef.current.play().catch(() => {});
    }
  }, [rtc.remoteStream, panelId, rtc.callStatus]);

  useEffect(() => {
    if (localVideoRef.current && rtc.localStream) {
      localVideoRef.current.srcObject = rtc.localStream;
      void localVideoRef.current.play().catch(() => {});
    }
  }, [rtc.localStream, panelId, rtc.callStatus, rtc.camOn]);

  // Real Web Audio Analyser for active call mic/remote audio
  useEffect(() => {
    const stream = rtc.remoteStream || rtc.localStream;
    if (!stream || rtc.callStatus === 'idle') {
      setAudioLevels(Array.from({ length: 14 }, () => 10));
      return;
    }
    const audioTracks = stream.getAudioTracks();
    if (audioTracks.length === 0) return;

    let rafId = 0;
    let audioCtx: AudioContext | null = null;
    try {
      audioCtx = new AudioContext();
      const src = audioCtx.createMediaStreamSource(stream);
      const analyser = audioCtx.createAnalyser();
      analyser.fftSize = 32;
      src.connect(analyser);
      const data = new Uint8Array(analyser.frequencyBinCount);

      const sample = () => {
        analyser.getByteFrequencyData(data);
        const bars = Array.from({ length: 14 }, (_, idx) => {
          const val = data[idx % data.length] ?? 0;
          return Math.max(8, Math.min(44, 8 + Math.round((val / 255) * 36)));
        });
        setAudioLevels(bars);
        rafId = requestAnimationFrame(sample);
      };
      sample();
    } catch {
      // Fallback safely if AudioContext is restricted
    }

    return () => {
      cancelAnimationFrame(rafId);
      void audioCtx?.close().catch(() => {});
    };
  }, [rtc.localStream, rtc.remoteStream, rtc.callStatus]);

  // Solo Camera Test Preview lifecycle (with front/back camera switching)
  useEffect(() => {
    if (panelId !== 'video' || !soloPreviewOn || rtc.callStatus !== 'idle') {
      soloStreamRef.current?.getTracks().forEach((t) => t.stop());
      soloStreamRef.current = null;
      return;
    }
    let cancelled = false;
    navigator.mediaDevices
      ?.getUserMedia({
        video: { facingMode: { ideal: soloFacingMode } },
        audio: false,
      })
      .then((s) => {
        if (cancelled) {
          s.getTracks().forEach((t) => t.stop());
          return;
        }
        soloStreamRef.current?.getTracks().forEach((t) => t.stop());
        soloStreamRef.current = s;
        if (soloVideoRef.current) {
          soloVideoRef.current.srcObject = s;
          void soloVideoRef.current.play().catch(() => {});
        }
      })
      .catch(() => setSoloPreviewOn(false));

    return () => {
      cancelled = true;
      soloStreamRef.current?.getTracks().forEach((t) => t.stop());
      soloStreamRef.current = null;
    };
  }, [panelId, soloPreviewOn, soloFacingMode, rtc.callStatus]);

  const formatTimer = (sec: number) => {
    const m = String(Math.floor(sec / 60)).padStart(2, '0');
    const s = String(sec % 60).padStart(2, '0');
    return `${m}:${s}`;
  };

  const activePeerName = rtc.activeCall
    ? rtc.isCaller
      ? rtc.activeCall.calleeName
      : rtc.activeCall.callerName
    : '';
  const activePeerPhoto = rtc.activeCall
    ? rtc.isCaller
      ? rtc.activeCall.calleePhoto
      : rtc.activeCall.callerPhoto
    : undefined;

  if (panelId === 'voice') {
    const inCall = rtc.callStatus !== 'idle';
    return (
      <div className="max-w-4xl mx-auto space-y-5">
        <audio ref={remoteAudioRef} autoPlay playsInline className="hidden" />

        {/* Live Voice Call Stage */}
        <div className="cosmic-panel cosmic-panel-cyan rounded-2xl p-6 text-center space-y-5">
          <div className="flex justify-center">
            <UserAvatar
              size="lg"
              withCrown
              photoUrl={inCall ? activePeerPhoto : settings.photoUrl}
            />
          </div>
          <div>
            <h3 className="font-display font-extrabold text-xl text-white">
              {inCall ? activePeerName : 'مكالمات صوتية حقيقية (WebRTC)'}
            </h3>
            <p className="text-sm text-cyan-300 mt-1 tabular-nums">
              {rtc.callStatus === 'active'
                ? `مكالمة صوتية متصلة الآن • ${formatTimer(rtc.callSeconds)}`
                : rtc.callStatus === 'ringing'
                ? 'جاري الرنين بانتظار استجابة الطرف الآخر...'
                : rtc.callStatus === 'connecting'
                ? 'جاري تأمين قناة الاتصال الصوتي...'
                : 'اختر عضواً من القائمة أدناه لبدء مكالمة صوتية مباشرة'}
            </p>
            {rtc.mediaError && (
              <p className="text-xs text-rose-300 mt-2">{rtc.mediaError}</p>
            )}
          </div>

          {/* Real Audio Waveform Bars */}
          <div className="flex items-center justify-center gap-1.5 h-12">
            {audioLevels.map((h, i) => (
              <span
                key={i}
                className={`w-1.5 rounded-full bg-gradient-to-t from-cyan-400 to-amber-300 transition-all duration-100 ${
                  inCall && !rtc.muted ? 'opacity-100' : 'opacity-30'
                }`}
                style={{ height: `${inCall && !rtc.muted ? h : 8}px` }}
              />
            ))}
          </div>

          {inCall && (
            <div className="flex items-center justify-center gap-3">
              <button
                type="button"
                onClick={rtc.toggleMute}
                className={`btn-3d-cyan px-4 py-2.5 rounded-xl border-2 text-xs font-bold flex items-center gap-2 cursor-pointer ${
                  rtc.muted
                    ? 'bg-rose-500/25 border-rose-400 text-rose-200'
                    : 'bg-slate-900 border-cyan-400/60 text-cyan-100'
                }`}
              >
                {rtc.muted ? (
                  <MicOff className="w-4 h-4" />
                ) : (
                  <Mic className="w-4 h-4" />
                )}
                <span>{rtc.muted ? 'إلغاء الكتم' : 'كتم الصوت'}</span>
              </button>

              <button
                type="button"
                onClick={() => void rtc.hangUp()}
                className="px-6 py-2.5 rounded-xl bg-rose-600 hover:bg-rose-500 text-white font-display font-bold text-sm flex items-center gap-2 shadow-[0_0_20px_rgba(244,63,94,0.5)] cursor-pointer"
              >
                <PhoneOff className="w-4 h-4" />
                <span>إنهاء المكالمة</span>
              </button>
            </div>
          )}
        </div>

        {/* Real Registered Users Directory for Calling */}
        <div className="cosmic-panel cosmic-panel-purple rounded-2xl p-4 space-y-3">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-2">
              <Users className="w-4 h-4 text-purple-300" />
              <h4 className="font-display font-bold text-sm text-white">
                الأعضاء المتاحون للمكالمة الصوتية
              </h4>
            </div>
            <span className="text-xs text-cyan-200">
              {peers.filter((p) => p.isOnline).length} متصل الآن
            </span>
          </div>

          {peers.length === 0 ? (
            <p className="text-xs text-slate-300 text-center py-4">
              لا يوجد مستخدمون مسجلون آخرون متاحون حالياً.
            </p>
          ) : (
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
              {peers.map((peer) => {
                const blocked = peer.allowIncomingCalls === 'none';
                return (
                  <div
                    key={peer.uid}
                    className="rounded-xl bg-slate-950/75 border border-cyan-400/25 p-3 flex items-center justify-between gap-2.5"
                  >
                    <div className="flex items-center gap-2.5 min-w-0">
                      <div className="relative shrink-0">
                        <UserAvatar
                          size="sm"
                          withCrown={peer.showCrown}
                          photoUrl={peer.photoDataUrl}
                        />
                        <span
                          className={`absolute -bottom-0.5 -left-0.5 w-2.5 h-2.5 rounded-full border border-slate-950 ${
                            peer.isOnline ? 'bg-emerald-400' : 'bg-slate-500'
                          }`}
                        />
                      </div>
                      <div className="min-w-0">
                        <p className="font-display font-bold text-xs text-white truncate">
                          {peer.displayName}
                        </p>
                        <p className="text-[11px] text-slate-300 truncate">
                          {peer.isOnline ? 'متصل الآن' : 'غير متصل'}
                        </p>
                      </div>
                    </div>

                    <button
                      type="button"
                      disabled={inCall || blocked}
                      onClick={() => void rtc.startCall(peer, 'audio')}
                      className="btn-3d-cyan px-3 py-1.5 rounded-xl bg-gradient-to-r from-emerald-500 to-cyan-400 text-slate-950 font-bold text-xs flex items-center gap-1 disabled:opacity-40 cursor-pointer shrink-0"
                    >
                      <Phone className="w-3.5 h-3.5" />
                      <span>اتصال</span>
                    </button>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      </div>
    );
  }

  if (panelId === 'video') {
    const inCall = rtc.callStatus !== 'idle';
    return (
      <div className="max-w-5xl mx-auto space-y-5">
        {/* Main Live WebRTC Video Stage */}
        <div className="cosmic-panel cosmic-panel-cyan rounded-2xl overflow-hidden">
          <div className="aspect-video bg-gradient-to-br from-slate-950 via-indigo-950 to-slate-900 relative flex items-center justify-center">
            {inCall && rtc.remoteStream && rtc.remoteStream.getVideoTracks().length > 0 ? (
              <video
                ref={remoteVideoRef}
                autoPlay
                playsInline
                className="w-full h-full object-cover"
              />
            ) : !inCall && soloPreviewOn ? (
              <video
                ref={soloVideoRef}
                autoPlay
                playsInline
                muted
                className={`w-full h-full object-cover ${
                  soloFacingMode === 'user' ? 'scale-x-[-1]' : ''
                }`}
              />
            ) : (
              <div className="text-center space-y-3 p-6">
                <div className="flex justify-center">
                  <UserAvatar
                    size="lg"
                    withCrown
                    photoUrl={inCall ? activePeerPhoto : settings.photoUrl}
                  />
                </div>
                <h3 className="font-display font-extrabold text-lg text-white">
                  {inCall
                    ? rtc.callStatus === 'ringing'
                      ? `جاري الاتصال بالفيديو مع ${activePeerName}...`
                      : `مكالمة فيديو مع ${activePeerName}`
                    : 'استوديو مكالمات الفيديو المباشرة (WebRTC)'}
                </h3>
                <p className="text-xs text-sky-200/80 max-w-md mx-auto">
                  {inCall
                    ? 'في انتظار تشغيل فيديو الطرف الآخر، أو تحقق من أذونات الكاميرا.'
                    : 'اختر عضواً من القائمة أدناه لبدء مكالمة فيديو مشفرة ومباشرة، أو جرب الكاميرا الأمامية والخلفية أولاً.'}
                </p>
                {rtc.mediaError && (
                  <p className="text-xs text-rose-300">{rtc.mediaError}</p>
                )}
              </div>
            )}

            {/* Local Picture-in-Picture Stream */}
            {inCall && rtc.camOn && rtc.localStream && (
              <div className="absolute bottom-3 left-3 w-32 sm:w-44 aspect-video rounded-xl overflow-hidden border-2 border-cyan-400/80 shadow-[0_0_24px_rgba(34,211,238,0.45)] bg-slate-950">
                <video
                  ref={localVideoRef}
                  autoPlay
                  playsInline
                  muted
                  className={`w-full h-full object-cover ${
                    rtc.facingMode === 'user' ? 'scale-x-[-1]' : ''
                  }`}
                />
                <span className="absolute bottom-1 right-1.5 px-1.5 py-0.5 rounded bg-black/70 text-[9px] font-bold text-cyan-200">
                  {rtc.facingMode === 'user' ? 'أمامية' : 'خلفية'}
                </span>
              </div>
            )}

            {inCall && (
              <div className="absolute top-3 right-3 px-3 py-1 rounded-lg bg-black/70 border border-cyan-400/50 text-xs text-cyan-200 flex items-center gap-2 tabular-nums">
                <Radio className="w-3.5 h-3.5 text-emerald-400 animate-pulse" />
                <span>
                  {rtc.callStatus === 'active'
                    ? `مباشر • ${formatTimer(rtc.callSeconds)}`
                    : rtc.callStatus === 'ringing'
                    ? 'جاري الرنين...'
                    : 'جاري الربط...'}
                </span>
              </div>
            )}
          </div>

          <div className="flex flex-wrap items-center justify-center gap-2.5 sm:gap-3 p-4 border-t border-white/10 bg-slate-950/80">
            {inCall ? (
              <>
                <button
                  type="button"
                  onClick={rtc.toggleCamera}
                  className="btn-3d-cyan px-3.5 py-2 rounded-xl bg-slate-900 border-2 border-cyan-400/55 text-cyan-100 text-xs font-bold flex items-center gap-2 cursor-pointer"
                >
                  {rtc.camOn ? (
                    <Video className="w-4 h-4" />
                  ) : (
                    <VideoOff className="w-4 h-4 text-rose-300" />
                  )}
                  <span>{rtc.camOn ? 'إيقاف الكاميرا' : 'تشغيل الكاميرا'}</span>
                </button>

                <button
                  type="button"
                  disabled={rtc.switchingCamera}
                  onClick={() => void rtc.switchCamera()}
                  title="التبديل المباشر بين الكاميرا الأمامية والخلفية"
                  className="btn-3d-gold px-3.5 py-2 rounded-xl bg-slate-900 border-2 border-amber-400/65 text-amber-100 text-xs font-bold flex items-center gap-2 cursor-pointer disabled:opacity-50"
                >
                  <SwitchCamera className="w-4 h-4 text-amber-300" />
                  <span>
                    {rtc.switchingCamera
                      ? 'جاري التبديل...'
                      : rtc.facingMode === 'user'
                      ? 'تبديل للخلفية'
                      : 'تبديل للأمامية'}
                  </span>
                </button>

                <button
                  type="button"
                  onClick={rtc.toggleMute}
                  className="btn-3d-purple px-3.5 py-2 rounded-xl bg-slate-900 border-2 border-purple-400/55 text-purple-100 text-xs font-bold flex items-center gap-2 cursor-pointer"
                >
                  {rtc.muted ? (
                    <MicOff className="w-4 h-4 text-rose-300" />
                  ) : (
                    <Mic className="w-4 h-4" />
                  )}
                  <span>{rtc.muted ? 'الميكروفون مكتوم' : 'الميكروفون نشط'}</span>
                </button>

                <button
                  type="button"
                  onClick={() => void rtc.hangUp()}
                  className="px-5 py-2 rounded-xl bg-rose-600 hover:bg-rose-500 text-white font-display font-bold text-xs sm:text-sm flex items-center gap-2 cursor-pointer"
                >
                  <PhoneOff className="w-4 h-4" />
                  <span>إنهاء المكالمة</span>
                </button>
              </>
            ) : (
              <div className="flex flex-wrap items-center justify-center gap-2.5">
                <button
                  type="button"
                  onClick={() => setSoloPreviewOn((v) => !v)}
                  className="btn-3d-cyan px-5 py-2 rounded-xl bg-gradient-to-r from-cyan-500 to-sky-400 text-slate-950 font-display font-bold text-xs sm:text-sm flex items-center gap-2 cursor-pointer"
                >
                  <Sparkles className="w-4 h-4" />
                  <span>
                    {soloPreviewOn ? 'إيقاف معاينة الكاميرا' : 'معاينة الكاميرا قبل الاتصال'}
                  </span>
                </button>
                {soloPreviewOn && (
                  <button
                    type="button"
                    onClick={() =>
                      setSoloFacingMode((m) => (m === 'user' ? 'environment' : 'user'))
                    }
                    className="btn-3d-gold px-4 py-2 rounded-xl bg-slate-900 border-2 border-amber-400/65 text-amber-100 font-bold text-xs flex items-center gap-2 cursor-pointer"
                  >
                    <SwitchCamera className="w-4 h-4 text-amber-300" />
                    <span>
                      {soloFacingMode === 'user'
                        ? 'تجربة الكاميرا الخلفية'
                        : 'تجربة الكاميرا الأمامية'}
                    </span>
                  </button>
                )}
              </div>
            )}
          </div>
        </div>

        {/* Registered Users Directory for Video Call */}
        <div className="cosmic-panel cosmic-panel-purple rounded-2xl p-4 space-y-3">
          <div className="flex items-center justify-between">
            <h4 className="font-display font-bold text-sm text-white">
              بدء مكالمة فيديو حقيقية مع عضو مسجل
            </h4>
            <span className="text-xs text-cyan-200">
              جودة الفيديو الحالية:{' '}
              {settings.videoQuality === 'high'
                ? '1080p فائقة'
                : settings.videoQuality === 'medium'
                ? '720p متوسطة'
                : '360p اقتصادية'}
            </span>
          </div>

          {peers.length === 0 ? (
            <p className="text-xs text-slate-300 text-center py-4">
              لا يوجد مستخدمون مسجلون آخرون متاحون حالياً.
            </p>
          ) : (
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
              {peers.map((peer) => {
                const blocked = peer.allowIncomingCalls === 'none';
                return (
                  <div
                    key={peer.uid}
                    className="rounded-xl bg-slate-950/75 border border-cyan-400/25 p-3 flex items-center justify-between gap-2.5"
                  >
                    <div className="flex items-center gap-2.5 min-w-0">
                      <div className="relative shrink-0">
                        <UserAvatar
                          size="sm"
                          withCrown={peer.showCrown}
                          photoUrl={peer.photoDataUrl}
                        />
                        <span
                          className={`absolute -bottom-0.5 -left-0.5 w-2.5 h-2.5 rounded-full border border-slate-950 ${
                            peer.isOnline ? 'bg-emerald-400' : 'bg-slate-500'
                          }`}
                        />
                      </div>
                      <div className="min-w-0">
                        <p className="font-display font-bold text-xs text-white truncate">
                          {peer.displayName}
                        </p>
                        <p className="text-[11px] text-slate-300 truncate">
                          {peer.isOnline ? 'متصل الآن' : 'غير متصل'}
                        </p>
                      </div>
                    </div>

                    <button
                      type="button"
                      disabled={inCall || blocked}
                      onClick={() => void rtc.startCall(peer, 'video')}
                      className="btn-3d-purple px-3 py-1.5 rounded-xl bg-gradient-to-r from-purple-600 to-fuchsia-500 text-white font-bold text-xs flex items-center gap-1 disabled:opacity-40 cursor-pointer shrink-0"
                    >
                      <Video className="w-3.5 h-3.5" />
                      <span>فيديو</span>
                    </button>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      </div>
    );
  }

  if (panelId === 'files') {
    return (
      <div className="max-w-4xl mx-auto space-y-5">
        <input
          ref={fileInputRef}
          type="file"
          accept="*/*,application/pdf,.pdf,.doc,.docx,.epub,.txt,.rtf,.odt,.xlsx,.xls,.pptx,.ppt,.csv,.md,.json,image/*,video/*,audio/*"
          onChange={(e) => {
            const f = e.target.files?.[0];
            if (f) onUploadFile(f);
            e.target.value = '';
          }}
          className="hidden"
        />

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <div
            onClick={() =>
              onOpenPdfPicker ? onOpenPdfPicker() : fileInputRef.current?.click()
            }
            className="cosmic-panel cosmic-panel-gold rounded-2xl border-2 border-dashed border-amber-400/70 hover:border-amber-300 p-6 text-center space-y-2.5 cursor-pointer transition-colors"
          >
            <div className="w-12 h-12 mx-auto rounded-2xl bg-amber-500/20 border border-amber-400/60 flex items-center justify-center">
              <FileText className="w-6 h-6 text-amber-300" />
            </div>
            <h3 className="font-display font-bold text-base text-white">
              رفع وتصفح مستندات PDF والروايات
            </h3>
            <p className="text-xs text-amber-100/80">
              اختر ملف PDF من الذاكرة الداخلية أو بطاقة الذاكرة الخارجية لقراءته وتصفحه
            </p>
          </div>

          <div
            onClick={() => fileInputRef.current?.click()}
            className="cosmic-panel cosmic-panel-cyan rounded-2xl border-2 border-dashed border-cyan-400/60 hover:border-amber-300/85 p-6 text-center space-y-2.5 cursor-pointer transition-colors"
          >
            <div className="w-12 h-12 mx-auto rounded-2xl bg-cyan-500/20 border border-cyan-400/50 flex items-center justify-center">
              <UploadCloud className="w-6 h-6 text-cyan-300" />
            </div>
            <h3 className="font-display font-bold text-base text-white">
              رفع كافة أنواع المستندات والوسائط
            </h3>
            <p className="text-xs text-sky-200/80">
              يدعم ملفات Word (.docx/.doc)، النصوص، Excel، عروض تقديمية، صور، فيديو، وصوتيات من أي تخزين
            </p>
          </div>
        </div>

        {files.length === 0 ? (
          <div className="rounded-2xl bg-slate-950/65 border border-white/10 p-8 text-center">
            <p className="text-sm font-bold text-slate-200">
              لا توجد ملفات مرفوعة حالياً
            </p>
            <p className="text-xs text-slate-400 mt-1">
              استخدم البطاقات أعلاه لرفع ملفات PDF أو الوسائط من جهازك.
            </p>
          </div>
        ) : (
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            {files.map((file) => {
              const Icon =
                file.type === 'audio'
                  ? Music
                  : file.type === 'image'
                  ? ImageIcon
                  : file.type === 'video'
                  ? Film
                  : FileText;
              return (
                <div
                  key={file.id}
                  onClick={() => onOpenFile?.(file)}
                  className="rounded-xl bg-slate-950/75 border border-cyan-400/25 hover:border-amber-300/60 p-4 flex items-start justify-between gap-3 cursor-pointer transition-colors"
                >
                  <div className="flex items-start gap-3 min-w-0">
                    <div className="w-10 h-10 rounded-xl bg-cyan-500/15 border border-cyan-400/35 flex items-center justify-center shrink-0">
                      <Icon className="w-5 h-5 text-cyan-300" />
                    </div>
                    <div className="min-w-0">
                      <p className="font-display font-bold text-sm text-white truncate">
                        {file.name}
                      </p>
                      <p className="text-[11px] text-slate-400">
                        {file.sizeLabel} • {file.uploadedAt}
                      </p>
                      {file.previewText && (
                        <p className="text-xs text-slate-300 mt-1 line-clamp-2">
                          {file.previewText}
                        </p>
                      )}
                    </div>
                  </div>
                  <div
                    onClick={(e) => e.stopPropagation()}
                    className="flex items-center gap-1.5 shrink-0"
                  >
                    {onOpenFile && (
                      <button
                        type="button"
                        onClick={() => onOpenFile(file)}
                        className="px-3 py-1.5 rounded-lg bg-cyan-500/25 hover:bg-cyan-500/40 border border-cyan-400/50 text-cyan-100 text-xs font-bold cursor-pointer"
                      >
                        فتح / قراءة
                      </button>
                    )}
                    <button
                      type="button"
                      onClick={() => onDeleteFile(file.id)}
                      aria-label="حذف الملف"
                      className="p-2 rounded-lg hover:bg-rose-500/20 text-slate-400 hover:text-rose-300 cursor-pointer"
                    >
                      <Trash2 className="w-4 h-4" />
                    </button>
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </div>
    );
  }

  if (panelId === 'notifications') {
    const unreadCount = notifications.filter((n) => !n.read).length;
    const filteredNotifs = notifications.filter((n) => {
      if (notifFilter === 'unread') return !n.read;
      if (notifFilter === 'comments') {
        return n.type === 'comment' || n.type === 'reply' || n.type === 'comment_like';
      }
      if (notifFilter === 'reactions') {
        return n.type === 'like' || n.type === 'reaction' || n.type === 'share';
      }
      return true;
    });
    const getNotifBadge = (type?: AppNotification['type']) => {
      switch (type) {
        case 'comment':
          return { label: 'تعليق', cls: 'bg-sky-500/20 border-sky-400/45 text-sky-200' };
        case 'reply':
          return { label: 'رد', cls: 'bg-cyan-500/20 border-cyan-400/45 text-cyan-200' };
        case 'comment_like':
          return { label: 'إعجاب بتعليق', cls: 'bg-rose-500/20 border-rose-400/45 text-rose-200' };
        case 'like':
          return { label: 'إعجاب', cls: 'bg-rose-500/20 border-rose-400/45 text-rose-200' };
        case 'reaction':
          return { label: 'تفاعل', cls: 'bg-amber-500/20 border-amber-400/45 text-amber-200' };
        case 'share':
          return { label: 'مشاركة', cls: 'bg-emerald-500/20 border-emerald-400/45 text-emerald-200' };
        default:
          return null;
      }
    };

    return (
      <div className="max-w-2xl mx-auto space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-2 rounded-2xl bg-slate-950/75 border border-amber-400/30 p-4">
          <div className="flex items-center gap-2.5 text-amber-200">
            <Bell className="w-5 h-5" />
            <div>
              <h3 className="font-display font-bold text-base">
                الإشعارات المباشرة ({notifications.length})
              </h3>
              <p className="text-[11px] text-slate-300">
                {unreadCount > 0
                  ? `لديك ${unreadCount} إشعار غير مقروء — تصل التفاعلات والتعليقات فوراً`
                  : 'تمت قراءة جميع الإشعارات'}
              </p>
            </div>
          </div>
          {unreadCount > 0 && (
            <button
              type="button"
              onClick={onMarkAllRead}
              className="btn-3d-cyan flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-cyan-500/20 border border-cyan-400/50 text-xs text-cyan-100 font-bold cursor-pointer"
            >
              <CheckCheck className="w-3.5 h-3.5" />
              <span>تحديد الكل كمقروء</span>
            </button>
          )}
        </div>

        {/* Filter Tabs */}
        <div className="flex items-center gap-1.5 overflow-x-auto pb-0.5">
          {(
            [
              ['all', `الكل (${notifications.length})`],
              ['unread', `غير مقروء (${unreadCount})`],
              ['comments', 'التعليقات والردود'],
              ['reactions', 'الإعجابات والتفاعلات'],
            ] as const
          ).map(([id, label]) => (
            <button
              key={id}
              type="button"
              onClick={() => setNotifFilter(id)}
              className={`px-3 py-1.5 rounded-xl text-xs font-bold whitespace-nowrap cursor-pointer border transition-colors ${
                notifFilter === id
                  ? 'bg-amber-500/20 border-amber-400/60 text-amber-100'
                  : 'bg-slate-950/60 border-white/10 text-slate-300 hover:text-white'
              }`}
            >
              {label}
            </button>
          ))}
        </div>

        <div className="space-y-2.5">
          {filteredNotifs.length === 0 ? (
            <div className="rounded-2xl bg-slate-950/65 border border-white/10 p-8 text-center">
              <p className="text-sm font-bold text-slate-200">لا توجد إشعارات في هذا التصنيف</p>
            </div>
          ) : (
            filteredNotifs.map((n) => {
              const badge = getNotifBadge(n.type);
              return (
                <button
                  key={n.id}
                  type="button"
                  onClick={() => onToggleNotificationRead?.(n.id)}
                  className={`w-full text-right rounded-xl border p-4 transition-colors cursor-pointer ${
                    n.read
                      ? 'bg-slate-950/60 border-white/10 opacity-80 hover:opacity-100'
                      : 'bg-slate-950/90 border-amber-400/60 shadow-[0_0_14px_rgba(251,191,36,0.18)]'
                  }`}
                >
                  <div className="flex items-start justify-between gap-2.5">
                    <div className="flex items-start gap-2.5 min-w-0">
                      {n.senderPhoto || n.senderName ? (
                        <UserAvatar size="sm" photoUrl={n.senderPhoto} />
                      ) : null}
                      <div className="min-w-0 space-y-1">
                        <div className="flex items-center gap-2 flex-wrap">
                          {!n.read && (
                            <span className="w-2 h-2 rounded-full bg-amber-400 shrink-0" />
                          )}
                          <h4 className="font-display font-bold text-sm text-white">
                            {n.title}
                          </h4>
                          {badge && (
                            <span className={`px-2 py-0.5 rounded-full text-[10px] font-bold border ${badge.cls}`}>
                              {badge.label}
                            </span>
                          )}
                        </div>
                        <p className="text-xs text-slate-300 leading-relaxed">{n.detail}</p>
                      </div>
                    </div>
                    <span className="text-[11px] text-slate-400 shrink-0">{n.time}</span>
                  </div>
                </button>
              );
            })
          )}
        </div>
      </div>
    );
  }

  if (panelId === 'messages') {
    return (
      <div className="max-w-2xl mx-auto space-y-4">
        <div className="flex items-center gap-2 text-cyan-200">
          <Mail className="w-5 h-5" />
          <h3 className="font-display font-bold text-base">الرسائل الواردة</h3>
        </div>
        <div className="space-y-3">
          {messages.map((m) => (
            <div
              key={m.id}
              className="rounded-xl bg-slate-950/80 border border-cyan-400/30 p-4 space-y-2.5"
            >
              <div className="flex items-center justify-between">
                <span className="font-display font-bold text-sm text-white">
                  {m.sender}
                </span>
                <span className="text-xs text-slate-400">{m.time}</span>
              </div>
              <p className="text-xs sm:text-sm text-slate-200">{m.preview}</p>
              <form
                onSubmit={(e) => {
                  e.preventDefault();
                  const val = (replyDrafts[m.id] ?? '').trim();
                  if (!val) return;
                  onReplyMessage(m.id, val);
                  setReplyDrafts((p) => ({ ...p, [m.id]: '' }));
                }}
                className="flex gap-2 pt-1"
              >
                <input
                  type="text"
                  value={replyDrafts[m.id] ?? ''}
                  onChange={(e) =>
                    setReplyDrafts((p) => ({ ...p, [m.id]: e.target.value }))
                  }
                  placeholder="اكتب رداً سريعاً..."
                  className="flex-1 bg-slate-900 border border-white/15 rounded-xl px-3 py-1.5 text-xs text-white outline-none focus:border-cyan-400"
                />
                <button
                  type="submit"
                  className="px-3.5 py-1.5 rounded-xl bg-cyan-500/25 border border-cyan-400/50 text-xs text-cyan-100 font-bold cursor-pointer"
                >
                  رد
                </button>
              </form>
            </div>
          ))}
        </div>
      </div>
    );
  }

  // HELP & SUPPORT WORKSPACE
  const handleSendSupport = (e: React.FormEvent) => {
    e.preventDefault();
    const q = supportInput.trim();
    if (!q) return;
    setSupportMessages((prev) => [
      ...prev,
      { id: `u-${Date.now()}`, from: 'user', text: q },
      {
        id: `s-${Date.now() + 1}`,
        from: 'support',
        text: 'تم استلام رسالتك في الدعم الفني! يمكنك استخدام زر الدردشة في الشريط العلوي للتواصل المباشر والمكالمات الصوتية والمرئية مع أعضاء المنصة.',
      },
    ]);
    setSupportInput('');
  };

  return (
    <div className="max-w-3xl mx-auto space-y-5">
      <div className="cosmic-panel cosmic-panel-cyan rounded-2xl p-5 space-y-3">
        <div className="flex items-center gap-2 text-cyan-200">
          <HelpCircle className="w-5 h-5" />
          <h3 className="font-display font-bold text-base">
            دليل المنصة والدعم الفني المباشر
          </h3>
        </div>
        <ul className="text-xs sm:text-sm text-slate-200 space-y-2 list-disc list-inside">
          <li>انقر نقرتين على أي قائمة أو اضغط أيقونة التكبير لتطير ببطء وتملأ الشاشة.</li>
          <li>استخدم زر الدردشة في الشريط العلوي لفتح المحادثات الدائمة والمكالمات المباشرة.</li>
          <li>استخدم الزر الصغير في الزاوية (أو مفتاح Esc) لإعادة أي قائمة لمكانها.</li>
        </ul>
      </div>

      <div className="cosmic-panel cosmic-panel-purple rounded-2xl p-4 space-y-3">
        <div className="space-y-2.5 max-h-60 overflow-y-auto cosmic-scroll p-1">
          {supportMessages.map((msg) => (
            <div
              key={msg.id}
              className={`p-3 rounded-xl text-xs sm:text-sm max-w-[85%] ${
                msg.from === 'user'
                  ? 'mr-auto bg-cyan-500/20 border border-cyan-400/40 text-cyan-50'
                  : 'ml-auto bg-slate-900 border border-white/10 text-slate-200'
              }`}
            >
              {msg.text}
            </div>
          ))}
        </div>
        <form onSubmit={handleSendSupport} className="flex gap-2">
          <input
            type="text"
            value={supportInput}
            onChange={(e) => setSupportInput(e.target.value)}
            placeholder="اكتب استفسارك للدعم الفني..."
            className="flex-1 bg-slate-900 border border-white/15 rounded-xl px-3.5 py-2 text-xs text-white outline-none focus:border-cyan-400"
          />
          <button
            type="submit"
            className="btn-3d-cyan px-4 py-2 rounded-xl bg-gradient-to-r from-cyan-500 to-sky-400 text-slate-950 font-bold text-xs flex items-center gap-1.5 cursor-pointer"
          >
            <Send className="w-3.5 h-3.5" />
            <span>إرسال</span>
          </button>
        </form>
      </div>
    </div>
  );
};
