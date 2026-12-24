import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  Award,
  BookOpen,
  CloudOff,
  Download,
  ExternalLink,
  Feather,
  Flame,
  HardDriveDownload,
  Highlighter,
  KeyRound,
  Lock,
  LockOpen,
  MessageCircle,
  Mic,
  Plus,
  RefreshCw,
  Shield,
  Square,
  Trash2,
  Trophy,
  Upload,
} from 'lucide-react';
import type { Novel } from '../../types';
import {
  buildWhatsAppSendUrl,
  computeReadingBadges,
  decryptSecretText,
  deleteReaderHighlight,
  encryptSecretText,
  exportFullPlatformBackup,
  hashVaultPin,
  HIGHLIGHT_COLOR_META,
  importFullPlatformBackup,
  loadOfflineBundle,
  loadReaderHighlights,
  loadReadingStats,
  loadSecretVault,
  queueQuoteStudioHandoff,
  saveOfflineBundle,
  saveSecretVault,
  toggleOfflineBundleNovel,
  updateMonthlyReadingGoal,
  type HighlightColorId,
  type OfflineNovelBundleItem,
  type ReaderHighlight,
  type ReadingStats,
  type SecretNoteItem,
} from '../../utils/platformPlusStore';
import { QuickWhatsAppModal } from '../QuickWhatsAppModal';

interface TabCommonProps {
  cardSurface: string;
  innerSurface: string;
  onToast: (msg: string) => void;
}

// ---------------------------------------------------------------------------
// 1. READING STREAK, MONTHLY CHALLENGE & DOWNLOADABLE ACHIEVEMENT CARD
// ---------------------------------------------------------------------------
export const ReadingStreakSection: React.FC<
  TabCommonProps & { userName: string; focusMinutes: number }
