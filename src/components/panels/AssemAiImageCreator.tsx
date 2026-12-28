import React, { useEffect, useState } from 'react';
import {
  BookmarkPlus,
  Download,
  Image as ImageIcon,
  Layers,
  Loader2,
  SlidersHorizontal,
  Sparkles,
  Trash2,
  Upload,
  Wand2,
} from 'lucide-react';

interface ImagePlan {
  englishQuery: string;
  arabicTitle: string;
  mood: string;
  skyTop: string;
  skyMid: string;
  horizonGlow: string;
  terrainColor: string;
  accentColor: string;
  subjects: string[];
  weatherEffect: string;
}

interface GeneratedGalleryItem {
  id: string;
  prompt: string;
  style: string;
  aspectRatio: string;
  dataUrl: string;
  sourceLabel: string;
  createdAt: number;
}

interface AssemAiImageCreatorProps {
  cardSurface: string;
  innerSurface: string;
  primaryBtn: string;
  onSaveToSqlWorkspace: (payload: {
    toolType: string;
    title: string;
    inputSummary: string;
    outputJson: Record<string, unknown>;
  }) => Promise<void>;
  onToast: (msg: string) => void;
}

const IMAGE_STYLE_PRESETS = [
  { id: 'realistic', label: 'فوتوغرافي واقعي' },
  { id: 'cinematic', label: 'سينمائي ملحمي' },
  { id: 'fantasy', label: 'خيال وأساطير' },
  { id: 'nature', label: 'طبيعة ساحرة' },
  { id: 'cyberpunk', label: 'سايبر بانك 2050' },
  { id: 'oil_painting', label: 'لوحة زيتية فاخرة' },
];

const ASPECT_OPTIONS: Array<{ id: '1:1' | '16:9' | '9:16' | '4:3' | '3:4'; label: string; w: number; h: number }> = [
  { id: '1:1', label: 'مربع 1:1', w: 1024, h: 1024 },
  { id: '16:9', label: 'عريض 16:9', w: 1280, h: 720 },
  { id: '9:16', label: 'ستوري 9:16', w: 720, h: 1280 },
  { id: '4:3', label: 'أفقي 4:3', w: 1152, h: 864 },
  { id: '3:4', label: 'بورتريه 3:4', w: 864, h: 1152 },
];

const PROMPT_INSPIRATIONS = [
  'جبال خضراء في اليمن مع السحاب وقت شروق الشمس',
  'قلعة تاريخية قديمة مضيئة تحت سماء مرصعة بالنجوم والقمر',
  'شاطئ بحر هادئ وقت الغروب الذهبي مع قارب شراعي',
  'مدينة مستقبلية متطورة في الليل بأضواء نيون زرقاء',
  'غابة كثيفة بعد المطر وأشعة الشمس تتسلل بين الأشجار',
  'صقر عربي يحلق فوق الصحراء الذهبية عند الفجر',
];

const STORAGE_GALLERY_KEY = 'assem_ai_created_images_v1';

function drawSafeRoundRect(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  r: number
) {
  const rad = Math.min(r, w / 2, h / 2);
  ctx.beginPath();
  ctx.moveTo(x + rad, y);
  ctx.lineTo(x + w - rad, y);
  ctx.quadraticCurveTo(x + w, y, x + w, y + rad);
  ctx.lineTo(x + w, y + h - rad);
  ctx.quadraticCurveTo(x + w, y + h, x + w - rad, y + h);
  ctx.lineTo(x + rad, y + h);
  ctx.quadraticCurveTo(x, y + h, x, y + h - rad);
  ctx.lineTo(x, y + rad);
  ctx.quadraticCurveTo(x, y, x + rad, y);
  ctx.closePath();
}

