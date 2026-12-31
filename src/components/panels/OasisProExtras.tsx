import React, { useEffect, useMemo, useState } from 'react';
import {
  BookOpen,
  HeartPulse,
  Plus,
  Save,
  Search,
  Sparkles,
  Trash2,
  Wind,
  X,
} from 'lucide-react';
import {
  JOURNAL_MOOD_META,
  loadOasisJournal,
  loadSavedSoundMixes,
  saveOasisJournal,
  saveSavedSoundMixes,
  type JournalMoodId,
  type OasisJournalEntry,
  type SavedSoundMix,
} from '../../utils/experienceProStore';

/* ---------------- 1. 4-7-8 Breathing Coach ---------------- */
export const OasisBreathingCoach: React.FC<{
  cardSurface: string;
  innerSurface: string;
}> = ({ cardSurface, innerSurface }) => {
  const [running, setRunning] = useState(false);
  const [phase, setPhase] = useState<'inhale' | 'hold' | 'exhale'>('inhale');
  const [secLeft, setSecLeft] = useState(4);
  const [cycles, setCycles] = useState(0);

  useEffect(() => {
    if (!running) return;
    const t = window.setInterval(() => {
      setSecLeft((prev) => {
        if (prev > 1) return prev - 1;
        setPhase((cur) => {
          if (cur === 'inhale') {
            setSecLeft(7);
            return 'hold';
          }
          if (cur === 'hold') {
            setSecLeft(8);
            return 'exhale';
          }
          setCycles((c) => c + 1);
          setSecLeft(4);
          return 'inhale';
        });
        return prev;
      });
    }, 1000);
    return () => window.clearInterval(t);
  }, [running]);

  const phaseText =
    phase === 'inhale'
      ? 'شهيق هادئ من الأنف'
      : phase === 'hold'
      ? 'احبس النفس بلطف'
      : 'زفير بطيء من الفم';
  const ringScale =
    !running ? 'scale-100' : phase === 'inhale' ? 'scale-110' : phase === 'hold' ? 'scale-105' : 'scale-90';

  return (
    <div className={`rounded-2xl border p-4 flex flex-wrap items-center justify-between gap-4 ${cardSurface}`}>
      <div className="flex items-center gap-3">
        <div
          className={`w-14 h-14 rounded-full bg-gradient-to-br from-teal-400/35 to-cyan-500/25 border-2 border-teal-300/60 flex items-center justify-center transition-transform duration-700 ${ringScale}`}
        >
          <span className="text-lg font-black text-white tabular-nums">{running ? secLeft : '4-7-8'}</span>
        </div>
        <div>
          <h4 className="font-display font-black text-sm text-white flex items-center gap-1.5">
            <Wind className="w-4 h-4 text-teal-300" />
            تمرين التنفّس الاسترخائي (4-7-8)
          </h4>
          <p className="text-xs text-teal-200/90 mt-0.5">
            {running ? phaseText : 'استرح لدقيقة بين جلسات القراءة الطويلة لتصفية ذهنك'}
          </p>
          <p className="text-[10.5px] text-slate-400 mt-0.5">الدورات المكتملة: {cycles}</p>
        </div>
      </div>

      <button
        type="button"
        onClick={() => {
          if (running) {
            setRunning(false);
            setPhase('inhale');
            setSecLeft(4);
          } else {
            setPhase('inhale');
            setSecLeft(4);
            setRunning(true);
          }
        }}
        className={`px-4 py-2 rounded-xl text-xs font-black flex items-center gap-1.5 cursor-pointer ${
          running
            ? 'bg-rose-600 hover:bg-rose-500 text-white'
            : 'bg-teal-400 hover:bg-teal-300 text-slate-950'
        }`}
      >
        <HeartPulse className="w-4 h-4" />
        {running ? 'إيقاف التمرين' : 'ابدأ التنفّس الآن'}
      </button>
      <span className={`hidden sm:inline-block px-2.5 py-1 rounded-lg border text-[10px] font-bold text-slate-300 ${innerSurface}`}>
        شهيق 4ث · حبس 7ث · زفير 8ث
      </span>
    </div>
  );
};

