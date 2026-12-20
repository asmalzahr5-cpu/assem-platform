import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  Box,
  Camera,
  Check,
  Copy,
  Download,
  ExternalLink,
  Film,
  FolderPlus,
  Image as ImageIcon,
  Loader2,
  MessageCircle,
  Pause,
  Play,
  RotateCcw,
  Send,
  Share2,
  Sparkles,
  Trash2,
  Upload,
  UserCheck,
  Video,
  Wand2,
  X,
} from 'lucide-react';
import type { AppSettings, RegisteredUser } from '../../types';
import { AssemEmblemA3D, UserAvatar } from '../Artwork';
import { AiToolsHub, type AiHubToolId } from './AiToolsHub';
import {
  CREATIVE_STYLES,
  CreativeAspectRatio,
  CreativeVisualStyle,
  exportImageToAnimatedVideo,
  exportSceneCanvasToVideo,
  generateCreativeImageFile,
  getDimensionsForRatio,
  renderCreativeSceneFrame,
  VIDEO_MOTION_PRESETS,
  VideoMotionPreset,
} from '../../utils/creativeGenerator';
import {
  resolveClientKnowledgeFallback,
  searchBrowserCorsFallback,
} from '../../utils/clientKnowledgeFallback';

interface CreativeStudioPanelProps {
  variant?: 'cosmic' | 'whatsapp' | 'facebook';
  initialTool?: 'hub' | 'ai' | 'image' | 'video';
  initialHubTool?: AiHubToolId;
  settings?: AppSettings;
  registeredUsers: RegisteredUser[];
  currentUid: string;
  selectedPeerId: string | null;
  onAttachToPost: (file: File, caption: string) => void | Promise<void>;
  onAttachToChat: (file: File, caption: string, peerId?: string) => void;
  onSaveToVault?: (file: File) => void | Promise<void>;
  onToast: (msg: string) => void;
}

interface AiChatMessage {
  id: string;
  role: 'user' | 'model';
  text: string;
  imagePreview?: string;
  sources?: { title: string; url: string }[];
}

const AI_QUICK_PROMPTS = [
  'من أنت؟',
  'من صانعك؟',
  'من هو عاصم زاهر؟',
  'أخبرني عن ثلاثية وريث العنقاء: رمح الثأر',
  'لخّص فكرة رواية خيال علمي مشوقة',
];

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

async function rasterizeSvgToPngFile(
  svgMarkup: string,
  width: number,
  height: number
): Promise<{ dataUrl: string; file: File }> {
  const cleanSvg = svgMarkup.trim();
  const blob = new Blob([cleanSvg], { type: 'image/svg+xml;charset=utf-8' });
  const blobUrl = URL.createObjectURL(blob);
  try {
    const img = await new Promise<HTMLImageElement>((resolve, reject) => {
      const el = new Image();
      el.onload = () => resolve(el);
      el.onerror = () => reject(new Error('SVG render error'));
      el.src = blobUrl;
    });
    const canvas = document.createElement('canvas');
    canvas.width = width;
    canvas.height = height;
    const ctx = canvas.getContext('2d');
    if (!ctx) throw new Error('No canvas context');
    ctx.fillStyle = '#050819';
    ctx.fillRect(0, 0, width, height);
    ctx.drawImage(img, 0, 0, width, height);
    const dataUrl = canvas.toDataURL('image/png');
    const pngBlob = await new Promise<Blob>((resolve, reject) => {
      canvas.toBlob(
        (b) => (b ? resolve(b) : reject(new Error('Blob encode failed'))),
        'image/png'
      );
    });
    const file = new File([pngBlob], `assem-ai-${Date.now()}.png`, {
      type: 'image/png',
    });
    return { dataUrl, file };
  } finally {
    URL.revokeObjectURL(blobUrl);
  }
}

