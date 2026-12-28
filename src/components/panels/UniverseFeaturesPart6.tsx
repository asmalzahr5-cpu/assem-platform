import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  Camera,
  CheckCircle2,
  Compass,
  Copy,
  Download,
  Headphones,
  KeyRound,
  Languages,
  Loader2,
  Plus,
  RotateCw,
  ScanText,
  SlidersHorizontal,
  Sparkles,
  Volume2,
  VolumeX,
} from 'lucide-react';
import type { UniverseFeatureId } from '../../utils/universeHubStore';
import type { UniverseTabCommonProps } from './UniverseFeaturesPart1';

const FeatureSettingsShell: React.FC<{
  title: string;
  open: boolean;
  onToggle: () => void;
  children: React.ReactNode;
}> = ({ title, open, onToggle, children }) => (
  <div className="rounded-2xl border border-cyan-400/30 bg-slate-900/85 overflow-hidden">
    <button
      type="button"
      onClick={onToggle}
      className="w-full px-4 py-2.5 flex items-center justify-between text-xs font-extrabold text-cyan-200 hover:bg-cyan-500/10 cursor-pointer"
    >
      <span className="flex items-center gap-2">
        <SlidersHorizontal className="w-4 h-4 text-cyan-300" />
        <span>إعدادات {title} المفصلة</span>
      </span>
      <span className="text-[11px] text-amber-200">{open ? 'إخفاء ▲' : 'عرض الإعدادات ▼'}</span>
    </button>
    {open && (
      <div className="p-3.5 border-t border-white/10 grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs">
        {children}
      </div>
    )}
  </div>
);

async function compressImageFileToDataUrl(file: File): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onerror = () => reject(new Error('تعذر قراءة ملف الصورة'));
    reader.onload = () => {
      const img = new Image();
      img.onerror = () => reject(new Error('صيغة الصورة غير مدعومة'));
      img.onload = () => {
        const maxDim = 1400;
        const scale = Math.min(1, maxDim / Math.max(img.width, img.height));
        const w = Math.max(1, Math.round(img.width * scale));
        const h = Math.max(1, Math.round(img.height * scale));
        const canvas = document.createElement('canvas');
        canvas.width = w;
        canvas.height = h;
        const ctx = canvas.getContext('2d');
        if (!ctx) {
          resolve(String(reader.result || ''));
          return;
        }
        ctx.fillStyle = '#ffffff';
        ctx.fillRect(0, 0, w, h);
        ctx.drawImage(img, 0, 0, w, h);
        resolve(canvas.toDataURL('image/jpeg', 0.88));
      };
      img.src = String(reader.result || '');
    };
    reader.readAsDataURL(file);
  });
}

function normalizeArabicAnswer(raw: string): string {
  return raw
    .trim()
    .toLowerCase()
    .replace(/[\u064B-\u065F\u0670]/g, '')
    .replace(/[أإآ]/g, 'ا')
    .replace(/ة/g, 'ه')
    .replace(/ى/g, 'ي')
    .replace(/^ال/, '')
    .replace(/\s+/g, ' ');
}

const BILINGUAL_PRESETS: Array<{
  title: string;
  ar: string;
  enPairs: Array<{ arabic: string; translated: string; phonetic: string }>;
}> = [
  {
    title: 'اقتباس من وريث العنقاء',
    ar: 'في قلب العاصفة يولد الأمل. القراءة تمنح الروح أجنحةً لا تنكسر. كل كتاب نافذة على عالم جديد.',
    enPairs: [
      {
        arabic: 'في قلب العاصفة يولد الأمل.',
        translated: 'In the heart of the storm, hope is born.',
        phonetic: 'إن ذا هارت أوف ذا ستورم، هوب إز بورن',
      },
      {
        arabic: 'القراءة تمنح الروح أجنحةً لا تنكسر.',
        translated: 'Reading gives the soul wings that never break.',
        phonetic: 'ريدينغ غيفز ذا سول وينغز ذات نيفر بريك',
      },
      {
        arabic: 'كل كتاب نافذة على عالم جديد.',
        translated: 'Every book is a window to a new world.',
        phonetic: 'إيفري بوك إز أ ويندو تو أ نيو وورلد',
      },
    ],
  },
  {
    title: 'حوار في مكتبة النجوم',
    ar: 'أين توجد أقدم المخطوطات في القلعة؟ إنها محفوظة في الجناح السماوي الأعلى. لنذهب لقراءتها قبل الفجر.',
    enPairs: [
      {
        arabic: 'أين توجد أقدم المخطوطات في القلعة؟',
        translated: 'Where are the oldest manuscripts in the castle?',
        phonetic: 'وير آر ذا أولدست مانيوسكربتس إن ذا كاسل؟',
      },
      {
        arabic: 'إنها محفوظة في الجناح السماوي الأعلى.',
        translated: 'They are preserved in the upper celestial wing.',
        phonetic: 'ذي آر بريزيرفد إن ذا أبر سيليستيال وينغ',
      },
      {
        arabic: 'لنذهب لقراءتها قبل الفجر.',
        translated: 'Let us go read them before dawn.',
        phonetic: 'ليت أس غو ريد ذيم بيفور دون',
      },
    ],
  },
];

export const UniverseFeaturesPart6: React.FC<
  UniverseTabCommonProps & {
    activeFeature: UniverseFeatureId;
    onAddPost?: (content: string, category?: string) => void | Promise<void>;
  }