/* ---------------- 2. Custom Saved Sound Mixes Bar ---------------- */
export const OasisCustomMixesBar: React.FC<{
  volRain: number;
  volCosmic: number;
  volOcean: number;
  volChimes: number;
  onApplyMix: (mix: SavedSoundMix) => void;
  onToast: (msg: string) => void;
}> = ({ volRain, volCosmic, volOcean, volChimes, onApplyMix, onToast }) => {
  const [mixes, setMixes] = useState<SavedSoundMix[]>(() => loadSavedSoundMixes());
  const [mixName, setMixName] = useState('');

  const handleSave = () => {
    const name = mixName.trim() || `خلطة ${mixes.length + 1}`;
    const item: SavedSoundMix = {
      id: `mix_${Date.now()}`,
      name,
      rain: volRain,
      cosmic: volCosmic,
      ocean: volOcean,
      chimes: volChimes,
    };
    const next = [item, ...mixes].slice(0, 20);
    setMixes(next);
    saveSavedSoundMixes(next);
    setMixName('');
    onToast(`تم حفظ خلطة الأجواء «${name}»`);
  };

  const handleDelete = (id: string) => {
    const next = mixes.filter((m) => m.id !== id);
    setMixes(next);
    saveSavedSoundMixes(next);
  };

  return (
    <div className="rounded-xl bg-slate-950/65 border border-white/10 p-3 space-y-2.5">
      <div className="flex flex-wrap items-center gap-2">
        <input
          type="text"
          value={mixName}
          onChange={(e) => setMixName(e.target.value)}
          placeholder="سمّ خلطتك الحالية (مثلاً: تركيز الفجر)..."
          className="flex-1 min-w-[160px] rounded-xl bg-slate-900 border border-white/15 px-3 py-1.5 text-xs text-white placeholder:text-slate-400 outline-none focus:border-cyan-400"
        />
        <button
          type="button"
          onClick={handleSave}
          className="px-3 py-1.5 rounded-xl bg-cyan-500/25 hover:bg-cyan-500/40 border border-cyan-400/50 text-cyan-100 text-xs font-bold flex items-center gap-1 cursor-pointer"
        >
          <Save className="w-3.5 h-3.5" />
          حفظ الخلطة
        </button>
      </div>

      {mixes.length > 0 && (
        <div className="flex flex-wrap gap-1.5">
          {mixes.map((mix) => (
            <div
              key={mix.id}
              className="inline-flex items-center gap-1 rounded-xl bg-white/5 border border-white/15 px-2.5 py-1 text-[11px]"
            >
              <button
                type="button"
                onClick={() => onApplyMix(mix)}
                className="font-bold text-amber-200 hover:text-amber-100 cursor-pointer"
              >
                🎧 {mix.name}
              </button>
              <button
                type="button"
                onClick={() => handleDelete(mix.id)}
                className="text-slate-400 hover:text-rose-300 cursor-pointer"
                title="حذف الخلطة"
              >
                <X className="w-3 h-3" />
              </button>
            </div>
          ))}
        </div>
      )}
    </div>
  );
};

