import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  Camera,
  Check,
  Download,
  Film,
  FolderPlus,
  Image as ImageIcon,
  MessageCircle,
  Pause,
  Play,
  RotateCcw,
  Share2,
  Sparkles,
  UserCheck,
  Video,
  Wand2,
} from 'lucide-react';
import type { RegisteredUser } from '../../types';
import { UserAvatar } from '../Artwork';
import {
  CREATIVE_STYLES,
  CreativeAspectRatio,
  CreativeVisualStyle,
  exportSceneCanvasToVideo,
  generateCreativeImageFile,
  getDimensionsForRatio,
  renderCreativeSceneFrame,
  VIDEO_MOTION_PRESETS,
  VideoMotionPreset,
} from '../../utils/creativeGenerator';

interface CreativeStudioPanelProps {
  variant?: 'cosmic' | 'whatsapp' | 'facebook';
  registeredUsers: RegisteredUser[];
  currentUid: string;
  selectedPeerId: string | null;
  onAttachToPost: (file: File, caption: string) => void | Promise<void>;
  onAttachToChat: (file: File, caption: string, peerId?: string) => void;
  onSaveToVault?: (file: File) => void | Promise<void>;
  onToast: (msg: string) => void;
}

const IMAGE_PROMPT_PRESETS = [
  'قلعة كونية مضيئة تطفو بين المجرات والنجوم الذهبية',
  'مدينة سايبر بانك 2050 بأضواء نيون زرقاء وأبراج زجاجية',
  'مكتبة روايات أسطورية تفتح صفحاتها وسط غابة متوهجة',
  'بحر هادئ يعكس ضوء القمر الفضي وجبال الصحراء الذهبية',
];

const VIDEO_PROMPT_PRESETS = [
  'تحليق سينمائي فوق مجرة متلألئة وكوكب محاط بحلقات مضيئة',
  'غروب ناري ذهبي فوق جبال شامخة وأمواج محيط متلألئة',
  'مدينة مستقبلية ليلاً تتراقص فيها أضواء النيون الساحرة',
  'كتاب خيال مفتوح تتصاعد منه شرارات ضوئية بين النجوم',
];

function formatClock(sec: number): string {
  const s = Math.max(0, Math.floor(sec));
  const m = Math.floor(s / 60);
  const r = s % 60;
  return `${String(m).padStart(2, '0')}:${String(r).padStart(2, '0')}`;
}

