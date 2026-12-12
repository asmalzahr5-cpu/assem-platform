import React, { useEffect, useRef, useState } from 'react';
import {
  BookOpen,
  FileText,
  FolderOpen,
  HardDrive,
  Plus,
  Trash2,
  UploadCloud,
  X,
} from 'lucide-react';
import {
  deleteLocalPdfBlob,
  listSavedPdfs,
  type SavedPdfEntry,
} from '../../utils/mediaStorage';

interface PdfPickerModalProps {
  isOpen: boolean;
  onClose: () => void;
  onSelectNewPdfFiles: (files: File[]) => Promise<void> | void;
  onOpenExistingPdf: (pdfKey: string, name: string) => void;
}

function formatBytes(bytes: number): string {
  if (bytes >= 1024 * 1024) return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
  return `${Math.max(1, Math.round(bytes / 1024))} KB`;
}

export const PdfPickerModal: React.FC<PdfPickerModalProps> = ({
  isOpen,
  onClose,
  onSelectNewPdfFiles,
  onOpenExistingPdf,
}) => {
  const inputRef = useRef<HTMLInputElement | null>(null);
  const [savedPdfs, setSavedPdfs] = useState<SavedPdfEntry[]>([]);
  const [loadingList, setLoadingList] = useState(false);
  const [importing, setImporting] = useState(false);

  const refreshSavedList = async () => {
    setLoadingList(true);
    try {
      const list = await listSavedPdfs();
      setSavedPdfs(list);
    } finally {
      setLoadingList(false);
    }
  };

  useEffect(() => {
    if (isOpen) {
      void refreshSavedList();
    }
  }, [isOpen]);

  if (!isOpen) return null;

  const handleFilesSelected = async (fileList: File[]) => {
    const pdfs = fileList.filter(
      (f) =>
        f.type === 'application/pdf' || f.name.toLowerCase().endsWith('.pdf')
    );
    if (pdfs.length === 0) return;
    setImporting(true);
    try {
      await onSelectNewPdfFiles(pdfs);
      await refreshSavedList();
    } finally {
      setImporting(false);
    }
  };

  const handleBrowseDeviceStorage = async () => {
    // Prefer modern File System Access API when supported outside restricted iframes,
    // otherwise fall back seamlessly to the native <input type="file" accept=".pdf,application/pdf">
    const winWithPicker = window as unknown as {
      showOpenFilePicker?: (opts: {
        multiple?: boolean;
        types?: {
          description: string;
          accept: Record<string, string[]>;
        }[];
      }) => Promise<{ getFile: () => Promise<File> }[]>;
    };

    if (typeof winWithPicker.showOpenFilePicker === 'function') {
      try {
        const handles = await winWithPicker.showOpenFilePicker({
          multiple: true,
          types: [
            {
              description: 'ملفات PDF',
              accept: { 'application/pdf': ['.pdf'] },
            },
          ],
        });
        const files = await Promise.all(handles.map((h) => h.getFile()));
        await handleFilesSelected(files);
        return;
      } catch (err) {
        // If user cancelled or iframe restricted showOpenFilePicker, only fall back when security/iframe error
        if (err instanceof DOMException && err.name === 'AbortError') return;
      }
    }

    inputRef.current?.click();
  };

  const handleRemoveCached = async (key: string) => {
    await deleteLocalPdfBlob(key);
    await refreshSavedList();
  };

  return (
    <div
      dir="rtl"
      onClick={onClose}
      className="fixed inset-0 z-[85] flex items-center justify-center bg-slate-950/80 backdrop-blur-sm p-3 sm:p-5"
    >
      <input
        ref={inputRef}
        type="file"
        accept="application/pdf,.pdf"
        multiple
        onChange={(e) => {
          const picked = e.target.files ? Array.from(e.target.files) : [];
          if (picked.length > 0) void handleFilesSelected(picked);
          e.target.value = '';
        }}
        className="hidden"
      />

      <div
        onClick={(e) => e.stopPropagation()}
        className="cosmic-panel cosmic-panel-cyan rounded-3xl w-full max-w-lg p-5 space-y-4 shadow-[0_24px_70px_rgba(0,0,0,0.9)]"
      >
        {/* Header */}
        <div className="flex items-center justify-between gap-3 border-b border-cyan-400/25 pb-3">
          <div className="flex items-center gap-2.5 min-w-0">
            <div className="w-10 h-10 rounded-xl bg-gradient-to-br from-rose-500/30 via-amber-500/30 to-cyan-500/30 border border-amber-300/60 flex items-center justify-center shrink-0">
              <FileText className="w-5 h-5 text-amber-300" />
            </div>
            <div className="min-w-0">
              <h3 className="font-display font-extrabold text-base text-white truncate">
                ملفات PDF من تخزين الهاتف الداخلي
              </h3>
              <p className="text-[11px] text-sky-200/80 truncate">
                استعرض ملفات PDF في جهازك وافتحها مباشرة داخل قارئ عاصم
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={onClose}
            aria-label="إغلاق النافذة"
            className="w-8 h-8 rounded-xl bg-slate-900/90 hover:bg-rose-500/30 border border-white/15 text-slate-300 hover:text-white flex items-center justify-center cursor-pointer shrink-0"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Direct Device Internal Storage PDF Picker Trigger */}
        <button
          type="button"
          disabled={importing}
          onClick={() => void handleBrowseDeviceStorage()}
          className="btn-3d-gold w-full rounded-2xl bg-gradient-to-r from-amber-500 via-yellow-400 to-orange-400 hover:brightness-105 text-slate-950 p-4 flex items-center justify-between gap-3 cursor-pointer transition-transform disabled:opacity-60"
        >
          <div className="flex items-center gap-3 text-right min-w-0">
            <div className="w-11 h-11 rounded-xl bg-slate-950/15 border border-slate-950/20 flex items-center justify-center shrink-0">
              <FolderOpen className="w-6 h-6 text-slate-950" />
            </div>
            <div className="min-w-0">
              <p className="font-display font-black text-sm truncate">
                {importing
                  ? 'جاري استيراد ملفات PDF...'
                  : 'استعراض ملفات PDF في تخزين الهاتف الداخلي'}
              </p>
              <p className="text-[11px] font-bold text-slate-900/80 truncate">
                اضغط لفتح قائمة ملفات PDF من ذاكرة جهازك (المستندات والتنزيلات)
              </p>
            </div>
          </div>
          <Plus className="w-5 h-5 shrink-0" />
        </button>

        {/* Cached / Imported Device PDFs List */}
        <div className="space-y-2">
          <div className="flex items-center justify-between text-xs text-cyan-200 px-1">
            <span className="flex items-center gap-1.5 font-bold">
              <HardDrive className="w-3.5 h-3.5 text-cyan-300" />
              <span>ملفات PDF المستوردة من جهازك ({savedPdfs.length})</span>
            </span>
          </div>

          <div className="max-h-60 overflow-y-auto cosmic-scroll space-y-2 pl-1">
            {loadingList ? (
              <p className="text-xs text-slate-300 text-center py-6">
                جاري فحص خزنة ملفات PDF...
              </p>
            ) : savedPdfs.length === 0 ? (
              <div className="rounded-2xl bg-slate-950/70 border border-dashed border-cyan-400/35 p-6 text-center space-y-2">
                <UploadCloud className="w-8 h-8 text-cyan-300 mx-auto opacity-80" />
                <p className="text-xs font-bold text-white">
                  لم يتم استيراد ملفات PDF بعد
                </p>
                <p className="text-[11px] text-slate-300/80">
                  اضغط الزر الذهبي أعلاه لتظهر ملفات PDF الموجودة في تخزين هاتفك أو جهازك فوراً.
                </p>
              </div>
            ) : (
              savedPdfs.map((pdf) => (
                <div
                  key={pdf.key}
                  className="rounded-xl bg-slate-950/80 border border-cyan-400/30 hover:border-amber-300/60 p-3 flex items-center justify-between gap-2.5 transition-colors"
                >
                  <div className="flex items-center gap-2.5 min-w-0">
                    <div className="w-9 h-9 rounded-lg bg-rose-500/20 border border-rose-400/45 flex items-center justify-center shrink-0">
                      <span className="text-[10px] font-black text-rose-200">
                        PDF
                      </span>
                    </div>
                    <div className="min-w-0">
                      <p className="font-display font-bold text-xs sm:text-sm text-white truncate">
                        {pdf.name}
                      </p>
                      <p className="text-[11px] text-slate-400 tabular-nums">
                        {formatBytes(pdf.size)}
                      </p>
                    </div>
                  </div>

                  <div className="flex items-center gap-1.5 shrink-0">
                    <button
                      type="button"
                      onClick={() => {
                        onOpenExistingPdf(pdf.key, pdf.name);
                        onClose();
                      }}
                      className="btn-3d-cyan px-3 py-1.5 rounded-lg bg-cyan-500/25 hover:bg-cyan-500/40 border border-cyan-400/60 text-cyan-100 text-[11px] font-bold flex items-center gap-1 cursor-pointer"
                    >
                      <BookOpen className="w-3.5 h-3.5" />
                      <span>قراءة</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => void handleRemoveCached(pdf.key)}
                      aria-label="حذف ملف PDF"
                      className="p-1.5 rounded-lg hover:bg-rose-500/25 text-slate-400 hover:text-rose-300 cursor-pointer"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  </div>
                </div>
              ))
            )}
          </div>
        </div>
      </div>
    </div>
  );
};
