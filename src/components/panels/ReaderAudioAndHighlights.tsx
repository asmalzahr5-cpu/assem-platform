import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  CheckCircle2,
  CloudOff,
  Feather,
  Headphones,
  Highlighter,
  MessageCircle,
  Pause,
  Play,
  Square,
  Timer,
  Trash2,
  Volume2,
  X,
} from 'lucide-react';
import {
  addReaderHighlight,
  deleteReaderHighlight,
  HIGHLIGHT_COLOR_META,
  loadOfflineBundle,
  loadReaderHighlights,
  loadReadingStats,
  queueQuoteStudioHandoff,
  recordFinishedChapter,
  toggleOfflineBundleNovel,
  updateOfflineBundleCheckpoint,
  type HighlightColorId,
  type ReaderHighlight,
} from '../../utils/platformPlusStore';
import { QuickWhatsAppModal } from '../QuickWhatsAppModal';

interface ReaderAudioAndHighlightsProps {
  novelId: string;
  novelTitle: string;
  chaptersCount: number;
  chapterId: string;
  chapterTitle: string;
  paragraphs: string[];
  onActiveParagraphChange?: (index: number | null) => void;
  onToast?: (msg: string) => void;
}

const SPEED_OPTIONS = [0.75, 1, 1.25, 1.5, 1.75, 2] as const;
const SLEEP_OPTIONS = [0, 5, 15, 30, 60] as const;