function safeHex(color: string | undefined, fallback: string): string {
  if (color && /^#[0-9a-fA-F]{6}$/.test(color.trim())) return color.trim();
  return fallback;
}

async function composePhotoToPng(opts: {
  srcDataUrl: string;
  w: number;
  h: number;
  titleText: string;
  showCaption: boolean;
  filterPreset: string;
  cinematicVignette: boolean;
  saturation: number;
}): Promise<string> {
  const img = await new Promise<HTMLImageElement>((resolve, reject) => {
    const el = new Image();
    el.onload = () => resolve(el);
    el.onerror = () => reject(new Error('تعذر تحميل بيانات الصورة'));
    el.src = opts.srcDataUrl;
  });

  const canvas = document.createElement('canvas');
  canvas.width = opts.w;
  canvas.height = opts.h;
  const ctx = canvas.getContext('2d');
  if (!ctx) throw new Error('Canvas unavailable');

  const scale = Math.max(opts.w / img.naturalWidth, opts.h / img.naturalHeight);
  const drawW = img.naturalWidth * scale;
  const drawH = img.naturalHeight * scale;
  const dx = (opts.w - drawW) / 2;
  const dy = (opts.h - drawH) / 2;

  const extraContrast = opts.filterPreset === 'cinematic' ? 'contrast(112%)' : 'contrast(104%)';
  const warmTone = opts.filterPreset === 'oil_painting' ? 'sepia(14%)' : '';
  ctx.filter = `saturate(${opts.saturation}%) ${extraContrast} ${warmTone}`.trim();
  ctx.drawImage(img, dx, dy, drawW, drawH);
  ctx.filter = 'none';

  if (opts.filterPreset === 'cyberpunk') {
    const tint = ctx.createLinearGradient(0, 0, opts.w, opts.h);
    tint.addColorStop(0, 'rgba(34, 211, 238, 0.16)');
    tint.addColorStop(1, 'rgba(217, 70, 239, 0.18)');
    ctx.fillStyle = tint;
    ctx.fillRect(0, 0, opts.w, opts.h);
  }

  if (opts.cinematicVignette) {
    const vig = ctx.createRadialGradient(
      opts.w / 2,
      opts.h / 2,
      opts.w * 0.28,
      opts.w / 2,
      opts.h / 2,
      Math.max(opts.w, opts.h) * 0.72
    );
    vig.addColorStop(0, 'rgba(0,0,0,0)');
    vig.addColorStop(1, 'rgba(2,6,23,0.52)');
    ctx.fillStyle = vig;
    ctx.fillRect(0, 0, opts.w, opts.h);
  }

  if (opts.showCaption && opts.titleText.trim()) {
    const bannerH = Math.max(88, Math.round(opts.h * 0.12));
    const grad = ctx.createLinearGradient(0, opts.h - bannerH * 1.4, 0, opts.h);
    grad.addColorStop(0, 'rgba(2,6,23,0)');
    grad.addColorStop(1, 'rgba(2,6,23,0.88)');
    ctx.fillStyle = grad;
    ctx.fillRect(0, opts.h - bannerH * 1.4, opts.w, bannerH * 1.4);

    ctx.direction = 'rtl';
    ctx.textAlign = 'center';
    ctx.fillStyle = '#f8fafc';
    ctx.font = `700 ${Math.max(22, Math.round(opts.w * 0.026))}px Cairo, Tajawal, sans-serif`;
    ctx.fillText(opts.titleText.slice(0, 56), opts.w / 2, opts.h - Math.round(bannerH * 0.36), opts.w - 48);
  }

  return canvas.toDataURL('image/png');
}

async function makeGalleryThumbnail(srcDataUrl: string, maxSide = 400): Promise<string> {
  try {
    const img = await new Promise<HTMLImageElement>((resolve, reject) => {
      const el = new Image();
      el.onload = () => resolve(el);
      el.onerror = () => reject(new Error('thumb decode failed'));
      el.src = srcDataUrl;
    });
    const ratio = Math.min(1, maxSide / Math.max(img.naturalWidth || 1, img.naturalHeight || 1));
    const c = document.createElement('canvas');
    c.width = Math.max(1, Math.round(img.naturalWidth * ratio));
    c.height = Math.max(1, Math.round(img.naturalHeight * ratio));
    const ctx = c.getContext('2d');
    if (!ctx) return srcDataUrl;
    ctx.drawImage(img, 0, 0, c.width, c.height);
    return c.toDataURL('image/jpeg', 0.72);
  } catch {
    return srcDataUrl;
  }
}

function renderGeminiArtCanvas(opts: {
  plan: ImagePlan;
  w: number;
  h: number;
  style: string;
  showCaption: boolean;
  saturation: number;
  seedOffset: number;
}): string {
  const canvas = document.createElement('canvas');
  canvas.width = opts.w;
  canvas.height = opts.h;
  const ctx = canvas.getContext('2d');
  if (!ctx) return '';

  const skyTop = safeHex(opts.plan.skyTop, '#08102a');
  const skyMid = safeHex(opts.plan.skyMid, '#1d2b64');
  const horizonGlow = safeHex(opts.plan.horizonGlow, '#f59e0b');
  const terrainColor = safeHex(opts.plan.terrainColor, '#0f172a');
  const accentColor = safeHex(opts.plan.accentColor, '#38bdf8');
  const subj = opts.plan.subjects.join(' ').toLowerCase();

  ctx.filter = `saturate(${opts.saturation}%)`;
  const skyGrad = ctx.createLinearGradient(0, 0, 0, opts.h * 0.75);
  skyGrad.addColorStop(0, skyTop);
  skyGrad.addColorStop(0.55, skyMid);
  skyGrad.addColorStop(1, horizonGlow);
  ctx.fillStyle = skyGrad;
  ctx.fillRect(0, 0, opts.w, opts.h);

  // Atmospheric sun/moon celestial light
  const orbX = opts.w * (0.28 + ((opts.seedOffset * 17) % 44) / 100);
  const orbY = opts.h * 0.28;
  const orbR = Math.min(opts.w, opts.h) * 0.14;
  const glow = ctx.createRadialGradient(orbX, orbY, orbR * 0.1, orbX, orbY, orbR * 2.8);
  glow.addColorStop(0, '#ffffff');
  glow.addColorStop(0.25, horizonGlow);
  glow.addColorStop(1, 'rgba(255,255,255,0)');
  ctx.fillStyle = glow;
  ctx.fillRect(0, 0, opts.w, opts.h);

  ctx.beginPath();
  ctx.arc(orbX, orbY, orbR * 0.55, 0, Math.PI * 2);
  ctx.fillStyle = '#fffbeb';
  ctx.fill();

  // Stars / night sparkles if night/cosmic mood
  if (
    opts.plan.mood.includes('night') ||
    opts.plan.mood.includes('cosmic') ||
    subj.includes('star') ||
    subj.includes('moon')
  ) {
    for (let i = 0; i < 140; i++) {
      const sx = ((i * 197 + opts.seedOffset * 31) % 1000) / 1000 * opts.w;
      const sy = ((i * 131 + opts.seedOffset * 53) % 620) / 1000 * opts.h;
      const r = (i % 3 === 0 ? 2.1 : 1.1);
      ctx.fillStyle = i % 5 === 0 ? accentColor : 'rgba(255,255,255,0.8)';
      ctx.beginPath();
      ctx.arc(sx, sy, r, 0, Math.PI * 2);
      ctx.fill();
    }
  }

  // Soft volumetric clouds
  for (let c = 0; c < 6; c++) {
    const cx = opts.w * ((c * 0.19 + 0.08) % 1);
    const cy = opts.h * (0.16 + (c % 3) * 0.09);
    const cw = opts.w * 0.24;
    const ch = opts.h * 0.06;
    const cGrad = ctx.createRadialGradient(cx, cy, ch * 0.2, cx, cy, cw);
    cGrad.addColorStop(0, 'rgba(255,255,255,0.22)');
    cGrad.addColorStop(1, 'rgba(255,255,255,0)');
    ctx.fillStyle = cGrad;
    ctx.beginPath();
    ctx.ellipse(cx, cy, cw, ch, 0, 0, Math.PI * 2);
    ctx.fill();
  }

  // Distant mountain ridges (3 depth layers)
  for (let layer = 0; layer < 3; layer++) {
    const baseY = opts.h * (0.54 + layer * 0.09);
    ctx.beginPath();
    ctx.moveTo(0, opts.h);
    ctx.lineTo(0, baseY);
    const steps = 14;
    for (let s = 1; s <= steps; s++) {
      const x = (s / steps) * opts.w;
      const amp = (opts.h * (0.09 - layer * 0.018));
      const peak =
        Math.sin(s * 1.45 + layer * 2.1 + opts.seedOffset) * amp +
        Math.cos(s * 0.7 + layer) * (amp * 0.45);
      ctx.lineTo(x, baseY - Math.abs(peak));
    }
    ctx.lineTo(opts.w, opts.h);
    ctx.closePath();
    ctx.globalAlpha = 0.42 + layer * 0.24;
    ctx.fillStyle = layer === 0 ? skyMid : layer === 1 ? terrainColor : '#060919';
    ctx.fill();
    ctx.globalAlpha = 1;
  }

  // Reflective water or desert plain on bottom 25%
  const waterY = opts.h * 0.76;
  const reflGrad = ctx.createLinearGradient(0, waterY, 0, opts.h);
  reflGrad.addColorStop(0, terrainColor);
  reflGrad.addColorStop(0.4, skyMid);
  reflGrad.addColorStop(1, skyTop);
  ctx.fillStyle = reflGrad;
  ctx.fillRect(0, waterY, opts.w, opts.h - waterY);

  // Shimmer lines on water/sand
  ctx.strokeStyle = horizonGlow;
  for (let r = 0; r < 14; r++) {
    ctx.globalAlpha = 0.14 + (r % 3) * 0.07;
    ctx.lineWidth = 2;
    const ry = waterY + 14 + r * ((opts.h - waterY) / 15);
    const rw = opts.w * (0.12 + ((r * 7) % 18) / 100);
    ctx.beginPath();
    ctx.moveTo(orbX - rw, ry);
    ctx.lineTo(orbX + rw, ry);
    ctx.stroke();
  }
  ctx.globalAlpha = 1;

  // Architectural / Castle / City skyline silhouette if relevant
  if (subj.includes('castle') || subj.includes('city') || subj.includes('mosque') || subj.includes('palace') || opts.style === 'cyberpunk') {
    ctx.fillStyle = '#070b1a';
    const base = waterY + 4;
    for (let b = 0; b < 9; b++) {
      const bx = opts.w * (0.12 + b * 0.09);
      const bw = opts.w * 0.055;
      const bh = opts.h * (0.08 + ((b * 13 + opts.seedOffset) % 11) * 0.012);
      ctx.fillRect(bx, base - bh, bw, bh);
      // Glowing windows
      ctx.fillStyle = accentColor;
      for (let wy = base - bh + 12; wy < base - 10; wy += 16) {
        ctx.fillRect(bx + bw * 0.25, wy, bw * 0.18, 6);
        ctx.fillRect(bx + bw * 0.58, wy, bw * 0.18, 6);
      }
      ctx.fillStyle = '#070b1a';
    }
  }

  // Framing subtle border & caption
  ctx.filter = 'none';
  if (opts.showCaption && opts.plan.arabicTitle) {
    const padX = Math.round(opts.w * 0.04);
    const boxW = Math.min(opts.w - padX * 2, Math.round(opts.w * 0.78));
    const boxH = 56;
    const bx = (opts.w - boxW) / 2;
    const by = opts.h - boxH - 22;
    drawSafeRoundRect(ctx, bx, by, boxW, boxH, 16);
    ctx.fillStyle = 'rgba(2, 6, 23, 0.78)';
    ctx.fill();
    ctx.strokeStyle = accentColor;
    ctx.lineWidth = 1.5;
    ctx.stroke();

    ctx.direction = 'rtl';
    ctx.textAlign = 'center';
    ctx.fillStyle = '#f8fafc';
    ctx.font = `700 ${Math.max(19, Math.round(opts.w * 0.023))}px Cairo, Tajawal, sans-serif`;
    ctx.fillText(opts.plan.arabicTitle.slice(0, 52), opts.w / 2, by + 35, boxW - 24);
  }

  return canvas.toDataURL('image/png');
}

export const AssemAiImageCreator: React.FC<AssemAiImageCreatorProps> = ({
  cardSurface,
  innerSurface,
  primaryBtn,
  onSaveToSqlWorkspace,
  onToast,
}) => {
  const [prompt, setPrompt] = useState('جبال خضراء في اليمن مع السحاب وقت شروق الشمس');
  const [style, setStyle] = useState('realistic');
  const [aspectRatio, setAspectRatio] = useState<'1:1' | '16:9' | '9:16' | '4:3' | '3:4'>('1:1');
  const [genMode, setGenMode] = useState<'auto' | 'photo' | 'art'>('auto');
  const [showCaption, setShowCaption] = useState(false);
  const [cinematicVignette, setCinematicVignette] = useState(true);
  const [saturation, setSaturation] = useState(112);
  const [showAdvanced, setShowAdvanced] = useState(false);

  const [referenceDataUrl, setReferenceDataUrl] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [variants, setVariants] = useState<Array<{ label: string; dataUrl: string; source: string }>>([]);
  const [selectedVariantIdx, setSelectedVariantIdx] = useState(0);
  const [lastPlan, setLastPlan] = useState<ImagePlan | null>(null);

  const [gallery, setGallery] = useState<GeneratedGalleryItem[]>(() => {
    try {
      const raw = localStorage.getItem(STORAGE_GALLERY_KEY);
      return raw ? (JSON.parse(raw) as GeneratedGalleryItem[]) : [];
    } catch {
      return [];
    }
  });

  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_GALLERY_KEY, JSON.stringify(gallery.slice(0, 12)));
    } catch {
      // ignore storage quota overflow
    }
  }, [gallery]);

  const activeDim = ASPECT_OPTIONS.find((a) => a.id === aspectRatio) || ASPECT_OPTIONS[0];
  const currentResult = variants[selectedVariantIdx] || null;

  const handleUploadReference = (file: File | undefined) => {
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      setReferenceDataUrl(String(reader.result || ''));
      onToast('تم إرفاق الصورة المرجعية لإعادة التصميم');
    };
    reader.readAsDataURL(file);
  };

  const handleGenerate = async () => {
    const clean = prompt.trim();
    if (!clean && !referenceDataUrl) {
      onToast('اكتب وصفاً للصورة أو أرفق صورة مرجعية أولاً');
      return;
    }

    setLoading(true);
    setErrorMsg(null);
    setSelectedVariantIdx(0);

    try {
      const produced: Array<{ label: string; dataUrl: string; source: string }> = [];

      // If reference image uploaded, render remixed styled version cleanly
      if (referenceDataUrl) {
        const remixed = await composePhotoToPng({
          srcDataUrl: referenceDataUrl,
          w: activeDim.w,
          h: activeDim.h,
          titleText: clean,
          showCaption,
          filterPreset: style,
          cinematicVignette,
          saturation,
        });
        produced.push({
          label: 'تصميم معدّل من صورتك المرجعية',
          dataUrl: remixed,
          source: 'تعديل ذكي',
        });
      }

      const res = await fetch('/api/ai/assem-create-image', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          prompt: clean || 'منظر طبيعي خلاب',
          style,
          aspectRatio,
          mode: genMode,
        }),
      });

      if (!res.ok) {
        const errJson = (await res.json().catch(() => ({}))) as { error?: string };
        throw new Error(errJson.error || 'تعذر الاتصال بمحرك الصور');
      }

      const data = (await res.json()) as {
        plan: ImagePlan;
        photos: Array<{ title: string; dataUrl: string; source: string }>;
      };
      setLastPlan(data.plan);

      if (Array.isArray(data.photos) && data.photos.length > 0 && genMode !== 'art') {
        for (let i = 0; i < data.photos.length; i++) {
          const p = data.photos[i];
          try {
            const rendered = await composePhotoToPng({
              srcDataUrl: p.dataUrl,
              w: activeDim.w,
              h: activeDim.h,
              titleText: clean,
              showCaption,
              filterPreset: style,
              cinematicVignette,
              saturation,
            });
            produced.push({
              label: `صورة واقعية ${i + 1}: ${p.title.slice(0, 32)}`,
              dataUrl: rendered,
              source: p.source,
            });
          } catch {
            // Skip single corrupted photo without failing the whole batch
          }
        }
      }

      // Always also provide AI-directed custom artistic scene rendering
      const artDataUrl = renderGeminiArtCanvas({
        plan: data.plan,
        w: activeDim.w,
        h: activeDim.h,
        style,
        showCaption,
        saturation,
        seedOffset: Date.now() % 97,
      });
      if (artDataUrl) {
        produced.push({
          label: 'مشهد فني مرسوم حسب الوصف',
          dataUrl: artDataUrl,
          source: 'ذكاء عاصم الفني',
        });
      }

      if (produced.length === 0) {
        throw new Error('لم يتمكن المحرك من إخراج صورة، جرب توضيح الوصف أكثر.');
      }

      setVariants(produced);
      const compactThumb = await makeGalleryThumbnail(produced[0].dataUrl, 400);
      setGallery((prev) => [
        {
          id: `img-${Date.now()}`,
          prompt: clean,
          style,
          aspectRatio,
          dataUrl: compactThumb,
          sourceLabel: produced[0].source,
          createdAt: Date.now(),
        },
        ...prev.slice(0, 9),
      ]);
      onToast(`تم إنشاء ${produced.length} صور عالية الدقة بنجاح!`);
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'تعذر إنشاء الصورة';
      setErrorMsg(msg);
      onToast(msg);
    } finally {
      setLoading(false);
    }
  };

  const handleDownload = (item: { dataUrl: string; label?: string }) => {
    const a = document.createElement('a');
    a.href = item.dataUrl;
    a.download = `assem-ai-image-${Date.now()}.png`;
    a.click();
    onToast('تم تنزيل الصورة بصيغة PNG بجودة كاملة');
  };

  return (
    <div className={`rounded-2xl border p-4 space-y-4 ${cardSurface}`}>
      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-white/10 pb-3">
        <div>
          <h3 className="font-display font-extrabold text-base text-white flex items-center gap-2">
            <ImageIcon className="w-5 h-5 text-cyan-300" />
            منشئ الصور بالوصف داخل ذكاء عاصم
          </h3>
          <p className="text-[11px] text-slate-400 mt-0.5">
            يكوّن صوراً واقعية وفنية عالية الدقة حسب وصفك مع خيارات أبعاد وفلاتر وإعادة تصميم الصور المرفقة
          </p>
        </div>
        <button
          type="button"
          onClick={() => setShowAdvanced((v) => !v)}
          className="px-3 py-1.5 rounded-xl border border-cyan-400/35 bg-cyan-500/15 text-xs font-bold text-cyan-200 flex items-center gap-1.5 cursor-pointer"
        >
          <SlidersHorizontal className="w-3.5 h-3.5" />
          <span>{showAdvanced ? 'إخفاء الإعدادات المفصلة' : 'إعدادات التصوير المتقدمة'}</span>
        </button>
      </div>

      {/* Prompt + Quick inspirations */}
      <div className="space-y-2.5">
        <textarea
          rows={3}
          value={prompt}
          onChange={(e) => setPrompt(e.target.value)}
          placeholder="صف المشهد بدقة... مثلاً: قصر تاريخي على قمة جبل أخضر في اليمن وسط الضباب الذهبي"
          className={`w-full rounded-xl border px-3.5 py-2.5 text-xs sm:text-sm text-white ${innerSurface}`}
        />
        <div className="flex flex-wrap gap-1.5">
          {PROMPT_INSPIRATIONS.map((idea) => (
            <button
              key={idea}
              type="button"
              onClick={() => setPrompt(idea)}
              className="px-2.5 py-1 rounded-lg bg-slate-900/90 hover:bg-cyan-500/20 border border-white/10 text-[10.5px] text-sky-200 cursor-pointer transition-colors"
            >
              {idea}
            </button>
          ))}
        </div>
      </div>

      {/* Controls Grid */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
        <div>
          <label className="block text-[11px] font-bold text-slate-300 mb-1">نمط الإنشاء</label>
          <select
            value={genMode}
            onChange={(e) => setGenMode(e.target.value as 'auto' | 'photo' | 'art')}
            className={`w-full rounded-xl border px-3 py-2 text-xs text-white ${innerSurface}`}
          >
            <option value="auto">ذكي شامل (واقعي + لوحة فنية)</option>
            <option value="photo">صور واقعية مطابقة للوصف</option>
            <option value="art">رسم فني تخيلي بالذكاء</option>
          </select>
        </div>

        <div>
          <label className="block text-[11px] font-bold text-slate-300 mb-1">الأسلوب والفلتر</label>
          <select
            value={style}
            onChange={(e) => setStyle(e.target.value)}
            className={`w-full rounded-xl border px-3 py-2 text-xs text-white ${innerSurface}`}
          >
            {IMAGE_STYLE_PRESETS.map((s) => (
              <option key={s.id} value={s.id}>
                {s.label}
              </option>
            ))}
          </select>
        </div>

        <div>
          <label className="block text-[11px] font-bold text-slate-300 mb-1">أبعاد الصورة</label>
          <select
            value={aspectRatio}
            onChange={(e) => setAspectRatio(e.target.value as typeof aspectRatio)}
            className={`w-full rounded-xl border px-3 py-2 text-xs text-white ${innerSurface}`}
          >
            {ASPECT_OPTIONS.map((a) => (
              <option key={a.id} value={a.id}>
                {a.label} ({a.w}×{a.h})
              </option>
            ))}
          </select>
        </div>
      </div>

      {/* Advanced Detailed Settings */}
      {showAdvanced && (
        <div className={`rounded-xl border p-3.5 grid grid-cols-1 sm:grid-cols-3 gap-3 ${innerSurface}`}>
          <label className="flex items-center justify-between gap-2 text-xs text-slate-200 cursor-pointer">
            <span>إضافة عنوان عربي مزخرف أسفل الصورة</span>
            <input
              type="checkbox"
              checked={showCaption}
              onChange={(e) => setShowCaption(e.target.checked)}
              className="accent-cyan-400 w-4 h-4"
            />
          </label>

          <label className="flex items-center justify-between gap-2 text-xs text-slate-200 cursor-pointer">
            <span>تظليل وإطار سينمائي حول الحواف</span>
            <input
              type="checkbox"
              checked={cinematicVignette}
              onChange={(e) => setCinematicVignette(e.target.checked)}
              className="accent-cyan-400 w-4 h-4"
            />
          </label>

          <div>
            <div className="flex items-center justify-between text-[11px] text-slate-300 mb-1">
              <span>تشبع الألوان والإضاءة</span>
              <span className="font-bold text-cyan-300">{saturation}%</span>
            </div>
            <input
              type="range"
              min={70}
              max={160}
              value={saturation}
              onChange={(e) => setSaturation(Number(e.target.value))}
              className="w-full accent-cyan-400"
            />
          </div>
        </div>
      )}

      {/* Action Buttons + Reference Photo Upload */}
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex flex-wrap items-center gap-2">
          <label className="px-3 py-2 rounded-xl border border-white/15 bg-slate-900 hover:bg-slate-800 text-xs font-bold text-slate-200 inline-flex items-center gap-1.5 cursor-pointer">
            <Upload className="w-3.5 h-3.5 text-cyan-300" />
            <span>{referenceDataUrl ? 'تغيير الصورة المرجعية' : 'تعديل صورة من جهازك'}</span>
            <input
              type="file"
              accept="image/*"
              className="hidden"
              onChange={(e) => handleUploadReference(e.target.files?.[0])}
            />
          </label>
          {referenceDataUrl && (
            <button
              type="button"
              onClick={() => setReferenceDataUrl(null)}
              className="px-2.5 py-2 rounded-xl bg-rose-500/15 border border-rose-400/30 text-xs text-rose-200 cursor-pointer"
            >
              إزالة المرجع
            </button>
          )}
        </div>

        <button
          type="button"
          onClick={() => void handleGenerate()}
          disabled={loading}
          className={`px-5 py-2.5 rounded-xl text-xs sm:text-sm font-extrabold inline-flex items-center gap-2 cursor-pointer disabled:opacity-50 ${primaryBtn}`}
        >
          {loading ? <Loader2 className="w-4 h-4 animate-spin" /> : <Wand2 className="w-4 h-4" />}
          <span>{loading ? 'جاري التوجيه والتصيير...' : 'إنشاء الصور الآن'}</span>
        </button>
      </div>

      {errorMsg && (
        <div className="rounded-xl border border-rose-400/35 bg-rose-500/15 p-3 text-xs text-rose-200">
          {errorMsg}
        </div>
      )}

      {/* Active Result Viewer */}
      {currentResult && (
        <div className={`rounded-2xl border p-3.5 space-y-3 ${innerSurface}`}>
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex items-center gap-2">
              <Sparkles className="w-4 h-4 text-amber-300" />
              <span className="text-xs font-extrabold text-white">{currentResult.label}</span>
              <span className="px-2 py-0.5 rounded-md bg-cyan-500/15 border border-cyan-400/30 text-[10px] text-cyan-200">
                {currentResult.source}
              </span>
            </div>

            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() =>
                  void onSaveToSqlWorkspace({
                    toolType: 'image_gen',
                    title: prompt.slice(0, 60) || 'صورة ذكاء عاصم',
                    inputSummary: `${style} | ${aspectRatio}`,
                    outputJson: {
                      prompt,
                      plan: lastPlan,
                      source: currentResult.source,
                    },
                  })
                }
                className="px-2.5 py-1.5 rounded-lg bg-slate-950 border border-white/15 text-[11px] font-bold text-amber-200 inline-flex items-center gap-1 cursor-pointer"
              >
                <BookmarkPlus className="w-3.5 h-3.5" />
                <span>حفظ الوصف في SQL</span>
              </button>
              <button
                type="button"
                onClick={() => handleDownload(currentResult)}
                className={`px-3 py-1.5 rounded-lg text-xs font-extrabold inline-flex items-center gap-1.5 cursor-pointer ${primaryBtn}`}
              >
                <Download className="w-3.5 h-3.5" />
                <span>تنزيل PNG</span>
              </button>
            </div>
          </div>

          <div className="rounded-xl overflow-hidden border border-white/10 bg-slate-950 flex items-center justify-center max-h-[440px]">
            <img
              src={currentResult.dataUrl}
              alt={currentResult.label}
              className="max-h-[420px] w-auto object-contain"
            />
          </div>

          {variants.length > 1 && (
            <div className="space-y-1.5">
              <p className="text-[11px] font-bold text-slate-300 flex items-center gap-1">
                <Layers className="w-3.5 h-3.5 text-cyan-300" />
                <span>بدائل منشأة لنفس الوصف ({variants.length}):</span>
              </p>
              <div className="grid grid-cols-2 sm:grid-cols-5 gap-2">
                {variants.map((v, idx) => (
                  <button
                    key={`${v.label}-${idx}`}
                    type="button"
                    onClick={() => setSelectedVariantIdx(idx)}
                    className={`rounded-xl overflow-hidden border-2 transition-all cursor-pointer text-right ${
                      idx === selectedVariantIdx
                        ? 'border-cyan-400 shadow-[0_0_12px_rgba(34,211,238,0.45)]'
                        : 'border-white/15 opacity-80 hover:opacity-100'
                    }`}
                  >
                    <img src={v.dataUrl} alt={v.label} className="w-full h-20 object-cover" />
                    <div className="px-1.5 py-1 bg-slate-950 text-[10px] text-slate-200 truncate">
                      {v.source}
                    </div>
                  </button>
                ))}
              </div>
            </div>
          )}
        </div>
      )}

      {/* Local Gallery */}
      {gallery.length > 0 && (
        <div className={`rounded-xl border p-3 space-y-2.5 ${innerSurface}`}>
          <div className="flex items-center justify-between">
            <h4 className="text-xs font-extrabold text-cyan-200">
              معرض الصور المنشأة على جهازك ({gallery.length})
            </h4>
            <button
              type="button"
              onClick={() => setGallery([])}
              className="text-[11px] text-rose-300 hover:text-rose-200 inline-flex items-center gap-1 cursor-pointer"
            >
              <Trash2 className="w-3.5 h-3.5" />
              <span>مسح السجل</span>
            </button>
          </div>
          <div className="grid grid-cols-2 sm:grid-cols-5 gap-2">
            {gallery.map((g) => (
              <div
                key={g.id}
                className="rounded-xl overflow-hidden border border-white/10 bg-slate-950 flex flex-col"
              >
                <img src={g.dataUrl} alt={g.prompt} className="w-full h-24 object-cover" />
                <div className="p-1.5 flex items-center justify-between gap-1">
                  <span className="text-[10px] text-slate-300 truncate">{g.prompt}</span>
                  <button
                    type="button"
                    onClick={() => handleDownload({ dataUrl: g.dataUrl })}
                    className="p-1 rounded bg-cyan-500/20 text-cyan-200 cursor-pointer shrink-0"
                    title="تنزيل"
                  >
                    <Download className="w-3 h-3" />
                  </button>
                </div>
              </div>
            ))}
          </div>
        </div>
      )}
    </div>
  );
};