> = ({ cardSurface, innerSurface, userName, focusMinutes, onToast }) => {
  const [stats, setStats] = useState<ReadingStats>(() => loadReadingStats());
  const highlightsCount = useMemo(() => loadReaderHighlights().length, []);
  const badges = useMemo(
    () => computeReadingBadges(stats, highlightsCount, focusMinutes),
    [focusMinutes, highlightsCount, stats]
  );

  const monthPct = Math.min(
    100,
    Math.round((stats.monthlyChaptersDone / Math.max(1, stats.monthlyGoalChapters)) * 100)
  );

  const handleDownloadBadgeCard = () => {
    const canvas = document.createElement('canvas');
    canvas.width = 1080;
    canvas.height = 1080;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const grad = ctx.createLinearGradient(0, 0, 1080, 1080);
    grad.addColorStop(0, '#020617');
    grad.addColorStop(0.5, '#0f172a');
    grad.addColorStop(1, '#1e1b4b');
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, 1080, 1080);

    // Glow circles
    const glow1 = ctx.createRadialGradient(260, 260, 20, 260, 260, 380);
    glow1.addColorStop(0, 'rgba(34,211,238,0.28)');
    glow1.addColorStop(1, 'rgba(34,211,238,0)');
    ctx.fillStyle = glow1;
    ctx.fillRect(0, 0, 1080, 1080);

    const glow2 = ctx.createRadialGradient(840, 820, 20, 840, 820, 380);
    glow2.addColorStop(0, 'rgba(251,191,36,0.25)');
    glow2.addColorStop(1, 'rgba(251,191,36,0)');
    ctx.fillStyle = glow2;
    ctx.fillRect(0, 0, 1080, 1080);

    // Gold border frame
    ctx.strokeStyle = 'rgba(251,191,36,0.75)';
    ctx.lineWidth = 6;
    ctx.strokeRect(56, 56, 968, 968);
    ctx.strokeStyle = 'rgba(34,211,238,0.45)';
    ctx.lineWidth = 2;
    ctx.strokeRect(76, 76, 928, 928);

    ctx.direction = 'rtl';
    ctx.textAlign = 'center';
    ctx.fillStyle = '#fbbf24';
    ctx.font = 'bold 42px Cairo, sans-serif';
    ctx.fillText('ختم إنجاز القراءة اليومي', 540, 185);

    ctx.fillStyle = '#ffffff';
    ctx.font = '900 58px Cairo, sans-serif';
    ctx.fillText(userName || 'قارئ منصة عاصم', 540, 275);

    ctx.fillStyle = '#22d3ee';
    ctx.font = '900 130px Cairo, sans-serif';
    ctx.fillText(`${stats.streakDays}`, 540, 465);

    ctx.fillStyle = '#e2e8f0';
    ctx.font = 'bold 36px Cairo, sans-serif';
    ctx.fillText('يوم قراءة متتالي', 540, 528);

    const rows = [
      `الفصول المكتملة: ${stats.totalChaptersFinished}`,
      `الصفحات المقروءة: ${stats.totalPagesRead}`,
      `أفضل سلسلة: ${stats.bestStreak} يوم`,
      `دقائق التركيز: ${focusMinutes}`,
    ];
    ctx.fillStyle = '#f8fafc';
    ctx.font = 'bold 34px Cairo, sans-serif';
    rows.forEach((line, i) => {
      ctx.fillText(line, 540, 645 + i * 68);
    });

    ctx.fillStyle = '#94a3b8';
    ctx.font = 'bold 26px Cairo, sans-serif';
    ctx.fillText(
      `منصة عاصم • ${new Date().toLocaleDateString('ar-SA')}`,
      540,
      965
    );

    const link = document.createElement('a');
    link.download = `assem-reading-badge-${new Date().toISOString().slice(0, 10)}.png`;
    link.href = canvas.toDataURL('image/png');
    document.body.appendChild(link);
    link.click();
    link.remove();
    onToast('تم تنزيل بطاقة إنجاز القراءة كصورة عالية الدقة!');
  };

  return (
    <div className={`rounded-2xl border p-5 space-y-5 ${cardSurface}`}>
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-white/10 pb-3">
        <div className="flex items-center gap-2.5">
          <div className="w-10 h-10 rounded-xl bg-amber-500/20 border border-amber-400/60 flex items-center justify-center text-amber-300">
            <Flame className="w-5 h-5" />
          </div>
          <div>
            <h3 className="font-display font-black text-sm sm:text-base text-white">
              سلسلة القراءة والتحدي الشهري والشارات
            </h3>
            <p className="text-[11px] text-slate-300">
              تُحدَّث تلقائياً كلما ضغطت «ختم الفصل» داخل قارئ الروايات
            </p>
          </div>
        </div>

        <button
          type="button"
          onClick={handleDownloadBadgeCard}
          className="px-4 py-2 rounded-xl bg-gradient-to-r from-amber-400 to-cyan-400 text-slate-950 text-xs font-black flex items-center gap-1.5 cursor-pointer hover:brightness-110"
        >
          <Download className="w-4 h-4" />
          <span>تصدير بطاقة الإنجاز PNG</span>
        </button>
      </div>

      <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
        {[
          { label: 'السلسلة الحالية', value: `${stats.streakDays} يوم`, color: 'text-amber-300' },
          { label: 'أفضل سلسلة', value: `${stats.bestStreak} يوم`, color: 'text-cyan-300' },
          { label: 'فصول مكتملة', value: stats.totalChaptersFinished, color: 'text-emerald-300' },
          { label: 'صفحات مقروءة', value: stats.totalPagesRead, color: 'text-purple-300' },
        ].map((item) => (
          <div key={item.label} className={`rounded-xl border p-3.5 text-center ${innerSurface}`}>
            <p className={`text-xl font-display font-black tabular-nums ${item.color}`}>
              {item.value}
            </p>
            <p className="text-[11px] text-slate-300 mt-0.5">{item.label}</p>
          </div>
        ))}
      </div>

      {/* Monthly Challenge */}
      <div className={`rounded-xl border p-4 space-y-2.5 ${innerSurface}`}>
        <div className="flex flex-wrap items-center justify-between gap-2">
          <span className="text-xs font-bold text-white flex items-center gap-1.5">
            <Trophy className="w-4 h-4 text-amber-300" />
            <span>التحدي الشهري: {stats.monthlyChaptersDone} / {stats.monthlyGoalChapters} فصل ({monthPct}%)</span>
          </span>
          <label className="flex items-center gap-2 text-[11px] text-slate-300">
            <span>الهدف:</span>
            <input
              type="number"
              min={5}
              max={200}
              value={stats.monthlyGoalChapters}
              onChange={(e) => setStats(updateMonthlyReadingGoal(Number(e.target.value) || 20))}
              className="w-16 rounded-lg bg-slate-950 border border-white/15 px-2 py-1 text-center text-white outline-none"
            />
          </label>
        </div>
        <div className="h-2.5 rounded-full bg-slate-950 overflow-hidden border border-white/10">
          <div
            className="h-full bg-gradient-to-r from-amber-400 via-emerald-400 to-cyan-400 transition-all"
            style={{ width: `${monthPct}%` }}
          />
        </div>
      </div>

      {/* Badges Grid */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2.5">
        {badges.map((b) => (
          <div
            key={b.id}
            className={`rounded-xl border p-3 flex items-center gap-3 ${
              b.unlocked
                ? 'bg-emerald-950/35 border-emerald-400/50'
                : `${innerSurface} opacity-75`
            }`}
          >
            <div
              className={`w-9 h-9 rounded-xl flex items-center justify-center shrink-0 ${
                b.unlocked
                  ? 'bg-amber-400/25 text-amber-300 border border-amber-400/60'
                  : 'bg-slate-950 text-slate-500 border border-white/10'
              }`}
            >
              <Award className="w-5 h-5" />
            </div>
            <div className="min-w-0 flex-1">
              <div className="flex items-center justify-between gap-2">
                <p className="text-xs font-bold text-white truncate">{b.title}</p>
                <span className="text-[10px] font-bold text-cyan-300 tabular-nums">
                  {b.progress}
                </span>
              </div>
              <p className="text-[10.5px] text-slate-400 truncate">{b.desc}</p>
            </div>
          </div>
        ))}
      </div>
    </div>
  );
};

