import React, { useState } from 'react';
import {
  BookOpen,
  Download,
  FileText,
  FolderDown,
  Loader2,
  Send,
  Trash2,
  X,
} from 'lucide-react';
import {
  clearDownloadsHistory,
  removeDownloadRecord,
  resolveDownloadedPdfBlob,
  useDownloadsHistory,
  type DownloadedFileRecord,
} from '../../utils/downloadsTracker';
import { PdfCanvasReaderModal } from './PdfCanvasReaderModal';

interface DownloadsMiniButtonProps {
  onClick: () => void;
  className?: string;
}

export const DownloadsMiniButton: React.FC<DownloadsMiniButtonProps> = ({
  onClick,
  className = '',
}) => {
  const items = useDownloadsHistory();
  return (
    <button
      type="button"
      onClick={onClick}
      className={`relative inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-amber-500/20 hover:bg-amber-500/35 border border-amber-400/55 text-amber-100 text-xs font-extrabold cursor-pointer transition-all shrink-0 ${className}`}
      title="عرض الملفات المنزلة"
    >
      <FolderDown className="w-3.5 h-3.5 text-amber-300" />
      <span>التنزيلات</span>
      <span className="min-w-[18px] h-[18px] px-1 rounded-full bg-amber-400 text-slate-950 text-[10px] font-black flex items-center justify-center tabular-nums">
        {items.length}
      </span>
    </button>
  );
};

interface DownloadsHistoryModalProps {
  isOpen: boolean;
  onClose: () => void;
  onPublishPdfToFeed?: (file: File, caption: string) => void;
  onImportBookFile?: (file: File) => void;
  onToast?: (msg: string) => void;
}