export const ReaderAudioAndHighlights: React.FC<ReaderAudioAndHighlightsProps> = ({
  novelId,
  novelTitle,
  chaptersCount,
  chapterId,
  chapterTitle,
  paragraphs,
  onActiveParagraphChange,
  onToast,
}) => {
  // ---------------- Audiobook TTS State (Offline Browser SpeechSynthesis) ----------------
  const [ttsOpen, setTtsOpen] = useState(false);
  const [isSpeaking, setIsSpeaking] = useState(false);
  const [isPaused, setIsPaused] = useState(false);
  const [speed, setSpeed] = useState<number>(1);
  const [sleepMin, setSleepMin] = useState<number>(0);
  const [sleepSecondsLeft, setSleepSecondsLeft] = useState<number>(0);
  const [currentParaIdx, setCurrentParaIdx] = useState<number>(0);
  const [voices, setVoices] = useState<SpeechSynthesisVoice[]>([]);
  const [selectedVoiceUri, setSelectedVoiceUri] = useState<string>('');
  const stopFlagRef = useRef(false);

  // ---------------- Highlights & Notes State ----------------
  const [hlOpen, setHlOpen] = useState(false);
  const [allHighlights, setAllHighlights] = useState<ReaderHighlight[]>(() =>
    loadReaderHighlights()
  );
  const [draftQuote, setDraftQuote] = useState('');
  const [draftNote, setDraftNote] = useState('');
  const [draftColor, setDraftColor] = useState<HighlightColorId>('gold');

  // ---------------- Reading Stats & Offline Travel State ----------------
  const [isChapterDone, setIsChapterDone] = useState<boolean>(() =>
    loadReadingStats().finishedChapterIds.includes(chapterId)
  );
  const [isOfflineSaved, setIsOfflineSaved] = useState<boolean>(() =>
    loadOfflineBundle().some((b) => b.novelId === novelId)
  );

  // ---------------- Quick WhatsApp Modal ----------------
  const [waOpen, setWaOpen] = useState(false);
  const [waText, setWaText] = useState('');

  useEffect(() => {
    setIsChapterDone(loadReadingStats().finishedChapterIds.includes(chapterId));
    setIsOfflineSaved(loadOfflineBundle().some((b) => b.novelId === novelId));
    updateOfflineBundleCheckpoint(novelId, chapterId, chapterTitle);
  }, [chapterId, chapterTitle, novelId]);

  useEffect(() => {
    if (typeof window === 'undefined' || !('speechSynthesis' in window)) return;
    const loadVoices = () => {
      const list = window.speechSynthesis.getVoices();
      setVoices(list);
      const arVoice = list.find((v) => v.lang.toLowerCase().startsWith('ar'));
      if (arVoice && !selectedVoiceUri) {
        setSelectedVoiceUri(arVoice.voiceURI);
      }
    };
    loadVoices();
    window.speechSynthesis.addEventListener?.('voiceschanged', loadVoices);
    return () => {
      window.speechSynthesis.removeEventListener?.('voiceschanged', loadVoices);
    };
  }, [selectedVoiceUri]);

  const stopSpeech = useCallback(() => {
    stopFlagRef.current = true;
    try {
      window.speechSynthesis?.cancel();
    } catch {}
    setIsSpeaking(false);
    setIsPaused(false);
    setSleepSecondsLeft(0);
    onActiveParagraphChange?.(null);
  }, [onActiveParagraphChange]);

  useEffect(() => {
    return () => stopSpeech();
  }, [chapterId, stopSpeech]);

  useEffect(() => {
    if (!isSpeaking || sleepSecondsLeft <= 0) return;
    const id = window.setInterval(() => {
      setSleepSecondsLeft((s) => {
        if (s <= 1) {
          stopSpeech();
          onToast?.('انتهى مؤقت النوم وتوقفت القراءة الصوتية');
          return 0;
        }
        return s - 1;
      });
    }, 1000);
    return () => window.clearInterval(id);
  }, [isSpeaking, onToast, sleepSecondsLeft, stopSpeech]);

  const speakFromIndex = useCallback(
    (startIdx: number) => {
      if (typeof window === 'undefined' || !('speechSynthesis' in window)) {
        onToast?.('متصفحك لا يدعم القراءة الصوتية المدمجة');
        return;
      }
      const cleanParas = paragraphs.map((p) => p.trim()).filter(Boolean);
      if (cleanParas.length === 0) return;

      stopFlagRef.current = false;
      try {
        window.speechSynthesis.cancel();
      } catch {}

      const playIdx = (idx: number) => {
        if (stopFlagRef.current || idx >= cleanParas.length) {
          setIsSpeaking(false);
          setIsPaused(false);
          onActiveParagraphChange?.(null);
          return;
        }
        setCurrentParaIdx(idx);
        onActiveParagraphChange?.(idx);
        const utter = new SpeechSynthesisUtterance(cleanParas[idx]);
        utter.lang = 'ar-SA';
        utter.rate = speed;
        const chosen = voices.find((v) => v.voiceURI === selectedVoiceUri);
        if (chosen) utter.voice = chosen;

        utter.onend = () => {
          if (!stopFlagRef.current) playIdx(idx + 1);
        };
        utter.onerror = () => {
          if (!stopFlagRef.current) {
            setIsSpeaking(false);
            onActiveParagraphChange?.(null);
          }
        };
        window.speechSynthesis.speak(utter);
      };

      setIsSpeaking(true);
      setIsPaused(false);
      if (sleepMin > 0) setSleepSecondsLeft(sleepMin * 60);
      playIdx(Math.min(startIdx, cleanParas.length - 1));
    },
    [onActiveParagraphChange, onToast, paragraphs, selectedVoiceUri, sleepMin, speed, voices]
  );

  const togglePlayPause = () => {
    if (!isSpeaking) {
      speakFromIndex(currentParaIdx);
      return;
    }
    if (isPaused) {
      try {
        window.speechSynthesis.resume();
      } catch {}
      setIsPaused(false);
    } else {
      try {
        window.speechSynthesis.pause();
      } catch {}
      setIsPaused(true);
    }
  };

  const chapterHighlights = useMemo(
    () => allHighlights.filter((h) => h.chapterId === chapterId),
    [allHighlights, chapterId]
  );

  const openHighlightsWithSelection = () => {
    const selected = window.getSelection?.()?.toString().trim() || '';
    if (selected) {
      setDraftQuote(selected.slice(0, 420));
    } else if (!draftQuote && paragraphs[0]) {
      setDraftQuote(paragraphs[0].slice(0, 180));
    }
    setHlOpen((v) => !v);
    setTtsOpen(false);
  };

  const handleSaveHighlight = () => {
    const q = draftQuote.trim();
    if (!q) {
      onToast?.('اكتب أو حدّد الفقرة التي تريد تظليلها');
      return;
    }
    const next = addReaderHighlight({
      novelId,
      novelTitle,
      chapterId,
      chapterTitle,
      quote: q,
      note: draftNote.trim(),
      color: draftColor,
    });
    setAllHighlights(next);
    setDraftQuote('');
    setDraftNote('');
    onToast?.('تم حفظ التظليل والملاحظة في خزنة التظليلات');
  };

  const handleMarkFinished = () => {
    const estPages = Math.max(6, Math.round(paragraphs.length * 1.4));
    const estMin = Math.max(5, Math.round(estPages * 0.9));
    const updated = recordFinishedChapter(chapterId, estPages, estMin);
    setIsChapterDone(true);
    onToast?.(`رائع! تم تسجيل الفصل — سلسلتك اليومية: ${updated.streakDays} يوم`);
  };

  const handleToggleOfflineBundle = () => {
    const estKB = Math.max(40, chaptersCount * 36);
    const res = toggleOfflineBundleNovel({
      novelId,
      title: novelTitle,
      chaptersCount,
      estimatedKB: estKB,
      lastChapterId: chapterId,
      lastChapterTitle: chapterTitle,
      downloadedAt: Date.now(),
    });
    setIsOfflineSaved(res.saved);
    onToast?.(
      res.saved
        ? `تم حفظ «${novelTitle}» في حزمة السفر للقراءة بدون نت`
        : `تمت إزالة «${novelTitle}» من حزمة السفر`
    );
  };

  const handleSendToQuoteStudio = (quoteText: string) => {
    queueQuoteStudioHandoff(quoteText, `${novelTitle} — ${chapterTitle}`);
    onToast?.('تم تجهيز الاقتباس! افتح «واحة الاقتباسات 2050» لتصميمه فوراً');
  };

  const sleepClock = `${String(Math.floor(sleepSecondsLeft / 60)).padStart(2, '0')}:${String(
    sleepSecondsLeft % 60
  ).padStart(2, '0')}`;

  return (
    <div className="space-y-2.5 my-2" dir="rtl">
      {/* Compact Action Strip */}
      <div className="flex flex-wrap items-center gap-1.5 rounded-2xl bg-slate-950/85 border border-white/12 p-2">
        <button
          type="button"
          onClick={() => {
            setTtsOpen((v) => !v);
            setHlOpen(false);
          }}
          className={`px-3 py-1.5 rounded-xl text-[11px] font-bold flex items-center gap-1.5 cursor-pointer transition-all ${
            ttsOpen || isSpeaking
              ? 'bg-cyan-500/25 border border-cyan-400 text-cyan-100'
              : 'bg-slate-900 border border-white/10 text-slate-200 hover:border-cyan-400/50'
          }`}
        >
          <Headphones className="w-3.5 h-3.5" />
          <span>{isSpeaking ? 'قراءة صوتية نشطة' : 'قراءة صوتية'}</span>
        </button>

        <button
          type="button"
          onClick={openHighlightsWithSelection}
          className={`px-3 py-1.5 rounded-xl text-[11px] font-bold flex items-center gap-1.5 cursor-pointer transition-all ${
            hlOpen
              ? 'bg-amber-500/25 border border-amber-400 text-amber-100'
              : 'bg-slate-900 border border-white/10 text-slate-200 hover:border-amber-400/50'
          }`}
        >
          <Highlighter className="w-3.5 h-3.5" />
          <span>تظليل ({chapterHighlights.length})</span>
        </button>

        <button
          type="button"
          onClick={handleMarkFinished}
          className={`px-3 py-1.5 rounded-xl text-[11px] font-bold flex items-center gap-1.5 cursor-pointer transition-all ${
            isChapterDone
              ? 'bg-emerald-500/25 border border-emerald-400 text-emerald-100'
              : 'bg-slate-900 border border-white/10 text-slate-200 hover:border-emerald-400/50'
          }`}
        >
          <CheckCircle2 className="w-3.5 h-3.5" />
          <span>{isChapterDone ? 'أكملت الفصل' : 'ختم الفصل'}</span>
        </button>

        <button
          type="button"
          onClick={handleToggleOfflineBundle}
          className={`px-3 py-1.5 rounded-xl text-[11px] font-bold flex items-center gap-1.5 cursor-pointer transition-all ${
            isOfflineSaved
              ? 'bg-purple-500/25 border border-purple-400 text-purple-100'
              : 'bg-slate-900 border border-white/10 text-slate-200 hover:border-purple-400/50'
          }`}
        >
          <CloudOff className="w-3.5 h-3.5" />
          <span>{isOfflineSaved ? 'محفوظ للسفر' : 'حزمة سفر'}</span>
        </button>

        <button
          type="button"
          onClick={() => {
            const sel = window.getSelection?.()?.toString().trim();
            setWaText(
              sel
                ? `«${sel}»\n— ${novelTitle} (${chapterTitle})`
                : `أقرأ الآن «${novelTitle}» — ${chapterTitle} عبر منصة عاصم`
            );
            setWaOpen(true);
          }}
          className="px-3 py-1.5 rounded-xl text-[11px] font-bold flex items-center gap-1.5 cursor-pointer bg-emerald-500/15 border border-emerald-400/45 text-emerald-200 hover:bg-emerald-500/25"
        >
          <MessageCircle className="w-3.5 h-3.5" />
          <span>واتساب</span>
        </button>
      </div>

      {/* Audiobook TTS Drawer */}
      {ttsOpen && (
        <div className="rounded-2xl bg-slate-950/95 border border-cyan-400/45 p-3.5 space-y-3">
          <div className="flex items-center justify-between gap-2">
            <div className="flex items-center gap-2 text-cyan-200 text-xs font-display font-bold">
              <Volume2 className="w-4 h-4" />
              <span>القارئ الصوتي الذكي (يعمل بدون إنترنت)</span>
            </div>
            <button
              type="button"
              onClick={() => setTtsOpen(false)}
              className="text-slate-400 hover:text-white cursor-pointer"
            >
              <X className="w-4 h-4" />
            </button>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={togglePlayPause}
              className="px-4 py-2 rounded-xl bg-gradient-to-r from-cyan-400 to-emerald-400 text-slate-950 text-xs font-black flex items-center gap-1.5 cursor-pointer"
            >
              {isSpeaking && !isPaused ? (
                <Pause className="w-4 h-4" />
              ) : (
                <Play className="w-4 h-4" />
              )}
              <span>
                {!isSpeaking ? 'تشغيل الفصل' : isPaused ? 'متابعة' : 'إيقاف مؤقت'}
              </span>
            </button>
            {isSpeaking && (
              <button
                type="button"
                onClick={stopSpeech}
                className="px-3 py-2 rounded-xl bg-rose-500/20 border border-rose-400/45 text-rose-200 text-xs font-bold flex items-center gap-1 cursor-pointer"
              >
                <Square className="w-3.5 h-3.5" />
                <span>إيقاف</span>
              </button>
            )}
            <span className="text-[11px] text-slate-300 tabular-nums mr-auto">
              فقرة {Math.min(currentParaIdx + 1, Math.max(1, paragraphs.length))} /{' '}
              {paragraphs.length}
              {sleepSecondsLeft > 0 ? ` • نوم بعد ${sleepClock}` : ''}
            </span>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
            <div className="space-y-1">
              <span className="text-[10.5px] text-slate-400 block">سرعة القراءة:</span>
              <div className="flex flex-wrap gap-1">
                {SPEED_OPTIONS.map((s) => (
                  <button
                    key={s}
                    type="button"
                    onClick={() => setSpeed(s)}
                    className={`px-2 py-1 rounded-lg text-[10.5px] font-bold cursor-pointer border ${
                      speed === s
                        ? 'bg-cyan-500/25 border-cyan-400 text-white'
                        : 'bg-slate-900 border-white/10 text-slate-300'
                    }`}
                  >
                    {s}×
                  </button>
                ))}
              </div>
            </div>

            <div className="space-y-1">
              <span className="text-[10.5px] text-slate-400 flex items-center gap-1">
                <Timer className="w-3 h-3" />
                <span>مؤقت النوم التلقائي:</span>
              </span>
              <div className="flex flex-wrap gap-1">
                {SLEEP_OPTIONS.map((m) => (
                  <button
                    key={m}
                    type="button"
                    onClick={() => {
                      setSleepMin(m);
                      setSleepSecondsLeft(isSpeaking && m > 0 ? m * 60 : 0);
                    }}
                    className={`px-2 py-1 rounded-lg text-[10.5px] font-bold cursor-pointer border ${
                      sleepMin === m
                        ? 'bg-amber-500/25 border-amber-400 text-amber-100'
                        : 'bg-slate-900 border-white/10 text-slate-300'
                    }`}
                  >
                    {m === 0 ? 'إيقاف' : `${m} د`}
                  </button>
                ))}
              </div>
            </div>
          </div>

          {voices.length > 0 && (
            <label className="block space-y-1">
              <span className="text-[10.5px] text-slate-400">الصوت المثبّت في جهازك:</span>
              <select
                value={selectedVoiceUri}
                onChange={(e) => setSelectedVoiceUri(e.target.value)}
                className="w-full rounded-xl bg-slate-900 border border-white/15 px-3 py-1.5 text-[11px] text-white outline-none"
              >
                {voices.map((v) => (
                  <option key={v.voiceURI} value={v.voiceURI}>
                    {v.name} ({v.lang})
                  </option>
                ))}
              </select>
            </label>
          )}
        </div>
      )}

      {/* Colored Highlights & Notes Drawer */}
      {hlOpen && (
        <div className="rounded-2xl bg-slate-950/95 border border-amber-400/45 p-3.5 space-y-3">
          <div className="flex items-center justify-between gap-2">
            <div className="flex items-center gap-2 text-amber-200 text-xs font-display font-bold">
              <Highlighter className="w-4 h-4" />
              <span>تظليل ملوّن وملاحظة على الفصل</span>
            </div>
            <button
              type="button"
              onClick={() => setHlOpen(false)}
              className="text-slate-400 hover:text-white cursor-pointer"
            >
              <X className="w-4 h-4" />
            </button>
          </div>

          <textarea
            rows={2}
            value={draftQuote}
            onChange={(e) => setDraftQuote(e.target.value)}
            placeholder="ظلّل أي جملة في الفصل أو اكتبها هنا..."
            className="w-full rounded-xl bg-slate-900 border border-white/15 focus:border-amber-400 px-3 py-2 text-xs text-white outline-none resize-none"
          />

          <input
            type="text"
            value={draftNote}
            onChange={(e) => setDraftNote(e.target.value)}
            placeholder="أضف ملاحظتك أو تعليقك الشخصي (اختياري)..."
            className="w-full rounded-xl bg-slate-900 border border-white/15 focus:border-amber-400 px-3 py-2 text-xs text-white outline-none"
          />

          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex items-center gap-1.5">
              {(Object.keys(HIGHLIGHT_COLOR_META) as HighlightColorId[]).map((c) => {
                const meta = HIGHLIGHT_COLOR_META[c];
                return (
                  <button
                    key={c}
                    type="button"
                    onClick={() => setDraftColor(c)}
                    title={meta.label}
                    className={`w-6 h-6 rounded-full border-2 cursor-pointer transition-transform ${
                      draftColor === c ? 'scale-115 border-white' : 'border-transparent'
                    }`}
                    style={{ backgroundColor: meta.hex }}
                  />
                );
              })}
            </div>

            <div className="flex items-center gap-1.5">
              <button
                type="button"
                onClick={() => {
                  if (draftQuote.trim()) handleSendToQuoteStudio(draftQuote.trim());
                }}
                className="px-2.5 py-1.5 rounded-xl bg-purple-500/20 border border-purple-400/50 text-purple-100 text-[11px] font-bold flex items-center gap-1 cursor-pointer"
              >
                <Feather className="w-3.5 h-3.5" />
                <span>بطاقة 2050</span>
              </button>
              <button
                type="button"
                onClick={handleSaveHighlight}
                className="px-3.5 py-1.5 rounded-xl bg-amber-400 text-slate-950 text-[11px] font-black cursor-pointer hover:brightness-110"
              >
                حفظ التظليل
              </button>
            </div>
          </div>

          {chapterHighlights.length > 0 && (
            <div className="space-y-2 pt-2 border-t border-white/10 max-h-48 overflow-y-auto cosmic-scroll">
              {chapterHighlights.map((hl) => {
                const meta = HIGHLIGHT_COLOR_META[hl.color] || HIGHLIGHT_COLOR_META.gold;
                return (
                  <div
                    key={hl.id}
                    className={`rounded-xl border p-2.5 space-y-1 ${meta.bg} ${meta.border}`}
                  >
                    <p className="text-xs text-white leading-relaxed">«{hl.quote}»</p>
                    {hl.note && (
                      <p className={`text-[11px] ${meta.text}`}>ملاحظة: {hl.note}</p>
                    )}
                    <div className="flex items-center gap-2 pt-0.5">
                      <button
                        type="button"
                        onClick={() => handleSendToQuoteStudio(hl.quote)}
                        className="text-[10.5px] font-bold text-cyan-200 hover:underline cursor-pointer"
                      >
                        تحويل لبطاقة 2050
                      </button>
                      <button
                        type="button"
                        onClick={() => {
                          setWaText(`«${hl.quote}»\n— ${novelTitle}`);
                          setWaOpen(true);
                        }}
                        className="text-[10.5px] font-bold text-emerald-300 hover:underline cursor-pointer"
                      >
                        إرسال لواتساب
                      </button>
                      <button
                        type="button"
                        onClick={() => setAllHighlights(deleteReaderHighlight(hl.id))}
                        className="text-rose-300 hover:text-rose-200 mr-auto cursor-pointer"
                        title="حذف"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      )}

      <QuickWhatsAppModal
        open={waOpen}
        initialMessage={waText}
        onClose={() => setWaOpen(false)}
      />
    </div>
  );
};
