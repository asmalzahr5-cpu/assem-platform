import React, { useEffect, useState } from 'react';
import {
  Clock,
  EyeOff,
  FolderPlus,
  RotateCcw,
  Scissors,
  SlidersHorizontal,
} from 'lucide-react';
import {
  REEL_FOLDER_OPTIONS,
  type ReelFolderId,
  type ReelsExtraPrefs,
} from '../../utils/experienceProStore';

interface ReelsProExtrasBarProps {
  activeReelId?: string;
  activeFolderFilter: 'all' | ReelFolderId;
  onChangeFolderFilter: (folder: 'all' | ReelFolderId) => void;
  reelFolderMap: Record<string, ReelFolderId>;
  onAssignReelFolder: (reelId: string, folder: ReelFolderId | null) => void;
  hiddenCount: number;
  onHideActiveReel: (reelId: string) => void;
  onResetHiddenReels: () => void;
  extraPrefs: ReelsExtraPrefs;
  onUpdateExtraPrefs: (patch: Partial<ReelsExtraPrefs>) => void;
  onToast: (msg: string) => void;
}

export const ReelsProExtrasBar: React.FC<ReelsProExtrasBarProps> = ({
  activeReelId,
  activeFolderFilter,
  onChangeFolderFilter,
  reelFolderMap,
  onAssignReelFolder,
  hiddenCount,
  onHideActiveReel,
  onResetHiddenReels,
  extraPrefs,
  onUpdateExtraPrefs,
  onToast,
}) => {
  const [showTools, setShowTools] = useState(false);
  const [watchMinutes, setWatchMinutes] = useState(0);
  const [restAlerted, setRestAlerted] = useState(false);

  // Real Eye-Rest Reminder Counter
  useEffect(() => {
    const t = window.setInterval(() => {
      setWatchMinutes((m) => m + 1);
    }, 60_000);
    return () => window.clearInterval(t);
  }, []);

  useEffect(() => {
    if (
      extraPrefs.eyeRestMinutes > 0 &&
      watchMinutes >= extraPrefs.eyeRestMinutes &&
      !restAlerted
    ) {
      setRestAlerted(true);
      onToast(`👁️ مضت ${watchMinutes} دقيقة من المشاهدة — خذ استراحة قصيرة لراحة عينيك!`);
    }
  }, [extraPrefs.eyeRestMinutes, watchMinutes, restAlerted, onToast]);

  const activeFolder = activeReelId ? reelFolderMap[activeReelId] : undefined;

  return (
    <div className="space-y-2 pt-2 border-t border-white/10">
      <div className="flex flex-wrap items-center justify-between gap-2">
        {/* Saved Reel Folders Filter */}
        <div className="flex flex-wrap items-center gap-1">
          <button
            type="button"
            onClick={() => onChangeFolderFilter('all')}
            className={`px-2 py-1 rounded-lg text-[10.5px] font-bold cursor-pointer border ${
              activeFolderFilter === 'all'
                ? 'bg-amber-500/25 border-amber-400 text-amber-100'
                : 'bg-slate-900/75 border-white/10 text-slate-300'
            }`}
          >
            كل المجلدات
          </button>
          {REEL_FOLDER_OPTIONS.map((f) => (
            <button
              key={f.id}
              type="button"
              onClick={() => onChangeFolderFilter(f.id)}
              className={`px-2 py-1 rounded-lg text-[10.5px] font-bold cursor-pointer border ${
                activeFolderFilter === f.id
                  ? 'bg-amber-500/25 border-amber-400 text-amber-100'
                  : 'bg-slate-900/75 border-white/10 text-slate-300 hover:text-white'
              }`}
            >
              {f.emoji} {f.label}
            </button>
          ))}
        </div>

        {/* Active Reel Actions + Extra Settings */}
        <div className="flex flex-wrap items-center gap-1.5">
          {activeReelId && (
            <>
              <select
                value={activeFolder || ''}
                onChange={(e) => {
                  const val = e.target.value as ReelFolderId | '';
                  onAssignReelFolder(activeReelId, val ? val : null);
                }}
                aria-label="حفظ المقطع في مجلد"
                className="rounded-lg bg-slate-900 border border-white/15 px-2 py-1 text-[10.5px] font-bold text-cyan-200 outline-none cursor-pointer"
              >
                <option value="">+ تصنيف بمجلد</option>
                {REEL_FOLDER_OPTIONS.map((f) => (
                  <option key={f.id} value={f.id}>
                    {f.emoji} {f.label}
                  </option>
                ))}
              </select>

              <button
                type="button"
                onClick={() => onHideActiveReel(activeReelId)}
                className="px-2 py-1 rounded-lg bg-rose-500/15 hover:bg-rose-500/30 border border-rose-400/35 text-rose-200 text-[10.5px] font-bold inline-flex items-center gap-1 cursor-pointer"
                title="إخفاء المقطع من الخلاصة"
              >
                <EyeOff className="w-3 h-3" />
                غير مهتم
              </button>
            </>
          )}

          {hiddenCount > 0 && (
            <button
              type="button"
              onClick={onResetHiddenReels}
              className="px-2 py-1 rounded-lg bg-white/10 hover:bg-white/15 text-slate-200 text-[10.5px] font-bold inline-flex items-center gap-1 cursor-pointer"
            >
              <RotateCcw className="w-3 h-3" />
              إظهار ({hiddenCount})
            </button>
          )}

          <button
            type="button"
            onClick={() => setShowTools((v) => !v)}
            className={`px-2 py-1 rounded-lg border text-[10.5px] font-bold inline-flex items-center gap-1 cursor-pointer ${
              showTools
                ? 'bg-cyan-500/25 border-cyan-400 text-cyan-100'
                : 'bg-slate-900/80 border-white/15 text-slate-200'
            }`}
          >
            <SlidersHorizontal className="w-3 h-3" />
            أدوات الريلز والخصوصية
          </button>
        </div>
      </div>

      {/* Expandable Trim, Eye-Rest & Permissions Drawer */}
      {showTools && (
        <div className="rounded-xl bg-slate-950/90 border border-cyan-400/30 p-3 grid grid-cols-1 md:grid-cols-3 gap-3 text-[11px]">
          <div className="space-y-2">
            <p className="font-black text-amber-200 flex items-center gap-1">
              <Scissors className="w-3.5 h-3.5" />
              إعدادات القصّ والغلاف قبل النشر
            </p>
            <div className="grid grid-cols-2 gap-1.5">
              <label className="block">
                <span className="text-slate-400">بداية القص (ث)</span>
                <input
                  type="number"
                  min={0}
                  max={600}
                  value={extraPrefs.trimStartSec}
                  onChange={(e) => onUpdateExtraPrefs({ trimStartSec: Math.max(0, Number(e.target.value) || 0) })}
                  className="w-full rounded-lg bg-slate-900 border border-white/15 px-2 py-1 text-white"
                />
              </label>
              <label className="block">
                <span className="text-slate-400">نهاية القص (ث)</span>
                <input
                  type="number"
                  min={5}
                  max={600}
                  value={extraPrefs.trimEndSec}
                  onChange={(e) => onUpdateExtraPrefs({ trimEndSec: Math.max(5, Number(e.target.value) || 60) })}
                  className="w-full rounded-lg bg-slate-900 border border-white/15 px-2 py-1 text-white"
                />
              </label>
            </div>
            <input
              type="text"
              value={extraPrefs.coverNote}
              onChange={(e) => onUpdateExtraPrefs({ coverNote: e.target.value })}
              placeholder="عنوان الغلاف المقترح للريلز..."
              className="w-full rounded-lg bg-slate-900 border border-white/15 px-2 py-1 text-white placeholder:text-slate-500"
            />
          </div>

          <div className="space-y-2">
            <p className="font-black text-cyan-200 flex items-center gap-1">
              <Clock className="w-3.5 h-3.5" />
              راحة العين وتوفير البيانات
            </p>
            <label className="block">
              <span className="text-slate-400 block mb-0.5">
                مؤقت راحة العين (شاهدت {watchMinutes} د)
              </span>
              <select
                value={extraPrefs.eyeRestMinutes}
                onChange={(e) => {
                  const v = Number(e.target.value) as 0 | 15 | 30 | 60;
                  setRestAlerted(false);
                  onUpdateExtraPrefs({ eyeRestMinutes: v });
                }}
                className="w-full rounded-lg bg-slate-900 border border-white/15 px-2 py-1 text-white"
              >
                <option value={0}>معطّل</option>
                <option value={15}>كل 15 دقيقة</option>
                <option value={30}>كل 30 دقيقة</option>
                <option value={60}>كل 60 دقيقة</option>
              </select>
            </label>
            <label className="flex items-center justify-between gap-2 rounded-lg bg-slate-900/70 px-2 py-1.5 cursor-pointer">
              <span>تفعيل الترجمة النصية التلقائية</span>
              <input
                type="checkbox"
                checked={extraPrefs.autoCaptionsEnabled}
                onChange={(e) => onUpdateExtraPrefs({ autoCaptionsEnabled: e.target.checked })}
                className="w-3.5 h-3.5 accent-cyan-400"
              />
            </label>
            <label className="flex items-center justify-between gap-2 rounded-lg bg-slate-900/70 px-2 py-1.5 cursor-pointer">
              <span>وضع توفير البيانات</span>
              <input
                type="checkbox"
                checked={extraPrefs.dataSaverMode}
                onChange={(e) => onUpdateExtraPrefs({ dataSaverMode: e.target.checked })}
                className="w-3.5 h-3.5 accent-cyan-400"
              />
            </label>
          </div>

          <div className="space-y-1.5">
            <p className="font-black text-emerald-200 flex items-center gap-1">
              <FolderPlus className="w-3.5 h-3.5" />
              صلاحيات الريلز الافتراضية
            </p>
            <label className="flex items-center justify-between gap-2 rounded-lg bg-slate-900/70 px-2 py-1.5 cursor-pointer">
              <span>السماح بالتعليقات</span>
              <input
                type="checkbox"
                checked={extraPrefs.allowCommentsDefault}
                onChange={(e) => onUpdateExtraPrefs({ allowCommentsDefault: e.target.checked })}
                className="w-3.5 h-3.5 accent-emerald-400"
              />
            </label>
            <label className="flex items-center justify-between gap-2 rounded-lg bg-slate-900/70 px-2 py-1.5 cursor-pointer">
              <span>السماح بالتحميل والحفظ</span>
              <input
                type="checkbox"
                checked={extraPrefs.allowDownloadDefault}
                onChange={(e) => onUpdateExtraPrefs({ allowDownloadDefault: e.target.checked })}
                className="w-3.5 h-3.5 accent-emerald-400"
              />
            </label>
            <label className="flex items-center justify-between gap-2 rounded-lg bg-slate-900/70 px-2 py-1.5 cursor-pointer">
              <span>السماح بإعادة النشر / دويتو</span>
              <input
                type="checkbox"
                checked={extraPrefs.allowRepostDefault}
                onChange={(e) => onUpdateExtraPrefs({ allowRepostDefault: e.target.checked })}
                className="w-3.5 h-3.5 accent-emerald-400"
              />
            </label>
          </div>
        </div>
      )}
    </div>
  );
};