// ---------------------------------------------------------------------------
// 2. HIGHLIGHTS & NOTES VAULT TAB
// ---------------------------------------------------------------------------
export const HighlightsVaultTab: React.FC<
  TabCommonProps & { onOpenQuoteStudio: () => void }
> = ({ cardSurface, innerSurface, onOpenQuoteStudio, onToast }) => {
  const [highlights, setHighlights] = useState<ReaderHighlight[]>(() =>
    loadReaderHighlights()
  );
  const [filterColor, setFilterColor] = useState<HighlightColorId | 'all'>('all');
  const [waOpen, setWaOpen] = useState(false);
  const [waText, setWaText] = useState('');

  const filtered = useMemo(
    () =>
      filterColor === 'all'
        ? highlights
        : highlights.filter((h) => h.color === filterColor),
    [filterColor, highlights]
  );

  return (
    <div className={`rounded-2xl border p-5 space-y-4 ${cardSurface}`}>
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-white/10 pb-3">
        <div>
          <h3 className="font-display font-black text-base text-white flex items-center gap-2">
            <Highlighter className="w-5 h-5 text-amber-300" />
            <span>خزنة التظليلات والملاحظات الملونة ({highlights.length})</span>
          </h3>
          <p className="text-xs text-slate-300 mt-0.5">
            كل ما ظلّلته داخل قارئ الروايات — حوّله بضغطة واحدة إلى بطاقة في أستوديو الاقتباسات 2050
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-1.5">
          <button
            type="button"
            onClick={() => setFilterColor('all')}
            className={`px-3 py-1 rounded-full text-[11px] font-bold border cursor-pointer ${
              filterColor === 'all'
                ? 'bg-cyan-500/25 border-cyan-400 text-white'
                : 'bg-slate-900 border-white/10 text-slate-300'
            }`}
          >
            الكل
          </button>
          {(Object.keys(HIGHLIGHT_COLOR_META) as HighlightColorId[]).map((c) => {
            const meta = HIGHLIGHT_COLOR_META[c];
            return (
              <button
                key={c}
                type="button"
                onClick={() => setFilterColor(c)}
                className={`px-2.5 py-1 rounded-full text-[11px] font-bold border cursor-pointer flex items-center gap-1 ${
                  filterColor === c
                    ? `${meta.bg} ${meta.border} text-white`
                    : 'bg-slate-900 border-white/10 text-slate-300'
                }`}
              >
                <span
                  className="w-2.5 h-2.5 rounded-full"
                  style={{ backgroundColor: meta.hex }}
                />
                <span>{meta.label}</span>
              </button>
            );
          })}
        </div>
      </div>

      {filtered.length === 0 ? (
        <div className={`rounded-2xl border p-8 text-center space-y-2 ${innerSurface}`}>
          <Highlighter className="w-8 h-8 text-slate-500 mx-auto" />
          <p className="text-sm font-bold text-slate-200">لا توجد تظليلات محفوظة بعد</p>
          <p className="text-xs text-slate-400">
            افتح أي رواية واضغط زر «تظليل» لحفظ فقراتك المفضلة بألوان متعددة وملاحظات خاصة
          </p>
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
          {filtered.map((hl) => {
            const meta = HIGHLIGHT_COLOR_META[hl.color] || HIGHLIGHT_COLOR_META.gold;
            return (
              <div
                key={hl.id}
                className={`rounded-2xl border p-4 space-y-2.5 ${meta.bg} ${meta.border}`}
              >
                <div className="flex items-center justify-between gap-2 text-[11px]">
                  <span className={`font-bold truncate ${meta.text}`}>
                    {hl.novelTitle} • {hl.chapterTitle}
                  </span>
                  <span className="text-slate-400 shrink-0">
                    {new Date(hl.createdAt).toLocaleDateString('ar-SA')}
                  </span>
                </div>
                <p className="text-xs sm:text-sm text-white leading-relaxed">«{hl.quote}»</p>
                {hl.note && (
                  <p className="text-[11px] text-slate-200 bg-black/25 rounded-lg p-2">
                    {hl.note}
                  </p>
                )}
                <div className="flex flex-wrap items-center gap-2 pt-1">
                  <button
                    type="button"
                    onClick={() => {
                      queueQuoteStudioHandoff(hl.quote, `${hl.novelTitle} — ${hl.chapterTitle}`);
                      onOpenQuoteStudio();
                      onToast('تم إرسال الاقتباس إلى أستوديو الاقتباسات 2050');
                    }}
                    className="px-3 py-1 rounded-lg bg-purple-500/25 border border-purple-400/55 text-purple-100 text-[11px] font-bold flex items-center gap-1 cursor-pointer"
                  >
                    <Feather className="w-3.5 h-3.5" />
                    <span>بطاقة 2050</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setWaText(`«${hl.quote}»\n— ${hl.novelTitle}`);
                      setWaOpen(true);
                    }}
                    className="px-3 py-1 rounded-lg bg-emerald-500/20 border border-emerald-400/50 text-emerald-200 text-[11px] font-bold flex items-center gap-1 cursor-pointer"
                  >
                    <MessageCircle className="w-3.5 h-3.5" />
                    <span>واتساب</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setHighlights(deleteReaderHighlight(hl.id));
                      onToast('تم حذف التظليل');
                    }}
                    className="p-1.5 rounded-lg text-rose-300 hover:bg-rose-500/20 mr-auto cursor-pointer"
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

      <QuickWhatsAppModal
        open={waOpen}
        initialMessage={waText}
        onClose={() => setWaOpen(false)}
      />
    </div>
  );
};

// ---------------------------------------------------------------------------
// 3. ENCRYPTED SECRET NOTEBOOK & VOICE MEMOS TAB
// ---------------------------------------------------------------------------
export const SecretNotebookTab: React.FC<TabCommonProps> = ({
  cardSurface,
  innerSurface,
  onToast,
}) => {
  const [vaultExists, setVaultExists] = useState<boolean>(() => Boolean(loadSecretVault()));
  const [unlocked, setUnlocked] = useState(false);
  const [activePin, setActivePin] = useState('');
  const [pinInput, setPinInput] = useState('');
  const [pinError, setPinError] = useState('');

  const [notes, setNotes] = useState<Array<SecretNoteItem & { decrypted: string }>>([]);
  const [newTitle, setNewTitle] = useState('');
  const [newBody, setNewBody] = useState('');
  const [newTag, setNewTag] = useState('خواطر');

  // Voice Memo Recorder
  const [recording, setRecording] = useState(false);
  const [recSeconds, setRecSeconds] = useState(0);
  const mediaRecRef = useRef<MediaRecorder | null>(null);
  const chunksRef = useRef<Blob[]>([]);
  const timerRef = useRef<number | null>(null);

  useEffect(() => {
    return () => {
      if (timerRef.current) window.clearInterval(timerRef.current);
      if (mediaRecRef.current && mediaRecRef.current.state !== 'inactive') {
        mediaRecRef.current.stop();
      }
    };
  }, []);

  const hydrateNotes = async (rawNotes: SecretNoteItem[], pin: string) => {
    const out: Array<SecretNoteItem & { decrypted: string }> = [];
    for (const n of rawNotes) {
      const dec = await decryptSecretText(n.cipherText, pin);
      out.push({ ...n, decrypted: dec });
    }
    setNotes(out);
  };

  const handleUnlockOrCreate = async (e: React.FormEvent) => {
    e.preventDefault();
    const clean = pinInput.trim();
    if (clean.length < 4) {
      setPinError('أدخل رمزاً سرياً مكوناً من 4 رموز على الأقل');
      return;
    }
    const existing = loadSecretVault();
    const hashed = await hashVaultPin(clean);
    if (!existing) {
      saveSecretVault({ pinHash: hashed, notes: [] });
      setVaultExists(true);
      setActivePin(clean);
      setUnlocked(true);
      setPinInput('');
      setPinError('');
      setNotes([]);
      onToast('تم إنشاء وتشفير دفترك السري بنجاح!');
      return;
    }
    if (hashed !== existing.pinHash) {
      setPinError('رمز الدفتر السري غير صحيح');
      return;
    }
    setActivePin(clean);
    setUnlocked(true);
    setPinInput('');
    setPinError('');
    await hydrateNotes(existing.notes, clean);
  };

  const persistRawNotes = (rawList: SecretNoteItem[]) => {
    const existing = loadSecretVault();
    if (!existing) return;
    saveSecretVault({ ...existing, notes: rawList });
  };

  const handleAddTextNote = async () => {
    if (!newBody.trim()) {
      onToast('اكتب محتوى الملاحظة أولاً');
      return;
    }
    const cipherText = await encryptSecretText(newBody.trim(), activePin);
    const entry: SecretNoteItem = {
      id: `sn-${Date.now()}`,
      title: newTitle.trim() || 'ملاحظة سرية',
      kind: 'text',
      cipherText,
      tag: newTag,
      createdAt: Date.now(),
    };
    const existing = loadSecretVault();
    const nextRaw = [entry, ...(existing?.notes || [])];
    persistRawNotes(nextRaw);
    setNotes((prev) => [{ ...entry, decrypted: newBody.trim() }, ...prev]);
    setNewTitle('');
    setNewBody('');
    onToast('تم تشفير وحفظ الملاحظة في الدفتر السري');
  };

  const handleToggleRecording = async () => {
    if (recording) {
      mediaRecRef.current?.stop();
      if (timerRef.current) window.clearInterval(timerRef.current);
      setRecording(false);
      return;
    }
    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      const rec = new MediaRecorder(stream);
      chunksRef.current = [];
      setRecSeconds(0);
      rec.ondataavailable = (ev) => {
        if (ev.data.size > 0) chunksRef.current.push(ev.data);
      };
      rec.onstop = () => {
        stream.getTracks().forEach((t) => t.stop());
        const blob = new Blob(chunksRef.current, { type: rec.mimeType || 'audio/webm' });
        const reader = new FileReader();
        reader.onload = async () => {
          const dataUrl = typeof reader.result === 'string' ? reader.result : '';
          if (!dataUrl) return;
          const cipherText = await encryptSecretText(dataUrl, activePin);
          const entry: SecretNoteItem = {
            id: `sv-${Date.now()}`,
            title: newTitle.trim() || `مذكرة صوتية (${recSeconds || 1}ث)`,
            kind: 'voice',
            cipherText,
            tag: 'صوتية',
            durationSec: recSeconds || 1,
            createdAt: Date.now(),
          };
          const existing = loadSecretVault();
          persistRawNotes([entry, ...(existing?.notes || [])]);
          setNotes((prev) => [{ ...entry, decrypted: dataUrl }, ...prev]);
          setNewTitle('');
          onToast('تم تشفير وحفظ المذكرة الصوتية بنجاح');
        };
        reader.readAsDataURL(blob);
      };
      mediaRecRef.current = rec;
      rec.start();
      setRecording(true);
      timerRef.current = window.setInterval(() => setRecSeconds((s) => s + 1), 1000);
    } catch {
      onToast('تعذر الوصول للميكروفون لتسجيل المذكرة الصوتية');
    }
  };

  const handleDeleteNote = (id: string) => {
    const existing = loadSecretVault();
    if (!existing) return;
    persistRawNotes(existing.notes.filter((n) => n.id !== id));
    setNotes((prev) => prev.filter((n) => n.id !== id));
    onToast('تم حذف الملاحظة السرية');
  };

  if (!unlocked) {
    return (
      <div className={`rounded-2xl border p-6 sm:p-8 flex flex-col items-center gap-4 text-center ${cardSurface}`}>
        <div className="w-16 h-16 rounded-2xl bg-indigo-500/20 border-2 border-indigo-400/65 flex items-center justify-center text-indigo-200 shadow-[0_0_24px_rgba(99,102,241,0.3)]">
          <Lock className="w-8 h-8" />
        </div>
        <div className="space-y-1 max-w-md">
          <h3 className="font-display font-black text-base text-white">
            {vaultExists ? 'الدفتر السري المشفّر مغلق' : 'أنشئ دفترك السري المشفّر (AES-256)'}
          </h3>
          <p className="text-xs text-slate-300">
            مساحة خاصة لخواطرك وأفكار رواياتك ومذكراتك الصوتية مشفرة محلياً داخل جهازك ولا تغادره أبداً
          </p>
        </div>

        <form onSubmit={(e) => void handleUnlockOrCreate(e)} className="w-full max-w-xs space-y-2.5">
          <div className="relative">
            <KeyRound className="w-4 h-4 text-cyan-300 absolute right-3 top-1/2 -translate-y-1/2" />
            <input
              type="password"
              value={pinInput}
              onChange={(e) => {
                setPinInput(e.target.value);
                setPinError('');
              }}
              placeholder={vaultExists ? 'أدخل رمز الدفتر السري' : 'اختر رمزاً سرياً (4+ أحرف أو أرقام)'}
              className="w-full rounded-xl bg-slate-900 border border-white/20 focus:border-indigo-400 pr-9 pl-3 py-2.5 text-xs text-white outline-none text-center"
            />
          </div>
          {pinError && <p className="text-xs font-bold text-rose-300">{pinError}</p>}
          <button
            type="submit"
            className="w-full py-2.5 rounded-xl bg-gradient-to-r from-indigo-400 to-cyan-400 text-slate-950 text-xs font-black flex items-center justify-center gap-1.5 cursor-pointer hover:brightness-110"
          >
            <LockOpen className="w-4 h-4" />
            <span>{vaultExists ? 'فتح الدفتر السري' : 'إنشاء وتأمين الدفتر'}</span>
          </button>
        </form>
      </div>
    );
  }

  return (
    <div className={`rounded-2xl border p-5 space-y-4 ${cardSurface}`}>
      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-white/10 pb-3">
        <div className="flex items-center gap-2">
          <Shield className="w-5 h-5 text-emerald-300" />
          <div>
            <h3 className="font-display font-black text-base text-white">
              الدفتر السري المشفّر والملاحظات الصوتية ({notes.length})
            </h3>
            <p className="text-[11px] text-emerald-300">مفتوح الآن • كل ملاحظة مشفّرة محلياً بـ AES-GCM</p>
          </div>
        </div>
        <button
          type="button"
          onClick={() => {
            setUnlocked(false);
            setActivePin('');
            setNotes([]);
          }}
          className="px-3 py-1.5 rounded-xl bg-rose-500/20 border border-rose-400/45 text-rose-200 text-xs font-bold flex items-center gap-1 cursor-pointer"
        >
          <Lock className="w-3.5 h-3.5" />
          <span>قفل الدفتر</span>
        </button>
      </div>

      {/* Composer */}
      <div className={`rounded-2xl border p-4 space-y-2.5 ${innerSurface}`}>
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
          <input
            type="text"
            value={newTitle}
            onChange={(e) => setNewTitle(e.target.value)}
            placeholder="عنوان الفكرة أو المذكرة..."
            className="sm:col-span-2 rounded-xl bg-slate-950 border border-white/15 focus:border-cyan-400 px-3 py-2 text-xs text-white outline-none"
          />
          <select
            value={newTag}
            onChange={(e) => setNewTag(e.target.value)}
            className="rounded-xl bg-slate-950 border border-white/15 px-3 py-2 text-xs text-white outline-none"
          >
            {['خواطر', 'فكرة رواية', 'شخصية جديدة', 'مهمة سرية', 'يوميات'].map((t) => (
              <option key={t} value={t}>
                {t}
              </option>
            ))}
          </select>
        </div>

        <textarea
          rows={3}
          value={newBody}
          onChange={(e) => setNewBody(e.target.value)}
          placeholder="اكتب ملاحظتك السرية هنا ليتم تشفيرها فوراً..."
          className="w-full rounded-xl bg-slate-950 border border-white/15 focus:border-cyan-400 px-3 py-2 text-xs text-white outline-none resize-none leading-relaxed"
        />

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={() => void handleAddTextNote()}
            className="px-4 py-2 rounded-xl bg-gradient-to-r from-cyan-400 to-indigo-400 text-slate-950 text-xs font-black flex items-center gap-1.5 cursor-pointer"
          >
            <Plus className="w-4 h-4" />
            <span>حفظ وتشفير الملاحظة</span>
          </button>

          <button
            type="button"
            onClick={() => void handleToggleRecording()}
            className={`px-4 py-2 rounded-xl text-xs font-bold flex items-center gap-1.5 cursor-pointer border ${
              recording
                ? 'bg-rose-600 border-rose-400 text-white animate-pulse'
                : 'bg-purple-500/20 border-purple-400/50 text-purple-100 hover:bg-purple-500/30'
            }`}
          >
            {recording ? <Square className="w-3.5 h-3.5" /> : <Mic className="w-3.5 h-3.5" />}
            <span>{recording ? `إيقاف وحفظ (${recSeconds}ث)` : 'تسجيل مذكرة صوتية'}</span>
          </button>
        </div>
      </div>

      {/* Notes List */}
      <div className="space-y-2.5 max-h-[420px] overflow-y-auto cosmic-scroll">
        {notes.length === 0 ? (
          <p className="text-center text-xs text-slate-400 py-8">
            دفترك السري فارغ حالياً — أضف أول خاطرة أو مذكرة صوتية بالأعلى.
          </p>
        ) : (
          notes.map((n) => (
            <div key={n.id} className={`rounded-xl border p-3.5 space-y-2 ${innerSurface}`}>
              <div className="flex items-center justify-between gap-2">
                <div className="flex items-center gap-2 min-w-0">
                  <span className="text-xs font-black text-white truncate">{n.title}</span>
                  {n.tag && (
                    <span className="px-2 py-0.5 rounded-full bg-indigo-500/20 border border-indigo-400/40 text-[10px] text-indigo-200">
                      {n.tag}
                    </span>
                  )}
                </div>
                <div className="flex items-center gap-2">
                  <span className="text-[10px] text-slate-400">
                    {new Date(n.createdAt).toLocaleDateString('ar-SA')}
                  </span>
                  <button
                    type="button"
                    onClick={() => handleDeleteNote(n.id)}
                    className="text-rose-300 hover:text-rose-200 cursor-pointer"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                  </button>
                </div>
              </div>

              {n.kind === 'voice' ? (
                <audio controls src={n.decrypted} className="w-full h-9" />
              ) : (
                <p className="text-xs text-slate-200 leading-relaxed whitespace-pre-line">
                  {n.decrypted}
                </p>
              )}
            </div>
          ))
        )}
      </div>
    </div>
  );
};

// ---------------------------------------------------------------------------
// 4. OFFLINE TRAVEL BUNDLE, FULL BACKUP/RESTORE & QUICK WHATSAPP SENDER
// ---------------------------------------------------------------------------
export const TravelAndBackupTab: React.FC<
  TabCommonProps & { novels: Novel[] }
> = ({ cardSurface, innerSurface, novels, onToast }) => {
  const [bundle, setBundle] = useState<OfflineNovelBundleItem[]>(() => loadOfflineBundle());
  const restoreInputRef = useRef<HTMLInputElement | null>(null);
  const [backupStatus, setBackupStatus] = useState('');

  // Quick WhatsApp Sender
  const [waPhone, setWaPhone] = useState('');
  const [waMsg, setWaMsg] = useState('مرحباً! أشاركك هذا من منصة عاصم.');

  const totalKB = useMemo(
    () => bundle.reduce((sum, x) => sum + (x.estimatedKB || 0), 0),
    [bundle]
  );

  const handleToggleNovel = (n: Novel) => {
    const estKB = Math.max(40, (n.chapters?.length || 1) * 36);
    const res = toggleOfflineBundleNovel({
      novelId: n.id,
      title: n.title,
      chaptersCount: n.chapters?.length || 1,
      estimatedKB: estKB,
      downloadedAt: Date.now(),
    });
    setBundle(res.list);
    onToast(res.saved ? `أُضيفت «${n.title}» لحزمة السفر` : `أُزيلت «${n.title}» من حزمة السفر`);
  };

  const handleExportBackup = () => {
    const res = exportFullPlatformBackup();
    setBackupStatus(`تم تنزيل ${res.fileName} (${res.keysCount} عنصر بيانات)`);
    onToast('تم تصدير النسخة الاحتياطية الكاملة بنجاح!');
  };

  const handleRestoreBackup = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const res = await importFullPlatformBackup(file);
    setBackupStatus(res.message);
    onToast(res.message);
    if (res.ok) {
      setBundle(loadOfflineBundle());
    }
    e.target.value = '';
  };

  return (
    <div className="space-y-4">
      {/* Offline Travel Bundle */}
      <div className={`rounded-2xl border p-5 space-y-4 ${cardSurface}`}>
        <div className="flex flex-wrap items-center justify-between gap-2 border-b border-white/10 pb-3">
          <div className="flex items-center gap-2.5">
            <CloudOff className="w-5 h-5 text-purple-300" />
            <div>
              <h3 className="font-display font-black text-base text-white">
                وضع السفر وحزمة القراءة بدون إنترنت ({bundle.length} رواية)
              </h3>
              <p className="text-[11px] text-slate-300">
                الحجم التقديري المحفوظ محلياً: {(totalKB / 1024).toFixed(2)} MB • يحفظ مكان توقفك تلقائياً
              </p>
            </div>
          </div>

          {bundle.length > 0 && (
            <button
              type="button"
              onClick={() => {
                saveOfflineBundle([]);
                setBundle([]);
                onToast('تم تفريغ حزمة السفر');
              }}
              className="px-3 py-1.5 rounded-xl bg-rose-500/20 border border-rose-400/40 text-rose-200 text-xs font-bold cursor-pointer"
            >
              تفريغ الحزمة
            </button>
          )}
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2.5 max-h-72 overflow-y-auto cosmic-scroll">
          {novels.slice(0, 18).map((n) => {
            const savedItem = bundle.find((b) => b.novelId === n.id);
            return (
              <div
                key={n.id}
                className={`rounded-xl border p-3 flex items-center justify-between gap-2 ${
                  savedItem ? 'bg-purple-950/35 border-purple-400/55' : innerSurface
                }`}
              >
                <div className="min-w-0">
                  <p className="text-xs font-bold text-white truncate flex items-center gap-1.5">
                    <BookOpen className="w-3.5 h-3.5 text-cyan-300 shrink-0" />
                    <span className="truncate">{n.title}</span>
                  </p>
                  <p className="text-[10.5px] text-slate-400 truncate">
                    {savedItem?.lastChapterTitle
                      ? `آخر توقف: ${savedItem.lastChapterTitle}`
                      : `${n.chapters?.length || 1} فصول جاهزة أوفلاين`}
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => handleToggleNovel(n)}
                  className={`px-2.5 py-1.5 rounded-lg text-[10.5px] font-bold shrink-0 cursor-pointer border ${
                    savedItem
                      ? 'bg-emerald-500/20 border-emerald-400/60 text-emerald-200'
                      : 'bg-slate-950 border-white/15 text-slate-200 hover:border-purple-400'
                  }`}
                >
                  {savedItem ? 'محفوظة ✓' : 'تنزيل'}
                </button>
              </div>
            );
          })}
        </div>
      </div>

      {/* Single-File Backup & Restore + Quick WhatsApp Sender */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
        <div className={`rounded-2xl border p-5 space-y-3.5 ${cardSurface}`}>
          <div className="flex items-center gap-2">
            <HardDriveDownload className="w-5 h-5 text-cyan-300" />
            <div>
              <h3 className="font-display font-black text-sm text-white">
                مركز النسخ الاحتياطي والاستعادة بملف واحد
              </h3>
              <p className="text-[11px] text-slate-300">
                يحفظ إعداداتك واقتباساتك وتظليلاتك ودفترك السري وسلسلة قراءتك في ملف JSON واحد
              </p>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={handleExportBackup}
              className="flex-1 py-2.5 rounded-xl bg-gradient-to-r from-cyan-400 to-emerald-400 text-slate-950 text-xs font-black flex items-center justify-center gap-1.5 cursor-pointer hover:brightness-110"
            >
              <Download className="w-4 h-4" />
              <span>تصدير نسخة كاملة</span>
            </button>

            <input
              ref={restoreInputRef}
              type="file"
              accept="application/json,.json"
              className="hidden"
              onChange={(e) => void handleRestoreBackup(e)}
            />
            <button
              type="button"
              onClick={() => restoreInputRef.current?.click()}
              className="flex-1 py-2.5 rounded-xl bg-slate-900 border border-cyan-400/50 text-cyan-200 text-xs font-bold flex items-center justify-center gap-1.5 cursor-pointer hover:bg-slate-800"
            >
              <Upload className="w-4 h-4" />
              <span>استعادة من ملف</span>
            </button>
          </div>

          {backupStatus && (
            <p className="text-[11px] text-emerald-300 flex items-center gap-1.5">
              <RefreshCw className="w-3.5 h-3.5" />
              <span>{backupStatus}</span>
            </p>
          )}
        </div>

        <div className={`rounded-2xl border p-5 space-y-3 ${cardSurface}`}>
          <div className="flex items-center gap-2">
            <MessageCircle className="w-5 h-5 text-emerald-400" />
            <div>
              <h3 className="font-display font-black text-sm text-white">
                إرسال سريع إلى أي رقم واتساب
              </h3>
              <p className="text-[11px] text-slate-300">
                يفتح محادثة واتساب مباشرة مع الرقم والرسالة الجاهزة
              </p>
            </div>
          </div>

          <input
            type="tel"
            dir="ltr"
            value={waPhone}
            onChange={(e) => setWaPhone(e.target.value)}
            placeholder="+966501234567"
            className="w-full rounded-xl bg-slate-950 border border-white/15 focus:border-emerald-400 px-3 py-2 text-xs text-white outline-none text-left"
          />
          <textarea
            rows={2}
            value={waMsg}
            onChange={(e) => setWaMsg(e.target.value)}
            className="w-full rounded-xl bg-slate-950 border border-white/15 focus:border-emerald-400 px-3 py-2 text-xs text-white outline-none resize-none"
          />
          <a
            href={buildWhatsAppSendUrl(waPhone, waMsg)}
            target="_blank"
            rel="noopener noreferrer"
            className="w-full py-2.5 rounded-xl bg-gradient-to-r from-emerald-500 to-teal-400 text-slate-950 text-xs font-black flex items-center justify-center gap-1.5 hover:brightness-110"
          >
            <ExternalLink className="w-4 h-4" />
            <span>فتح واتساب وإرسال</span>
          </a>
        </div>
      </div>
    </div>
  );
};