/* ---------------- 3. Daily Reflection Journal & Random Reminder ---------------- */
export const OasisJournalTab: React.FC<{
  cardSurface: string;
  innerSurface: string;
  onToast: (msg: string) => void;
}> = ({ cardSurface, innerSurface, onToast }) => {
  const [entries, setEntries] = useState<OasisJournalEntry[]>(() => loadOasisJournal());
  const [text, setText] = useState('');
  const [bookRef, setBookRef] = useState('');
  const [pageRef, setPageRef] = useState('');
  const [mood, setMood] = useState<JournalMoodId>('calm');
  const [query, setQuery] = useState('');
  const [spotlightIdx, setSpotlightIdx] = useState(0);

  const handleAdd = () => {
    const clean = text.trim();
    if (!clean) return;
    const item: OasisJournalEntry = {
      id: `jr_${Date.now()}`,
      text: clean,
      bookRef: bookRef.trim() || undefined,
      pageRef: pageRef.trim() || undefined,
      mood,
      createdAtMs: Date.now(),
    };
    const next = [item, ...entries].slice(0, 200);
    setEntries(next);
    saveOasisJournal(next);
    setText('');
    setBookRef('');
    setPageRef('');
    onToast('تم حفظ تأملك واقتباسك في دفتر الواحة!');
  };

  const handleDelete = (id: string) => {
    const next = entries.filter((x) => x.id !== id);
    setEntries(next);
    saveOasisJournal(next);
  };

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q) return entries;
    return entries.filter(
      (x) =>
        x.text.toLowerCase().includes(q) ||
        (x.bookRef || '').toLowerCase().includes(q)
    );
  }, [entries, query]);

  const randomEntry = entries.length > 0 ? entries[spotlightIdx % entries.length] : null;

  return (
    <div className="space-y-4">
      {/* Daily Random Quote / Reflection Reminder */}
      {randomEntry && (
        <div className="rounded-2xl bg-gradient-to-l from-amber-500/20 via-purple-500/15 to-cyan-500/20 border border-amber-400/40 p-4 flex flex-wrap items-start justify-between gap-3">
          <div className="space-y-1 max-w-2xl">
            <p className="text-[11px] font-black text-amber-200 flex items-center gap-1.5">
              <Sparkles className="w-3.5 h-3.5" />
              تذكير اليوم من محفوظاتك وتأملاتك
            </p>
            <p className="text-sm font-bold text-white leading-relaxed">«{randomEntry.text}»</p>
            {randomEntry.bookRef && (
              <p className="text-[11px] text-amber-100/80">
                {randomEntry.bookRef} {randomEntry.pageRef ? `• ص ${randomEntry.pageRef}` : ''}
              </p>
            )}
          </div>
          <button
            type="button"
            onClick={() => setSpotlightIdx((i) => i + 1)}
            className="px-3 py-1.5 rounded-xl bg-amber-400/25 hover:bg-amber-400/40 border border-amber-300/50 text-amber-100 text-xs font-bold cursor-pointer shrink-0"
          >
            اقتباس آخر
          </button>
        </div>
      )}

      {/* Composer */}
      <div className={`rounded-2xl border p-4 space-y-3 ${cardSurface}`}>
        <h3 className="font-display font-black text-sm sm:text-base text-white flex items-center gap-2">
          <BookOpen className="w-4 h-4 text-amber-300" />
          دفتر التأملات اليومي وربط الاقتباسات بالكتب
        </h3>

        <textarea
          value={text}
          onChange={(e) => setText(e.target.value)}
          rows={3}
          placeholder="اكتب فكرة اليوم، اقتباساً أعجبك، أو تأملاً شخصياً..."
          className="w-full rounded-xl bg-slate-950/90 border border-white/15 px-3 py-2.5 text-xs text-white placeholder:text-slate-400 outline-none focus:border-amber-400 resize-none"
        />

        <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
          <input
            type="text"
            value={bookRef}
            onChange={(e) => setBookRef(e.target.value)}
            placeholder="اسم الكتاب أو الرواية (اختياري)"
            className="rounded-xl bg-slate-950/90 border border-white/15 px-3 py-2 text-xs text-white placeholder:text-slate-400 outline-none"
          />
          <input
            type="text"
            value={pageRef}
            onChange={(e) => setPageRef(e.target.value)}
            placeholder="رقم الصفحة (اختياري)"
            className="rounded-xl bg-slate-950/90 border border-white/15 px-3 py-2 text-xs text-white placeholder:text-slate-400 outline-none"
          />
          <button
            type="button"
            onClick={handleAdd}
            className="rounded-xl bg-gradient-to-l from-amber-400 to-cyan-400 text-slate-950 font-black text-xs px-4 py-2 flex items-center justify-center gap-1.5 cursor-pointer"
          >
            <Plus className="w-4 h-4" />
            حفظ في الدفتر
          </button>
        </div>

        <div className="flex flex-wrap gap-1.5">
          {(Object.keys(JOURNAL_MOOD_META) as JournalMoodId[]).map((m) => (
            <button
              key={m}
              type="button"
              onClick={() => setMood(m)}
              className={`px-2.5 py-1 rounded-lg border text-[11px] font-bold cursor-pointer ${
                mood === m
                  ? 'bg-amber-500/25 border-amber-400 text-amber-100'
                  : 'bg-slate-950/60 border-white/10 text-slate-300'
              }`}
            >
              {JOURNAL_MOOD_META[m].emoji} {JOURNAL_MOOD_META[m].label}
            </button>
          ))}
        </div>
      </div>

      {/* Search & List */}
      <div className={`rounded-2xl border p-4 space-y-3 ${cardSurface}`}>
        <div className="relative">
          <Search className="w-3.5 h-3.5 text-slate-400 absolute right-3 top-1/2 -translate-y-1/2" />
          <input
            type="text"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="ابحث داخل تأملاتك أو أسماء الكتب..."
            className="w-full rounded-xl bg-slate-950/85 border border-white/15 pr-8 pl-3 py-2 text-xs text-white placeholder:text-slate-400 outline-none focus:border-cyan-400"
          />
        </div>

        {filtered.length === 0 ? (
          <p className="text-xs text-slate-400 text-center py-6">
            لا توجد تأملات محفوظة بعد — أضف أول اقتباس أو فكرة لك!
          </p>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 gap-2.5">
            {filtered.map((item) => (
              <div key={item.id} className={`rounded-xl border p-3 space-y-1.5 ${innerSurface}`}>
                <div className="flex items-center justify-between gap-2 text-[10.5px]">
                  <span className="font-bold text-amber-200">
                    {JOURNAL_MOOD_META[item.mood].emoji} {JOURNAL_MOOD_META[item.mood].label}
                  </span>
                  <div className="flex items-center gap-2 text-slate-400">
                    <span>{new Date(item.createdAtMs).toLocaleDateString('ar')}</span>
                    <button
                      type="button"
                      onClick={() => handleDelete(item.id)}
                      className="hover:text-rose-300 cursor-pointer"
                      title="حذف"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  </div>
                </div>
                <p className="text-xs text-white leading-relaxed">{item.text}</p>
                {item.bookRef && (
                  <p className="text-[10.5px] text-cyan-200/85">
                    📚 {item.bookRef} {item.pageRef ? `• صفحة ${item.pageRef}` : ''}
                  </p>
                )}
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
};
