import React from 'react';
import { ExternalLink, FileText, X } from 'lucide-react';
import {
  PdfDocumentCanvas,
  type PdfPaperTheme,
  type PdfViewMode,
} from './PdfDocumentCanvas';

interface PdfCanvasReaderModalProps {
  isOpen: boolean;
  title: string;
  author?: string;
  libraryName?: string;
  pdfUrl?: string;
  blobUrl?: string | null;
  pdfBlob?: Blob | null;
  sourcePageUrl?: string;
  defaultViewMode?: PdfViewMode;
  defaultPaperTheme?: PdfPaperTheme;
  onSavePdfToMyLibrary?: (file: File) => void;
  onPublishPdfToFeed?: (file: File, caption: string) => void;
  onToast?: (msg: string) => void;
  onClose: () => void;
}

export const PdfCanvasReaderModal: React.FC<PdfCanvasReaderModalProps> = ({
  isOpen,
  title,
  author = 'مؤلف موثق',
  libraryName = 'المكتبة الرقمية',
  pdfUrl,
  blobUrl,
  pdfBlob,
  sourcePageUrl,
  defaultViewMode = 'continuous',
  defaultPaperTheme = 'white',
  onSavePdfToMyLibrary,
  onPublishPdfToFeed,
  onToast,
  onClose,
}) => {
  if (!isOpen) return null;

  return (
    <div
      dir="rtl"
      className="fixed inset-0 z-[130] bg-slate-950/92 backdrop-blur-lg flex items-center justify-center p-2 sm:p-5"
      onClick={onClose}
    >
      <div
        onClick={(e) => e.stopPropagation()}
        className="w-full max-w-5xl h-[93lvh] rounded-2xl cosmic-panel cosmic-panel-cyan flex flex-col overflow-hidden shadow-[0_30px_100px_rgba(0,0,0,0.95)]"
      >
        {/* Top Modal Header */}
        <div className="flex items-center justify-between gap-3 px-4 py-3 border-b border-cyan-400/30 bg-slate-950/95 shrink-0">
          <div className="flex items-center gap-2.5 min-w-0">
            <div className="w-9 h-9 rounded-xl bg-rose-500/20 border border-rose-400/50 flex items-center justify-center shrink-0">
              <FileText className="w-4 h-4 text-rose-300" />
            </div>
            <div className="min-w-0">
              <h4 className="font-display font-black text-sm sm:text-base text-white truncate">
                {title}
              </h4>
              <p className="text-[11px] text-cyan-300 truncate">
                {author} · {libraryName}
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2 shrink-0">
            {sourcePageUrl && (
              <a
                href={sourcePageUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="px-2.5 py-1.5 rounded-xl bg-slate-900 border border-white/15 hover:border-cyan-400/50 text-slate-300 hover:text-white text-xs font-bold flex items-center gap-1"
                title="صفحة الكتاب الأصلية"
              >
                <ExternalLink className="w-3.5 h-3.5" />
                <span className="hidden sm:inline">المصدر</span>
              </a>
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

        {/* Crisp Reusable Multi-Page PDF Canvas Reader */}
        <PdfDocumentCanvas
          title={title}
          author={author}
          libraryName={libraryName}
          pdfUrl={pdfUrl}
          blobUrl={blobUrl}
          pdfBlob={pdfBlob}
          sourcePageUrl={sourcePageUrl}
          defaultViewMode={defaultViewMode}
          defaultPaperTheme={defaultPaperTheme}
          onSavePdfToMyLibrary={onSavePdfToMyLibrary}
          onPublishPdfToFeed={
            onPublishPdfToFeed
              ? (file, caption) => {
                  onClose();
                  onPublishPdfToFeed(file, caption);
                }
              : undefined
          }
          onToast={onToast}
        />
      </div>
    </div>
  );
};
