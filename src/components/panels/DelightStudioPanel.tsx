import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  Activity,
  Award,
  Bookmark,
  BookOpen,
  CheckCircle2,
  Cloud,
  Download,
  Feather,
  FolderPlus,
  Headphones,
  MessageCircle,
  Pause,
  Play,
  RotateCcw,
  Share2,
  Sparkles,
  Timer,
  Volume2,
  VolumeX,
} from 'lucide-react';
import { auth, authFetch } from '../../firebase';
import type { MediaFileItem, Novel, SocialPost } from '../../types';
import { playNotificationSound } from '../../utils/soundEngine';
import { saveLocalWorkspaceItem } from '../../utils/localToolsFallback';

interface DelightStudioPanelProps {
  variant?: 'cosmic' | 'whatsapp' | 'facebook';
  userName: string;
  novels: Novel[];
  posts: SocialPost[];
  files: MediaFileItem[];
  bookmarksCount: number;
  favoritesCount: number;
  readingGoalMinutes?: number;
  onAttachToPost: (file: File, caption: string) => void | Promise<void>;
  onAttachToChat: (file: File, caption: string) => void;
  onSaveToVault?: (file: File) => void | Promise<void>;
  onOpenNovels?: () => void;
  onOpenAiHub?: () => void;
  onToast: (msg: string) => void;
}

type QuoteThemeId = 'cosmic' | 'parchment' | 'obsidian' | 'emerald' | 'phoenix';

interface QuoteThemeConfig {
  id: QuoteThemeId;
  label: string;
  bgStops: [string, string, string];
  textColor: string;
  accentColor: string;
  metaColor: string;
  borderColor: string;
}

const QUOTE_THEMES: QuoteThemeConfig[] = [
  {
    id: 'cosmic',
    label: 'السديم الكوني',
    bgStops: ['#08102e', '#1a1149', '#05081d'],
    textColor: '#f8fafc',
    accentColor: '#38bdf8',
    metaColor: '#fde047',
    borderColor: '#22d3ee',
  },
  {
    id: 'parchment',
    label: 'الرق الملكي',
    bgStops: ['#fdf6e3', '#f5e6c4', '#ebd3a0'],
    textColor: '#2c1810',
    accentColor: '#b45309',
    metaColor: '#78350f',
    borderColor: '#d97706',
  },
  {
    id: 'obsidian',
    label: 'ليل الأوبسيديان',
    bgStops: ['#090d16', '#111827', '#030712'],
    textColor: '#f1f5f9',
    accentColor: '#a855f7',
    metaColor: '#e9d5ff',
    borderColor: '#c084fc',
  },
  {
    id: 'emerald',
    label: 'زمرد الواحة',
    bgStops: ['#042f2e', '#064e3b', '#022c22'],
    textColor: '#ecfdf5',
    accentColor: '#34d399',
    metaColor: '#fde68a',
    borderColor: '#10b981',
  },
  {
    id: 'phoenix',
    label: 'شفق العنقاء',
    bgStops: ['#3b0712', '#5b1320', '#18050d'],
    textColor: '#fff1f2',
    accentColor: '#fb923c',
    metaColor: '#fde047',
    borderColor: '#f97316',
  },
];

const QUICK_QUOTES = [
  {
    quote: 'الأدب ليس شيء يُقال ليُنسى، بل شعلة تُسلَّم من جيلٍ إلى جيل حين تنطفئ المصابيح.',
    source: 'وريث العنقاء — عاصم زاهر',
  },
  {
    quote: 'حين تتأمل السماء تكتشف أن الصمت الكوني ليس فراغاً؛ إنه موسيقى هادئة من الإشارات الضوئية.',
    source: 'أسرار الكون — عاصم زاهر',
  },
  {
    quote: 'كل شجرة عظيمة بدأت ببذرة صغيرة وثقت بالضوء رغم ظلمة التراب.',
    source: 'رحلة الأمل — عاصم زاهر',
  },
  {
    quote: 'الكلمة الصادقة أقوى من أي درع معدني، وبها يبدأ كل فجر جديد.',
    source: 'منصة عاصم الأدبية',
  },
];

interface FocusStats {
  completedSessions: number;
  totalMinutes: number;
  lastSessionDate: string;
}

const FOCUS_STORAGE_KEY = 'assem_focus_stats_v1';

function loadFocusStats(): FocusStats {
  try {
    const raw = localStorage.getItem(FOCUS_STORAGE_KEY);
    if (raw) {
      const p = JSON.parse(raw) as Partial<FocusStats>;
      return {
        completedSessions: Number(p.completedSessions) || 0,
        totalMinutes: Number(p.totalMinutes) || 0,
        lastSessionDate: String(p.lastSessionDate || ''),
      };
    }
  } catch {
    // ignore
  }
  return { completedSessions: 0, totalMinutes: 0, lastSessionDate: '' };
}

function wrapCanvasLines(
  ctx: CanvasRenderingContext2D,
  text: string,
  maxWidth: number
): string[] {
  const paragraphs = text.split(/\n+/);
  const lines: string[] = [];
  for (const para of paragraphs) {
    const words = para.trim().split(/\s+/);
    let current = '';
    for (const word of words) {
      const test = current ? `${current} ${word}` : word;
      if (ctx.measureText(test).width > maxWidth && current) {
        lines.push(current);
        current = word;
      } else {
        current = test;
      }
    }
    if (current) lines.push(current);
  }
  return lines;
}