export const CreativeStudioPanel: React.FC<CreativeStudioPanelProps> = ({
  variant = 'cosmic',
  registeredUsers,
  currentUid,
  selectedPeerId,
  onAttachToPost,
  onAttachToChat,
  onSaveToVault,
  onToast,
}) => {
  const [activeTool, setActiveTool] = useState<'image' | 'video'>('image');

  // Image Generator State
  const [imgPrompt, setImgPrompt] = useState(IMAGE_PROMPT_PRESETS[0]);
  const [imgStyle, setImgStyle] = useState<CreativeVisualStyle>('cosmic-fantasy');
  const [imgRatio, setImgRatio] = useState<CreativeAspectRatio>('1:1');
  const [generatingImg, setGeneratingImg] = useState(false);
  const [generatedImg, setGeneratedImg] = useState<{
    dataUrl: string;
    file: File;
    prompt: string;
  } | null>(null);

  // Video Studio State
  const [vidPrompt, setVidPrompt] = useState(VIDEO_PROMPT_PRESETS[0]);
  const [vidStyle, setVidStyle] = useState<CreativeVisualStyle>('cosmic-fantasy');
  const [vidMotion, setVidMotion] = useState<VideoMotionPreset>('cinematic-zoom');
  const [vidDuration, setVidDuration] = useState<number>(5);
  const [vidRatio, setVidRatio] = useState<CreativeAspectRatio>('16:9');
  const [showOverlayCaption, setShowOverlayCaption] = useState<boolean>(true);
  const [isPlaying, setIsPlaying] = useState<boolean>(true);
  const [progress, setProgress] = useState<number>(0); // 0..1
  const [exportingVideo, setExportingVideo] = useState<boolean>(false);
  const [exportProgress, setExportProgress] = useState<number>(0);
  const [exportedClip, setExportedClip] = useState<{
    file: File;
    previewUrl: string;
    sizeKB: number;
    prompt: string;
  } | null>(null);

  // Inline Peer Picker for "Attach to Private Chat"
  const [chatTargetPicker, setChatTargetPicker] = useState<{
    file: File;
    caption: string;
    chosenPeerId: string;
  } | null>(null);

  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const rafRef = useRef<number>(0);
  const progressRef = useRef<number>(0);
  progressRef.current = progress;

  const isWA = variant === 'whatsapp';
  const isFB = variant === 'facebook';

  const cardSurface = isWA
    ? 'bg-[#202c33] border-[#2a3942]'
    : isFB
    ? 'bg-[#242526] border-[#3e4042]'
    : 'bg-slate-950/90 border-cyan-400/35 shadow-[0_0_28px_rgba(34,211,238,0.12)]';

  const innerSurface = isWA
    ? 'bg-[#111b21] border-[#2a3942]'
    : isFB
    ? 'bg-[#18191a] border-[#3e4042]'
    : 'bg-slate-900/90 border-white/15';

  const primaryBtn = isWA
    ? 'bg-[#00a884] hover:bg-[#029676] text-[#111b21]'
    : isFB
    ? 'bg-[#1877f2] hover:bg-[#166fe5] text-white'
    : 'bg-gradient-to-r from-cyan-500 via-sky-400 to-amber-300 hover:brightness-105 text-slate-950';

  const otherUsers = useMemo(
    () =>
      registeredUsers
        .filter((u) => u.uid !== currentUid && u.discoverable !== false)
        .sort((a, b) => Number(b.isOnline) - Number(a.isOnline)),
    [registeredUsers, currentUid]
  );

  // Clean up exported video object URL
  useEffect(() => {
    return () => {
      if (exportedClip?.previewUrl) {
        URL.revokeObjectURL(exportedClip.previewUrl);
      }
    };
  }, [exportedClip]);

  // Initial artwork generation on mount so the user sees an instant visual studio
  useEffect(() => {
    let active = true;
    void generateCreativeImageFile({
      prompt: IMAGE_PROMPT_PRESETS[0],
      style: 'cosmic-fantasy',
      ratio: '1:1',
    }).then((res) => {
      if (active) {
        setGeneratedImg({
          dataUrl: res.dataUrl,
          file: res.file,
          prompt: IMAGE_PROMPT_PRESETS[0],
        });
      }
    });
    return () => {
      active = false;
    };
  }, []);

  // Real-time Animated Video Scene Canvas Preview Loop
  useEffect(() => {
    if (activeTool !== 'video') return;
    const canvas = canvasRef.current;
    if (!canvas) return;
    const dims = getDimensionsForRatio(vidRatio, 560);
    canvas.width = dims.width;
    canvas.height = dims.height;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    renderCreativeSceneFrame(ctx, dims.width, dims.height, {
      prompt: vidPrompt || 'مشهد إبداعي متحرك',
      style: vidStyle,
      motion: vidMotion,
      progress: progressRef.current,
      showCaptionOverlay: showOverlayCaption,
    });

    if (!isPlaying) return;

    let lastTime = performance.now();
    const totalMs = Math.max(2000, vidDuration * 1000);

    const loop = (now: number) => {
      const dt = now - lastTime;
      lastTime = now;
      let next = progressRef.current + dt / totalMs;
      if (next >= 1) next = 0;
      progressRef.current = next;
      setProgress(next);

      renderCreativeSceneFrame(ctx, dims.width, dims.height, {
        prompt: vidPrompt || 'مشهد إبداعي متحرك',
        style: vidStyle,
        motion: vidMotion,
        progress: next,
        showCaptionOverlay: showOverlayCaption,
      });

      rafRef.current = requestAnimationFrame(loop);
    };

    rafRef.current = requestAnimationFrame(loop);
    return () => cancelAnimationFrame(rafRef.current);
  }, [
    activeTool,
    isPlaying,
    vidPrompt,
    vidStyle,
    vidMotion,
    vidDuration,
    vidRatio,
    showOverlayCaption,
  ]);

  // Re-draw immediately when scrubbing while paused
  useEffect(() => {
    if (activeTool !== 'video' || isPlaying) return;
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;
    renderCreativeSceneFrame(ctx, canvas.width, canvas.height, {
      prompt: vidPrompt || 'مشهد إبداعي متحرك',
      style: vidStyle,
      motion: vidMotion,
      progress,
      showCaptionOverlay: showOverlayCaption,
    });
  }, [
    activeTool,
    isPlaying,
    progress,
    vidPrompt,
    vidStyle,
    vidMotion,
    showOverlayCaption,
  ]);

  const handleGenerateImage = async (e?: React.FormEvent) => {
    e?.preventDefault();
    const clean = imgPrompt.trim() || IMAGE_PROMPT_PRESETS[0];
    setGeneratingImg(true);
    try {
      const res = await generateCreativeImageFile({
        prompt: clean,
        style: imgStyle,
        ratio: imgRatio,
      });
      setGeneratedImg({
        dataUrl: res.dataUrl,
        file: res.file,
        prompt: clean,
      });
      onToast('تم توليد الصورة الإبداعية بنجاح');
    } catch {
      onToast('تعذر توليد الصورة');
    } finally {
      setGeneratingImg(false);
    }
  };

  const triggerDownload = (url: string, filename: string) => {
    const a = document.createElement('a');
    a.href = url;
    a.download = filename;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
  };

  const handleExportSnapshot = async () => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const dataUrl = canvas.toDataURL('image/png');
    triggerDownload(dataUrl, `assem-frame-${Date.now()}.png`);
    onToast('تم تصدير لقطة المشهد كصورة PNG');
  };

  const handleExportVideo = async () => {
    if (exportingVideo) return;
    setExportingVideo(true);
    setExportProgress(0);
    try {
      const res = await exportSceneCanvasToVideo({
        prompt: vidPrompt.trim() || VIDEO_PROMPT_PRESETS[0],
        style: vidStyle,
        motion: vidMotion,
        durationSec: vidDuration,
        ratio: vidRatio,
        showCaptionOverlay: showOverlayCaption,
        onProgress: setExportProgress,
      });
      setExportedClip((prev) => {
        if (prev?.previewUrl) URL.revokeObjectURL(prev.previewUrl);
        return {
          ...res,
          prompt: vidPrompt.trim() || VIDEO_PROMPT_PRESETS[0],
        };
      });
      onToast('تم تصدير مشهد الفيديو بنجاح!');
    } catch (err) {
      onToast(err instanceof Error ? err.message : 'تعذر تصدير مشهد الفيديو');
    } finally {
      setExportingVideo(false);
    }
  };

  const openChatAttachFlow = (file: File, caption: string) => {
    if (otherUsers.length === 0) {
      onAttachToChat(file, caption);
      return;
    }
    const defaultPeer =
      selectedPeerId && otherUsers.some((u) => u.uid === selectedPeerId)
        ? selectedPeerId
        : otherUsers[0].uid;
    setChatTargetPicker({ file, caption, chosenPeerId: defaultPeer });
  };

  return (
    <div dir="rtl" className="max-w-5xl mx-auto space-y-5">
      {/* Studio Header & Mode Switcher */}
      <div className={`rounded-2xl border p-4 sm:p-5 space-y-4 ${cardSurface}`}>
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-3">
            <div className="w-11 h-11 rounded-2xl bg-gradient-to-br from-fuchsia-500 via-purple-500 to-cyan-400 flex items-center justify-center shadow-[0_0_20px_rgba(168,85,247,0.45)] shrink-0">
              <Wand2 className="w-6 h-6 text-white" />
            </div>
            <div>
              <h2 className="font-display font-black text-base sm:text-lg text-white">
                قسم الأدوات الإبداعية
              </h2>
              <p className="text-xs text-slate-300">
                حوّل أفكارك إلى صور فنية أو مشاهد فيديو متحركة وأرفقها مباشرة بالمنشورات والمحادثات
              </p>
            </div>
          </div>

          <div className={`inline-flex rounded-xl border p-1 gap-1 ${innerSurface}`}>
            <button
              type="button"
              onClick={() => setActiveTool('image')}
              className={`px-3.5 py-2 rounded-lg text-xs font-extrabold flex items-center gap-1.5 transition-colors cursor-pointer ${
                activeTool === 'image'
                  ? primaryBtn
                  : 'text-slate-300 hover:text-white'
              }`}
            >
              <ImageIcon className="w-4 h-4" />
              <span>إنشاء الصور حسب الوصف</span>
            </button>
            <button
              type="button"
              onClick={() => setActiveTool('video')}
              className={`px-3.5 py-2 rounded-lg text-xs font-extrabold flex items-center gap-1.5 transition-colors cursor-pointer ${
                activeTool === 'video'
                  ? primaryBtn
                  : 'text-slate-300 hover:text-white'
              }`}
            >
              <Film className="w-4 h-4" />
              <span>تحويل النص إلى فيديو</span>
            </button>
          </div>
        </div>
      </div>

      {/* Inline Target Peer Selector Modal for Attaching to Private Chat */}
      {chatTargetPicker && (
        <div className={`rounded-2xl border-2 border-cyan-400/70 p-4 space-y-3 ${cardSurface}`}>
          <div className="flex items-center justify-between gap-2">
            <h4 className="font-display font-bold text-sm text-cyan-200 flex items-center gap-2">
              <MessageCircle className="w-4 h-4" />
              <span>اختر العضو لإرسال الإبداع في المراسلة الخاصة</span>
            </h4>
            <button
              type="button"
              onClick={() => setChatTargetPicker(null)}
              className="text-xs text-slate-400 hover:text-white cursor-pointer"
            >
              إلغاء
            </button>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2 max-h-44 overflow-y-auto cosmic-scroll">
            {otherUsers.map((peer) => {
              const active = chatTargetPicker.chosenPeerId === peer.uid;
              return (
                <button
                  key={peer.uid}
                  type="button"
                  onClick={() =>
                    setChatTargetPicker((prev) =>
                      prev ? { ...prev, chosenPeerId: peer.uid } : null
                    )
                  }
                  className={`flex items-center justify-between gap-2 p-2.5 rounded-xl border text-right cursor-pointer transition-colors ${
                    active
                      ? 'bg-cyan-500/20 border-cyan-400 text-white'
                      : `${innerSurface} text-slate-200 hover:border-cyan-400/50`
                  }`}
                >
                  <div className="flex items-center gap-2 min-w-0">
                    <UserAvatar size="sm" withCrown={peer.showCrown} photoUrl={peer.photoDataUrl} />
                    <span className="text-xs font-bold truncate">{peer.displayName}</span>
                  </div>
                  {active && <Check className="w-4 h-4 text-cyan-300 shrink-0" />}
                </button>
              );
            })}
          </div>

          <div className="flex justify-end gap-2">
            <button
              type="button"
              onClick={() => {
                const { file, caption, chosenPeerId } = chatTargetPicker;
                setChatTargetPicker(null);
                onAttachToChat(file, caption, chosenPeerId);
              }}
              className={`px-4 py-2 rounded-xl font-display font-extrabold text-xs flex items-center gap-1.5 cursor-pointer ${primaryBtn}`}
            >
              <MessageCircle className="w-4 h-4" />
              <span>إرفاق وفتح المحادثة</span>
            </button>
          </div>
        </div>
      )}

      {/* TOOL 1: TEXT-TO-IMAGE STUDIO */}
      {activeTool === 'image' && (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-start">
          {/* Controls Column */}
          <form
            onSubmit={(e) => void handleGenerateImage(e)}
            className={`lg:col-span-5 rounded-2xl border p-4 sm:p-5 space-y-4 ${cardSurface}`}
          >
            <div className="space-y-1.5">
              <label className="text-xs font-extrabold text-cyan-200 flex items-center gap-1.5">
                <Sparkles className="w-3.5 h-3.5 text-amber-300" />
                <span>وصف الصورة المطلوبة</span>
              </label>
              <textarea
                rows={3}
                value={imgPrompt}
                onChange={(e) => setImgPrompt(e.target.value)}
                placeholder="اكتب وصفاً تفصيلياً للمشهد أو اللوحة..."
                className={`w-full rounded-xl border p-3 text-xs sm:text-sm text-white placeholder:text-slate-400 outline-none focus:border-cyan-400 resize-none ${innerSurface}`}
              />
              <div className="flex flex-wrap gap-1.5 pt-1">
                {IMAGE_PROMPT_PRESETS.map((preset, idx) => (
                  <button
                    key={idx}
                    type="button"
                    onClick={() => setImgPrompt(preset)}
                    className={`px-2.5 py-1 rounded-lg border text-[11px] truncate max-w-[210px] cursor-pointer transition-colors ${
                      imgPrompt === preset
                        ? 'bg-cyan-500/20 border-cyan-400/70 text-cyan-100'
                        : `${innerSurface} text-slate-300 hover:text-white`
                    }`}
                  >
                    {preset}
                  </button>
                ))}
              </div>
            </div>

            {/* Visual Style Picker */}
            <div className="space-y-2">
              <p className="text-xs font-extrabold text-purple-200">النمط البصري</p>
              <div className="grid grid-cols-2 gap-2">
                {CREATIVE_STYLES.map((st) => {
                  const active = imgStyle === st.id;
                  return (
                    <button
                      key={st.id}
                      type="button"
                      onClick={() => setImgStyle(st.id)}
                      className={`p-2 rounded-xl border text-right flex items-center gap-2 cursor-pointer transition-all ${
                        active
                          ? 'bg-cyan-500/20 border-cyan-400 text-white shadow'
                          : `${innerSurface} text-slate-300 hover:border-white/30`
                      }`}
                    >
                      <span
                        className="w-5 h-5 rounded-lg shrink-0 border border-white/25"
                        style={{
                          background: `linear-gradient(135deg, ${st.bgMid}, ${st.accentA}, ${st.accentB})`,
                        }}
                      />
                      <span className="text-[11px] font-bold truncate">{st.label}</span>
                    </button>
                  );
                })}
              </div>
            </div>

            {/* Aspect Ratio Selector */}
            <div className="space-y-2">
              <p className="text-xs font-extrabold text-amber-200">نسبة الأبعاد</p>
              <div className="grid grid-cols-4 gap-2">
                {(
                  [
                    ['1:1', 'مربع 1:1'],
                    ['16:9', 'عريض 16:9'],
                    ['9:16', 'طولي 9:16'],
                    ['4:3', 'كلاسيكي 4:3'],
                  ] as [CreativeAspectRatio, string][]
                ).map(([ratio, label]) => (
                  <button
                    key={ratio}
                    type="button"
                    onClick={() => setImgRatio(ratio)}
                    className={`py-2 px-1.5 rounded-xl border text-[11px] font-bold text-center cursor-pointer transition-colors ${
                      imgRatio === ratio
                        ? 'bg-amber-400/25 border-amber-300 text-amber-100'
                        : `${innerSurface} text-slate-300 hover:text-white`
                    }`}
                  >
                    {label}
                  </button>
                ))}
              </div>
            </div>

            <button
              type="submit"
              disabled={generatingImg}
              className={`w-full py-2.5 rounded-xl font-display font-black text-sm flex items-center justify-center gap-2 cursor-pointer disabled:opacity-60 ${primaryBtn}`}
            >
              <Wand2 className="w-4 h-4" />
              <span>{generatingImg ? 'جاري التوليد...' : 'توليد الصورة الآن'}</span>
            </button>
          </form>

          {/* Image Result & Export Column */}
          <div className={`lg:col-span-7 rounded-2xl border p-4 sm:p-5 space-y-4 ${cardSurface}`}>
            <div className="flex items-center justify-between">
              <h3 className="font-display font-bold text-sm text-white">
                معاينة الصورة المولّدة
              </h3>
              <span className="text-[11px] text-cyan-300 font-bold">
                {CREATIVE_STYLES.find((s) => s.id === imgStyle)?.label} • {imgRatio}
              </span>
            </div>

            <div className={`rounded-2xl border p-3 flex items-center justify-center min-h-[280px] ${innerSurface}`}>
              {generatedImg ? (
                <img
                  src={generatedImg.dataUrl}
                  alt={generatedImg.prompt}
                  className="max-h-[420px] w-auto max-w-full rounded-xl object-contain shadow-2xl"
                />
              ) : (
                <p className="text-xs text-slate-400">
                  اضغط على «توليد الصورة الآن» لإنشاء عملك الفني.
                </p>
              )}
            </div>

            {generatedImg && (
              <div className="flex flex-wrap items-center gap-2 pt-1">
                <button
                  type="button"
                  onClick={() =>
                    triggerDownload(
                      generatedImg.dataUrl,
                      generatedImg.file.name
                    )
                  }
                  className="px-3.5 py-2 rounded-xl bg-amber-500/20 hover:bg-amber-500/35 border border-amber-400/60 text-amber-100 text-xs font-bold flex items-center gap-1.5 cursor-pointer"
                >
                  <Download className="w-4 h-4" />
                  <span>حفظ الصورة</span>
                </button>

                {onSaveToVault && (
                  <button
                    type="button"
                    onClick={() => void onSaveToVault(generatedImg.file)}
                    className="px-3.5 py-2 rounded-xl bg-emerald-500/20 hover:bg-emerald-500/35 border border-emerald-400/60 text-emerald-100 text-xs font-bold flex items-center gap-1.5 cursor-pointer"
                  >
                    <FolderPlus className="w-4 h-4" />
                    <span>حفظ في خزنة المنصة</span>
                  </button>
                )}

                <button
                  type="button"
                  onClick={() =>
                    void onAttachToPost(
                      generatedImg.file,
                      generatedImg.prompt
                    )
                  }
                  className="px-3.5 py-2 rounded-xl bg-purple-500/25 hover:bg-purple-500/40 border border-purple-400/60 text-purple-100 text-xs font-bold flex items-center gap-1.5 cursor-pointer"
                >
                  <Share2 className="w-4 h-4" />
                  <span>إرفاق بالمنشورات</span>
                </button>

                <button
                  type="button"
                  onClick={() =>
                    openChatAttachFlow(generatedImg.file, generatedImg.prompt)
                  }
                  className="px-3.5 py-2 rounded-xl bg-cyan-500/25 hover:bg-cyan-500/40 border border-cyan-400/60 text-cyan-100 text-xs font-bold flex items-center gap-1.5 cursor-pointer"
                >
                  <MessageCircle className="w-4 h-4" />
                  <span>إرسال في المراسلة الخاصة</span>
                </button>
              </div>
            )}
          </div>
        </div>
      )}

      {/* TOOL 2: TEXT-TO-VIDEO SCENE STUDIO */}
      {activeTool === 'video' && (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-start">
          {/* Scene Settings Column */}
          <div className={`lg:col-span-5 rounded-2xl border p-4 sm:p-5 space-y-4 ${cardSurface}`}>
            <div className="space-y-1.5">
              <label className="text-xs font-extrabold text-fuchsia-200 flex items-center gap-1.5">
                <Film className="w-3.5 h-3.5 text-fuchsia-300" />
                <span>وصف المشهد المتحرك</span>
              </label>
              <textarea
                rows={3}
                value={vidPrompt}
                onChange={(e) => setVidPrompt(e.target.value)}
                placeholder="اكتب وصفاً للمشهد السينمائي..."
                className={`w-full rounded-xl border p-3 text-xs sm:text-sm text-white placeholder:text-slate-400 outline-none focus:border-fuchsia-400 resize-none ${innerSurface}`}
              />
              <div className="flex flex-wrap gap-1.5 pt-1">
                {VIDEO_PROMPT_PRESETS.map((preset, idx) => (
                  <button
                    key={idx}
                    type="button"
                    onClick={() => setVidPrompt(preset)}
                    className={`px-2.5 py-1 rounded-lg border text-[11px] truncate max-w-[210px] cursor-pointer transition-colors ${
                      vidPrompt === preset
                        ? 'bg-fuchsia-500/20 border-fuchsia-400/70 text-fuchsia-100'
                        : `${innerSurface} text-slate-300 hover:text-white`
                    }`}
                  >
                    {preset}
                  </button>
                ))}
              </div>
            </div>

            {/* Style Picker */}
            <div className="space-y-1.5">
              <p className="text-xs font-extrabold text-cyan-200">النمط البصري</p>
              <div className="grid grid-cols-2 gap-1.5">
                {CREATIVE_STYLES.map((st) => (
                  <button
                    key={st.id}
                    type="button"
                    onClick={() => setVidStyle(st.id)}
                    className={`p-2 rounded-xl border text-right flex items-center gap-2 cursor-pointer transition-all ${
                      vidStyle === st.id
                        ? 'bg-fuchsia-500/20 border-fuchsia-400 text-white'
                        : `${innerSurface} text-slate-300 hover:border-white/30`
                    }`}
                  >
                    <span
                      className="w-4 h-4 rounded-md shrink-0 border border-white/20"
                      style={{
                        background: `linear-gradient(135deg, ${st.bgMid}, ${st.accentA}, ${st.accentB})`,
                      }}
                    />
                    <span className="text-[11px] font-bold truncate">{st.label}</span>
                  </button>
                ))}
              </div>
            </div>

            {/* Camera Motion & Duration */}
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div className="space-y-1.5">
                <label className="text-xs font-extrabold text-purple-200 block">
                  حركة الكاميرا
                </label>
                <select
                  value={vidMotion}
                  onChange={(e) => setVidMotion(e.target.value as VideoMotionPreset)}
                  className={`w-full rounded-xl border px-3 py-2 text-xs font-bold text-white outline-none focus:border-cyan-400 ${innerSurface}`}
                >
                  {VIDEO_MOTION_PRESETS.map((m) => (
                    <option key={m.id} value={m.id} className="bg-slate-900">
                      {m.label}
                    </option>
                  ))}
                </select>
              </div>

              <div className="space-y-1.5">
                <label className="text-xs font-extrabold text-amber-200 block">
                  مدة المشهد
                </label>
                <div className="grid grid-cols-3 gap-1.5">
                  {[3, 5, 8].map((sec) => (
                    <button
                      key={sec}
                      type="button"
                      onClick={() => setVidDuration(sec)}
                      className={`py-2 rounded-xl border text-xs font-bold cursor-pointer ${
                        vidDuration === sec
                          ? 'bg-amber-400/25 border-amber-300 text-amber-100'
                          : `${innerSurface} text-slate-300`
                      }`}
                    >
                      {sec} ث
                    </button>
                  ))}
                </div>
              </div>
            </div>

            {/* Ratio & Subtitle Toggle */}
            <div className="flex flex-wrap items-center justify-between gap-2 pt-1">
              <div className="flex items-center gap-1.5">
                {(['16:9', '1:1', '9:16'] as CreativeAspectRatio[]).map((r) => (
                  <button
                    key={r}
                    type="button"
                    onClick={() => setVidRatio(r)}
                    className={`px-2.5 py-1 rounded-lg border text-[11px] font-bold cursor-pointer ${
                      vidRatio === r
                        ? 'bg-cyan-500/25 border-cyan-400 text-cyan-100'
                        : `${innerSurface} text-slate-300`
                    }`}
                  >
                    {r}
                  </button>
                ))}
              </div>

              <label className="flex items-center gap-2 text-xs text-slate-200 cursor-pointer">
                <input
                  type="checkbox"
                  checked={showOverlayCaption}
                  onChange={(e) => setShowOverlayCaption(e.target.checked)}
                  className="accent-cyan-400"
                />
                <span>إظهار نص المشهد</span>
              </label>
            </div>
          </div>

          {/* Animated Stage & Export Controls */}
          <div className={`lg:col-span-7 rounded-2xl border p-4 sm:p-5 space-y-4 ${cardSurface}`}>
            <div className="flex items-center justify-between gap-2">
              <h3 className="font-display font-bold text-sm text-white flex items-center gap-2">
                <Video className="w-4 h-4 text-fuchsia-300" />
                <span>معاينة المشهد المتحرك</span>
              </h3>
              <span className="text-xs font-bold text-cyan-200 tabular-nums">
                {formatClock(progress * vidDuration)} / {formatClock(vidDuration)}
              </span>
            </div>

            <div className={`rounded-2xl border p-3 flex items-center justify-center ${innerSurface}`}>
              <canvas
                ref={canvasRef}
                className="max-h-[360px] w-auto max-w-full rounded-xl shadow-2xl"
              />
            </div>

            {/* Playback Controls Bar (Play / Pause / Restart + Seek) */}
            <div className={`rounded-xl border p-3 space-y-2.5 ${innerSurface}`}>
              <input
                type="range"
                min={0}
                max={1000}
                value={Math.round(progress * 1000)}
                onChange={(e) => {
                  const val = Number(e.target.value) / 1000;
                  progressRef.current = val;
                  setProgress(val);
                }}
                aria-label="التحكم في زمن المشهد"
                className="w-full accent-cyan-400 cursor-pointer"
              />

              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={() => setIsPlaying((v) => !v)}
                    className={`px-4 py-1.5 rounded-xl font-display font-bold text-xs flex items-center gap-1.5 cursor-pointer ${primaryBtn}`}
                  >
                    {isPlaying ? (
                      <>
                        <Pause className="w-3.5 h-3.5" />
                        <span>إيقاف مؤقت</span>
                      </>
                    ) : (
                      <>
                        <Play className="w-3.5 h-3.5" />
                        <span>تشغيل</span>
                      </>
                    )}
                  </button>

                  <button
                    type="button"
                    onClick={() => {
                      progressRef.current = 0;
                      setProgress(0);
                      setIsPlaying(true);
                    }}
                    className={`px-3 py-1.5 rounded-xl border text-xs font-bold text-slate-200 hover:text-white flex items-center gap-1.5 cursor-pointer ${innerSurface}`}
                  >
                    <RotateCcw className="w-3.5 h-3.5" />
                    <span>إعادة</span>
                  </button>
                </div>

                <div className="flex flex-wrap items-center gap-2">
                  <button
                    type="button"
                    onClick={() => void handleExportSnapshot()}
                    className="px-3 py-1.5 rounded-xl bg-amber-500/20 hover:bg-amber-500/35 border border-amber-400/60 text-amber-100 text-xs font-bold flex items-center gap-1.5 cursor-pointer"
                  >
                    <Camera className="w-3.5 h-3.5" />
                    <span>تصدير لقطة PNG</span>
                  </button>

                  <button
                    type="button"
                    disabled={exportingVideo}
                    onClick={() => void handleExportVideo()}
                    className="px-3.5 py-1.5 rounded-xl bg-gradient-to-r from-fuchsia-600 to-purple-500 hover:brightness-110 text-white text-xs font-extrabold flex items-center gap-1.5 cursor-pointer disabled:opacity-60"
                  >
                    <Film className="w-3.5 h-3.5" />
                    <span>
                      {exportingVideo
                        ? `جاري تصدير المشهد ${exportProgress}%`
                        : 'تصدير مشهد فيديو'}
                    </span>
                  </button>
                </div>
              </div>
            </div>

            {/* Exported Video Result Box */}
            {exportedClip && (
              <div className={`rounded-2xl border border-emerald-400/50 p-4 space-y-3 ${innerSurface}`}>
                <div className="flex items-center justify-between">
                  <span className="text-xs font-extrabold text-emerald-300 flex items-center gap-1.5">
                    <UserCheck className="w-4 h-4" />
                    <span>تم تجهيز مقطع الفيديو ({exportedClip.sizeKB} KB)</span>
                  </span>
                </div>
                <video
                  src={exportedClip.previewUrl}
                  controls
                  playsInline
                  className="w-full max-h-60 rounded-xl bg-black object-contain"
                />
                <div className="flex flex-wrap items-center gap-2">
                  <button
                    type="button"
                    onClick={() =>
                      triggerDownload(
                        exportedClip.previewUrl,
                        exportedClip.file.name
                      )
                    }
                    className="px-3.5 py-2 rounded-xl bg-amber-500/20 hover:bg-amber-500/35 border border-amber-400/60 text-amber-100 text-xs font-bold flex items-center gap-1.5 cursor-pointer"
                  >
                    <Download className="w-4 h-4" />
                    <span>تنزيل الفيديو</span>
                  </button>

                  {onSaveToVault && (
                    <button
                      type="button"
                      onClick={() => void onSaveToVault(exportedClip.file)}
                      className="px-3.5 py-2 rounded-xl bg-emerald-500/20 hover:bg-emerald-500/35 border border-emerald-400/60 text-emerald-100 text-xs font-bold flex items-center gap-1.5 cursor-pointer"
                    >
                      <FolderPlus className="w-4 h-4" />
                      <span>حفظ في الملفات</span>
                    </button>
                  )}

                  <button
                    type="button"
                    onClick={() =>
                      void onAttachToPost(
                        exportedClip.file,
                        exportedClip.prompt
                      )
                    }
                    className="px-3.5 py-2 rounded-xl bg-purple-500/25 hover:bg-purple-500/40 border border-purple-400/60 text-purple-100 text-xs font-bold flex items-center gap-1.5 cursor-pointer"
                  >
                    <Share2 className="w-4 h-4" />
                    <span>إرفاق بالمنشورات</span>
                  </button>

                  <button
                    type="button"
                    onClick={() =>
                      openChatAttachFlow(exportedClip.file, exportedClip.prompt)
                    }
                    className="px-3.5 py-2 rounded-xl bg-cyan-500/25 hover:bg-cyan-500/40 border border-cyan-400/60 text-cyan-100 text-xs font-bold flex items-center gap-1.5 cursor-pointer"
                  >
                    <MessageCircle className="w-4 h-4" />
                    <span>إرسال في المراسلة الخاصة</span>
                  </button>
                </div>
              </div>
            )}
          </div>
        </div>
      )}
    </div>
  );
};