> = ({ activeFeature, state, updateState, updateSettings, userName, onToast, onAddPost }) => {
  const [settingsOpen, setSettingsOpen] = useState(false);

  // =========================================================================
  // 23. SMART BOOK PAGE OCR
  // =========================================================================
  const [ocrPreviewUrl, setOcrPreviewUrl] = useState('');
  const [ocrBusy, setOcrBusy] = useState(false);
  const [ocrError, setOcrError] = useState('');
  const [ocrExtractedText, setOcrExtractedText] = useState('');
  const [ocrDetectedLang, setOcrDetectedLang] = useState('');
  const [ocrSummary, setOcrSummary] = useState('');
  const [ocrVocab, setOcrVocab] = useState<Array<{ word: string; meaning: string }>>([]);

  const handleOcrFileChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setOcrError('');
    try {
      const dataUrl = await compressImageFileToDataUrl(file);
      setOcrPreviewUrl(dataUrl);
      setOcrBusy(true);
      const res = await fetch('/api/ai/ocr-book', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          dataUrl,
          fixDiacritics: state.settings.ocrFixDiacritics,
          includeSummary: state.settings.ocrIncludeSummary,
        }),
      });
      const json = (await res.json().catch(() => ({}))) as {
        extractedText?: string;
        detectedLanguage?: string;
        summary?: string;
        vocabulary?: Array<{ word: string; meaning: string }>;
        error?: string;
      };
      if (!res.ok) {
        throw new Error(json.error || 'تعذر تحليل الصورة حالياً');
      }
      const txt = json.extractedText || '';
      setOcrExtractedText(txt);
      setOcrDetectedLang(json.detectedLanguage || 'العربية');
      setOcrSummary(json.summary || '');
      setOcrVocab(Array.isArray(json.vocabulary) ? json.vocabulary : []);
      onToast('تم استخراج النص من صفحة الكتاب بنجاح!');

      if (state.settings.ocrAutoSpeak && txt && 'speechSynthesis' in window) {
        window.speechSynthesis.cancel();
        const u = new SpeechSynthesisUtterance(txt.slice(0, 600));
        u.lang = /[\u0600-\u06FF]/.test(txt) ? 'ar-SA' : 'en-US';
        window.speechSynthesis.speak(u);
      }
    } catch (err) {
      setOcrError(err instanceof Error ? err.message : 'حدث خطأ أثناء قراءة الصورة');
    } finally {
      setOcrBusy(false);
    }
  };

  // =========================================================================
  // 24. BILINGUAL PARALLEL READER & FLASHCARDS
  // =========================================================================
  const [bilingualInput, setBilingualInput] = useState(BILINGUAL_PRESETS[0].ar);
  const [bilingualPairs, setBilingualPairs] = useState<
    Array<{ arabic: string; translated: string; phonetic: string }>
  >(BILINGUAL_PRESETS[0].enPairs);
  const [bilingualBusy, setBilingualBusy] = useState(false);
  const [flippedCardIds, setFlippedCardIds] = useState<Record<string, boolean>>({});

  const speakSentence = (text: string, langCode: 'ar' | 'en' | 'fr' | 'es') => {
    if (!('speechSynthesis' in window)) {
      onToast('المتصفح لا يدعم النطق الصوتي');
      return;
    }
    window.speechSynthesis.cancel();
    const u = new SpeechSynthesisUtterance(text);
    u.lang =
      langCode === 'ar'
        ? 'ar-SA'
        : langCode === 'fr'
        ? 'fr-FR'
        : langCode === 'es'
        ? 'es-ES'
        : 'en-US';
    u.rate = 0.94;
    window.speechSynthesis.speak(u);
  };

  const handleRunBilingualTranslate = async () => {
    const clean = bilingualInput.trim();
    if (!clean) {
      onToast('أدخل نصاً عربياً أولاً');
      return;
    }
    setBilingualBusy(true);
    const targetName =
      state.settings.bilingualTargetLang === 'fr'
        ? 'French'
        : state.settings.bilingualTargetLang === 'es'
        ? 'Spanish'
        : 'English';
    try {
      const res = await fetch('/api/ai/bilingual-translate', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          text: clean,
          targetLang: targetName,
          includePhonetics: state.settings.bilingualShowPhonetics,
        }),
      });
      const json = (await res.json().catch(() => ({}))) as {
        pairs?: Array<{ arabic: string; translated: string; phonetic: string }>;
        flashcards?: Array<{ term: string; meaningAr: string }>;
        error?: string;
      };
      if (!res.ok || !Array.isArray(json.pairs)) {
        throw new Error(json.error || 'تعذر الاتصال بالترجمة السحابية');
      }
      setBilingualPairs(json.pairs);
      if (Array.isArray(json.flashcards) && json.flashcards.length > 0) {
        const added = json.flashcards.map((fc, idx) => ({
          id: `fc-${Date.now()}-${idx}`,
          ar: fc.meaningAr,
          translated: fc.term,
          lang: state.settings.bilingualTargetLang,
          mastered: false,
        }));
        updateState((prev) => ({
          ...prev,
          flashcards: [...added, ...prev.flashcards].slice(0, 24),
        }));
      }
      onToast('تم تجهيز القراءة المزدوجة وتحديث بطاقات الحفظ!');
    } catch (err) {
      onToast(
        err instanceof Error
          ? `${err.message} — تم استخدام النص المحلي للمعاينة`
          : 'تعذر الترجمة السحابية'
      );
    } finally {
      setBilingualBusy(false);
    }
  };

  // =========================================================================
  // 25. SPATIAL 3D AUDIO SOUNDSCAPE (HRTF PannerNode)
  // =========================================================================
  const [spatialPlaying, setSpatialPlaying] = useState(false);
  const [emitterPositions, setEmitterPositions] = useState<
    Array<{ id: string; label: string; emoji: string; x: number; z: number; color: string }>
  >([
    { id: 'narrator', label: 'الراوي', emoji: '🎙️', x: 0, z: -0.58, color: '#38bdf8' },
    { id: 'fire', label: 'نار الموقد', emoji: '🔥', x: -0.62, z: 0.25, color: '#fbbf24' },
    { id: 'wind', label: 'نسيم الليل', emoji: '🌬️', x: 0.62, z: 0.28, color: '#34d399' },
  ]);
  const [draggingNodeId, setDraggingNodeId] = useState<string | null>(null);
  const radarRef = useRef<HTMLDivElement | null>(null);
  const spatialAudioRef = useRef<{
    ctx: AudioContext;
    master: GainNode;
    panners: Record<string, PannerNode>;
  } | null>(null);

  const stopSpatialAudio = () => {
    if (spatialAudioRef.current) {
      spatialAudioRef.current.ctx.close().catch(() => {});
      spatialAudioRef.current = null;
    }
    setSpatialPlaying(false);
  };

  useEffect(() => {
    return () => {
      stopSpatialAudio();
    };
  }, [activeFeature]);

  // Sync panner coordinates whenever radar nodes move
  useEffect(() => {
    const engine = spatialAudioRef.current;
    if (!engine) return;
    const scale = 5.5;
    emitterPositions.forEach((n) => {
      const p = engine.panners[n.id];
      if (p) {
        p.positionX.setTargetAtTime(n.x * scale, engine.ctx.currentTime, 0.04);
        p.positionY.setTargetAtTime(0, engine.ctx.currentTime, 0.04);
        p.positionZ.setTargetAtTime(n.z * scale, engine.ctx.currentTime, 0.04);
      }
    });
  }, [emitterPositions]);

  // Sync master volume
  useEffect(() => {
    const engine = spatialAudioRef.current;
    if (!engine) return;
    engine.master.gain.setTargetAtTime(
      (state.settings.spatialMasterIntensity / 100) * 0.22,
      engine.ctx.currentTime,
      0.06
    );
  }, [state.settings.spatialMasterIntensity]);

  // Optional auto-orbit listener simulation
  useEffect(() => {
    if (!spatialPlaying || state.settings.spatialOrbitSpeed <= 0) return;
    const speed = (state.settings.spatialOrbitSpeed / 100) * 0.04;
    const id = window.setInterval(() => {
      setEmitterPositions((prev) =>
        prev.map((n) => {
          const cos = Math.cos(speed);
          const sin = Math.sin(speed);
          return {
            ...n,
            x: Number((n.x * cos - n.z * sin).toFixed(3)),
            z: Number((n.x * sin + n.z * cos).toFixed(3)),
          };
        })
      );
    }, 60);
    return () => window.clearInterval(id);
  }, [spatialPlaying, state.settings.spatialOrbitSpeed]);

  const startSpatialAudio = () => {
    stopSpatialAudio();
    try {
      const AC =
        window.AudioContext ||
        (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
      if (!AC) {
        onToast('المتصفح لا يدعم WebAudio ثلاثي الأبعاد');
        return;
      }
      const ctx = new AC();
      const master = ctx.createGain();
      master.gain.value = (state.settings.spatialMasterIntensity / 100) * 0.22;
      master.connect(ctx.destination);

      if (state.settings.spatialRoomReverb) {
        const delay = ctx.createDelay();
        delay.delayTime.value = 0.22;
        const fb = ctx.createGain();
        fb.gain.value = 0.28;
        delay.connect(fb);
        fb.connect(delay);
        delay.connect(ctx.destination);
        master.connect(delay);
      }

      const modeFreq =
        state.settings.spatialMode === 'ancient_hall'
          ? 220
          : state.settings.spatialMode === 'cosmic_ship'
          ? 130.81
          : 174.61;

      const panners: Record<string, PannerNode> = {};
      const scale = 5.5;

      emitterPositions.forEach((node) => {
        const panner = ctx.createPanner();
        panner.panningModel = 'HRTF';
        panner.distanceModel = 'inverse';
        panner.refDistance = 1.2;
        panner.maxDistance = 20;
        panner.rolloffFactor = 1.3;
        panner.positionX.value = node.x * scale;
        panner.positionY.value = 0;
        panner.positionZ.value = node.z * scale;
        panner.connect(master);
        panners[node.id] = panner;

        if (node.id === 'narrator') {
          const osc = ctx.createOscillator();
          osc.type = 'sine';
          osc.frequency.value = modeFreq * 1.5;
          const g = ctx.createGain();
          g.gain.value = 0.35;
          osc.connect(g);
          g.connect(panner);
          osc.start();
        } else if (node.id === 'fire') {
          const osc = ctx.createOscillator();
          osc.type = 'triangle';
          osc.frequency.value = modeFreq * 0.5;
          const filter = ctx.createBiquadFilter();
          filter.type = 'lowpass';
          filter.frequency.value = 340;
          const g = ctx.createGain();
          g.gain.value = 0.55;
          osc.connect(filter);
          filter.connect(g);
          g.connect(panner);
          osc.start();
        } else {
          const bufferSize = ctx.sampleRate * 2;
          const noiseBuf = ctx.createBuffer(1, bufferSize, ctx.sampleRate);
          const data = noiseBuf.getChannelData(0);
          for (let i = 0; i < bufferSize; i++) data[i] = Math.random() * 2 - 1;
          const src = ctx.createBufferSource();
          src.buffer = noiseBuf;
          src.loop = true;
          const filter = ctx.createBiquadFilter();
          filter.type = 'bandpass';
          filter.frequency.value = 480;
          filter.Q.value = 2.4;
          const g = ctx.createGain();
          g.gain.value = 0.25;
          src.connect(filter);
          filter.connect(g);
          g.connect(panner);
          src.start();
        }
      });

      spatialAudioRef.current = { ctx, master, panners };
      setSpatialPlaying(true);
    } catch {
      onToast('تعذر تشغيل محرك الصوت المحيطي');
    }
  };

  const updateRadarNodeFromPointer = (clientX: number, clientY: number) => {
    if (!draggingNodeId || !radarRef.current) return;
    const rect = radarRef.current.getBoundingClientRect();
    const nx = ((clientX - rect.left) / rect.width) * 2 - 1;
    const nz = ((clientY - rect.top) / rect.height) * 2 - 1;
    const mag = Math.hypot(nx, nz);
    const clampedX = mag > 0.9 ? (nx / mag) * 0.9 : nx;
    const clampedZ = mag > 0.9 ? (nz / mag) * 0.9 : nz;
    setEmitterPositions((prev) =>
      prev.map((item) =>
        item.id === draggingNodeId
          ? { ...item, x: Number(clampedX.toFixed(3)), z: Number(clampedZ.toFixed(3)) }
          : item
      )
    );
  };

  // =========================================================================
  // 26. TREASURE HUNT & RIDDLES
  // =========================================================================
  const [activeStageIdx, setActiveStageIdx] = useState(0);
  const [riddleAnswerInput, setRiddleAnswerInput] = useState('');
  const [newRiddleTitle, setNewRiddleTitle] = useState('');
  const [newRiddlePrompt, setNewRiddlePrompt] = useState('');
  const [newRiddleAnswer, setNewRiddleAnswer] = useState('');

  const currentStage = state.treasureStages[activeStageIdx] || state.treasureStages[0];
  const solvedCount = state.solvedTreasureIds.length;
  const isCurrentStageSolved = currentStage
    ? state.solvedTreasureIds.includes(currentStage.id)
    : false;

  const handleSolveStage = () => {
    if (!currentStage) return;
    if (isCurrentStageSolved) {
      onToast('لقد فتحتَ صندوق كنز هذه المرحلة مسبقاً!');
      return;
    }
    const guessNorm = normalizeArabicAnswer(riddleAnswerInput);
    const targetNorm = normalizeArabicAnswer(currentStage.answer);
    if (!guessNorm) {
      onToast('اكتب إجابتك لفك شيفرة الصندوق');
      return;
    }
    if (guessNorm === targetNorm || (targetNorm.length >= 3 && guessNorm.includes(targetNorm))) {
      const reward =
        currentStage.rewardCoins +
        (state.settings.treasureDifficulty === 'scholar'
          ? state.settings.treasureCoinBonus
          : Math.round(state.settings.treasureCoinBonus / 2));
      updateState((prev) => ({
        ...prev,
        solvedTreasureIds: [...prev.solvedTreasureIds, currentStage.id],
        coins: prev.coins + reward,
      }));
      setRiddleAnswerInput('');
      onToast(`مبارك! فككتَ الشيفرة وحصلتَ على +${reward} عملة عاصم!`);
    } else {
      onToast('الإجابة غير مطابقة — راجع الدليل والتلميح وحاول مجدداً');
    }
  };

  const fontSizeClass = useMemo(() => {
    if (state.settings.bilingualFontSize === 'sm') return 'text-xs';
    if (state.settings.bilingualFontSize === 'lg') return 'text-base';
    return 'text-sm';
  }, [state.settings.bilingualFontSize]);

  // =========================================================================
  // RENDER ACTIVE FEATURE
  // =========================================================================
  if (activeFeature === 'book_ocr') {
    return (
      <div className="space-y-4">
        <div>
          <h3 className="font-display font-black text-lg text-white flex items-center gap-2">
            <ScanText className="w-5 h-5 text-cyan-300" />
            <span>23. مستخرج النصوص الذكي من الصور والكتب (OCR)</span>
          </h3>
          <p className="text-xs text-slate-300">
            صوّر صفحة كتاب أو ارفع لقطة شاشة لتحويلها فوراً إلى نص قابل للتعديل والقراءة الصوتية والملخص
          </p>
        </div>

        <label className="flex flex-col items-center justify-center gap-2 rounded-3xl border-2 border-dashed border-cyan-400/45 bg-slate-900/70 hover:bg-cyan-500/10 p-6 cursor-pointer transition-colors">
          <Camera className="w-8 h-8 text-amber-300" />
          <span className="font-display font-extrabold text-sm text-white">
            اضغط لرفع صورة صفحة كتاب أو التقاطها بالكاميرا
          </span>
          <span className="text-[11px] text-slate-400">
            يدعم النصوص العربية والإنجليزية والمطبوعة بجودة عالية
          </span>
          <input
            type="file"
            accept="image/*"
            capture="environment"
            onChange={handleOcrFileChange}
            className="hidden"
          />
        </label>

        {ocrBusy && (
          <div className="rounded-2xl border border-cyan-400/35 bg-cyan-950/30 p-4 flex items-center justify-center gap-2 text-xs font-bold text-cyan-200">
            <Loader2 className="w-4 h-4 animate-spin" />
            <span>جاري مسح الصفحة واستخراج النص وتنسيقه...</span>
          </div>
        )}

        {ocrError && (
          <div className="rounded-2xl border border-rose-400/45 bg-rose-950/30 px-4 py-3 text-xs text-rose-200">
            {ocrError}
          </div>
        )}

        {(ocrPreviewUrl || ocrExtractedText) && (
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-3">
            {ocrPreviewUrl && (
              <div className="lg:col-span-4 rounded-2xl border border-white/15 bg-slate-950 p-2">
                <img
                  src={ocrPreviewUrl}
                  alt="معاينة الصفحة"
                  className="w-full max-h-64 object-contain rounded-xl"
                />
              </div>
            )}
            <div className={`${ocrPreviewUrl ? 'lg:col-span-8' : 'lg:col-span-12'} space-y-3`}>
              <div className="rounded-2xl border border-white/15 bg-slate-900/85 p-3.5 space-y-2">
                <div className="flex items-center justify-between text-[11px]">
                  <span className="font-extrabold text-amber-300">
                    النص المستخرج ({ocrDetectedLang || 'مختلط'})
                  </span>
                  <div className="flex items-center gap-1.5">
                    <button
                      type="button"
                      onClick={() => {
                        if (!ocrExtractedText) return;
                        navigator.clipboard?.writeText(ocrExtractedText).catch(() => {});
                        onToast('تم نسخ النص المستخرج!');
                      }}
                      className="px-2.5 py-1 rounded-lg bg-slate-950 border border-white/15 text-slate-200 inline-flex items-center gap-1 cursor-pointer"
                    >
                      <Copy className="w-3 h-3" />
                      <span>نسخ</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        if (!ocrExtractedText || !('speechSynthesis' in window)) return;
                        window.speechSynthesis.cancel();
                        const u = new SpeechSynthesisUtterance(ocrExtractedText.slice(0, 1200));
                        u.lang = /[\u0600-\u06FF]/.test(ocrExtractedText) ? 'ar-SA' : 'en-US';
                        window.speechSynthesis.speak(u);
                      }}
                      className="px-2.5 py-1 rounded-lg bg-cyan-500/20 border border-cyan-400/40 text-cyan-200 inline-flex items-center gap-1 cursor-pointer"
                    >
                      <Volume2 className="w-3 h-3" />
                      <span>استماع</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        if (!ocrExtractedText) return;
                        const blob = new Blob([ocrExtractedText], {
                          type: 'text/plain;charset=utf-8',
                        });
                        const url = URL.createObjectURL(blob);
                        const a = document.createElement('a');
                        a.href = url;
                        a.download = 'extracted-page.txt';
                        a.click();
                        URL.revokeObjectURL(url);
                      }}
                      className="px-2.5 py-1 rounded-lg bg-amber-400/20 border border-amber-300/40 text-amber-200 inline-flex items-center gap-1 cursor-pointer"
                    >
                      <Download className="w-3 h-3" />
                      <span>TXT</span>
                    </button>
                  </div>
                </div>
                <textarea
                  rows={5}
                  value={ocrExtractedText}
                  onChange={(e) => setOcrExtractedText(e.target.value)}
                  className="w-full rounded-xl border border-white/10 bg-slate-950 p-3 text-xs text-slate-100 leading-relaxed"
                />
                {ocrSummary && (
                  <p className="text-xs text-emerald-200 bg-emerald-950/35 border border-emerald-400/30 rounded-xl p-2.5">
                    <span className="font-extrabold">الملخص: </span>
                    {ocrSummary}
                  </p>
                )}
                {ocrVocab.length > 0 && (
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                    {ocrVocab.map((v, idx) => (
                      <div
                        key={idx}
                        className="rounded-xl border border-white/10 bg-slate-950/80 px-3 py-2 text-[11px]"
                      >
                        <span className="font-black text-amber-300">{v.word}: </span>
                        <span className="text-slate-200">{v.meaning}</span>
                      </div>
                    ))}
                  </div>
                )}
                {onAddPost && ocrExtractedText && (
                  <button
                    type="button"
                    onClick={() => {
                      onAddPost(
                        `مقتطف مستخرج من كتابي عبر قارئ الصور في منصة عاصم 📖:\n«${ocrExtractedText.slice(0, 280)}»`,
                        'اقتباسات'
                      );
                      onToast('تم نشر المقتطف المستخرج في المنشورات!');
                    }}
                    className="px-3 py-1.5 rounded-xl bg-gradient-to-r from-cyan-400 to-sky-500 text-slate-950 font-black text-xs cursor-pointer"
                  >
                    نشر المقتطف بالمنشورات
                  </button>
                )}
              </div>
            </div>
          </div>
        )}

        <FeatureSettingsShell
          title="مستخرج النصوص (OCR)"
          open={settingsOpen}
          onToggle={() => setSettingsOpen((v) => !v)}
        >
          <label className="flex items-center gap-2 text-slate-200 cursor-pointer">
            <input
              type="checkbox"
              checked={state.settings.ocrFixDiacritics}
              onChange={(e) => updateSettings('ocrFixDiacritics', e.target.checked)}
              className="accent-cyan-400"
            />
            <span>تنسيق السطور المكسورة وعلامات الترقيم</span>
          </label>
          <label className="flex items-center gap-2 text-slate-200 cursor-pointer">
            <input
              type="checkbox"
              checked={state.settings.ocrIncludeSummary}
              onChange={(e) => updateSettings('ocrIncludeSummary', e.target.checked)}
              className="accent-amber-400"
            />
            <span>توليد ملخص وشرح للمفردات الصعبة</span>
          </label>
          <label className="flex items-center gap-2 text-slate-200 cursor-pointer">
            <input
              type="checkbox"
              checked={state.settings.ocrAutoSpeak}
              onChange={(e) => updateSettings('ocrAutoSpeak', e.target.checked)}
              className="accent-emerald-400"
            />
            <span>قراءة النص المستخرج صوتياً فورياً</span>
          </label>
        </FeatureSettingsShell>
      </div>
    );
  }

  if (activeFeature === 'bilingual_reader') {
    return (
      <div className="space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <h3 className="font-display font-black text-lg text-white flex items-center gap-2">
              <Languages className="w-5 h-5 text-amber-300" />
              <span>24. القارئ المزدوج لتعلم اللغات وبطاقات الحفظ</span>
            </h3>
            <p className="text-xs text-slate-300">
              اقرأ فقرات الأدب مترجمةً جنباً إلى جنب مع النطق الصوتي وبطاقات المراجعة الذكية
            </p>
          </div>
          <select
            value={state.settings.bilingualTargetLang}
            onChange={(e) =>
              updateSettings('bilingualTargetLang', e.target.value as 'en' | 'fr' | 'es')
            }
            className="rounded-xl border border-amber-300/40 bg-slate-950 px-3 py-1.5 text-xs font-bold text-amber-200"
          >
            <option value="en">العربية ↔ الإنجليزية (EN)</option>
            <option value="fr">العربية ↔ الفرنسية (FR)</option>
            <option value="es">العربية ↔ الإسبانية (ES)</option>
          </select>
        </div>

        <div className="rounded-2xl border border-white/15 bg-slate-900/80 p-3.5 space-y-2.5">
          <div className="flex flex-wrap gap-1.5">
            {BILINGUAL_PRESETS.map((pr, i) => (
              <button
                key={i}
                type="button"
                onClick={() => {
                  setBilingualInput(pr.ar);
                  setBilingualPairs(pr.enPairs);
                }}
                className="px-2.5 py-1 rounded-lg border border-cyan-400/35 bg-cyan-500/10 text-[11px] font-bold text-cyan-200 cursor-pointer"
              >
                {pr.title}
              </button>
            ))}
          </div>
          <textarea
            rows={2}
            value={bilingualInput}
            onChange={(e) => setBilingualInput(e.target.value)}
            placeholder="ألصق أي فقرة عربية لترجمتها جملةً بجملة..."
            className="w-full rounded-xl border border-white/15 bg-slate-950 px-3 py-2 text-xs text-white"
          />
          <button
            type="button"
            disabled={bilingualBusy}
            onClick={handleRunBilingualTranslate}
            className="px-4 py-2 rounded-xl bg-gradient-to-r from-amber-300 to-cyan-400 text-slate-950 font-black text-xs inline-flex items-center gap-1.5 cursor-pointer disabled:opacity-60"
          >
            {bilingualBusy ? (
              <Loader2 className="w-4 h-4 animate-spin" />
            ) : (
              <Sparkles className="w-4 h-4" />
            )}
            <span>تحليل وترجمة متوازية</span>
          </button>
        </div>

        {/* Parallel Sentence Cards */}
        <div className="space-y-2">
          {bilingualPairs.map((pair, idx) => (
            <div
              key={idx}
              onClick={() => {
                if (state.settings.bilingualClickAutoSpeak) {
                  speakSentence(pair.translated, state.settings.bilingualTargetLang);
                }
              }}
              className="rounded-2xl border border-white/10 bg-slate-900/75 hover:border-cyan-400/45 p-3 grid grid-cols-1 md:grid-cols-2 gap-3 cursor-pointer"
            >
              <div className="flex items-start justify-between gap-2">
                <p className={`${fontSizeClass} font-bold text-white leading-relaxed`}>
                  {pair.arabic}
                </p>
                <button
                  type="button"
                  onClick={(e) => {
                    e.stopPropagation();
                    speakSentence(pair.arabic, 'ar');
                  }}
                  className="p-1.5 rounded-lg bg-slate-950 text-cyan-300 shrink-0 cursor-pointer"
                  aria-label="نطق عربي"
                >
                  <Volume2 className="w-3.5 h-3.5" />
                </button>
              </div>
              <div dir="ltr" className="text-left flex items-start justify-between gap-2">
                <div>
                  <p className={`${fontSizeClass} font-bold text-amber-200 leading-relaxed`}>
                    {pair.translated}
                  </p>
                  {state.settings.bilingualShowPhonetics && pair.phonetic && (
                    <p dir="rtl" className="text-[11px] text-slate-400 mt-0.5">
                      النطق: {pair.phonetic}
                    </p>
                  )}
                </div>
                <button
                  type="button"
                  onClick={(e) => {
                    e.stopPropagation();
                    speakSentence(pair.translated, state.settings.bilingualTargetLang);
                  }}
                  className="p-1.5 rounded-lg bg-slate-950 text-amber-300 shrink-0 cursor-pointer"
                  aria-label="نطق مترجم"
                >
                  <Volume2 className="w-3.5 h-3.5" />
                </button>
              </div>
            </div>
          ))}
        </div>

        {/* Interactive Flashcards */}
        <div className="rounded-2xl border border-cyan-400/25 bg-slate-900/80 p-3.5 space-y-2.5">
          <div className="flex items-center justify-between text-xs font-extrabold text-cyan-200">
            <span>بطاقات المفردات الذكية (اضغط على البطاقة لقلبها)</span>
            <span className="text-emerald-300">
              المتقنة: {state.flashcards.filter((f) => f.mastered).length} / {state.flashcards.length}
            </span>
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
            {state.flashcards.slice(0, 6).map((fc) => {
              const flipped = Boolean(flippedCardIds[fc.id]);
              return (
                <div
                  key={fc.id}
                  onClick={() =>
                    setFlippedCardIds((p) => ({ ...p, [fc.id]: !p[fc.id] }))
                  }
                  className={`rounded-xl border p-3 text-center cursor-pointer transition-all ${
                    fc.mastered
                      ? 'border-emerald-400/45 bg-emerald-950/25'
                      : 'border-white/15 bg-slate-950'
                  }`}
                >
                  <p className="text-[10px] text-slate-400 mb-1 flex items-center justify-center gap-1">
                    <RotateCw className="w-3 h-3" />
                    <span>{flipped ? 'المعنى بالعربية' : fc.lang.toUpperCase()}</span>
                  </p>
                  <p className="font-display font-black text-xs text-white min-h-[28px] flex items-center justify-center">
                    {flipped ? fc.ar : fc.translated}
                  </p>
                  <button
                    type="button"
                    onClick={(e) => {
                      e.stopPropagation();
                      updateState((prev) => ({
                        ...prev,
                        flashcards: prev.flashcards.map((item) =>
                          item.id === fc.id ? { ...item, mastered: !item.mastered } : item
                        ),
                      }));
                    }}
                    className={`mt-2 px-2.5 py-0.5 rounded-lg text-[10px] font-bold cursor-pointer ${
                      fc.mastered
                        ? 'bg-emerald-400 text-slate-950'
                        : 'bg-slate-800 text-slate-300'
                    }`}
                  >
                    {fc.mastered ? '✓ متقنة' : 'تحديد كمتقنة'}
                  </button>
                </div>
              );
            })}
          </div>
        </div>

        <FeatureSettingsShell
          title="القارئ المزدوج"
          open={settingsOpen}
          onToggle={() => setSettingsOpen((v) => !v)}
        >
          <div>
            <label className="block text-slate-300 mb-1">حجم خط الجمل المتوازية</label>
            <select
              value={state.settings.bilingualFontSize}
              onChange={(e) =>
                updateSettings('bilingualFontSize', e.target.value as 'sm' | 'md' | 'lg')
              }
              className="w-full rounded-xl bg-slate-950 border border-white/15 px-3 py-1.5 text-white"
            >
              <option value="sm">مدمج (صغير)</option>
              <option value="md">متوازن (متوسط)</option>
              <option value="lg">مريح (كبير)</option>
            </select>
          </div>
          <label className="flex items-center gap-2 text-slate-200 cursor-pointer pt-2">
            <input
              type="checkbox"
              checked={state.settings.bilingualShowPhonetics}
              onChange={(e) => updateSettings('bilingualShowPhonetics', e.target.checked)}
              className="accent-amber-400"
            />
            <span>إظهار دليل النطق الصوتي بالعربية</span>
          </label>
          <label className="flex items-center gap-2 text-slate-200 cursor-pointer">
            <input
              type="checkbox"
              checked={state.settings.bilingualClickAutoSpeak}
              onChange={(e) => updateSettings('bilingualClickAutoSpeak', e.target.checked)}
              className="accent-cyan-400"
            />
            <span>نطق الجملة تلقائياً عند النقر على البطاقة</span>
          </label>
        </FeatureSettingsShell>
      </div>
    );
  }

  if (activeFeature === 'spatial_audio') {
    return (
      <div className="space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <h3 className="font-display font-black text-lg text-white flex items-center gap-2">
              <Headphones className="w-5 h-5 text-emerald-400" />
              <span>25. مسرح الصوت المحيطي ثلاثي الأبعاد (HRTF 3D Audio)</span>
            </h3>
            <p className="text-xs text-slate-300">
              اسحب مصادر الصوت حولك على الرادار لتسمع تحركها الحقيقي في الفراغ بالسماعات!
            </p>
          </div>
          <button
            type="button"
            onClick={spatialPlaying ? stopSpatialAudio : startSpatialAudio}
            className={`px-4 py-2 rounded-xl font-black text-xs inline-flex items-center gap-1.5 cursor-pointer ${
              spatialPlaying
                ? 'bg-rose-500 text-white'
                : 'bg-gradient-to-r from-emerald-400 to-cyan-400 text-slate-950'
            }`}
          >
            {spatialPlaying ? <VolumeX className="w-4 h-4" /> : <Volume2 className="w-4 h-4" />}
            <span>{spatialPlaying ? 'إيقاف الصوت المحيطي' : 'تشغيل المحيط ثلاثي الأبعاد'}</span>
          </button>
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-12 gap-4 items-center">
          {/* Interactive 2D Acoustic Radar Pad */}
          <div className="lg:col-span-7 flex justify-center">
            <div
              ref={radarRef}
              onPointerMove={(e) => updateRadarNodeFromPointer(e.clientX, e.clientY)}
              onPointerUp={() => setDraggingNodeId(null)}
              onPointerLeave={() => setDraggingNodeId(null)}
              className="relative w-72 h-72 sm:w-80 sm:h-80 rounded-full border-2 border-cyan-400/45 bg-radial from-cyan-950/50 via-slate-950 to-slate-950 select-none touch-none overflow-hidden shadow-[0_0_40px_rgba(34,211,238,0.18)]"
            >
              <div className="absolute inset-8 rounded-full border border-white/10 pointer-events-none" />
              <div className="absolute inset-16 rounded-full border border-white/10 pointer-events-none" />
              <div className="absolute inset-y-0 left-1/2 w-px bg-white/10 pointer-events-none" />
              <div className="absolute inset-x-0 top-1/2 h-px bg-white/10 pointer-events-none" />

              {/* Listener Center */}
              <div className="absolute left-1/2 top-1/2 -translate-x-1/2 -translate-y-1/2 w-11 h-11 rounded-full bg-amber-400/20 border-2 border-amber-300 flex items-center justify-center text-lg pointer-events-none">
                🎧
              </div>

              {/* Draggable Emitter Nodes */}
              {emitterPositions.map((node) => {
                const leftPct = ((node.x + 1) / 2) * 100;
                const topPct = ((node.z + 1) / 2) * 100;
                return (
                  <button
                    key={node.id}
                    type="button"
                    onPointerDown={(e) => {
                      e.stopPropagation();
                      setDraggingNodeId(node.id);
                    }}
                    style={{
                      left: `${leftPct}%`,
                      top: `${topPct}%`,
                      borderColor: node.color,
                    }}
                    className="absolute -translate-x-1/2 -translate-y-1/2 px-2.5 py-1.5 rounded-2xl border-2 bg-slate-900/95 text-white text-xs font-extrabold shadow-lg cursor-grab active:cursor-grabbing flex items-center gap-1"
                  >
                    <span>{node.emoji}</span>
                    <span>{node.label}</span>
                  </button>
                );
              })}
            </div>
          </div>

          {/* Emitter Coordinates & Quick Presets */}
          <div className="lg:col-span-5 space-y-2.5">
            <div className="rounded-2xl border border-white/15 bg-slate-900/80 p-3.5 space-y-2">
              <p className="text-xs font-extrabold text-cyan-200">مواقع المصادر في الفراغ (HRTF)</p>
              {emitterPositions.map((n) => (
                <div
                  key={n.id}
                  className="flex items-center justify-between text-xs bg-slate-950 rounded-xl px-3 py-2 border border-white/10"
                >
                  <span className="font-bold text-white">
                    {n.emoji} {n.label}
                  </span>
                  <span dir="ltr" className="text-[11px] font-mono text-amber-200">
                    X:{(n.x * 5).toFixed(1)}m | Z:{(n.z * 5).toFixed(1)}m
                  </span>
                </div>
              ))}
              <button
                type="button"
                onClick={() =>
                  setEmitterPositions([
                    { id: 'narrator', label: 'الراوي', emoji: '🎙️', x: 0, z: -0.58, color: '#38bdf8' },
                    { id: 'fire', label: 'نار الموقد', emoji: '🔥', x: -0.62, z: 0.25, color: '#fbbf24' },
                    { id: 'wind', label: 'نسيم الليل', emoji: '🌬️', x: 0.62, z: 0.28, color: '#34d399' },
                  ])
                }
                className="w-full py-1.5 rounded-xl border border-white/15 bg-slate-800 text-xs font-bold text-slate-200 cursor-pointer"
              >
                إعادة توزيع المصادر حول المستمع
              </button>
            </div>
          </div>
        </div>

        <FeatureSettingsShell
          title="الصوت المحيطي 3D"
          open={settingsOpen}
          onToggle={() => setSettingsOpen((v) => !v)}
        >
          <div>
            <label className="block text-slate-300 mb-1">بيئة الرنين الصوتي</label>
            <select
              value={state.settings.spatialMode}
              onChange={(e) =>
                updateSettings(
                  'spatialMode',
                  e.target.value as 'night_camp' | 'ancient_hall' | 'cosmic_ship'
                )
              }
              className="w-full rounded-xl bg-slate-950 border border-white/15 px-3 py-1.5 text-white"
            >
              <option value="night_camp">مخيم ليلي مفتوح</option>
              <option value="ancient_hall">بهو قصر حجري صداح</option>
              <option value="cosmic_ship">قمرة مركبة فضائية</option>
            </select>
          </div>
          <div>
            <label className="block text-slate-300 mb-1">
              سرعة دوران المصادر ({state.settings.spatialOrbitSpeed}%)
            </label>
            <input
              type="range"
              min={0}
              max={100}
              value={state.settings.spatialOrbitSpeed}
              onChange={(e) => updateSettings('spatialOrbitSpeed', Number(e.target.value))}
              className="w-full accent-emerald-400"
            />
          </div>
          <div>
            <label className="block text-slate-300 mb-1">
              الشدة الكلية للصوت ({state.settings.spatialMasterIntensity}%)
            </label>
            <input
              type="range"
              min={10}
              max={100}
              value={state.settings.spatialMasterIntensity}
              onChange={(e) => updateSettings('spatialMasterIntensity', Number(e.target.value))}
              className="w-full accent-cyan-400"
            />
          </div>
          <label className="flex items-center gap-2 text-slate-200 cursor-pointer pt-2">
            <input
              type="checkbox"
              checked={state.settings.spatialRoomReverb}
              onChange={(e) => updateSettings('spatialRoomReverb', e.target.checked)}
              className="accent-amber-400"
            />
            <span>تفعيل الصدى العميق للغرفة (Reverb)</span>
          </label>
        </FeatureSettingsShell>
      </div>
    );
  }

  // =========================================================================
  // 26. TREASURE MAP & ENCRYPTED RIDDLES
  // =========================================================================
  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div>
          <h3 className="font-display font-black text-lg text-white flex items-center gap-2">
            <Compass className="w-5 h-5 text-amber-300" />
            <span>26. خريطة الكنوز والألغاز الأدبية المشفّرة</span>
          </h3>
          <p className="text-xs text-slate-300">
            فكّ الشيفرات المتسلسلة عبر الخريطة لتحصد صناديق عملات عاصم الذهبية
          </p>
        </div>
        <span className="px-3 py-1 rounded-xl bg-amber-500/15 border border-amber-300/40 text-xs font-extrabold text-amber-200">
          🏆 {solvedCount} / {state.treasureStages.length} كنز مفتوح
        </span>
      </div>

      {/* Visual Treasure Map Path */}
      <div className="rounded-2xl border border-amber-300/30 bg-gradient-to-r from-amber-950/40 via-slate-900 to-cyan-950/40 p-3 flex flex-wrap items-center justify-center gap-2">
        {state.treasureStages.map((st, idx) => {
          const solved = state.solvedTreasureIds.includes(st.id);
          const active = idx === activeStageIdx;
          return (
            <button
              key={st.id}
              type="button"
              onClick={() => setActiveStageIdx(idx)}
              className={`px-3 py-2 rounded-xl border text-xs font-extrabold inline-flex items-center gap-1.5 cursor-pointer transition-all ${
                active
                  ? 'border-amber-300 bg-amber-400/25 text-white scale-105'
                  : solved
                  ? 'border-emerald-400/50 bg-emerald-500/15 text-emerald-200'
                  : 'border-white/15 bg-slate-950/80 text-slate-300'
              }`}
            >
              {solved ? (
                <CheckCircle2 className="w-4 h-4 text-emerald-300" />
              ) : (
                <KeyRound className="w-4 h-4 text-amber-300" />
              )}
              <span>محطة {idx + 1}</span>
            </button>
          );
        })}
      </div>

      {currentStage && (
        <div className="rounded-2xl border border-white/15 bg-slate-900/85 p-4 space-y-3">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h4 className="font-display font-black text-base text-amber-200">
              {currentStage.title}
            </h4>
            <span className="px-2.5 py-1 rounded-lg bg-emerald-500/15 border border-emerald-400/35 text-[11px] font-bold text-emerald-200">
              الجائزة: +{currentStage.rewardCoins} عملة
            </span>
          </div>
          <p className="text-xs text-cyan-200">{currentStage.clue}</p>
          <div className="rounded-xl border border-amber-300/35 bg-slate-950 p-3 text-sm font-bold text-white leading-relaxed">
            {currentStage.cipherPrompt}
          </div>

          {state.settings.treasureShowHints && (
            <p className="text-[11px] text-amber-200/90 bg-amber-500/10 rounded-xl px-3 py-2 border border-amber-400/25">
              💡 تلميح مساعد: {currentStage.hint}
            </p>
          )}

          {isCurrentStageSolved ? (
            <div className="rounded-xl border border-emerald-400/45 bg-emerald-950/30 p-3 text-xs font-extrabold text-emerald-200 flex items-center justify-between">
              <span>✓ تم فتح صندوق هذه المحطة! كلمة السر: «{currentStage.answer}»</span>
              {onAddPost && (
                <button
                  type="button"
                  onClick={() => {
                    onAddPost(
                      `فككتُ شيفرة «${currentStage.title}» في خريطة كنوز منصة عاصم! من يتحدّى اللغز التالي؟ 🗺️💎`,
                      'ألعاب'
                    );
                    onToast('تم نشر إنجازك في خريطة الكنوز!');
                  }}
                  className="px-2.5 py-1 rounded-lg bg-emerald-400 text-slate-950 font-black text-[11px] cursor-pointer"
                >
                  تحدّي الأصدقاء
                </button>
              )}
            </div>
          ) : (
            <div className="flex gap-2">
              <input
                type="text"
                value={riddleAnswerInput}
                onChange={(e) => setRiddleAnswerInput(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === 'Enter') handleSolveStage();
                }}
                placeholder="اكتب الكلمة المفتاحية لفك القفل..."
                className="flex-1 rounded-xl border border-white/15 bg-slate-950 px-3 py-2 text-xs text-white"
              />
              <button
                type="button"
                onClick={handleSolveStage}
                className="px-4 py-2 rounded-xl bg-gradient-to-r from-amber-300 to-yellow-500 text-slate-950 font-black text-xs cursor-pointer"
              >
                فتح الصندوق
              </button>
            </div>
          )}
        </div>
      )}

      {/* Create Custom Riddle */}
      <div className="rounded-2xl border border-white/10 bg-slate-900/70 p-3.5 space-y-2.5">
        <p className="text-xs font-extrabold text-cyan-200">ابتكر لغزاً جديداً للمجتمع</p>
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
          <input
            type="text"
            value={newRiddleTitle}
            onChange={(e) => setNewRiddleTitle(e.target.value)}
            placeholder="اسم المحطة (مثلاً: بوابة السندباد)"
            className="rounded-xl border border-white/15 bg-slate-950 px-3 py-1.5 text-xs text-white"
          />
          <input
            type="text"
            value={newRiddleAnswer}
            onChange={(e) => setNewRiddleAnswer(e.target.value)}
            placeholder="كلمة الحل السرية (مثال: بوصلة)"
            className="rounded-xl border border-white/15 bg-slate-950 px-3 py-1.5 text-xs text-white"
          />
        </div>
        <input
          type="text"
          value={newRiddlePrompt}
          onChange={(e) => setNewRiddlePrompt(e.target.value)}
          placeholder="نص اللغز المشفر..."
          className="w-full rounded-xl border border-white/15 bg-slate-950 px-3 py-1.5 text-xs text-white"
        />
        <button
          type="button"
          onClick={() => {
            if (!newRiddlePrompt.trim() || !newRiddleAnswer.trim()) {
              onToast('أدخل نص اللغز وكلمة الحل');
              return;
            }
            const nextStage = {
              id: `tr-${Date.now()}`,
              title: newRiddleTitle.trim() || `لغز من ${userName}`,
              clue: `تحدي أدبي مضاف بواسطة ${userName}:`,
              cipherPrompt: newRiddlePrompt.trim(),
              hint: 'فكّر في المعنى البسيط للكلمة المطلوبة.',
              answer: newRiddleAnswer.trim(),
              rewardCoins: 75,
              customAuthor: userName,
            };
            updateState((prev) => ({
              ...prev,
              treasureStages: [...prev.treasureStages, nextStage],
            }));
            setActiveStageIdx(state.treasureStages.length);
            setNewRiddleTitle('');
            setNewRiddlePrompt('');
            setNewRiddleAnswer('');
            onToast('تمت إضافة لغزك إلى خريطة الكنوز!');
          }}
          className="px-3 py-1.5 rounded-xl bg-cyan-400 text-slate-950 font-black text-xs inline-flex items-center gap-1 cursor-pointer"
        >
          <Plus className="w-3.5 h-3.5" />
          <span>إضافة المحطة للخريطة</span>
        </button>
      </div>

      <FeatureSettingsShell
        title="خريطة الكنوز والألغاز"
        open={settingsOpen}
        onToggle={() => setSettingsOpen((v) => !v)}
      >
        <label className="flex items-center gap-2 text-slate-200 cursor-pointer">
          <input
            type="checkbox"
            checked={state.settings.treasureShowHints}
            onChange={(e) => updateSettings('treasureShowHints', e.target.checked)}
            className="accent-amber-400"
          />
          <span>إظهار التلميحات المساعدة أسفل الألغاز</span>
        </label>
        <div>
          <label className="block text-slate-300 mb-1">مستوى التحدي والمكافآت</label>
          <select
            value={state.settings.treasureDifficulty}
            onChange={(e) =>
              updateSettings('treasureDifficulty', e.target.value as 'explorer' | 'scholar')
            }
            className="w-full rounded-xl bg-slate-950 border border-white/15 px-3 py-1.5 text-white"
          >
            <option value="explorer">مستكشف (مكافأة عادية)</option>
            <option value="scholar">عالم شيفرات (مكافأة مضاعفة)</option>
          </select>
        </div>
        <div>
          <label className="block text-slate-300 mb-1">
            علاوة العملات الإضافية (+{state.settings.treasureCoinBonus})
          </label>
          <input
            type="range"
            min={20}
            max={150}
            step={10}
            value={state.settings.treasureCoinBonus}
            onChange={(e) => updateSettings('treasureCoinBonus', Number(e.target.value))}
            className="w-full accent-amber-400"
          />
        </div>
      </FeatureSettingsShell>
    </div>
  );
};