export const DownloadsHistoryModal: React.FC<DownloadsHistoryModalProps> = ({
  isOpen,
  onClose,
  onPublishPdfToFeed,
  onImportBookFile,
  onToast,
}) => {
  const items = useDownloadsHistory();
  const [busyId, setBusyId] = useState<string | null>(null);
  const [readerPayload, setReaderPayload] = useState<{
    item: DownloadedFileRecord;
    blob: Blob | null;
  } | null>(null);

  if (!isOpen) return null;

  const formatSize = (bytes?: number) => {
    if (!bytes) return 'ملف PDF';
    if (bytes >= 1024 * 1024) return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
    return `${Math.max(1, Math.round(bytes / 1024))} KB`;
  };

  const handleOpenPdf = async (item: DownloadedFileRecord) => {
    setBusyId(`open-${item.id}`);
    try {
      const blob = await resolveDownloadedPdfBlob(item);
      if (!blob && !item.pdfUrl) {
        onToast?.('تعذر فتح الملف لعدم توفر نسخة PDF محلية أو رابط مباشر');
        return;
      }
      setReaderPayload({ item, blob });
    } finally {
      setBusyId(null);
    }
  };

  const handlePublish = async (item: DownloadedFileRecord) => {
    if (!onPublishPdfToFeed) return;
    setBusyId(`pub-${item.id}`);
    try {
      const blob = await resolveDownloadedPdfBlob(item);
      if (!blob) {
        onToast?.('تعذر تجهيز ملف PDF للنشر حالياً');
        return;
      }
      const file = new File([blob], item.fileName, { type: 'application/pdf' });
      const caption = `📖 أشارككم كتاب «${item.title}» — ${item.author} (${item.libraryName})`;
      onClose();
      onPublishPdfToFeed(file, caption);
    } finally {
      setBusyId(null);
    }
  };

  const handleRedownload = async (item: DownloadedFileRecord) => {
    setBusyId(`dl-${item.id}`);
    try {
      const blob = await resolveDownloadedPdfBlob(item);
      if (blob) {
        const url = URL.createObjectURL(blob);
        const a = document.createElement('a');
        a.href = url;
        a.download = item.fileName;
        a.click();
        setTimeout(() => URL.revokeObjectURL(url), 1500);
        onToast?.(`تم إعادة تنزيل «${item.title}»`);
        return;
      }
      if (item.pdfUrl) {
        const a = document.createElement('a');
        a.href = `/api/libraries/pdf?url=${encodeURIComponent(
          item.pdfUrl
        )}&title=${encodeURIComponent(item.title)}&download=1`;
        a.download = item.fileName;
        a.click();
        onToast?.(`بدأ تنزيل «${item.title}»`);
      }
    } finally {
      setBusyId(null);
    }
  };

  return (
    <>
      <div
        dir="rtl"
        className="fixed inset-0 z-[125] bg-slate-950/85 backdrop-blur-md flex items-center justify-center p-3 sm:p-5"
        onClick={onClose}
      >
        <div
          onClick={(e) => e.stopPropagation()}
          className="w-full max-w-2xl max-h-[85lvh] rounded-2xl cosmic-panel cosmic-panel-cyan flex flex-col overflow-hidden shadow-[0_25px_90px_rgba(0,0,0,0.9)]"
        >
          <div className="flex items-center justify-between gap-3 px-4 py-3.5 border-b border-cyan-400/25 bg-slate-950/95 shrink-0">
            <div className="flex items-center gap-2.5">
              <div className="w-9 h-9 rounded-xl bg-amber-500/20 border border-amber-400/50 flex items-center justify-center">
                <FolderDown className="w-4 h-4 text-amber-300" />
              </div>
              <div>
                <h4 className="font-display font-black text-base text-white">
                  الملفات والكتب المنزلة ({items.length})
                </h4>
                <p className="text-[11px] text-sky-200/80">
                  اقرأ أي كتاب نزلته، انشره مباشرة في المنشورات، أو أعد حفظه على جهازك
                </p>
              </div>
            </div>

            <div className="flex items-center gap-2">
              {items.length > 0 && (
                <button
                  type="button"
                  onClick={clearDownloadsHistory}
                  className="px-2.5 py-1.5 rounded-lg bg-rose-500/15 hover:bg-rose-500/30 border border-rose-400/40 text-rose-200 text-[11px] font-bold cursor-pointer"
                >
                  مسح السجل
                </button>
              )}
              <button
                type="button"
                onClick={onClose}
                className="w-8 h-8 rounded-xl bg-slate-900 hover:bg-rose-600 text-slate-300 hover:text-white flex items-center justify-center cursor-pointer"
                aria-label="إغلاق"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
          </div>

          <div className="flex-1 min-h-0 overflow-y-auto cosmic-scroll p-4 space-y-2.5">
            {items.length === 0 ? (
              <div className="py-14 text-center space-y-2 text-slate-300">
                <FileText className="w-11 h-11 mx-auto text-amber-300/60" />
                <p className="font-display font-bold text-sm text-white">
                  لا توجد ملفات منزلة حتى الآن
                </p>
                <p className="text-xs text-slate-400">
                  عندما تضغط على «تنزيل PDF» لأي كتاب أو رواية سيظهر هنا فوراً لسهولة القراءة أو النشر.
                </p>
              </div>
            ) : (
              items.map((item) => {
                const isOpening = busyId === `open-${item.id}`;
                const isPublishing = busyId === `pub-${item.id}`;
                const isDownloading = busyId === `dl-${item.id}`;
                const timeStr = new Date(item.downloadedAtMs).toLocaleTimeString('ar-EG', {
                  hour: '2-digit',
                  minute: '2-digit',
                });

                return (
                  <div
                    key={item.id}
                    className="rounded-xl bg-slate-900/90 border border-white/10 hover:border-cyan-400/45 p-3 flex flex-col sm:flex-row sm:items-center justify-between gap-3 transition-colors"
                  >
                    <div className="flex items-start gap-2.5 min-w-0">
                      <div className="w-10 h-10 rounded-xl bg-rose-500/20 border border-rose-400/45 flex items-center justify-center shrink-0">
                        <FileText className="w-4 h-4 text-rose-300" />
                      </div>
                      <div className="min-w-0">
                        <h5 className="font-display font-extrabold text-sm text-white truncate">
                          {item.title}
                        </h5>
                        <p className="text-[11px] text-slate-300 truncate">
                          {item.author} · {item.libraryName} · {formatSize(item.sizeBytes)} ·{' '}
                          {timeStr}
                        </p>
                      </div>
                    </div>

                    <div className="flex flex-wrap items-center gap-1.5 shrink-0">
                      {item.fileType === 'pdf' && (
                        <button
                          type="button"
                          disabled={isOpening}
                          onClick={() => void handleOpenPdf(item)}
                          className="px-2.5 py-1.5 rounded-lg bg-cyan-500/25 hover:bg-cyan-500/40 border border-cyan-400/50 text-cyan-100 text-xs font-bold flex items-center gap-1 cursor-pointer disabled:opacity-50"
                        >
                          {isOpening ? (
                            <Loader2 className="w-3.5 h-3.5 animate-spin" />
                          ) : (
                            <BookOpen className="w-3.5 h-3.5" />
                          )}
                          <span>قراءة</span>
                        </button>
                      )}

                      {onPublishPdfToFeed && item.fileType === 'pdf' && (
                        <button
                          type="button"
                          disabled={isPublishing}
                          onClick={() => void handlePublish(item)}
                          className="px-2.5 py-1.5 rounded-lg bg-violet-500/25 hover:bg-violet-500/40 border border-violet-400/50 text-violet-100 text-xs font-bold flex items-center gap-1 cursor-pointer disabled:opacity-50"
                        >
                          {isPublishing ? (
                            <Loader2 className="w-3.5 h-3.5 animate-spin" />
                          ) : (
                            <Send className="w-3.5 h-3.5" />
                          )}
                          <span>نشر</span>
                        </button>
                      )}

                      <button
                        type="button"
                        disabled={isDownloading}
                        onClick={() => void handleRedownload(item)}
                        className="px-2.5 py-1.5 rounded-lg bg-amber-500/20 hover:bg-amber-500/35 border border-amber-400/50 text-amber-100 text-xs font-bold flex items-center gap-1 cursor-pointer disabled:opacity-50"
                        title="تنزيل نسخة"
                      >
                        {isDownloading ? (
                          <Loader2 className="w-3.5 h-3.5 animate-spin" />
                        ) : (
                          <Download className="w-3.5 h-3.5" />
                        )}
                      </button>

                      <button
                        type="button"
                        onClick={() => removeDownloadRecord(item.id)}
                        className="p-1.5 rounded-lg bg-slate-800 hover:bg-rose-600/80 text-slate-300 hover:text-white cursor-pointer"
                        title="حذف من السجل"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  </div>
                );
              })
            )}
          </div>
        </div>
      </div>

      {readerPayload && (
        <PdfCanvasReaderModal
          isOpen
          title={readerPayload.item.title}
          author={readerPayload.item.author}
          libraryName={readerPayload.item.libraryName}
          pdfUrl={readerPayload.item.pdfUrl}
          pdfBlob={readerPayload.blob}
          sourcePageUrl={readerPayload.item.sourcePageUrl}
          onSavePdfToMyLibrary={onImportBookFile}
          onPublishPdfToFeed={onPublishPdfToFeed}
          onToast={onToast}
          onClose={() => setReaderPayload(null)}
        />
      )}
    </>
  );
};
