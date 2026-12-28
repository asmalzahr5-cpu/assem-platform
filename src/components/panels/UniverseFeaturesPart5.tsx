import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  Clock,
  Download,
  Gavel,
  LayoutGrid,
  Lock,
  Mic,
  Pause,
  Play,
  Plus,
  Radio,
  Send,
  Share2,
  SlidersHorizontal,
  Sparkles,
  ThumbsUp,
  Unlock,
} from 'lucide-react';
import type {
  ComicPanelDraft,
  UniverseFeatureId,
} from '../../utils/universeHubStore';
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

function drawRoundedRectPath(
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

const RADIO_CHANNELS = [
  {
    id: 'rad-oasis',
    name: 'إذاعة سكون القراءة الكونية',
    dj: 'المذيعة ليان',
    program: 'موسيقى تأملية للقراءة العميقة + همس المطر',
    baseFreq: 196,
    harmonyFreq: 293.66,
    moodColor: 'from-cyan-500/25 to-indigo-950',
  },
  {
    id: 'rad-cafe',
    name: 'مقهى الفلسفة والحوار الليلي',
    dj: 'د. فيصل المرزوقي',
    program: 'نقاشات الكلاسيكيات مع دفء النغم الهادئ',
    baseFreq: 164.81,
    harmonyFreq: 246.94,
    moodColor: 'from-amber-500/25 to-slate-950',
  },
  {
    id: 'rad-poetry',
    name: 'نادي الشعراء والفصحى المباشر',
    dj: 'أبو سفير آل زاهر',
    program: 'مختارات شعرية حية وإلقاء مفتوح للجمهور',
    baseFreq: 220,
    harmonyFreq: 329.63,
    moodColor: 'from-fuchsia-500/25 to-slate-950',
  },
  {
    id: 'rad-scifi',
    name: 'موجة الخيال العلمي والنجوم',
    dj: 'عاصم زاهر',
    program: 'نبضات إلكترونية محفزة للكتابة السريعة',
    baseFreq: 146.83,
    harmonyFreq: 220,
    moodColor: 'from-emerald-500/25 to-slate-950',
  },
];

export const UniverseFeaturesPart5: React.FC<
  UniverseTabCommonProps & {
    activeFeature: UniverseFeatureId;
    onAddPost?: (content: string, category?: string) => void | Promise<void>;
  }
> = ({ activeFeature, state, updateState, updateSettings, userName, onToast, onAddPost }) => {
  const [settingsOpen, setSettingsOpen] = useState(false);

  // =========================================================================
  // 18. TIME CAPSULES
  // =========================================================================
  const [nowMs, setNowMs] = useState(() => Date.now());
  const [capTitle, setCapTitle] = useState('');
  const [capMsg, setCapMsg] = useState('');
  const [capMinutesPreset, setCapMinutesPreset] = useState<'1m' | '1d' | '30d' | '365d'>('1m');
  const unlockedNotifiedRef = useRef<Record<string, boolean>>({});

  useEffect(() => {
    if (activeFeature !== 'time_capsules') return;
    const id = window.setInterval(() => {
      const t = Date.now();
      setNowMs(t);
      if (state.settings.capsuleNotifyOnUnlock) {
        state.timeCapsules.forEach((c) => {
          if (t >= c.unlockAtMs && !c.revealed && !unlockedNotifiedRef.current[c.id]) {
            unlockedNotifiedRef.current[c.id] = true;
            onToast(`كبسولة الزمن «${c.title}» جاهزة للفتح الآن!`);
          }
        });
      }
    }, 1000);
    return () => window.clearInterval(id);
  }, [activeFeature, state.timeCapsules, state.settings.capsuleNotifyOnUnlock, onToast]);

  const formatCountdown = (targetMs: number) => {
    const diff = Math.max(0, targetMs - nowMs);
    if (diff <= 0) return 'جاهزة للفتح الآن';
    const totalSec = Math.floor(diff / 1000);
    const days = Math.floor(totalSec / 86400);
    const hrs = Math.floor((totalSec % 86400) / 3600);
    const mins = Math.floor((totalSec % 3600) / 60);
    const secs = totalSec % 60;
    if (state.settings.capsuleShowSeconds) {
      return `${days}ي : ${String(hrs).padStart(2, '0')}س : ${String(mins).padStart(2, '0')}د : ${String(secs).padStart(2, '0')}ث`;
    }
    return `${days} يوم و ${hrs} ساعة و ${mins} دقيقة`;
  };

  const handleCreateCapsule = () => {
    const title = capTitle.trim();
    const message = capMsg.trim();
    if (!title || !message) {
      onToast('اكتب عنوان الكبسولة والرسالة المحفوظة');
      return;
    }
    const offsetMs =
      capMinutesPreset === '1m'
        ? 60 * 1000
        : capMinutesPreset === '1d'
        ? 86400 * 1000
        : capMinutesPreset === '30d'
        ? 86400 * 1000 * 30
        : 86400 * 1000 * 365;
    const item = {
      id: `cap-${Date.now()}`,
      title,
      author: userName,
      message,
      unlockAtMs: Date.now() + offsetMs,
      createdAtMs: Date.now(),
      privacy: state.settings.capsuleDefaultPrivacy,
      revealed: false,
    };
    updateState((prev) => ({ ...prev, timeCapsules: [item, ...prev.timeCapsules] }));
    setCapTitle('');
    setCapMsg('');
    onToast('تم إغلاق كبسولة الزمن وحفظها بعداد تنازلي حي!');
  };

  // =========================================================================
  // 19. COMIC & MANGA STUDIO
  // =========================================================================
  const [comicTitle, setComicTitle] = useState('حكاية بوابة العنقاء — عدد #1');
  const [comicLayoutCount, setComicLayoutCount] = useState<2 | 3 | 4>(4);
  const [editingPanelIdx, setEditingPanelIdx] = useState(0);

  const activePanels = state.comicPanelsDraft.slice(0, comicLayoutCount);
  const currentComicPanel = activePanels[editingPanelIdx] || activePanels[0];

  const updateComicPanel = (idx: number, patch: Partial<ComicPanelDraft>) => {
    updateState((prev) => ({
      ...prev,
      comicPanelsDraft: prev.comicPanelsDraft.map((p, i) => (i === idx ? { ...p, ...patch } : p)),
    }));
  };

  const renderComicToCanvas = (): HTMLCanvasElement => {
    const panels = state.comicPanelsDraft.slice(0, comicLayoutCount);
    const cols = comicLayoutCount === 2 ? 2 : comicLayoutCount === 3 ? 3 : 2;
    const rows = comicLayoutCount === 4 ? 2 : 1;
    const gutter = state.settings.comicGutterPx;
    const panelW = 540;
    const panelH = 420;
    const pad = 36;
    const headerH = 92;
    const width = pad * 2 + cols * panelW + (cols - 1) * gutter;
    const height = headerH + pad + rows * panelH + (rows - 1) * gutter + 44;

    const canvas = document.createElement('canvas');
    canvas.width = width;
    canvas.height = height;
    const ctx = canvas.getContext('2d');
    if (!ctx) return canvas;

    ctx.fillStyle = '#090d1f';
    ctx.fillRect(0, 0, width, height);

    ctx.direction = 'rtl';
    ctx.textAlign = 'center';
    ctx.fillStyle = '#fde047';
    const fontFamily =
      state.settings.comicFontStyle === 'amiri' ? 'Amiri, Cairo, serif' : 'Cairo, Arial, sans-serif';
    ctx.font = `900 34px ${fontFamily}`;
    ctx.fillText(comicTitle || 'قصة مصورة — منصة عاصم', width / 2, 54);
    ctx.fillStyle = '#94a3b8';
    ctx.font = `600 16px ${fontFamily}`;
    ctx.fillText(`تأليف: ${userName} • استوديو عاصم للمانجا والقصص المصورة`, width / 2, 82);

    const orderedPanels =
      state.settings.comicReadingDir === 'rtl'
        ? panels
        : [...panels];

    orderedPanels.forEach((panel, i) => {
      const colRaw = i % cols;
      const col = state.settings.comicReadingDir === 'rtl' ? cols - 1 - colRaw : colRaw;
      const row = Math.floor(i / cols);
      const px = pad + col * (panelW + gutter);
      const py = headerH + row * (panelH + gutter);

      ctx.save();
      drawRoundedRectPath(ctx, px, py, panelW, panelH, 18);
      ctx.clip();

      ctx.fillStyle = panel.bgHex || '#0f172a';
      ctx.fillRect(px, py, panelW, panelH);

      if (state.settings.comicHalftoneDots) {
        ctx.fillStyle = 'rgba(255,255,255,0.06)';
        for (let dx = px + 14; dx < px + panelW; dx += 22) {
          for (let dy = py + 14; dy < py + panelH; dy += 22) {
            ctx.beginPath();
            ctx.arc(dx, dy, 2, 0, Math.PI * 2);
            ctx.fill();
          }
        }
      }

      // Narration top strip
      ctx.fillStyle = '#fef3c7';
      ctx.fillRect(px + 14, py + 14, panelW - 28, 42);
      ctx.fillStyle = '#0f172a';
      ctx.font = `700 17px ${fontFamily}`;
      ctx.textAlign = 'center';
      ctx.fillText(panel.narrationText, px + panelW / 2, py + 41);

      // Character visual
      ctx.font = '900 118px Arial, sans-serif';
      ctx.fillText(panel.characterEmoji || '⚔️', px + panelW / 2, py + 235);

      // SFX Starburst
      if (panel.sfxText.trim()) {
        ctx.fillStyle = '#f43f5e';
        ctx.font = `900 28px ${fontFamily}`;
        ctx.fillText(panel.sfxText, px + 95, py + 130);
      }

      // Speech Bubble
      drawRoundedRectPath(ctx, px + 24, py + panelH - 122, panelW - 48, 98, 22);
      ctx.fillStyle = '#ffffff';
      ctx.fill();
      ctx.lineWidth = 4;
      ctx.strokeStyle = '#0f172a';
      ctx.stroke();

      ctx.fillStyle = '#0284c7';
      ctx.font = `900 18px ${fontFamily}`;
      ctx.fillText(`${panel.speaker}:`, px + panelW / 2, py + panelH - 90);

      ctx.fillStyle = '#0f172a';
      ctx.font = `700 20px ${fontFamily}`;
      ctx.fillText(panel.bubbleText.slice(0, 52), px + panelW / 2, py + panelH - 52);

      ctx.restore();

      // Outer ink frame
      drawRoundedRectPath(ctx, px, py, panelW, panelH, 18);
      ctx.lineWidth = 5;
      ctx.strokeStyle = '#f8fafc';
      ctx.stroke();
    });

    return canvas;
  };

  const handleDownloadComic = () => {
    const canvas = renderComicToCanvas();
    const url = canvas.toDataURL('image/png');
    const a = document.createElement('a');
    a.href = url;
    a.download = 'comic-assem.png';
    a.click();
    updateState((prev) => ({
      ...prev,
      savedComics: [
        {
          id: `comic-${Date.now()}`,
          title: comicTitle,
          layoutCount: comicLayoutCount,
          createdAtMs: Date.now(),
          panels: activePanels,
        },
        ...prev.savedComics.slice(0, 9),
      ],
    }));
    onToast('تم تصدير القصة المصورة وحفظ نسخة في أرشيفك!');
  };

  // =========================================================================
  // 20. CHARACTER COURT & LITERARY DEBATES
  // =========================================================================
  const [selectedTrialId, setSelectedTrialId] = useState(
    () => state.courtTrials[0]?.id || 'trial-1'
  );
  const currentTrial =
    state.courtTrials.find((t) => t.id === selectedTrialId) || state.courtTrials[0];
  const [argSide, setArgSide] = useState<'prosecution' | 'defense'>('defense');
  const [argText, setArgText] = useState('');
  const [newTrialChar, setNewTrialChar] = useState('');
  const [newTrialNovel, setNewTrialNovel] = useState('');
  const [newTrialCharge, setNewTrialCharge] = useState('');
  const [gavelBanner, setGavelBanner] = useState('');

  const handleVoteTrial = (trialId: string, side: 'prosecution' | 'defense') => {
    if (state.votedTrialIds.includes(trialId)) {
      onToast('لقد أدليتَ بصوتك في هذه القضية بالفعل');
      return;
    }
    updateState((prev) => ({
      ...prev,
      votedTrialIds: [...prev.votedTrialIds, trialId],
      courtTrials: prev.courtTrials.map((t) =>
        t.id !== trialId
          ? t
          : {
              ...t,
              prosecutionCount:
                side === 'prosecution' ? t.prosecutionCount + 1 : t.prosecutionCount,
              defenseCount: side === 'defense' ? t.defenseCount + 1 : t.defenseCount,
            }
      ),
    }));
    onToast(side === 'defense' ? 'تم تسجيل صوتك لصالح البراءة!' : 'تم تسجيل صوتك لصالح الإدانة!');
  };

  const handleAddArgument = () => {
    const txt = argText.trim();
    if (!txt || !currentTrial) {
      onToast('اكتب مرافعتك القانونية الأدبية أولاً');
      return;
    }
    const newArg = {
      id: `arg-${Date.now()}`,
      side: argSide,
      author: state.settings.courtAnonVote ? 'محلف سري' : userName,
      text: txt,
      votes: 1,
    };
    updateState((prev) => ({
      ...prev,
      courtTrials: prev.courtTrials.map((t) =>
        t.id !== currentTrial.id ? t : { ...t, arguments: [newArg, ...t.arguments] }
      ),
    }));
    setArgText('');
    onToast('تمت إضافة مرافعتك إلى سجل المحكمة!');
  };

  const handleTriggerGavel = () => {
    if (!currentTrial) return;
    const verdict =
      currentTrial.defenseCount >= currentTrial.prosecutionCount
        ? `حكم المحكمة المبدئي: براءة «${currentTrial.characterName}» بأغلبية المحلفين!`
        : `حكم المحكمة المبدئي: إدانة «${currentTrial.characterName}» بأغلبية المحلفين!`;
    setGavelBanner(verdict);
    setTimeout(() => setGavelBanner(''), state.settings.courtGavelSec * 1000);
  };

  // =========================================================================
  // 21. 24/7 COMMUNITY RADIO CHANNELS
  // =========================================================================
  const [activeChannelId, setActiveChannelId] = useState(RADIO_CHANNELS[0].id);
  const [radioPlaying, setRadioPlaying] = useState(false);
  const [radioMsgInput, setRadioMsgInput] = useState('');
  const radioCtxRef = useRef<AudioContext | null>(null);
  const radioGainRef = useRef<GainNode | null>(null);

  const activeChannel =
    RADIO_CHANNELS.find((c) => c.id === activeChannelId) || RADIO_CHANNELS[0];

  const stopRadioAudio = () => {
    if (radioCtxRef.current) {
      radioCtxRef.current.close().catch(() => {});
      radioCtxRef.current = null;
      radioGainRef.current = null;
    }
    if (typeof window !== 'undefined' && 'speechSynthesis' in window) {
      window.speechSynthesis.cancel();
    }
  };

  useEffect(() => {
    return () => {
      stopRadioAudio();
    };
  }, [activeFeature]);

  useEffect(() => {
    if (radioGainRef.current && radioCtxRef.current) {
      radioGainRef.current.gain.setTargetAtTime(
        (state.settings.radioVolume / 100) * 0.14,
        radioCtxRef.current.currentTime,
        0.08
      );
    }
  }, [state.settings.radioVolume]);

  const startRadioAudio = (ch: typeof RADIO_CHANNELS[number]) => {
    stopRadioAudio();
    try {
      const AC =
        window.AudioContext ||
        (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
      if (!AC) {
        onToast('المتصفح لا يدعم WebAudio');
        return;
      }
      const ctx = new AC();
      const master = ctx.createGain();
      master.gain.value = (state.settings.radioVolume / 100) * 0.14;

      const filter = ctx.createBiquadFilter();
      filter.type = 'lowpass';
      filter.frequency.value = 620;

      const osc1 = ctx.createOscillator();
      osc1.type = 'sine';
      osc1.frequency.value = ch.baseFreq;

      const osc2 = ctx.createOscillator();
      osc2.type = 'triangle';
      osc2.frequency.value = ch.harmonyFreq;
      const subGain = ctx.createGain();
      subGain.gain.value = 0.35;

      const lfo = ctx.createOscillator();
      lfo.frequency.value = 0.28;
      const lfoGain = ctx.createGain();
      lfoGain.gain.value = 180;
      lfo.connect(lfoGain);
      lfoGain.connect(filter.frequency);

      osc1.connect(filter);
      osc2.connect(subGain);
      subGain.connect(filter);
      filter.connect(master);
      master.connect(ctx.destination);

      osc1.start();
      osc2.start();
      lfo.start();
      radioCtxRef.current = ctx;
      radioGainRef.current = master;
      setRadioPlaying(true);
    } catch {
      onToast('تعذر بدء بث الإذاعة الصوتية');
    }
  };

  const toggleRadio = () => {
    if (radioPlaying) {
      stopRadioAudio();
      setRadioPlaying(false);
    } else {
      startRadioAudio(activeChannel);
    }
  };

  const speakRadioPromo = () => {
    if (!('speechSynthesis' in window)) {
      onToast('النطق الصوتي غير مدعوم في هذا المتصفح');
      return;
    }
    window.speechSynthesis.cancel();
    if (state.settings.radioAutoDuck && radioGainRef.current && radioCtxRef.current) {
      radioGainRef.current.gain.setTargetAtTime(0.03, radioCtxRef.current.currentTime, 0.1);
    }
    const utter = new SpeechSynthesisUtterance(
      `أهلاً بكم عبر ${activeChannel.name}، معكم ${activeChannel.dj} في برنامج ${activeChannel.program}`
    );
    utter.lang = 'ar-SA';
    utter.rate = 0.96;
    utter.onend = () => {
      if (radioGainRef.current && radioCtxRef.current) {
        radioGainRef.current.gain.setTargetAtTime(
          (state.settings.radioVolume / 100) * 0.14,
          radioCtxRef.current.currentTime,
          0.2
        );
      }
    };
    window.speechSynthesis.speak(utter);
  };

  // =========================================================================
  // RENDER ACTIVE FEATURE
  // =========================================================================
  if (activeFeature === 'time_capsules') {
    return (
      <div className="space-y-4">
        <div>
          <h3 className="font-display font-black text-lg text-white flex items-center gap-2">
            <Clock className="w-5 h-5 text-cyan-300" />
            <span>18. كبسولات الزمن الأدبية</span>
          </h3>
          <p className="text-xs text-slate-300">
            احفظ رسائل وعهود قراءة وتنبؤات مقفلة بمؤقت تنازلي حي لا تُفتح إلا في موعدها
          </p>
        </div>

        <div className="rounded-2xl border border-cyan-400/30 bg-slate-900/80 p-4 space-y-3">
          <p className="font-extrabold text-xs text-amber-200">إنشاء كبسولة زمن جديدة</p>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
            <input
              type="text"
              value={capTitle}
              onChange={(e) => setCapTitle(e.target.value)}
              placeholder="عنوان الكبسولة (مثلاً: هدفي بعد 6 أشهر)"
              className="rounded-xl border border-white/15 bg-slate-950 px-3 py-2 text-xs text-white"
            />
            <select
              value={capMinutesPreset}
              onChange={(e) =>
                setCapMinutesPreset(e.target.value as '1m' | '1d' | '30d' | '365d')
              }
              className="rounded-xl border border-white/15 bg-slate-950 px-3 py-2 text-xs text-white"
            >
              <option value="1m">تُفتح بعد دقيقة واحدة (تجربة فورية)</option>
              <option value="1d">تُفتح بعد 24 ساعة</option>
              <option value="30d">تُفتح بعد شهر واحد</option>
              <option value="365d">تُفتح بعد سنة كاملة</option>
            </select>
          </div>
          <textarea
            rows={2}
            value={capMsg}
            onChange={(e) => setCapMsg(e.target.value)}
            placeholder="اكتب رسالتك السرية أو وعدك القرائي للمستقبل..."
            className="w-full rounded-xl border border-white/15 bg-slate-950 px-3 py-2 text-xs text-white"
          />
          <button
            type="button"
            onClick={handleCreateCapsule}
            className="px-4 py-2 rounded-xl bg-gradient-to-r from-cyan-400 to-sky-500 text-slate-950 font-black text-xs inline-flex items-center gap-1.5 cursor-pointer"
          >
            <Lock className="w-4 h-4" />
            <span>إغلاق وحفظ الكبسولة</span>
          </button>
        </div>

        <div className="space-y-2.5">
          {state.timeCapsules.map((cap) => {
            const unlocked = nowMs >= cap.unlockAtMs;
            return (
              <div
                key={cap.id}
                className={`rounded-2xl border p-4 space-y-2 ${
                  unlocked
                    ? 'border-emerald-400/45 bg-emerald-950/25'
                    : 'border-white/10 bg-slate-900/75'
                }`}
              >
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div>
                    <h4 className="font-display font-black text-sm text-white flex items-center gap-2">
                      {unlocked ? (
                        <Unlock className="w-4 h-4 text-emerald-300" />
                      ) : (
                        <Lock className="w-4 h-4 text-amber-300" />
                      )}
                      <span>{cap.title}</span>
                    </h4>
                    <p className="text-[11px] text-slate-400">بواسطة {cap.author}</p>
                  </div>
                  <span
                    className={`px-3 py-1 rounded-xl text-[11px] font-extrabold ${
                      unlocked
                        ? 'bg-emerald-500/20 text-emerald-200 border border-emerald-400/40'
                        : 'bg-amber-500/15 text-amber-200 border border-amber-300/35'
                    }`}
                  >
                    {formatCountdown(cap.unlockAtMs)}
                  </span>
                </div>

                {unlocked ? (
                  cap.revealed ? (
                    <div className="space-y-2 pt-1">
                      <p className="text-xs text-slate-100 bg-slate-950/80 rounded-xl p-3 border border-white/10">
                        {cap.message}
                      </p>
                      {onAddPost && (
                        <button
                          type="button"
                          onClick={() => {
                            onAddPost(`فُتحت كبسولة الزمن الخاصة بي «${cap.title}»:\n${cap.message} ⏳✨`, 'خواطر');
                            onToast('تم نشر محتوى الكبسولة!');
                          }}
                          className="px-3 py-1.5 rounded-xl bg-cyan-500/20 border border-cyan-400/40 text-cyan-200 text-[11px] font-bold inline-flex items-center gap-1 cursor-pointer"
                        >
                          <Share2 className="w-3.5 h-3.5" />
                          <span>مشاركة الرسالة بالمنشورات</span>
                        </button>
                      )}
                    </div>
                  ) : (
                    <button
                      type="button"
                      onClick={() =>
                        updateState((prev) => ({
                          ...prev,
                          timeCapsules: prev.timeCapsules.map((c) =>
                            c.id === cap.id ? { ...c, revealed: true } : c
                          ),
                        }))
                      }
                      className="px-4 py-2 rounded-xl bg-gradient-to-r from-emerald-400 to-cyan-400 text-slate-950 font-black text-xs inline-flex items-center gap-1.5 cursor-pointer"
                    >
                      <Sparkles className="w-4 h-4" />
                      <span>فتح الكبسولة وكشف الرسالة الآن</span>
                    </button>
                  )
                ) : (
                  <p className="text-[11px] text-slate-400">
                    المحتوى مشفّر ومغلق حتى انتهاء العداد التنازلي...
                  </p>
                )}
              </div>
            );
          })}
        </div>

        <FeatureSettingsShell
          title="كبسولات الزمن"
          open={settingsOpen}
          onToggle={() => setSettingsOpen((v) => !v)}
        >
          <div>
            <label className="block text-slate-300 mb-1">الخصوصية الافتراضية للكبسولة</label>
            <select
              value={state.settings.capsuleDefaultPrivacy}
              onChange={(e) =>
                updateSettings('capsuleDefaultPrivacy', e.target.value as 'public' | 'private')
              }
              className="w-full rounded-xl bg-slate-950 border border-white/15 px-3 py-1.5 text-white"
            >
              <option value="public">مشاركة عامة عند الفتح</option>
              <option value="private">خاصة لي فقط</option>
            </select>
          </div>
          <label className="flex items-center gap-2 text-slate-200 cursor-pointer pt-2">
            <input
              type="checkbox"
              checked={state.settings.capsuleNotifyOnUnlock}
              onChange={(e) => updateSettings('capsuleNotifyOnUnlock', e.target.checked)}
              className="accent-cyan-400"
            />
            <span>تنبيه فوري عند انتهاء العد التنازلي</span>
          </label>
          <label className="flex items-center gap-2 text-slate-200 cursor-pointer">
            <input
              type="checkbox"
              checked={state.settings.capsuleShowSeconds}
              onChange={(e) => updateSettings('capsuleShowSeconds', e.target.checked)}
              className="accent-amber-400"
            />
            <span>عرض الثواني الحية في العداد</span>
          </label>
        </FeatureSettingsShell>
      </div>
    );
  }

  if (activeFeature === 'comic_studio') {
    const emojis = ['⚔️', '🔮', '🦅', '🚀', '👑', '📖', '🐉', '🌙'];
    return (
      <div className="space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <h3 className="font-display font-black text-lg text-white flex items-center gap-2">
              <LayoutGrid className="w-5 h-5 text-rose-400" />
              <span>19. استوديو القصص المصورة والمانجا</span>
            </h3>
            <p className="text-xs text-slate-300">
              حوّل مشاهد روايتك إلى لوحات مانجا بفقاعات حوار عربية ومؤثرات وصدّرها PNG
            </p>
          </div>
          <div className="flex items-center gap-1.5">
            {([2, 3, 4] as const).map((cnt) => (
              <button
                key={cnt}
                type="button"
                onClick={() => {
                  setComicLayoutCount(cnt);
                  setEditingPanelIdx((idx) => Math.min(idx, cnt - 1));
                }}
                className={`px-3 py-1.5 rounded-xl text-xs font-extrabold border cursor-pointer ${
                  comicLayoutCount === cnt
                    ? 'border-amber-300 bg-amber-400/20 text-amber-200'
                    : 'border-white/10 bg-slate-900 text-slate-300'
                }`}
              >
                {cnt} لوحات
              </button>
            ))}
          </div>
        </div>

        <input
          type="text"
          value={comicTitle}
          onChange={(e) => setComicTitle(e.target.value)}
          placeholder="عنوان العدد أو القصة المصورة"
          className="w-full rounded-xl border border-white/15 bg-slate-950 px-3 py-2 text-xs text-white font-bold"
        />

        {/* Visual Comic Strip Preview */}
        <div
          dir={state.settings.comicReadingDir}
          style={{ gap: `${state.settings.comicGutterPx}px` }}
          className={`grid rounded-2xl border border-white/15 bg-slate-950 p-3 ${
            comicLayoutCount === 3
              ? 'grid-cols-1 sm:grid-cols-3'
              : 'grid-cols-1 sm:grid-cols-2'
          }`}
        >
          {activePanels.map((p, idx) => (
            <button
              key={p.id}
              type="button"
              onClick={() => setEditingPanelIdx(idx)}
              style={{ backgroundColor: p.bgHex }}
              className={`relative rounded-xl border-2 p-3 text-center flex flex-col justify-between min-h-[190px] transition-all cursor-pointer overflow-hidden ${
                editingPanelIdx === idx
                  ? 'border-amber-300 shadow-[0_0_20px_rgba(251,191,36,0.3)]'
                  : 'border-white/75'
              }`}
            >
              <div className="bg-amber-100 text-slate-950 text-[11px] font-bold rounded-md px-2 py-1">
                {p.narrationText}
              </div>
              <div className="my-2 flex items-center justify-center gap-2">
                <span className="text-4xl">{p.characterEmoji}</span>
                {p.sfxText && (
                  <span className="text-sm font-black text-rose-400 -rotate-6">{p.sfxText}</span>
                )}
              </div>
              <div className="bg-white text-slate-950 rounded-2xl border-2 border-slate-900 px-2.5 py-1.5 text-[11px]">
                <span className="font-black text-sky-700">{p.speaker}: </span>
                <span className="font-bold">{p.bubbleText}</span>
              </div>
            </button>
          ))}
        </div>

        {/* Active Panel Editor */}
        {currentComicPanel && (
          <div className="rounded-2xl border border-cyan-400/30 bg-slate-900/85 p-4 space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <p className="text-xs font-extrabold text-cyan-200">
                تعديل اللوحة #{editingPanelIdx + 1} — {currentComicPanel.sceneTitle}
              </p>
              <div className="flex items-center gap-1">
                {emojis.map((em) => (
                  <button
                    key={em}
                    type="button"
                    onClick={() => updateComicPanel(editingPanelIdx, { characterEmoji: em })}
                    className={`w-7 h-7 rounded-lg text-sm cursor-pointer ${
                      currentComicPanel.characterEmoji === em
                        ? 'bg-amber-400/30 border border-amber-300'
                        : 'bg-slate-950'
                    }`}
                  >
                    {em}
                  </button>
                ))}
              </div>
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
              <input
                type="text"
                value={currentComicPanel.speaker}
                onChange={(e) => updateComicPanel(editingPanelIdx, { speaker: e.target.value })}
                placeholder="اسم المتحدث"
                className="rounded-xl border border-white/15 bg-slate-950 px-3 py-1.5 text-xs text-white"
              />
              <input
                type="text"
                value={currentComicPanel.sfxText}
                onChange={(e) => updateComicPanel(editingPanelIdx, { sfxText: e.target.value })}
                placeholder="مؤثر صوتي (رعد!)"
                className="rounded-xl border border-white/15 bg-slate-950 px-3 py-1.5 text-xs text-white"
              />
              <input
                type="color"
                value={currentComicPanel.bgHex}
                onChange={(e) => updateComicPanel(editingPanelIdx, { bgHex: e.target.value })}
                className="h-8 w-full rounded-xl border border-white/15 bg-slate-950 px-1 cursor-pointer"
              />
            </div>
            <input
              type="text"
              value={currentComicPanel.narrationText}
              onChange={(e) =>
                updateComicPanel(editingPanelIdx, { narrationText: e.target.value })
              }
              placeholder="مربع السرد العلوي"
              className="w-full rounded-xl border border-white/15 bg-slate-950 px-3 py-1.5 text-xs text-white"
            />
            <input
              type="text"
              value={currentComicPanel.bubbleText}
              onChange={(e) => updateComicPanel(editingPanelIdx, { bubbleText: e.target.value })}
              placeholder="نص فقاعة الحوار"
              className="w-full rounded-xl border border-white/15 bg-slate-950 px-3 py-1.5 text-xs text-white"
            />

            <div className="flex flex-wrap gap-2">
              <button
                type="button"
                onClick={handleDownloadComic}
                className="px-4 py-2 rounded-xl bg-gradient-to-r from-amber-300 to-yellow-500 text-slate-950 font-black text-xs inline-flex items-center gap-1.5 cursor-pointer"
              >
                <Download className="w-4 h-4" />
                <span>تصدير القصة كصورة PNG</span>
              </button>
              {onAddPost && (
                <button
                  type="button"
                  onClick={() => {
                    onAddPost(
                      `أصدرتُ للتو حلقة مصورة جديدة عبر استوديو منصة عاصم بعنوان «${comicTitle}» 🎨📖\n${activePanels
                        .map((p) => `${p.speaker}: "${p.bubbleText}"`)
                        .join(' | ')}`,
                      'إبداع'
                    );
                    onToast('تم نشر القصة المصورة في التغذية الاجتماعية!');
                  }}
                  className="px-4 py-2 rounded-xl border border-cyan-400/45 bg-cyan-500/15 text-cyan-200 font-bold text-xs inline-flex items-center gap-1.5 cursor-pointer"
                >
                  <Share2 className="w-4 h-4" />
                  <span>مشاركة بالمنشورات</span>
                </button>
              )}
            </div>
          </div>
        )}

        <FeatureSettingsShell
          title="استوديو القصص المصورة"
          open={settingsOpen}
          onToggle={() => setSettingsOpen((v) => !v)}
        >
          <div>
            <label className="block text-slate-300 mb-1">اتجاه قراءة الصفحات</label>
            <select
              value={state.settings.comicReadingDir}
              onChange={(e) => updateSettings('comicReadingDir', e.target.value as 'rtl' | 'ltr')}
              className="w-full rounded-xl bg-slate-950 border border-white/15 px-3 py-1.5 text-white"
            >
              <option value="rtl">من اليمين لليسار (مانجا / عربي)</option>
              <option value="ltr">من اليسار لليمين (كوميكس غربي)</option>
            </select>
          </div>
          <div>
            <label className="block text-slate-300 mb-1">المسافة بين الإطارات</label>
            <select
              value={state.settings.comicGutterPx}
              onChange={(e) => updateSettings('comicGutterPx', Number(e.target.value) as 6 | 12 | 18)}
              className="w-full rounded-xl bg-slate-950 border border-white/15 px-3 py-1.5 text-white"
            >
              <option value={6}>ضيق (6px)</option>
              <option value={12}>قياسي (12px)</option>
              <option value={18}>واسع (18px)</option>
            </select>
          </div>
          <div>
            <label className="block text-slate-300 mb-1">نوع خط الحوارات</label>
            <select
              value={state.settings.comicFontStyle}
              onChange={(e) => updateSettings('comicFontStyle', e.target.value as 'cairo' | 'amiri')}
              className="w-full rounded-xl bg-slate-950 border border-white/15 px-3 py-1.5 text-white"
            >
              <option value="cairo">Cairo عصري واضح</option>
              <option value="amiri">Amiri أدبي كلاسيكي</option>
            </select>
          </div>
          <label className="flex items-center gap-2 text-slate-200 cursor-pointer pt-2">
            <input
              type="checkbox"
              checked={state.settings.comicHalftoneDots}
              onChange={(e) => updateSettings('comicHalftoneDots', e.target.checked)}
              className="accent-amber-400"
            />
            <span>إضافة نقاط المانجا الكلاسيكية (Halftone)</span>
          </label>
        </FeatureSettingsShell>
      </div>
    );
  }

  if (activeFeature === 'character_court') {
    const totalVotes = Math.max(
      1,
      (currentTrial?.prosecutionCount || 0) + (currentTrial?.defenseCount || 0)
    );
    const defPct = Math.round(((currentTrial?.defenseCount || 0) / totalVotes) * 100);
    const prosPct = 100 - defPct;
    const sortedArgs = currentTrial
      ? [...currentTrial.arguments].sort((a, b) =>
          state.settings.courtSortByVotes ? b.votes - a.votes : 0
        )
      : [];

    return (
      <div className="space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <h3 className="font-display font-black text-lg text-white flex items-center gap-2">
              <Gavel className="w-5 h-5 text-amber-300" />
              <span>20. محكمة الشخصيات والمناظرات الأدبية</span>
            </h3>
            <p className="text-xs text-slate-300">
              ترافع مع الادعاء أو الدفاع وصوّت كعضو في هيئة المحلفين الأدبية
            </p>
          </div>
          <button
            type="button"
            onClick={handleTriggerGavel}
            className="px-3 py-1.5 rounded-xl bg-amber-400/20 border border-amber-300/45 text-amber-200 text-xs font-extrabold inline-flex items-center gap-1.5 cursor-pointer"
          >
            <Gavel className="w-3.5 h-3.5" />
            <span>إعلان الحكم الحالي</span>
          </button>
        </div>

        {gavelBanner && (
          <div className="rounded-2xl border-2 border-amber-300 bg-amber-500/20 px-4 py-3 text-center text-xs font-black text-amber-100">
            ⚖️ {gavelBanner}
          </div>
        )}

        <div className="flex flex-wrap gap-1.5">
          {state.courtTrials.map((t) => (
            <button
              key={t.id}
              type="button"
              onClick={() => setSelectedTrialId(t.id)}
              className={`px-3 py-1.5 rounded-xl text-xs font-bold border cursor-pointer ${
                currentTrial?.id === t.id
                  ? 'border-cyan-400 bg-cyan-500/20 text-white'
                  : 'border-white/10 bg-slate-900 text-slate-300'
              }`}
            >
              قضية: {t.characterName}
            </button>
          ))}
        </div>

        {currentTrial && (
          <div className="rounded-2xl border border-white/15 bg-slate-900/85 p-4 space-y-3">
            <div>
              <span className="text-[11px] font-bold text-amber-300">
                من رواية: {currentTrial.novelTitle}
              </span>
              <h4 className="font-display font-black text-base text-white mt-0.5">
                المتهم: {currentTrial.characterName}
              </h4>
              <p className="text-xs text-slate-200 mt-1">التهمة الأدبية: {currentTrial.charge}</p>
            </div>

            {/* Jury Progress Bar */}
            <div className="space-y-1.5">
              <div className="flex justify-between text-[11px] font-extrabold">
                <span className="text-emerald-300">
                  فريق البراءة: {currentTrial.defenseCount} ({defPct}%)
                </span>
                <span className="text-rose-300">
                  فريق الإدانة: {currentTrial.prosecutionCount} ({prosPct}%)
                </span>
              </div>
              <div className="h-3 rounded-full bg-rose-500/50 overflow-hidden flex">
                <div
                  style={{ width: `${defPct}%` }}
                  className="h-full bg-gradient-to-r from-emerald-400 to-cyan-400 transition-all"
                />
              </div>
            </div>

            <div className="grid grid-cols-2 gap-2">
              <button
                type="button"
                onClick={() => handleVoteTrial(currentTrial.id, 'defense')}
                className="py-2 rounded-xl bg-emerald-500/20 hover:bg-emerald-500/30 border border-emerald-400/45 text-emerald-100 font-black text-xs cursor-pointer"
              >
                🛡️ تصويت: بريء
              </button>
              <button
                type="button"
                onClick={() => handleVoteTrial(currentTrial.id, 'prosecution')}
                className="py-2 rounded-xl bg-rose-500/20 hover:bg-rose-500/30 border border-rose-400/45 text-rose-100 font-black text-xs cursor-pointer"
              >
                ⚖️ تصويت: مُدان
              </button>
            </div>

            {/* Add Argument */}
            <div className="pt-2 border-t border-white/10 space-y-2">
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => setArgSide('defense')}
                  className={`px-3 py-1 rounded-lg text-[11px] font-bold cursor-pointer ${
                    argSide === 'defense'
                      ? 'bg-emerald-400 text-slate-950'
                      : 'bg-slate-950 text-slate-300'
                  }`}
                >
                  مرافعة دفاع
                </button>
                <button
                  type="button"
                  onClick={() => setArgSide('prosecution')}
                  className={`px-3 py-1 rounded-lg text-[11px] font-bold cursor-pointer ${
                    argSide === 'prosecution'
                      ? 'bg-rose-400 text-slate-950'
                      : 'bg-slate-950 text-slate-300'
                  }`}
                >
                  مرافعة ادعاء
                </button>
              </div>
              <div className="flex gap-2">
                <input
                  type="text"
                  value={argText}
                  onChange={(e) => setArgText(e.target.value)}
                  placeholder="اكتب حجتك للدفاع أو الادعاء..."
                  className="flex-1 rounded-xl border border-white/15 bg-slate-950 px-3 py-1.5 text-xs text-white"
                />
                <button
                  type="button"
                  onClick={handleAddArgument}
                  className="px-3 py-1.5 rounded-xl bg-cyan-400 text-slate-950 font-black text-xs cursor-pointer"
                >
                  نشر المرافعة
                </button>
              </div>
            </div>

            {/* Arguments List */}
            <div className="space-y-2 max-h-48 overflow-y-auto cosmic-scroll">
              {sortedArgs.map((arg) => {
                const alreadyVoted = state.votedArgumentIds.includes(arg.id);
                return (
                  <div
                    key={arg.id}
                    className={`rounded-xl border p-2.5 flex items-center justify-between gap-2 text-xs ${
                      arg.side === 'defense'
                        ? 'border-emerald-400/30 bg-emerald-950/20'
                        : 'border-rose-400/30 bg-rose-950/20'
                    }`}
                  >
                    <div>
                      <span className="font-bold text-amber-200">
                        {arg.author} ({arg.side === 'defense' ? 'الدفاع' : 'الادعاء'}):{' '}
                      </span>
                      <span className="text-slate-100">{arg.text}</span>
                    </div>
                    <button
                      type="button"
                      onClick={() => {
                        if (alreadyVoted) return;
                        updateState((prev) => ({
                          ...prev,
                          votedArgumentIds: [...prev.votedArgumentIds, arg.id],
                          courtTrials: prev.courtTrials.map((tr) =>
                            tr.id !== currentTrial.id
                              ? tr
                              : {
                                  ...tr,
                                  arguments: tr.arguments.map((a) =>
                                    a.id === arg.id ? { ...a, votes: a.votes + 1 } : a
                                  ),
                                }
                          ),
                        }));
                      }}
                      className={`px-2.5 py-1 rounded-lg text-[11px] font-bold inline-flex items-center gap-1 shrink-0 cursor-pointer ${
                        alreadyVoted
                          ? 'bg-cyan-500/30 text-cyan-200'
                          : 'bg-slate-950 text-slate-300 border border-white/10'
                      }`}
                    >
                      <ThumbsUp className="w-3 h-3" />
                      <span>{arg.votes}</span>
                    </button>
                  </div>
                );
              })}
            </div>
          </div>
        )}

        {/* Open New Case */}
        <div className="rounded-2xl border border-white/10 bg-slate-900/60 p-3 space-y-2">
          <p className="text-xs font-extrabold text-slate-200">فتح محاكمة أدبية جديدة</p>
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
            <input
              type="text"
              value={newTrialChar}
              onChange={(e) => setNewTrialChar(e.target.value)}
              placeholder="اسم الشخصية"
              className="rounded-xl border border-white/15 bg-slate-950 px-3 py-1.5 text-xs text-white"
            />
            <input
              type="text"
              value={newTrialNovel}
              onChange={(e) => setNewTrialNovel(e.target.value)}
              placeholder="اسم الرواية"
              className="rounded-xl border border-white/15 bg-slate-950 px-3 py-1.5 text-xs text-white"
            />
            <input
              type="text"
              value={newTrialCharge}
              onChange={(e) => setNewTrialCharge(e.target.value)}
              placeholder="التهمة أو القرار الجدلي"
              className="rounded-xl border border-white/15 bg-slate-950 px-3 py-1.5 text-xs text-white"
            />
          </div>
          <button
            type="button"
            onClick={() => {
              if (!newTrialChar.trim() || !newTrialCharge.trim()) {
                onToast('أدخل اسم الشخصية والتهمة');
                return;
              }
              const newCase = {
                id: `trial-${Date.now()}`,
                characterName: newTrialChar.trim(),
                novelTitle: newTrialNovel.trim() || 'رواية مجتمعية',
                charge: newTrialCharge.trim(),
                prosecutionCount: 1,
                defenseCount: 1,
                arguments: [],
              };
              updateState((prev) => ({ ...prev, courtTrials: [newCase, ...prev.courtTrials] }));
              setSelectedTrialId(newCase.id);
              setNewTrialChar('');
              setNewTrialNovel('');
              setNewTrialCharge('');
              onToast('تم افتتاح الجلسة القضائية الجديدة!');
            }}
            className="px-3 py-1.5 rounded-xl bg-amber-400 text-slate-950 font-black text-xs inline-flex items-center gap-1 cursor-pointer"
          >
            <Plus className="w-3.5 h-3.5" />
            <span>افتتاح المحاكمة</span>
          </button>
        </div>

        <FeatureSettingsShell
          title="محكمة الشخصيات"
          open={settingsOpen}
          onToggle={() => setSettingsOpen((v) => !v)}
        >
          <label className="flex items-center gap-2 text-slate-200 cursor-pointer">
            <input
              type="checkbox"
              checked={state.settings.courtAnonVote}
              onChange={(e) => updateSettings('courtAnonVote', e.target.checked)}
              className="accent-cyan-400"
            />
            <span>إخفاء اسمي عند كتابة المرافعات</span>
          </label>
          <label className="flex items-center gap-2 text-slate-200 cursor-pointer">
            <input
              type="checkbox"
              checked={state.settings.courtSortByVotes}
              onChange={(e) => updateSettings('courtSortByVotes', e.target.checked)}
              className="accent-amber-400"
            />
            <span>ترتيب المرافعات حسب الأعلى تأييداً</span>
          </label>
          <div>
            <label className="block text-slate-300 mb-1">مدة عرض إشعار الحكم</label>
            <select
              value={state.settings.courtGavelSec}
              onChange={(e) => updateSettings('courtGavelSec', Number(e.target.value) as 3 | 5 | 8)}
              className="w-full rounded-xl bg-slate-950 border border-white/15 px-3 py-1.5 text-white"
            >
              <option value={3}>3 ثوانٍ</option>
              <option value={5}>5 ثوانٍ</option>
              <option value={8}>8 ثوانٍ</option>
            </select>
          </div>
        </FeatureSettingsShell>
      </div>
    );
  }

  // 21. 24/7 COMMUNITY RADIO CHANNELS
  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div>
          <h3 className="font-display font-black text-lg text-white flex items-center gap-2">
            <Radio className="w-5 h-5 text-cyan-300" />
            <span>21. الإذاعة الأدبية الحية (24/7)</span>
          </h3>
          <p className="text-xs text-slate-300">
            قنوات صوتية مستمرة للقراءة والشعر مع طلب الميكروفون ودردشة المستمعين
          </p>
        </div>
        <button
          type="button"
          onClick={toggleRadio}
          className={`px-4 py-2 rounded-xl font-black text-xs inline-flex items-center gap-1.5 cursor-pointer ${
            radioPlaying
              ? 'bg-rose-500 text-white'
              : 'bg-gradient-to-r from-cyan-400 to-emerald-400 text-slate-950'
          }`}
        >
          {radioPlaying ? <Pause className="w-4 h-4" /> : <Play className="w-4 h-4" />}
          <span>{radioPlaying ? 'إيقاف البث الإذاعي' : 'تشغيل البث المباشر'}</span>
        </button>
      </div>

      {state.settings.radioShowTicker && (
        <div className="rounded-xl border border-amber-300/35 bg-amber-500/10 px-3 py-2 text-[11px] font-bold text-amber-200 flex items-center justify-between gap-2">
          <span className="truncate">
            🎙️ الآن على الهواء: {activeChannel.name} — {activeChannel.program}
          </span>
          <button
            type="button"
            onClick={speakRadioPromo}
            className="px-2.5 py-1 rounded-lg bg-amber-400 text-slate-950 font-black shrink-0 cursor-pointer"
          >
            سماع المذيع
          </button>
        </div>
      )}

      <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
        {RADIO_CHANNELS.map((ch) => {
          const isSelected = ch.id === activeChannel.id;
          return (
            <button
              key={ch.id}
              type="button"
              onClick={() => {
                setActiveChannelId(ch.id);
                if (radioPlaying) startRadioAudio(ch);
              }}
              className={`text-right p-3.5 rounded-2xl border bg-gradient-to-br ${ch.moodColor} transition-all cursor-pointer ${
                isSelected ? 'border-amber-300 shadow-[0_0_20px_rgba(34,211,238,0.25)]' : 'border-white/15'
              }`}
            >
              <div className="flex items-center justify-between">
                <span className="font-display font-black text-sm text-white">{ch.name}</span>
                <span className="text-[11px] font-bold text-cyan-200">
                  {isSelected && radioPlaying ? '🔊 يُبث الآن' : 'استماع'}
                </span>
              </div>
              <p className="text-[11px] text-amber-200 mt-0.5">التقديم: {ch.dj}</p>
              <p className="text-[11px] text-slate-300 mt-1">{ch.program}</p>
            </button>
          );
        })}
      </div>

      {/* Mic Queue & Live Listener Chat */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-3">
        <div className="lg:col-span-5 rounded-2xl border border-white/15 bg-slate-900/80 p-3.5 space-y-2.5">
          <div className="flex items-center justify-between">
            <span className="font-extrabold text-xs text-white flex items-center gap-1.5">
              <Mic className="w-4 h-4 text-rose-400" />
              <span>قائمة طالبي المداخلة ({state.radioMicQueue.length})</span>
            </span>
            <button
              type="button"
              onClick={() => {
                if (state.radioMicQueue.includes(userName)) {
                  onToast('اسمك موجود بالفعل في طابور المداخلة');
                  return;
                }
                updateState((prev) => ({
                  ...prev,
                  radioMicQueue: [...prev.radioMicQueue, userName],
                }));
                onToast('تم حجز دورك في قائمة المداخلة الصوتية!');
              }}
              className="px-2.5 py-1 rounded-lg bg-rose-500/20 border border-rose-400/40 text-rose-200 text-[11px] font-bold cursor-pointer"
            >
              طلب المايك
            </button>
          </div>
          <div className="space-y-1.5">
            {state.radioMicQueue.map((speaker, idx) => (
              <div
                key={`${speaker}-${idx}`}
                className="px-2.5 py-1.5 rounded-xl bg-slate-950 border border-white/10 text-xs text-slate-200 flex items-center justify-between"
              >
                <span>
                  #{idx + 1} {speaker}
                </span>
                <span className="text-[10px] text-cyan-300">جاهز على الخط</span>
              </div>
            ))}
          </div>
        </div>

        <div className="lg:col-span-7 rounded-2xl border border-white/15 bg-slate-900/80 p-3.5 space-y-2.5">
          <p className="font-extrabold text-xs text-cyan-200">دردشة الاستوديو المباشرة</p>
          <div className="space-y-1.5 max-h-40 overflow-y-auto cosmic-scroll">
            {state.radioChatMessages.map((m) => (
              <div key={m.id} className="text-xs bg-slate-950/90 rounded-xl px-3 py-1.5">
                <span className="font-bold text-amber-300">{m.author}: </span>
                <span className="text-slate-100">{m.text}</span>
                <span className="text-[10px] text-slate-500 mr-2">{m.time}</span>
              </div>
            ))}
          </div>
          <div className="flex gap-2">
            <input
              type="text"
              value={radioMsgInput}
              onChange={(e) => setRadioMsgInput(e.target.value)}
              placeholder="أرسل تحية أو تعليقاً للمستمعين..."
              className="flex-1 rounded-xl border border-white/15 bg-slate-950 px-3 py-1.5 text-xs text-white"
            />
            <button
              type="button"
              onClick={() => {
                const txt = radioMsgInput.trim();
                if (!txt) return;
                updateState((prev) => ({
                  ...prev,
                  radioChatMessages: [
                    ...prev.radioChatMessages.slice(-24),
                    { id: `rc-${Date.now()}`, author: userName, text: txt, time: 'الآن' },
                  ],
                }));
                setRadioMsgInput('');
              }}
              className="px-3 py-1.5 rounded-xl bg-cyan-400 text-slate-950 font-black text-xs inline-flex items-center gap-1 cursor-pointer"
            >
              <Send className="w-3.5 h-3.5" />
              <span>إرسال</span>
            </button>
          </div>
        </div>
      </div>

      <FeatureSettingsShell
        title="الإذاعة الأدبية"
        open={settingsOpen}
        onToggle={() => setSettingsOpen((v) => !v)}
      >
        <div>
          <label className="block text-slate-300 mb-1">
            مستوى صوت البث الإذاعي ({state.settings.radioVolume}%)
          </label>
          <input
            type="range"
            min={5}
            max={100}
            value={state.settings.radioVolume}
            onChange={(e) => updateSettings('radioVolume', Number(e.target.value))}
            className="w-full accent-cyan-400"
          />
        </div>
        <label className="flex items-center gap-2 text-slate-200 cursor-pointer pt-2">
          <input
            type="checkbox"
            checked={state.settings.radioAutoDuck}
            onChange={(e) => updateSettings('radioAutoDuck', e.target.checked)}
            className="accent-amber-400"
          />
          <span>خفض الخلفية تلقائياً عند حديث المذيع</span>
        </label>
        <label className="flex items-center gap-2 text-slate-200 cursor-pointer">
          <input
            type="checkbox"
            checked={state.settings.radioShowTicker}
            onChange={(e) => updateSettings('radioShowTicker', e.target.checked)}
            className="accent-emerald-400"
          />
          <span>عرض شريط البرنامج المباشر أعلى القناة</span>
        </label>
      </FeatureSettingsShell>
    </div>
  );
};