export const CreativeStudioPanel: React.FC<CreativeStudioPanelProps> = ({
  variant = 'cosmic',
  initialTool = 'hub',
  initialHubTool = 'chatbot',
  settings,
  registeredUsers,
  currentUid,
  selectedPeerId,
  onAttachToPost,
  onAttachToChat,
  onSaveToVault,
  onToast,
}) => {
  const [activeTool, setActiveTool] = useState<'hub' | 'ai' | 'image' | 'video'>(initialTool);

  // Assem AI («ذكاء عاصم») State
  const [aiMessages, setAiMessages] = useState<AiChatMessage[]>([
    {
      id: 'welcome-ai',
      role: 'model',
      text: 'أهلاً بك! أنا «ذكاء عاصم»، المساعد الذكي المتكامل لمنصة عاصم. يمكنك سؤالي عن أي موضوع، أو رفع صورة لتحليلها وشرحها، كما يمكنك إنشاء الصور وتحويل النصوص إلى مشاهد فيديو.',
    },
  ]);
  const [aiInput, setAiInput] = useState('');
  const [aiImageDataUrl, setAiImageDataUrl] = useState<string | null>(null);
  const [aiImageMime, setAiImageMime] = useState<string>('image/jpeg');
  const [aiImageName, setAiImageName] = useState<string>('');
  const [aiSending, setAiSending] = useState(false);
  const aiImageInputRef = useRef<HTMLInputElement | null>(null);
  const aiMessagesEndRef = useRef<HTMLDivElement | null>(null);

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
  const [videoSourceImage, setVideoSourceImage] = useState<{
    dataUrl: string;
    name: string;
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

  const innerBg = innerSurface;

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

  const handlePickAiImage = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    if (!file.type.startsWith('image/')) {
      onToast('يرجى اختيار ملف صورة صالح');
      return;
    }
    const reader = new FileReader();
    reader.onload = () => {
      setAiImageDataUrl(String(reader.result));
      setAiImageMime(file.type || 'image/jpeg');
      setAiImageName(file.name);
    };
    reader.readAsDataURL(file);
  };

  const handleSendAiPrompt = async (customText?: string) => {
    const cleanText = (customText ?? aiInput).trim();
    if ((!cleanText && !aiImageDataUrl) || aiSending) return;

    const userMsg: AiChatMessage = {
      id: `u-${Date.now()}`,
      role: 'user',
      text: cleanText || 'حلّل هذه الصورة المرفقة واشرح محتواها.',
      imagePreview: aiImageDataUrl || undefined,
    };

    const capturedImg = aiImageDataUrl;
    const capturedMime = aiImageMime;

    setAiMessages((prev) => [...prev, userMsg]);
    if (!customText) setAiInput('');
    setAiImageDataUrl(null);
    setAiImageName('');
    setAiSending(true);
    requestAnimationFrame(() =>
      aiMessagesEndRef.current?.scrollIntoView({ behavior: 'smooth' })
    );

    try {
      const historyPayload = aiMessages
        .slice(-10)
        .map((m) => ({ role: m.role, text: m.text }));

      const callWithTimeout = async (url: string, payload: Record<string, unknown>, ms: number) => {
        const ctrl = new AbortController();
        const timer = window.setTimeout(() => ctrl.abort(), ms);
        try {
          return await fetch(url, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            signal: ctrl.signal,
            body: JSON.stringify(payload),
          });
        } finally {
          window.clearTimeout(timer);
        }
      };

      let replyText = '';
      let replySources: { title: string; url: string }[] = [];

      const safeParseJson = async <T,>(resp: Response): Promise<T | null> => {
        const ct = resp.headers.get('content-type') || '';
        if (!ct.includes('application/json')) return null;
        try {
          return (await resp.json()) as T;
        } catch {
          return null;
        }
      };

      try {
        const resp = await callWithTimeout(
          '/api/ai/chat',
          {
            message: userMsg.text,
            history: historyPayload,
            imageBase64: capturedImg || undefined,
            imageMimeType: capturedMime,
            useSearch: true,
          },
          30000
        );
        if (resp.ok) {
          const data = await safeParseJson<{
            reply?: string;
            sources?: { title: string; url: string }[];
          }>(resp);
          if (data?.reply?.trim()) {
            replyText = data.reply.trim();
            replySources = Array.isArray(data.sources) ? data.sources : [];
          }
        }
      } catch {
        // Proceed to fast backup endpoint
      }

      if (!replyText) {
        try {
          const backupResp = await callWithTimeout(
            '/api/ai/chatbot',
            {
              message: userMsg.text,
              history: historyPayload,
              model: 'gemini-3.5-flash-lite',
              useSearch: false,
              imageBase64: capturedImg || undefined,
              imageMimeType: capturedMime,
            },
            25000
          );
          if (backupResp.ok) {
            const backupData = await safeParseJson<{
              reply?: string;
              sources?: { title: string; url: string }[];
            }>(backupResp);
            if (backupData?.reply?.trim()) {
              replyText = backupData.reply.trim();
              replySources = Array.isArray(backupData.sources) ? backupData.sources : [];
            }
          }
        } catch {
          // Proceed to client & web search fallback
        }
      }

      if (!replyText) {
        throw new Error('AI endpoints unreachable');
      }

      setAiMessages((prev) => [
        ...prev,
        {
          id: `m-${Date.now()}`,
          role: 'model',
          text: replyText,
          sources: replySources,
        },
      ]);
      requestAnimationFrame(() =>
        aiMessagesEndRef.current?.scrollIntoView({ behavior: 'smooth' })
      );
    } catch {
      let fallbackReply = '';
      let fallbackSources: { title: string; url: string }[] = [];

      if (!capturedImg) {
        try {
          const clientFb = await resolveClientKnowledgeFallback(userMsg.text);
          if (clientFb?.reply?.trim()) {
            fallbackReply = clientFb.reply.trim();
            fallbackSources = clientFb.sources;
          }
        } catch {
          // Ignore client fallback error
        }
      }

      if (!fallbackReply) {
        try {
          const ctrl = new AbortController();
          const t = window.setTimeout(() => ctrl.abort(), 9000);
          const searchResp = await fetch('/api/browser/search', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            signal: ctrl.signal,
            body: JSON.stringify({ query: userMsg.text }),
          });
          window.clearTimeout(t);
          if (searchResp.ok && (searchResp.headers.get('content-type') || '').includes('application/json')) {
            const searchData = (await searchResp.json()) as {
              summary?: string;
              results?: Array<{ title: string; url: string; snippet?: string }>;
            };
            if (searchData.summary) {
              fallbackReply = searchData.summary;
            } else if (searchData.results?.length) {
              fallbackReply = searchData.results
                .slice(0, 2)
                .map((r) => `**${r.title}**\n${r.snippet || ''}`)
                .join('\n\n');
            }
            fallbackSources = (searchData.results || []).slice(0, 4).map((r) => ({
              title: r.title,
              url: r.url,
            }));
          }
        } catch {
          // Ignore network fallback failure
        }
      }

      if (!fallbackReply) {
        try {
          const corsSearch = await searchBrowserCorsFallback(userMsg.text, 'all');
          if (corsSearch.summary) {
            fallbackReply = corsSearch.summary;
          } else if (corsSearch.results.length > 0) {
            fallbackReply = corsSearch.results
              .slice(0, 2)
              .map((r) => `**${r.title}**\n${r.snippet || ''}`)
              .join('\n\n');
          }
          fallbackSources = corsSearch.results.slice(0, 4).map((r) => ({
            title: r.title,
            url: r.url,
          }));
        } catch {
          // Ignore browser CORS fallback error
        }
      }

      if (!fallbackReply) {
        fallbackReply = capturedImg
          ? 'تم استلام الصورة المرفقة، لكن تحليل الصور العميق يتطلب اتصالاً بخادم ذكاء اصطناعي متصل بمفتاح API.'
          : 'أهلاً بك! أنا «ذكاء عاصم»، متاح دائماً معك. جرّب كتابة الموضوع بصيغة أوضح وسأبحث لك مباشرة عبر المصادر المفتوحة.';
      }

      setAiMessages((prev) => [
        ...prev,
        {
          id: `m-fb-${Date.now()}`,
          role: 'model',
          text: fallbackReply,
          sources: fallbackSources,
        },
      ]);
      requestAnimationFrame(() =>
        aiMessagesEndRef.current?.scrollIntoView({ behavior: 'smooth' })
      );
    } finally {
      setAiSending(false);
    }
  };

  const handleGenerateImage = async (e?: React.FormEvent) => {
    e?.preventDefault();
    const clean = imgPrompt.trim() || IMAGE_PROMPT_PRESETS[0];
    setGeneratingImg(true);
    try {
      const dims = getDimensionsForRatio(imgRatio, 900);
      const resp = await fetch('/api/ai/generate-image', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        signal: AbortSignal.timeout(35000),
        body: JSON.stringify({
          prompt: clean,
          style: imgStyle,
          width: dims.width,
          height: dims.height,
        }),
      });
      if (resp.ok && (resp.headers.get('content-type') || '').includes('application/json')) {
        const data = (await resp.json()) as { svg?: string };
        if (data.svg) {
          const rendered = await rasterizeSvgToPngFile(
            data.svg,
            dims.width,
            dims.height
          );
          setGeneratedImg({
            dataUrl: rendered.dataUrl,
            file: rendered.file,
            prompt: clean,
          });
          onToast('تم توليد اللوحة الفنية عبر ذكاء عاصم بنجاح');
          return;
        }
      }
      // Offline / fallback creative raster engine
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
        onToast('تم توليد الصورة محلياً بنجاح');
      } catch {
        onToast('تعذر توليد الصورة');
      }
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
      const res = videoSourceImage
        ? await exportImageToAnimatedVideo({
            imageDataUrl: videoSourceImage.dataUrl,
            caption: vidPrompt.trim(),
            motion: vidMotion,
            durationSec: vidDuration,
            ratio: vidRatio,
            showCaptionOverlay: showOverlayCaption,
            onProgress: setExportProgress,
          })
        : await exportSceneCanvasToVideo({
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
          prompt: vidPrompt.trim() || videoSourceImage?.name || VIDEO_PROMPT_PRESETS[0],
        };
      });
      onToast(
        videoSourceImage
          ? 'تم تحويل الصورة إلى فيديو متحرك بنجاح!'
          : 'تم تصدير مشهد الفيديو بنجاح!'
      );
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
            <AssemEmblemA3D size="md" />
            <div>
              <h2 className="font-display font-black text-base sm:text-lg text-white">
                ذكاء عاصم والأدوات الإبداعية
              </h2>
              <p className="text-xs text-slate-300">
                تحدّث مع «ذكاء عاصم» وحلّل الصور، أو حوّل أفكارك إلى صور ومشاهد فيديو وأرفقها بالمنشورات والمحادثات
              </p>
            </div>
          </div>

          <div className={`inline-flex flex-wrap rounded-xl border p-1 gap-1 ${innerSurface}`}>
            <button
              type="button"
              onClick={() => setActiveTool('hub')}
              className={`px-3.5 py-2 rounded-lg text-xs font-extrabold flex items-center gap-1.5 transition-colors cursor-pointer ${
                activeTool === 'hub'
                  ? primaryBtn
                  : 'text-slate-300 hover:text-white'
              }`}
            >
              <Box className="w-4 h-4" />
              <span>مركز الذكاء و 3D و SQL</span>
            </button>
            <button
              type="button"
              onClick={() => setActiveTool('ai')}
              className={`px-3.5 py-2 rounded-lg text-xs font-extrabold flex items-center gap-1.5 transition-colors cursor-pointer ${
                activeTool === 'ai'
                  ? primaryBtn
                  : 'text-slate-300 hover:text-white'
              }`}
            >
              <AssemEmblemA3D size="xs" />
              <span>الدردشة السريعة</span>
            </button>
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
              <span>فيديو وتحريك الصور</span>
            </button>
          </div>
        </div>
      </div>

      {/* HUB MODE: FULL AI, VOICE, TRANSLATE, DOCS, EMBEDDING, DECISIONS, RESEARCH, 3D STUDIO & CLOUD SQL */}
      {activeTool === 'hub' && (
        <AiToolsHub
          variant={variant}
          initialTool={initialHubTool}
          settings={settings}
          onToast={onToast}
        />
      )}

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

      {/* TOOL 0: ASSEM AI MULTIMODAL ASSISTANT («ذكاء عاصم 𝓐») */}
      {activeTool === 'ai' && (
        <div className={`rounded-2xl border p-4 sm:p-5 flex flex-col gap-4 ${cardSurface}`}>
          <input
            ref={aiImageInputRef}
            type="file"
            accept="image/*"
            onChange={handlePickAiImage}
            className="hidden"
          />

          <div className="flex flex-wrap items-center justify-between gap-2 pb-2.5 border-b border-white/10">
            <div className="flex items-center gap-2.5">
              <AssemEmblemA3D size="sm" />
              <div>
                <h3 className="font-display font-extrabold text-sm sm:text-base text-white">
                  ذكاء عاصم — المساعد الذكي متعدد الوسائط
                </h3>
                <p className="text-[11px] text-cyan-200/85">
                  اسأل عن أي موضوع، حلّل الصور، أو استكشف الروايات والأفكار فوراً
                </p>
              </div>
            </div>

            {aiMessages.length > 1 && (
              <button
                type="button"
                onClick={() =>
                  setAiMessages((prev) => prev.slice(0, 1))
                }
                className="px-2.5 py-1.5 rounded-xl bg-slate-900/90 border border-white/15 hover:border-rose-400/60 text-[11px] font-bold text-slate-300 hover:text-rose-200 flex items-center gap-1 cursor-pointer"
              >
                <Trash2 className="w-3.5 h-3.5" />
                <span>محادثة جديدة</span>
              </button>
            )}
          </div>

          {/* Quick Suggestion Chips */}
          <div className="flex flex-wrap items-center gap-1.5">
            {AI_QUICK_PROMPTS.map((chip) => (
              <button
                key={chip}
                type="button"
                disabled={aiSending}
                onClick={() => void handleSendAiPrompt(chip)}
                className={`px-3 py-1.5 rounded-xl border text-[11px] font-bold transition-colors cursor-pointer disabled:opacity-50 ${innerSurface} text-cyan-100 hover:border-amber-300/70`}
              >
                {chip}
              </button>
            ))}
          </div>

          {/* Conversation Messages Stream */}
          <div className={`rounded-2xl border p-3.5 sm:p-4 space-y-3 max-h-[380px] min-h-[240px] overflow-y-auto cosmic-scroll ${innerBg}`}>
            {aiMessages.map((msg) => {
              const isUser = msg.role === 'user';
              return (
                <div
                  key={msg.id}
                  className={`flex flex-col ${isUser ? 'items-start' : 'items-end'}`}
                >
                  <div
                    className={`max-w-[90%] sm:max-w-[80%] rounded-2xl p-3 sm:p-3.5 border space-y-2 ${
                      isUser
                        ? 'bg-gradient-to-br from-cyan-900/65 to-indigo-950/90 border-cyan-400/50 text-white'
                        : 'bg-gradient-to-br from-purple-950/75 via-slate-900/95 to-slate-950 border-purple-400/45 text-slate-100'
                    }`}
                  >
                    <div className="flex items-center justify-between gap-3">
                      <span className="text-[10.5px] font-extrabold text-amber-200 flex items-center gap-1.5">
                        {!isUser && <AssemEmblemA3D size="xs" />}
                        <span>{isUser ? 'أنت' : 'ذكاء عاصم'}</span>
                      </span>
                      {!isUser && (
                        <button
                          type="button"
                          onClick={() => {
                            void navigator.clipboard?.writeText(msg.text);
                            onToast('تم نسخ رد ذكاء عاصم');
                          }}
                          title="نسخ الرد"
                          className="text-slate-400 hover:text-cyan-200 cursor-pointer"
                        >
                          <Copy className="w-3.5 h-3.5" />
                        </button>
                      )}
                    </div>

                    {msg.imagePreview && (
                      <img
                        src={msg.imagePreview}
                        alt="الصورة المرفقة"
                        className="max-h-48 rounded-xl border border-white/15 object-contain"
                      />
                    )}

                    <p className="text-xs sm:text-sm leading-relaxed whitespace-pre-wrap break-words">
                      {msg.text}
                    </p>

                    {msg.sources && msg.sources.length > 0 && (
                      <div className="pt-2 border-t border-white/10 flex flex-wrap gap-1.5">
                        {msg.sources.map((src, sIdx) => (
                          <a
                            key={`${src.url}-${sIdx}`}
                            href={src.url}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="inline-flex items-center gap-1 px-2 py-0.5 rounded-lg bg-cyan-500/15 border border-cyan-400/40 text-[10px] text-cyan-200 hover:bg-cyan-500/30"
                          >
                            <ExternalLink className="w-2.5 h-2.5" />
                            <span className="truncate max-w-[180px]">
                              {src.title}
                            </span>
                          </a>
                        ))}
                      </div>
                    )}
                  </div>
                </div>
              );
            })}
            {aiSending && (
              <div className="flex items-center gap-2 text-xs text-cyan-200 font-bold">
                <Loader2 className="w-4 h-4 animate-spin text-cyan-300" />
                <span>ذكاء عاصم يكتب الإجابة...</span>
              </div>
            )}
            <div ref={aiMessagesEndRef} />
          </div>

          {/* Pending Image Attachment Preview */}
          {aiImageDataUrl && (
            <div className={`rounded-xl border border-cyan-400/50 p-2.5 flex items-center justify-between gap-3 ${innerBg}`}>
              <div className="flex items-center gap-2.5 min-w-0">
                <img
                  src={aiImageDataUrl}
                  alt={aiImageName || 'صورة'}
                  className="w-12 h-12 rounded-lg object-cover border border-white/20 shrink-0"
                />
                <div className="min-w-0">
                  <p className="text-xs font-bold text-cyan-200 truncate">
                    {aiImageName || 'صورة مرفقة للتحليل'}
                  </p>
                  <p className="text-[10.5px] text-slate-400">
                    جاهزة للتحليل عبر ذكاء عاصم — أضف سؤالك أدناه أو أرسل مباشرة
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => {
                  setAiImageDataUrl(null);
                  setAiImageName('');
                }}
                className="w-7 h-7 rounded-lg bg-slate-900 text-slate-300 hover:text-rose-300 flex items-center justify-center cursor-pointer shrink-0"
              >
                <X className="w-3.5 h-3.5" />
              </button>
            </div>
          )}

          {/* Input Bar */}
          <form
            onSubmit={(e) => {
              e.preventDefault();
              void handleSendAiPrompt();
            }}
            className="flex items-center gap-2"
          >
            <button
              type="button"
              onClick={() => aiImageInputRef.current?.click()}
              title="إرفاق صورة لتحليلها"
              className={`px-3 py-2.5 rounded-xl border text-xs font-bold flex items-center gap-1.5 cursor-pointer shrink-0 ${innerBg} text-cyan-200 hover:border-cyan-400/70`}
            >
              <ImageIcon className="w-4 h-4 text-cyan-300" />
              <span className="hidden sm:inline">صورة</span>
            </button>

            <input
              type="text"
              value={aiInput}
              onChange={(e) => setAiInput(e.target.value)}
              placeholder="اسأل ذكاء عاصم أي سؤال أو اطلب تحليل صورة..."
              className={`flex-1 rounded-xl border px-3.5 py-2.5 text-xs sm:text-sm text-white placeholder:text-slate-400 outline-none focus:border-cyan-400 min-w-0 ${innerBg}`}
            />

            <button
              type="submit"
              disabled={aiSending || (!aiInput.trim() && !aiImageDataUrl)}
              className={`px-4 py-2.5 rounded-xl font-display font-black text-xs sm:text-sm flex items-center gap-1.5 cursor-pointer disabled:opacity-50 shrink-0 ${primaryBtn}`}
            >
              <Send className="w-4 h-4" />
              <span>إرسال</span>
            </button>
          </form>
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
            {/* Upload Image to Animate */}
            <div className={`rounded-xl border p-3 space-y-2 ${innerSurface}`}>
              <div className="flex items-center justify-between gap-2">
                <span className="text-xs font-extrabold text-cyan-200">
                  مصدر الفيديو: نص أو تحريك صورة مرفوعة
                </span>
                {videoSourceImage && (
                  <button
                    type="button"
                    onClick={() => setVideoSourceImage(null)}
                    className="text-[11px] text-rose-300 hover:text-rose-200 cursor-pointer"
                  >
                    إزالة الصورة
                  </button>
                )}
              </div>
              <label className="w-full py-2 px-3 rounded-lg bg-slate-950/90 hover:bg-slate-900 border border-dashed border-cyan-400/50 text-xs text-slate-200 flex items-center justify-center gap-2 cursor-pointer">
                <Upload className="w-4 h-4 text-cyan-300" />
                <span className="truncate">
                  {videoSourceImage
                    ? `تحريك: ${videoSourceImage.name}`
                    : 'ارفع صورة لتحريكها إلى فيديو (اختياري)'}
                </span>
                <input
                  type="file"
                  accept="image/*"
                  className="hidden"
                  onChange={(e) => {
                    const f = e.target.files?.[0];
                    if (!f) return;
                    const reader = new FileReader();
                    reader.onload = () => {
                      setVideoSourceImage({
                        dataUrl: String(reader.result || ''),
                        name: f.name,
                      });
                    };
                    reader.readAsDataURL(f);
                  }}
                />
              </label>
            </div>

            <div className="space-y-1.5">
              <label className="text-xs font-extrabold text-fuchsia-200 flex items-center gap-1.5">
                <Film className="w-3.5 h-3.5 text-fuchsia-300" />
                <span>{videoSourceImage ? 'تعليق اختياري على الصورة المتحركة' : 'وصف المشهد المتحرك'}</span>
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