export const DelightStudioPanel: React.FC<DelightStudioPanelProps> = ({
  variant = 'cosmic',
  userName,
  novels,
  posts,
  files,
  bookmarksCount,
  favoritesCount,
  readingGoalMinutes = 30,
  onAttachToPost,
  onAttachToChat,
  onSaveToVault,
  onOpenNovels,
  onOpenAiHub,
  onToast,
}) => {
  const [section, setSection] = useState<'quotes' | 'focus' | 'activity'>('quotes');

  // -------------------------------------------------------------------------
  // 1. QUOTE CARD STUDIO STATE
  // -------------------------------------------------------------------------
  const [quoteText, setQuoteText] = useState(QUICK_QUOTES[0].quote);
  const [quoteAuthor, setQuoteAuthor] = useState(QUICK_QUOTES[0].source);
  const [quoteSignature, setQuoteSignature] = useState(`انتقاء: ${userName}`);
  const [quoteTheme, setQuoteTheme] = useState<QuoteThemeId>('cosmic');
  const [quoteFont, setQuoteFont] = useState<'Amiri' | 'Cairo' | 'Tajawal'>('Amiri');
  const [showOrnament, setShowOrnament] = useState(true);
  const [savingSql, setSavingSql] = useState(false);
  const quoteCanvasRef = useRef<HTMLCanvasElement | null>(null);

  const isWA = variant === 'whatsapp';
  const isFB = variant === 'facebook';

  const cardSurface = isWA
    ? 'bg-[#202c33] border-[#2a3942]'
    : isFB
    ? 'bg-[#242526] border-[#3e4042]'
    : 'bg-slate-950/90 border-cyan-400/35';

  const innerSurface = isWA
    ? 'bg-[#111b21] border-[#2a3942]'
    : isFB
    ? 'bg-[#18191a] border-[#3e4042]'
    : 'bg-slate-900/85 border-white/15';

  const primaryBtn = isWA
    ? 'bg-[#00a884] hover:bg-[#029676] text-[#111b21]'
    : isFB
    ? 'bg-[#1877f2] hover:bg-[#166fe5] text-white'
    : 'bg-gradient-to-r from-amber-400 via-yellow-300 to-cyan-400 text-slate-950';

  // Render Quote Card Canvas live
  useEffect(() => {
    if (section !== 'quotes') return;
    const canvas = quoteCanvasRef.current;
    if (!canvas) return;
    const W = 1080;
    const H = 1080;
    canvas.width = W;
    canvas.height = H;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const theme = QUOTE_THEMES.find((t) => t.id === quoteTheme) ?? QUOTE_THEMES[0];

    // Background Gradient
    const grad = ctx.createLinearGradient(0, 0, W, H);
    grad.addColorStop(0, theme.bgStops[0]);
    grad.addColorStop(0.5, theme.bgStops[1]);
    grad.addColorStop(1, theme.bgStops[2]);
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, W, H);

    // Subtle Nebula / Glow Circles
    const glow1 = ctx.createRadialGradient(220, 220, 20, 220, 220, 420);
    glow1.addColorStop(0, `${theme.accentColor}2e`);
    glow1.addColorStop(1, 'transparent');
    ctx.fillStyle = glow1;
    ctx.fillRect(0, 0, W, H);

    const glow2 = ctx.createRadialGradient(860, 860, 20, 860, 860, 440);
    glow2.addColorStop(0, `${theme.metaColor}22`);
    glow2.addColorStop(1, 'transparent');
    ctx.fillStyle = glow2;
    ctx.fillRect(0, 0, W, H);

    // Ornamental Frames
    ctx.strokeStyle = `${theme.borderColor}aa`;
    ctx.lineWidth = 4;
    ctx.strokeRect(48, 48, W - 96, H - 96);

    if (showOrnament) {
      ctx.strokeStyle = `${theme.metaColor}66`;
      ctx.lineWidth = 2;
      ctx.strokeRect(68, 68, W - 136, H - 136);

      // Decorative Top Emblem
      ctx.fillStyle = theme.metaColor;
      ctx.beginPath();
      ctx.arc(W / 2, 136, 26, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = theme.bgStops[0];
      ctx.font = `bold 34px "${quoteFont}", Cairo, sans-serif`;
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText('❝', W / 2, 139);
    }

    // Main Quote Typography
    ctx.direction = 'rtl';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillStyle = theme.textColor;

    const cleanQuote = quoteText.trim() || 'اكتب اقتباسك الملهم هنا ليظهر بتصميم فني راقٍ...';
    const fontSize = cleanQuote.length > 180 ? 40 : cleanQuote.length > 90 ? 48 : 56;
    ctx.font = `700 ${fontSize}px "${quoteFont}", Cairo, Tajawal, sans-serif`;

    const lines = wrapCanvasLines(ctx, `« ${cleanQuote} »`, W - 220);
    const lineHeight = Math.round(fontSize * 1.65);
    const totalH = lines.length * lineHeight;
    let startY = H / 2 - totalH / 2 + lineHeight / 2 - 20;

    for (const line of lines) {
      ctx.fillText(line, W / 2, startY);
      startY += lineHeight;
    }

    // Divider line
    const divY = Math.min(H - 250, Math.max(H / 2 + totalH / 2 + 30, 740));
    ctx.strokeStyle = `${theme.accentColor}88`;
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.moveTo(W / 2 - 140, divY);
    ctx.lineTo(W / 2 + 140, divY);
    ctx.stroke();

    // Author / Source
    ctx.fillStyle = theme.metaColor;
    ctx.font = `800 32px "Cairo", "${quoteFont}", sans-serif`;
    ctx.fillText(quoteAuthor.trim() || 'منصة عاصم الأدبية', W / 2, divY + 58);

    // Signature & Branding
    ctx.fillStyle = `${theme.textColor}aa`;
    ctx.font = `600 24px "Tajawal", Cairo, sans-serif`;
    ctx.fillText(
      `${quoteSignature.trim() || userName}  •  عاصم — لعالم مزدهر واسع`,
      W / 2,
      H - 108
    );
  }, [section, quoteText, quoteAuthor, quoteSignature, quoteTheme, quoteFont, showOrnament, userName]);

  const exportQuoteFile = useCallback(async (): Promise<{ dataUrl: string; file: File } | null> => {
    const canvas = quoteCanvasRef.current;
    if (!canvas) return null;
    const dataUrl = canvas.toDataURL('image/png');
    const blob = await new Promise<Blob | null>((resolve) =>
      canvas.toBlob((b) => resolve(b), 'image/png')
    );
    if (!blob) return null;
    const file = new File([blob], `assem-quote-${Date.now()}.png`, { type: 'image/png' });
    return { dataUrl, file };
  }, []);

  const handleSaveQuoteToSql = async () => {
    const payload = {
      toolType: 'quote_note',
      title: quoteAuthor.trim() || 'بطاقة اقتباس أدبي',
      inputSummary: quoteText.slice(0, 120),
      outputJson: {
        quote: quoteText,
        author: quoteAuthor,
        signature: quoteSignature,
        theme: quoteTheme,
        font: quoteFont,
      },
    };
    setSavingSql(true);
    try {
      if (auth.currentUser) {
        const res = await authFetch('/api/sql/workspace', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify(payload),
        });
        if (res.ok && (res.headers.get('content-type') || '').includes('application/json')) {
          onToast('تم حفظ الاقتباس في أرشيف Cloud SQL بنجاح!');
          return;
        }
      }
      saveLocalWorkspaceItem(payload);
      onToast('تم حفظ الاقتباس في الأرشيف المحلي للجهاز بنجاح!');
    } catch {
      saveLocalWorkspaceItem(payload);
      onToast('تم حفظ الاقتباس في الأرشيف المحلي للجهاز بنجاح!');
    } finally {
      setSavingSql(false);
    }
  };

  // -------------------------------------------------------------------------
  // 2. POMODORO FOCUS TIMER & WEB AUDIO SOUNDSCAPE MIXER
  // -------------------------------------------------------------------------
  const [focusDurationMin, setFocusDurationMin] = useState(25);
  const [secondsLeft, setSecondsLeft] = useState(25 * 60);
  const [timerRunning, setTimerRunning] = useState(false);
  const [focusStats, setFocusStats] = useState<FocusStats>(loadFocusStats);

  // Soundscape Channels (0..100)
  const [mixerActive, setMixerActive] = useState(false);
  const [volRain, setVolRain] = useState(45);
  const [volCosmic, setVolCosmic] = useState(35);
  const [volOcean, setVolOcean] = useState(25);
  const [volChimes, setVolChimes] = useState(20);

  const audioCtxRef = useRef<AudioContext | null>(null);
  const gainsRef = useRef<{
    rain?: GainNode;
    cosmic?: GainNode;
    ocean?: GainNode;
    chimes?: GainNode;
  }>({});
  const chimeIntervalRef = useRef<number | null>(null);

  const stopSoundscape = useCallback(() => {
    if (chimeIntervalRef.current) {
      window.clearInterval(chimeIntervalRef.current);
      chimeIntervalRef.current = null;
    }
    if (audioCtxRef.current) {
      void audioCtxRef.current.close().catch(() => {});
      audioCtxRef.current = null;
    }
    gainsRef.current = {};
    setMixerActive(false);
  }, []);

  const startSoundscape = useCallback(() => {
    if (audioCtxRef.current) return;
    try {
      const ctx = new AudioContext();
      audioCtxRef.current = ctx;

      // Shared white/brown noise buffer (3 seconds loop)
      const bufSize = ctx.sampleRate * 3;
      const noiseBuf = ctx.createBuffer(1, bufSize, ctx.sampleRate);
      const data = noiseBuf.getChannelData(0);
      let lastOut = 0;
      for (let i = 0; i < bufSize; i++) {
        const white = Math.random() * 2 - 1;
        lastOut = (lastOut + 0.04 * white) / 1.04;
        data[i] = lastOut * 2.5;
      }

      // Channel 1: Soft Rain
      const rainSrc = ctx.createBufferSource();
      rainSrc.buffer = noiseBuf;
      rainSrc.loop = true;
      const rainFilter = ctx.createBiquadFilter();
      rainFilter.type = 'bandpass';
      rainFilter.frequency.value = 1100;
      rainFilter.Q.value = 0.7;
      const rainGain = ctx.createGain();
      rainGain.gain.value = (volRain / 100) * 0.22;
      rainSrc.connect(rainFilter);
      rainFilter.connect(rainGain);
      rainGain.connect(ctx.destination);
      rainSrc.start();
      gainsRef.current.rain = rainGain;

      // Channel 2: Cosmic Warm Pad Drone
      const osc1 = ctx.createOscillator();
      const osc2 = ctx.createOscillator();
      osc1.type = 'sine';
      osc2.type = 'triangle';
      osc1.frequency.value = 110; // A2
      osc2.frequency.value = 164.81; // E3
      const cosmicFilter = ctx.createBiquadFilter();
      cosmicFilter.type = 'lowpass';
      cosmicFilter.frequency.value = 340;
      const cosmicGain = ctx.createGain();
      cosmicGain.gain.value = (volCosmic / 100) * 0.12;
      osc1.connect(cosmicFilter);
      osc2.connect(cosmicFilter);
      cosmicFilter.connect(cosmicGain);
      cosmicGain.connect(ctx.destination);
      osc1.start();
      osc2.start();
      gainsRef.current.cosmic = cosmicGain;

      // Channel 3: Ocean Waves (LFO modulated lowpass noise)
      const oceanSrc = ctx.createBufferSource();
      oceanSrc.buffer = noiseBuf;
      oceanSrc.loop = true;
      const oceanFilter = ctx.createBiquadFilter();
      oceanFilter.type = 'lowpass';
      oceanFilter.frequency.value = 260;
      const lfo = ctx.createOscillator();
      lfo.frequency.value = 0.12; // ~8s wave cycle
      const lfoGain = ctx.createGain();
      lfoGain.gain.value = 170;
      lfo.connect(lfoGain);
      lfoGain.connect(oceanFilter.frequency);
      const oceanGain = ctx.createGain();
      oceanGain.gain.value = (volOcean / 100) * 0.35;
      oceanSrc.connect(oceanFilter);
      oceanFilter.connect(oceanGain);
      oceanGain.connect(ctx.destination);
      oceanSrc.start();
      lfo.start();
      gainsRef.current.ocean = oceanGain;

      // Channel 4: Crystal Chimes (Periodic Pentatonic Bells)
      const chimeGain = ctx.createGain();
      chimeGain.gain.value = (volChimes / 100) * 0.14;
      chimeGain.connect(ctx.destination);
      gainsRef.current.chimes = chimeGain;
      const notes = [523.25, 587.33, 659.25, 783.99, 880, 1046.5];
      chimeIntervalRef.current = window.setInterval(() => {
        if (!audioCtxRef.current || !gainsRef.current.chimes) return;
        const c = audioCtxRef.current;
        const bell = c.createOscillator();
        const env = c.createGain();
        bell.type = 'sine';
        bell.frequency.value = notes[Math.floor(Math.random() * notes.length)];
        const now = c.currentTime;
        env.gain.setValueAtTime(0.001, now);
        env.gain.exponentialRampToValueAtTime(0.45, now + 0.05);
        env.gain.exponentialRampToValueAtTime(0.0001, now + 2.4);
        bell.connect(env);
        env.connect(gainsRef.current.chimes);
        bell.start(now);
        bell.stop(now + 2.45);
      }, 3200);

      setMixerActive(true);
    } catch {
      onToast('تعذر تشغيل محرك الصوتيات في هذا المتصفح');
    }
  }, [onToast, volChimes, volCosmic, volOcean, volRain]);

  useEffect(() => {
    if (gainsRef.current.rain) gainsRef.current.rain.gain.value = (volRain / 100) * 0.22;
  }, [volRain]);
  useEffect(() => {
    if (gainsRef.current.cosmic) gainsRef.current.cosmic.gain.value = (volCosmic / 100) * 0.12;
  }, [volCosmic]);
  useEffect(() => {
    if (gainsRef.current.ocean) gainsRef.current.ocean.gain.value = (volOcean / 100) * 0.35;
  }, [volOcean]);
  useEffect(() => {
    if (gainsRef.current.chimes) gainsRef.current.chimes.gain.value = (volChimes / 100) * 0.14;
  }, [volChimes]);

  useEffect(() => {
    return () => {
      stopSoundscape();
    };
  }, [stopSoundscape]);

  // Timer Countdown
  useEffect(() => {
    if (!timerRunning) return;
    const id = window.setInterval(() => {
      setSecondsLeft((prev) => {
        if (prev <= 1) {
          setTimerRunning(false);
          playNotificationSound('royal-harp', 80);
          setFocusStats((st) => {
            const next: FocusStats = {
              completedSessions: st.completedSessions + 1,
              totalMinutes: st.totalMinutes + focusDurationMin,
              lastSessionDate: new Date().toLocaleDateString('en-GB'),
            };
            try {
              localStorage.setItem(FOCUS_STORAGE_KEY, JSON.stringify(next));
            } catch {}
            return next;
          });
          onToast(`أحسنت! اكتملت جلسة تركيز مدتها ${focusDurationMin} دقيقة`);
          return focusDurationMin * 60;
        }
        return prev - 1;
      });
    }, 1000);
    return () => window.clearInterval(id);
  }, [timerRunning, focusDurationMin, onToast]);

  const minsStr = String(Math.floor(secondsLeft / 60)).padStart(2, '0');
  const secsStr = String(secondsLeft % 60).padStart(2, '0');
  const goalPct = Math.min(
    100,
    Math.round((focusStats.totalMinutes / Math.max(10, readingGoalMinutes)) * 100)
  );

  return (
    <div dir="rtl" className="max-w-5xl mx-auto space-y-5">
      {/* Header & Sub-Navigation */}
      <div className={`rounded-2xl border p-4 sm:p-5 flex flex-wrap items-center justify-between gap-3 ${cardSurface}`}>
        <div className="flex items-center gap-3">
          <div className="w-11 h-11 rounded-2xl bg-gradient-to-br from-amber-400 via-fuchsia-500 to-cyan-400 flex items-center justify-center shadow-[0_0_20px_rgba(251,191,36,0.4)]">
            <Sparkles className="w-5 h-5 text-slate-950" />
          </div>
          <div>
            <h2 className="font-display font-black text-base sm:text-lg text-white">
              واحة الاقتباسات والتركيز والأجواء
            </h2>
            <p className="text-xs text-slate-300">
              صمّم بطاقات اقتباس فنية، امزج الأصوات المحيطية للقراءة، وتابع نشاطك الشخصي
            </p>
          </div>
        </div>

        <div className={`inline-flex flex-wrap rounded-xl border p-1 gap-1 ${innerSurface}`}>
          {[
            { id: 'quotes' as const, label: 'مصمم بطاقات الاقتباسات', Icon: Feather },
            { id: 'focus' as const, label: 'مؤقت التركيز والأجواء الصوتية', Icon: Headphones },
            { id: 'activity' as const, label: 'إنجازاتي وإحصائياتي', Icon: Activity },
          ].map((tab) => {
            const Icon = tab.Icon;
            const active = section === tab.id;
            return (
              <button
                key={tab.id}
                type="button"
                onClick={() => setSection(tab.id)}
                className={`px-3.5 py-2 rounded-lg text-xs font-extrabold flex items-center gap-1.5 cursor-pointer transition-colors ${
                  active ? primaryBtn : 'text-slate-300 hover:text-white'
                }`}
              >
                <Icon className="w-3.5 h-3.5" />
                <span>{tab.label}</span>
              </button>
            );
          })}
        </div>
      </div>

      {/* SECTION 1: QUOTE CARD STUDIO */}
      {section === 'quotes' && (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-start">
          <div className={`lg:col-span-5 rounded-2xl border p-4 sm:p-5 space-y-4 ${cardSurface}`}>
            <div className="space-y-2">
              <label className="text-xs font-extrabold text-amber-200 block">
                نص الاقتباس أو الحكمة الأدبية
              </label>
              <textarea
                rows={4}
                value={quoteText}
                onChange={(e) => setQuoteText(e.target.value)}
                placeholder="اكتب اقتباساً أو عبارة ملهمة..."
                className={`w-full rounded-xl border p-3 text-xs sm:text-sm text-white outline-none focus:border-cyan-400 resize-y ${innerSurface}`}
              />
              <div className="flex flex-wrap gap-1.5">
                {QUICK_QUOTES.map((item, idx) => (
                  <button
                    key={idx}
                    type="button"
                    onClick={() => {
                      setQuoteText(item.quote);
                      setQuoteAuthor(item.source);
                    }}
                    className={`px-2.5 py-1 rounded-lg border text-[10.5px] cursor-pointer truncate max-w-[200px] ${innerSurface} text-cyan-100 hover:border-amber-300/70`}
                  >
                    {item.source}
                  </button>
                ))}
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <label className="space-y-1 block">
                <span className="text-xs text-sky-200">المصدر أو المؤلف</span>
                <input
                  type="text"
                  value={quoteAuthor}
                  onChange={(e) => setQuoteAuthor(e.target.value)}
                  className={`w-full rounded-xl border px-3 py-2 text-xs text-white outline-none focus:border-cyan-400 ${innerSurface}`}
                />
              </label>
              <label className="space-y-1 block">
                <span className="text-xs text-sky-200">توقيعك على البطاقة</span>
                <input
                  type="text"
                  value={quoteSignature}
                  onChange={(e) => setQuoteSignature(e.target.value)}
                  className={`w-full rounded-xl border px-3 py-2 text-xs text-white outline-none focus:border-cyan-400 ${innerSurface}`}
                />
              </label>
            </div>

            <div className="space-y-2">
              <span className="text-xs font-extrabold text-cyan-200 block">
                لوحة ألوان البطاقة وخلفية الخط
              </span>
              <div className="grid grid-cols-2 sm:grid-cols-3 gap-2">
                {QUOTE_THEMES.map((t) => (
                  <button
                    key={t.id}
                    type="button"
                    onClick={() => setQuoteTheme(t.id)}
                    className={`p-2 rounded-xl border text-right flex items-center gap-2 cursor-pointer ${
                      quoteTheme === t.id
                        ? 'border-amber-300 bg-amber-500/20 text-white'
                        : `${innerSurface} text-slate-300`
                    }`}
                  >
                    <span
                      className="w-4 h-4 rounded-md border border-white/30 shrink-0"
                      style={{
                        background: `linear-gradient(135deg, ${t.bgStops[0]}, ${t.accentColor})`,
                      }}
                    />
                    <span className="text-[11px] font-bold truncate">{t.label}</span>
                  </button>
                ))}
              </div>
            </div>

            <div className="grid grid-cols-3 gap-2">
              {(['Amiri', 'Cairo', 'Tajawal'] as const).map((f) => (
                <button
                  key={f}
                  type="button"
                  onClick={() => setQuoteFont(f)}
                  className={`py-2 rounded-xl border text-xs font-bold cursor-pointer ${
                    quoteFont === f
                      ? 'bg-cyan-500/25 border-cyan-400 text-white'
                      : `${innerSurface} text-slate-300`
                  }`}
                >
                  {f === 'Amiri' ? 'أميري الأدبي' : f}
                </button>
              ))}
            </div>

            <label className={`flex items-center justify-between p-3 rounded-xl border cursor-pointer ${innerSurface}`}>
              <span className="text-xs font-bold text-slate-200">
                إظهار الإطار الذهبي وزخرفة الاقتباس
              </span>
              <input
                type="checkbox"
                checked={showOrnament}
                onChange={(e) => setShowOrnament(e.target.checked)}
                className="w-4 h-4 accent-amber-400"
              />
            </label>
          </div>

          {/* Live Quote Canvas Preview & Export */}
          <div className={`lg:col-span-7 rounded-2xl border p-4 sm:p-5 space-y-4 ${cardSurface}`}>
            <div className="flex items-center justify-between">
              <h3 className="font-display font-bold text-sm text-white">
                معاينة بطاقة الاقتباس بدقة عالية (1080×1080)
              </h3>
              <span className="text-[11px] text-amber-300 font-bold">PNG جاهزة للمشاركة</span>
            </div>

            <div className={`rounded-2xl border p-3 flex items-center justify-center ${innerSurface}`}>
              <canvas
                ref={quoteCanvasRef}
                className="w-full max-w-[440px] aspect-square rounded-xl shadow-2xl border border-white/10"
              />
            </div>

            <div className="flex flex-wrap items-center gap-2">
              <button
                type="button"
                onClick={async () => {
                  const res = await exportQuoteFile();
                  if (!res) return;
                  const a = document.createElement('a');
                  a.href = res.dataUrl;
                  a.download = res.file.name;
                  a.click();
                  onToast('تم تنزيل بطاقة الاقتباس بنجاح');
                }}
                className="px-3.5 py-2 rounded-xl bg-amber-500/20 hover:bg-amber-500/35 border border-amber-400/60 text-amber-100 text-xs font-bold flex items-center gap-1.5 cursor-pointer"
              >
                <Download className="w-4 h-4" />
                <span>تنزيل PNG</span>
              </button>

              <button
                type="button"
                onClick={async () => {
                  const res = await exportQuoteFile();
                  if (!res) return;
                  await onAttachToPost(res.file, `❝ ${quoteText} ❞\n— ${quoteAuthor}`);
                }}
                className="px-3.5 py-2 rounded-xl bg-purple-500/20 hover:bg-purple-500/35 border border-purple-400/60 text-purple-100 text-xs font-bold flex items-center gap-1.5 cursor-pointer"
              >
                <Share2 className="w-4 h-4" />
                <span>نشر بالمجتمع</span>
              </button>

              <button
                type="button"
                onClick={async () => {
                  const res = await exportQuoteFile();
                  if (!res) return;
                  onAttachToChat(res.file, `❝ ${quoteText} ❞ — ${quoteAuthor}`);
                }}
                className="px-3.5 py-2 rounded-xl bg-cyan-500/20 hover:bg-cyan-500/35 border border-cyan-400/60 text-cyan-100 text-xs font-bold flex items-center gap-1.5 cursor-pointer"
              >
                <MessageCircle className="w-4 h-4" />
                <span>إرسال بالدردشة</span>
              </button>

              {onSaveToVault && (
                <button
                  type="button"
                  onClick={async () => {
                    const res = await exportQuoteFile();
                    if (!res) return;
                    await onSaveToVault(res.file);
                  }}
                  className="px-3.5 py-2 rounded-xl bg-emerald-500/20 hover:bg-emerald-500/35 border border-emerald-400/60 text-emerald-100 text-xs font-bold flex items-center gap-1.5 cursor-pointer"
                >
                  <FolderPlus className="w-4 h-4" />
                  <span>حفظ بالخزنة</span>
                </button>
              )}

              <button
                type="button"
                disabled={savingSql}
                onClick={() => void handleSaveQuoteToSql()}
                className="px-3.5 py-2 rounded-xl bg-sky-500/20 hover:bg-sky-500/35 border border-sky-400/60 text-sky-100 text-xs font-bold flex items-center gap-1.5 cursor-pointer disabled:opacity-50"
              >
                <Cloud className="w-4 h-4" />
                <span>{savingSql ? 'جاري الحفظ...' : 'أرشيف SQL'}</span>
              </button>
            </div>
          </div>
        </div>
      )}

      {/* SECTION 2: POMODORO FOCUS TIMER & SOUNDSCAPE MIXER */}
      {section === 'focus' && (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
          {/* Focus Pomodoro Timer */}
          <div className={`lg:col-span-5 rounded-2xl border p-5 space-y-5 flex flex-col justify-between ${cardSurface}`}>
            <div className="space-y-2">
              <div className="flex items-center justify-between">
                <h3 className="font-display font-extrabold text-sm sm:text-base text-white flex items-center gap-2">
                  <Timer className="w-4 h-4 text-amber-300" />
                  <span>مؤقت القراءة والتركيز العميق</span>
                </h3>
                <span className="text-xs text-cyan-300 font-bold tabular-nums">
                  {focusStats.completedSessions} جلسة مكتملة
                </span>
              </div>
              <p className="text-xs text-slate-300">
                اختر مدة جلستك وتابع تقدمك نحو هدف القراءة اليومي ({readingGoalMinutes} دقيقة)
              </p>
            </div>

            <div className={`rounded-2xl border p-6 text-center space-y-4 ${innerSurface}`}>
              <div className="text-5xl font-display font-black tracking-wider text-white tabular-nums drop-shadow-[0_0_24px_rgba(34,211,238,0.4)]">
                {minsStr}:{secsStr}
              </div>

              <div className="grid grid-cols-4 gap-2">
                {[15, 25, 45, 60].map((m) => (
                  <button
                    key={m}
                    type="button"
                    onClick={() => {
                      setTimerRunning(false);
                      setFocusDurationMin(m);
                      setSecondsLeft(m * 60);
                    }}
                    className={`py-1.5 rounded-lg border text-xs font-bold cursor-pointer ${
                      focusDurationMin === m
                        ? 'bg-cyan-500/25 border-cyan-400 text-white'
                        : 'bg-slate-950/60 border-white/10 text-slate-300'
                    }`}
                  >
                    {m} د
                  </button>
                ))}
              </div>

              <div className="flex items-center justify-center gap-3 pt-1">
                <button
                  type="button"
                  onClick={() => setTimerRunning((v) => !v)}
                  className={`px-6 py-2.5 rounded-xl font-display font-black text-xs sm:text-sm flex items-center gap-2 cursor-pointer ${primaryBtn}`}
                >
                  {timerRunning ? <Pause className="w-4 h-4" /> : <Play className="w-4 h-4" />}
                  <span>{timerRunning ? 'إيقاف مؤقت' : 'بدء الجلسة'}</span>
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setTimerRunning(false);
                    setSecondsLeft(focusDurationMin * 60);
                  }}
                  className="px-3.5 py-2.5 rounded-xl bg-slate-900 border border-white/15 text-xs font-bold text-slate-200 hover:border-cyan-400/60 flex items-center gap-1.5 cursor-pointer"
                >
                  <RotateCcw className="w-4 h-4" />
                  <span>إعادة</span>
                </button>
              </div>
            </div>

            <div className="space-y-1.5">
              <div className="flex justify-between text-xs">
                <span className="text-sky-200 font-bold">هدف التركيز اليومي</span>
                <span className="text-amber-300 font-bold tabular-nums">
                  {focusStats.totalMinutes} / {readingGoalMinutes} دقيقة ({goalPct}%)
                </span>
              </div>
              <div className="h-2.5 rounded-full bg-slate-900 overflow-hidden border border-white/10">
                <div
                  className="h-full bg-gradient-to-r from-cyan-400 via-purple-400 to-amber-300 transition-all"
                  style={{ width: `${goalPct}%` }}
                />
              </div>
            </div>
          </div>

          {/* Real Web Audio Soundscape Mixer */}
          <div className={`lg:col-span-7 rounded-2xl border p-5 space-y-4 ${cardSurface}`}>
            <div className="flex flex-wrap items-center justify-between gap-3 border-b border-white/10 pb-3">
              <div>
                <h3 className="font-display font-extrabold text-sm sm:text-base text-white flex items-center gap-2">
                  <Headphones className="w-4 h-4 text-cyan-300" />
                  <span>مازج الأصوات المحيطية للقراءة والتأمل</span>
                </h3>
                <p className="text-xs text-slate-300 mt-0.5">
                  توليد صوتي حي نقي بدون استهلاك إنترنت — ادمج المطر مع الفضاء والأمواج كما تحب
                </p>
              </div>

              <button
                type="button"
                onClick={() => (mixerActive ? stopSoundscape() : startSoundscape())}
                className={`px-4 py-2 rounded-xl text-xs font-extrabold flex items-center gap-1.5 cursor-pointer ${
                  mixerActive
                    ? 'bg-rose-600 hover:bg-rose-500 text-white'
                    : 'bg-gradient-to-r from-cyan-500 to-emerald-400 text-slate-950'
                }`}
              >
                {mixerActive ? <VolumeX className="w-4 h-4" /> : <Volume2 className="w-4 h-4" />}
                <span>{mixerActive ? 'إيقاف المزيج الصوتي' : 'تشغيل المزيج الصوتي'}</span>
              </button>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
              {[
                {
                  label: 'مطر هادئ على النافذة',
                  desc: 'تردد دافئ يساعد على الاستغراق في الروايات',
                  val: volRain,
                  setVal: setVolRain,
                  accent: 'accent-cyan-400',
                },
                {
                  label: 'رنين السديم الكوني',
                  desc: 'موجات هارمونية ناعمة للتركيز والكتابة',
                  val: volCosmic,
                  setVal: setVolCosmic,
                  accent: 'accent-purple-400',
                },
                {
                  label: 'أمواج المحيط الهادئة',
                  desc: 'مدّ وجزر إيقاعي بطيء مريح للأعصاب',
                  val: volOcean,
                  setVal: setVolOcean,
                  accent: 'accent-sky-400',
                },
                {
                  label: 'أجراس النجوم البلورية',
                  desc: 'نغمات خماسية متباعدة تضيف لمسة سحرية',
                  val: volChimes,
                  setVal: setVolChimes,
                  accent: 'accent-amber-400',
                },
              ].map((ch) => (
                <div key={ch.label} className={`rounded-xl border p-3.5 space-y-2.5 ${innerSurface}`}>
                  <div className="flex items-center justify-between gap-2">
                    <span className="font-display font-bold text-xs text-white">{ch.label}</span>
                    <span className="text-xs font-bold text-amber-300 tabular-nums">{ch.val}%</span>
                  </div>
                  <p className="text-[11px] text-slate-400">{ch.desc}</p>
                  <input
                    type="range"
                    min={0}
                    max={100}
                    value={ch.val}
                    onChange={(e) => ch.setVal(Number(e.target.value))}
                    className={`w-full ${ch.accent}`}
                  />
                </div>
              ))}
            </div>

            <div className="flex flex-wrap gap-2 pt-1">
              {[
                { label: 'أجواء مكتبة ممطرة', r: 70, c: 20, o: 10, ch: 15 },
                { label: 'تأمل فضائي عميق', r: 10, c: 75, o: 30, ch: 45 },
                { label: 'شاطئ ليلي هادئ', r: 20, c: 20, o: 80, ch: 10 },
              ].map((preset) => (
                <button
                  key={preset.label}
                  type="button"
                  onClick={() => {
                    setVolRain(preset.r);
                    setVolCosmic(preset.c);
                    setVolOcean(preset.o);
                    setVolChimes(preset.ch);
                    if (!mixerActive) startSoundscape();
                    onToast(`تم تطبيق مزيج: ${preset.label}`);
                  }}
                  className={`px-3 py-1.5 rounded-xl border text-xs font-bold cursor-pointer ${innerSurface} text-cyan-200 hover:border-cyan-400/60`}
                >
                  {preset.label}
                </button>
              ))}
            </div>
          </div>
        </div>
      )}

      {/* SECTION 3: PERSONAL ACTIVITY & ACHIEVEMENTS */}
      {section === 'activity' && (
        <div className={`rounded-2xl border p-5 space-y-5 ${cardSurface}`}>
          <div className="flex flex-wrap items-center justify-between gap-2 border-b border-white/10 pb-3">
            <div>
              <h3 className="font-display font-extrabold text-base text-white flex items-center gap-2">
                <Award className="w-5 h-5 text-amber-300" />
                <span>ملخص نشاطك وإنجازاتك في منصة عاصم</span>
              </h3>
              <p className="text-xs text-slate-300 mt-0.5">
                إحصائيات مباشرة من مكتبتك ومنشوراتك وملفاتك وجلسات تركيزك
              </p>
            </div>
          </div>

          <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-5 gap-3">
            {[
              { label: 'الروايات بالمكتبة', value: novels.length, Icon: BookOpen, color: 'text-amber-300' },
              { label: 'إشارات الفصول', value: bookmarksCount, Icon: Bookmark, color: 'text-cyan-300' },
              { label: 'المفضلة المحفوظة', value: favoritesCount, Icon: CheckCircle2, color: 'text-emerald-300' },
              { label: 'المنشورات والوسائط', value: posts.length + files.length, Icon: Share2, color: 'text-purple-300' },
              { label: 'دقائق التركيز', value: focusStats.totalMinutes, Icon: Timer, color: 'text-sky-300' },
            ].map((stat) => {
              const Icon = stat.Icon;
              return (
                <div key={stat.label} className={`rounded-2xl border p-4 space-y-2 ${innerSurface}`}>
                  <Icon className={`w-5 h-5 ${stat.color}`} />
                  <p className="text-2xl font-display font-black text-white tabular-nums">
                    {stat.value}
                  </p>
                  <p className="text-xs text-slate-300">{stat.label}</p>
                </div>
              );
            })}
          </div>

          <div className="flex flex-wrap gap-3 pt-1">
            {onOpenNovels && (
              <button
                type="button"
                onClick={onOpenNovels}
                className={`px-4 py-2 rounded-xl text-xs font-extrabold cursor-pointer ${primaryBtn}`}
              >
                متابعة قراءة الروايات
              </button>
            )}
            {onOpenAiHub && (
              <button
                type="button"
                onClick={onOpenAiHub}
                className="px-4 py-2 rounded-xl bg-purple-500/25 border border-purple-400/50 text-purple-100 text-xs font-extrabold cursor-pointer"
              >
                الانتقال لمركز الذكاء و3D
              </button>
            )}
          </div>
        </div>
      )}
    </div>
  );
};
