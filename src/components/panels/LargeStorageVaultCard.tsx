import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  CheckCircle2,
  Database,
  Download,
  HardDrive,
  Lock,
  RefreshCw,
  Search,
  ShieldCheck,
  Sparkles,
  Trash2,
  Upload,
} from 'lucide-react';
import {
  clearTemporaryBrowserCaches,
  deleteVaultItem,
  formatStorageBytes,
  getStorageQuotaReport,
  listVaultItems,
  loadVaultItemBlob,
  requestVaultPersistentLock,
  saveFileToMegaVault,
  VAULT_CATEGORY_META,
  type StorageQuotaReport,
  type VaultCategory,
  type VaultItemMeta,
} from '../../utils/largeStorageVault';

interface LargeStorageVaultCardProps {
  onToast: (msg: string) => void;
}

export const LargeStorageVaultCard: React.FC<LargeStorageVaultCardProps> = ({ onToast }) => {
  const [report, setReport] = useState<StorageQuotaReport | null>(null);
  const [items, setItems] = useState<VaultItemMeta[]>([]);
  const [categoryFilter, setCategoryFilter] = useState<'all' | VaultCategory>('all');
  const [search, setSearch] = useState('');
  const [busy, setBusy] = useState(false);
  const [uploading, setUploading] = useState(false);
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  const refresh = useCallback(async () => {
    setBusy(true);
    try {
      const [rep, list] = await Promise.all([getStorageQuotaReport(), listVaultItems()]);
      setReport(rep);
      setItems(list);
    } finally {
      setBusy(false);
    }
  }, []);

  useEffect(() => {
    void refresh();
  }, [refresh]);

  const handlePersistLock = async () => {
    const granted = await requestVaultPersistentLock();
    onToast(
      granted
        ? 'تم قفل التخزين الدائم بنجاح — ملفاتك محمية من الحذف التلقائي!'
        : 'تم طلب التثبيت الدائم (يمكن تثبيت التطبيق على الشاشة لمنحه أعلى سعة)'
    );
    await refresh();
  };

  const handleFilesSelected = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const files = Array.from(e.target.files || []);
    if (files.length === 0) return;
    setUploading(true);
    try {
      let savedCount = 0;
      for (const file of files) {
        await saveFileToMegaVault(file, file.name);
        savedCount += 1;
      }
      onToast(`تم حفظ ${savedCount} ${savedCount === 1 ? 'ملف' : 'ملفات'} في الخزنة العملاقة بنجاح!`);
      await refresh();
    } catch (err) {
      onToast(err instanceof Error ? err.message : 'تعذر حفظ الملف في الخزنة');
    } finally {
      setUploading(false);
      if (fileInputRef.current) fileInputRef.current.value = '';
    }
  };

  const handleDownload = async (item: VaultItemMeta) => {
    const blob = await loadVaultItemBlob(item);
    if (!blob) {
      onToast('تعذر العثور على بيانات الملف');
      return;
    }
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = item.name;
    document.body.appendChild(a);
    a.click();
    a.remove();
    window.setTimeout(() => URL.revokeObjectURL(url), 1500);
    onToast(`بدأ تنزيل «${item.name}»`);
  };

  const handleDelete = async (item: VaultItemMeta) => {
    await deleteVaultItem(item);
    onToast(`تم حذف «${item.name}» وتحرير ${formatStorageBytes(item.sizeBytes)}`);
    await refresh();
  };

  const handleExportIndex = () => {
    const payload = {
      exportedAt: new Date().toISOString(),
      totalItems: items.length,
      totalBytes: report?.vaultUsedBytes ?? 0,
      items,
    };
    const blob = new Blob([JSON.stringify(payload, null, 2)], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `assem-vault-index-${new Date().toISOString().slice(0, 10)}.json`;
    document.body.appendChild(a);
    a.click();
    a.remove();
    window.setTimeout(() => URL.revokeObjectURL(url), 1500);
    onToast('تم تصدير فهرس الخزنة بنجاح');
  };

  const handleClearTemp = async () => {
    const cleared = await clearTemporaryBrowserCaches();
    onToast(
      cleared > 0
        ? `تم تنظيف ${cleared} ذاكرة مؤقتة دون المساس بملفاتك المحفوظة`
        : 'الذاكرة المؤقتة نظيفة بالفعل — ملفات الخزنة آمنة بالكامل'
    );
    await refresh();
  };

  const filteredItems = useMemo(() => {
    const q = search.trim().toLowerCase();
    return items.filter((item) => {
      if (categoryFilter !== 'all' && item.category !== categoryFilter) return false;
      if (q && !item.name.toLowerCase().includes(q)) return false;
      return true;
    });
  }, [items, categoryFilter, search]);

  const usedPercent =
    report && report.quotaBytes > 0
      ? Math.min(100, Math.max(0.4, (report.usedBytes / report.quotaBytes) * 100))
      : 0;

  return (
    <div className="rounded-2xl bg-gradient-to-br from-slate-950 via-indigo-950/70 to-cyan-950/55 border border-cyan-400/45 p-4 space-y-4 shadow-xl">
      {/* Header */}
      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-white/10 pb-3">
        <div className="flex items-center gap-2.5">
          <div className="w-10 h-10 rounded-xl bg-cyan-500/20 border border-cyan-400/45 flex items-center justify-center shrink-0">
            <HardDrive className="w-5 h-5 text-cyan-300" />
          </div>
          <div>
            <h4 className="font-display font-black text-sm sm:text-base text-white flex items-center gap-1.5">
              خزنة التخزين العملاقة (OPFS + IndexedDB)
            </h4>
            <p className="text-[11px] text-cyan-100/80">
              مساحة محلية حقيقية بالجيجابايت لحفظ الفيديوهات والكتب والصوتيات والنسخ الاحتياطية بلا حد 5 MB
            </p>
          </div>
        </div>
        <button
          type="button"
          onClick={() => void refresh()}
          disabled={busy}
          className="px-2.5 py-1.5 rounded-xl bg-white/10 hover:bg-white/15 border border-white/15 text-[11px] font-bold text-white flex items-center gap-1 cursor-pointer disabled:opacity-50"
        >
          <RefreshCw className={`w-3.5 h-3.5 ${busy ? 'animate-spin' : ''}`} />
          تحديث
        </button>
      </div>

      {/* Live Capacity Gauge */}
      <div className="rounded-xl bg-slate-900/85 border border-white/10 p-3.5 space-y-2.5">
        <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
          <span className="font-bold text-sky-100 flex items-center gap-1.5">
            <Database className="w-4 h-4 text-cyan-300" />
            السعة الفعلية المتاحة على هذا الجهاز:
            <strong className="text-amber-300 tabular-nums">
              {report && report.quotaBytes > 0 ? formatStorageBytes(report.quotaBytes) : 'جاري الفحص...'}
            </strong>
          </span>
          <span className="text-[11px] font-bold text-cyan-200 tabular-nums">
            المستخدم: {formatStorageBytes(report?.usedBytes ?? 0)} ({usedPercent.toFixed(1)}%)
          </span>
        </div>

        <div className="h-3 rounded-full bg-slate-800 overflow-hidden border border-white/10">
          <div
            className="h-full bg-gradient-to-l from-amber-400 via-cyan-400 to-emerald-400 transition-all duration-300"
            style={{ width: `${Math.min(100, usedPercent)}%` }}
          />
        </div>

        <div className="flex flex-wrap items-center gap-2 text-[10.5px] font-bold">
          <span
            className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-full border ${
              report?.persisted
                ? 'bg-emerald-500/20 border-emerald-400/50 text-emerald-200'
                : 'bg-amber-500/20 border-amber-400/50 text-amber-200'
            }`}
          >
            {report?.persisted ? <ShieldCheck className="w-3 h-3" /> : <Lock className="w-3 h-3" />}
            {report?.persisted ? 'التخزين مُثبّت ضد الحذف التلقائي' : 'تخزين قياسي — اضغط التثبيت للحماية'}
          </span>
          <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-cyan-500/15 border border-cyan-400/35 text-cyan-200">
            <Sparkles className="w-3 h-3" />
            المحرك: {report?.opfsSupported ? 'OPFS السريع (متاح)' : 'IndexedDB الكبير (نشط)'}
          </span>
          <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-white/10 border border-white/15 text-slate-200 tabular-nums">
            داخل الخزنة: {report?.vaultItemsCount ?? 0} ملف ({formatStorageBytes(report?.vaultUsedBytes ?? 0)})
          </span>
        </div>
      </div>

      {/* Category Breakdown */}
      <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-2">
        {(Object.keys(VAULT_CATEGORY_META) as VaultCategory[]).map((cat) => {
          const meta = VAULT_CATEGORY_META[cat];
          const bytes = report?.byCategory[cat] ?? 0;
          return (
            <button
              key={cat}
              type="button"
              onClick={() => setCategoryFilter((prev) => (prev === cat ? 'all' : cat))}
              className={`rounded-xl border px-2.5 py-2 text-right transition-all cursor-pointer ${
                categoryFilter === cat
                  ? `${meta.accent} ring-1 ring-white/40`
                  : 'bg-slate-900/70 border-white/10 text-slate-200 hover:bg-slate-800/80'
              }`}
            >
              <p className="text-[11px] font-black">
                {meta.emoji} {meta.label}
              </p>
              <p className="text-[10.5px] opacity-85 tabular-nums mt-0.5">
                {formatStorageBytes(bytes)}
              </p>
            </button>
          );
        })}
      </div>

      {/* Action Buttons */}
      <div className="flex flex-wrap items-center gap-2">
        <input
          ref={fileInputRef}
          type="file"
          multiple
          onChange={(e) => void handleFilesSelected(e)}
          className="hidden"
        />
        <button
          type="button"
          disabled={uploading}
          onClick={() => fileInputRef.current?.click()}
          className="px-3.5 py-2 rounded-xl bg-gradient-to-l from-cyan-500 to-teal-500 hover:brightness-110 text-slate-950 font-black text-xs flex items-center gap-1.5 cursor-pointer disabled:opacity-60 shadow-lg"
        >
          <Upload className="w-4 h-4" />
          {uploading ? 'جاري الحفظ...' : 'إضافة ملفات كبيرة للخزنة'}
        </button>

        <button
          type="button"
          onClick={() => void handlePersistLock()}
          className="px-3 py-2 rounded-xl bg-emerald-500/20 hover:bg-emerald-500/30 border border-emerald-400/45 text-emerald-200 font-bold text-xs flex items-center gap-1.5 cursor-pointer"
        >
          <CheckCircle2 className="w-4 h-4" />
          تثبيت المساحة الدائمة
        </button>

        <button
          type="button"
          onClick={handleExportIndex}
          className="px-3 py-2 rounded-xl bg-indigo-500/20 hover:bg-indigo-500/30 border border-indigo-400/45 text-indigo-200 font-bold text-xs flex items-center gap-1.5 cursor-pointer"
        >
          <Download className="w-4 h-4" />
          تصدير فهرس الخزنة
        </button>

        <button
          type="button"
          onClick={() => void handleClearTemp()}
          className="px-3 py-2 rounded-xl bg-rose-500/15 hover:bg-rose-500/25 border border-rose-400/35 text-rose-200 font-bold text-xs flex items-center gap-1.5 cursor-pointer"
        >
          <Trash2 className="w-4 h-4" />
          تنظيف الكاش المؤقت
        </button>
      </div>

      {/* Vault File Explorer */}
      <div className="space-y-2">
        <div className="flex items-center gap-2">
          <div className="relative flex-1">
            <Search className="w-3.5 h-3.5 text-slate-400 absolute right-3 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="ابحث داخل خزنة الملفات الكبيرة..."
              className="w-full rounded-xl bg-slate-900 border border-white/15 pr-8 pl-3 py-1.5 text-xs text-white placeholder:text-slate-400 outline-none focus:border-cyan-400"
            />
          </div>
          {categoryFilter !== 'all' && (
            <button
              type="button"
              onClick={() => setCategoryFilter('all')}
              className="px-2.5 py-1.5 rounded-xl bg-white/10 text-[11px] font-bold text-white cursor-pointer"
            >
              عرض الكل
            </button>
          )}
        </div>

        {filteredItems.length === 0 ? (
          <div className="rounded-xl border border-dashed border-white/15 bg-slate-900/50 py-6 px-4 text-center text-xs text-slate-400">
            {items.length === 0
              ? 'الخزنة فارغة وجاهزة! أضف أي فيديوهات أو كتب PDF أو صوتيات أو نسخ احتياطية بحجم كبير جداً لتحفظها محلياً بأمان.'
              : 'لا توجد ملفات مطابقة للبحث أو الفئة المختارة.'}
          </div>
        ) : (
          <div className="space-y-1.5 max-h-60 overflow-y-auto cosmic-scroll">
            {filteredItems.map((item) => {
              const catMeta = VAULT_CATEGORY_META[item.category];
              return (
                <div
                  key={item.id}
                  className="flex items-center justify-between gap-2 rounded-xl bg-slate-900/80 border border-white/10 px-3 py-2 text-xs"
                >
                  <div className="min-w-0 flex-1">
                    <p className="font-bold text-white truncate">
                      {catMeta.emoji} {item.name}
                    </p>
                    <p className="text-[10.5px] text-slate-400 tabular-nums">
                      {formatStorageBytes(item.sizeBytes)} • {item.engine === 'opfs' ? 'OPFS' : 'IndexedDB'} •{' '}
                      {new Date(item.createdAtMs).toLocaleDateString('ar')}
                    </p>
                  </div>
                  <div className="flex items-center gap-1 shrink-0">
                    <button
                      type="button"
                      onClick={() => void handleDownload(item)}
                      className="p-1.5 rounded-lg bg-cyan-500/20 hover:bg-cyan-500/35 text-cyan-200 cursor-pointer"
                      title="تنزيل إلى الجهاز"
                    >
                      <Download className="w-3.5 h-3.5" />
                    </button>
                    <button
                      type="button"
                      onClick={() => void handleDelete(item)}
                      className="p-1.5 rounded-lg bg-rose-500/15 hover:bg-rose-500/30 text-rose-300 cursor-pointer"
                      title="حذف من الخزنة"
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

      <p className="text-[10.5px] text-slate-400 leading-relaxed">
        ملاحظة شفافة: مساحة هذه الخزنة المحلية تستخدم السعة الفعلية التي يمنحها جهازك والمتصفح (تصل عادة إلى عدة جيجابايت أو عشرات الجيجابايت عند تثبيت التطبيق)، بينما تظل المزامنة السحابية للفيديوهات بين المستخدمين محدودة بـ 40 MB لحماية حصة قاعدة البيانات المجانية.
      </p>
    </div>
  );
};
