import React, { useEffect, useState } from 'react';
import {
  Download,
  FileText,
  Film,
  Image as ImageIcon,
  Music,
  Type,
  X,
} from 'lucide-react';
import type {
  AppSettings,
  MediaFileItem,
  ReaderFontFamilyId,
  ReaderThemeId,
} from '../../types';
import { loadLocalPdfBlob, loadLocalVaultFile } from '../../utils/mediaStorage';
import { readSmartFileAsText } from '../../utils/textEncoding';
import { PdfDocumentCanvas } from './PdfDocumentCanvas';

interface FileReaderModalProps {
  file: MediaFileItem | null;
  settings: AppSettings;
  onUpdateReaderSettings: (patch: Partial<AppSettings>) => void;
  onClose: () => void;
}

export const FileReaderModal: React.FC<FileReaderModalProps> = ({
  file,
  settings,
  onUpdateReaderSettings,
  onClose,
}) => {
  const [objectUrl, setObjectUrl] = useState<string | null>(null);
  const [textContent, setTextContent] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    if (!file) {
      setObjectUrl(null);
      setTextContent(null);
      return;
    }

    let cancelled = false;
    let createdUrl: string | null = null;
    setLoading(true);
    setTextContent(null);
    setObjectUrl(null);

    const resolveContent = async () => {
      try {
        if (file.blobKey) {
          const rec = await loadLocalVaultFile(file.blobKey);
          if (cancelled) return;
          if (rec?.blob) {
            if (file.type === 'book' || file.type === 'doc') {
              const mime = (rec.mimeType || '').toLowerCase();
              const isReadableDoc =
                mime.startsWith('text/') ||
                mime.includes('wordprocessingml') ||
                mime.includes('opendocument') ||
                /\.(txt|md|json|csv|log|docx|odt|rtf)$/i.test(file.name);
              if (isReadableDoc) {
                const { text } = await readSmartFileAsText(rec.blob, file.name);
                if (!cancelled) {
                  setTextContent(text);
                  createdUrl = URL.createObjectURL(rec.blob);
                  setObjectUrl(createdUrl);
                  setLoading(false);
                }
                return;
              }
            }
            createdUrl = URL.createObjectURL(rec.blob);
            setObjectUrl(createdUrl);
            setLoading(false);
            return;
          }
        }

        if (file.pdfBlobKey) {
          const pdfBlob = await loadLocalPdfBlob(file.pdfBlobKey);
          if (cancelled) return;
          if (pdfBlob) {
            createdUrl = URL.createObjectURL(
              pdfBlob.type === 'application/pdf'
                ? pdfBlob
                : new Blob([pdfBlob], { type: 'application/pdf' })
            );
            setObjectUrl(createdUrl);
            setLoading(false);
            return;
          }
        }

        if (file.mediaUrl) {
          setObjectUrl(file.mediaUrl);
        } else if (file.previewText) {
          setTextContent(file.previewText);
        }
      } finally {
        if (!cancelled) setLoading(false);
      }
    };

    void resolveContent();

    return () => {
      cancelled = true;
      if (createdUrl) URL.revokeObjectURL(createdUrl);
    };
  }, [file]);

  if (!file) return null;

  const readerSurface =
    settings.readerTheme === 'parchment'
      ? 'bg-[#f8f1e3] text-slate-900 border-amber-500/40'
      : settings.readerTheme === 'obsidian'
      ? 'bg-slate-950 text-slate-100 border-slate-700'
      : settings.readerTheme === 'emerald'
      ? 'bg-[#071f1a] text-emerald-50 border-emerald-400/35'
      : 'bg-slate-900/85 text-slate-100 border-cyan-400/30';

  const fontFamilyCss =
    settings.readerFontFamily === 'amiri'
      ? "'Amiri', Georgia, serif"
      : settings.readerFontFamily === 'tajawal'
      ? "'Tajawal', sans-serif"
      : "'Cairo', sans-serif";

  const Icon =
    file.type === 'audio'
      ? Music
      : file.type === 'image'
      ? ImageIcon
      : file.type === 'video'
      ? Film
      : FileText;

  return (
    <div
      dir="rtl"
      className="fixed inset-0 z-[85] bg-slate-950/88 backdrop-blur-xl flex items-center justify-center p-3 sm:p-6"
    >
      <div className="w-full max-w-5xl max-h-[92vh] cosmic-panel cosmic-panel-cyan rounded-3xl flex flex-col overflow-hidden shadow-[0_25px_70px_rgba(0,0,0,0.9)]">
        {/* Top Bar */}
        <div className="flex flex-wrap items-center justify-between gap-3 px-4 sm:px-6 py-3.5 border-b border-cyan-400/25 bg-slate-950/90 shrink-0">
          <div className="flex items-center gap-2.5 min-w-0">
            <div className="w-9 h-9 rounded-xl bg-cyan-500/20 border border-cyan-400/45 flex items-center justify-center shrink-0">
              <Icon className="w-4 h-4 text-cyan-300" />
            </div>
            <div className="min-w-0">
              <h3 className="font-display font-extrabold text-sm sm:text-base text-white truncate">
                {file.name}
              </h3>
              <p className="text-[11px] text-sky-300/80">
                {file.sizeLabel} • {file.uploadedAt}
              </p>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            {(file.type === 'book' || file.type === 'doc') && (
              <>
                <div className="flex items-center gap-1 bg-slate-900 border border-white/10 rounded-xl px-2 py-1 text-xs">
                  <Type className="w-3.5 h-3.5 text-cyan-300" />
                  <button
                    type="button"
                    onClick={() =>
                      onUpdateReaderSettings({
                        readerFontSize: Math.max(14, settings.readerFontSize - 2),
                      })
                    }
                    className="px-1.5 hover:text-cyan-300 cursor-pointer"
                  >
                    -
                  </button>
                  <span className="tabular-nums px-1">
                    {settings.readerFontSize}
                  </span>
                  <button
                    type="button"
                    onClick={() =>
                      onUpdateReaderSettings({
                        readerFontSize: Math.min(32, settings.readerFontSize + 2),
                      })
                    }
                    className="px-1.5 hover:text-cyan-300 cursor-pointer"
                  >
                    +
                  </button>
                </div>

                <select
                  value={settings.readerFontFamily}
                  onChange={(e) =>
                    onUpdateReaderSettings({
                      readerFontFamily: e.target.value as ReaderFontFamilyId,
                    })
                  }
                  aria-label="خط القراءة"
                  className="bg-slate-900 border border-white/15 rounded-xl px-2.5 py-1 text-xs text-white outline-none"
                >
                  <option value="cairo">خط Cairo</option>
                  <option value="amiri">خط أميري الأدبي</option>
                  <option value="tajawal">خط Tajawal</option>
                </select>

                <div className="flex items-center gap-1 bg-slate-900 border border-white/10 rounded-xl p-1 text-[11px]">
                  {(
                    [
                      ['cosmic', 'كوني'],
                      ['obsidian', 'ليلي'],
                      ['parchment', 'ورقي'],
                      ['emerald', 'زمردي'],
                    ] as [ReaderThemeId, string][]
                  ).map(([rt, label]) => (
                    <button
                      key={rt}
                      type="button"
                      onClick={() => onUpdateReaderSettings({ readerTheme: rt })}
                      className={`px-2 py-0.5 rounded-lg cursor-pointer ${
                        settings.readerTheme === rt
                          ? 'bg-cyan-500/30 text-white font-bold'
                          : 'text-slate-400 hover:text-white'
                      }`}
                    >
                      {label}
                    </button>
                  ))}
                </div>
              </>
            )}

            {objectUrl && (
              <a
                href={objectUrl}
                download={file.name}
                className="btn-3d-gold px-3.5 py-1.5 rounded-xl bg-gradient-to-r from-amber-500 to-yellow-400 text-slate-950 font-display font-bold text-xs flex items-center gap-1.5"
              >
                <Download className="w-3.5 h-3.5" />
                <span>تنزيل</span>
              </a>
            )}

            <button
              type="button"
              onClick={onClose}
              aria-label="إغلاق العارض"
              className="w-9 h-9 rounded-xl bg-slate-900 hover:bg-rose-500/25 border border-white/15 text-slate-200 hover:text-rose-200 flex items-center justify-center cursor-pointer"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        </div>

        {/* Viewer Body */}
        <div className="flex-1 min-h-0 overflow-y-auto cosmic-scroll p-4 sm:p-6">
          {loading ? (
            <div className="h-64 flex items-center justify-center text-sm text-cyan-200">
              جاري فتح الملف من الخزنة...
            </div>
          ) : file.type === 'image' && objectUrl ? (
            <div className="flex items-center justify-center bg-slate-950/70 rounded-2xl p-3 border border-white/10">
              <img
                src={objectUrl}
                alt={file.name}
                className="max-h-[70vh] w-auto rounded-xl object-contain"
              />
            </div>
          ) : file.type === 'video' && objectUrl ? (
            <video
              src={objectUrl}
              controls
              playsInline
              autoPlay
              className="w-full max-h-[70vh] rounded-2xl bg-black border border-white/10"
            />
          ) : file.type === 'audio' && objectUrl ? (
            <div className="py-12 px-6 rounded-2xl bg-slate-950/80 border border-cyan-400/25 text-center space-y-5">
              <div className="w-16 h-16 mx-auto rounded-2xl bg-cyan-500/20 border border-cyan-400/45 flex items-center justify-center">
                <Music className="w-8 h-8 text-cyan-300" />
              </div>
              <p className="font-display font-bold text-base text-white">
                {file.name}
              </p>
              <audio src={objectUrl} controls className="w-full max-w-md mx-auto" />
            </div>
          ) : (file.type === 'pdf' || /\.pdf$/i.test(file.name)) && objectUrl ? (
            <div className="h-[72lvh] min-h-[420px] rounded-2xl overflow-hidden border border-cyan-400/35 flex flex-col">
              <PdfDocumentCanvas
                title={file.name.replace(/\.pdf$/i, '')}
                libraryName="خزنة الملفات"
                blobUrl={objectUrl}
                compactToolbar
              />
            </div>
          ) : textContent !== null ? (
            <div
              className={`rounded-2xl border p-6 sm:p-8 shadow-inner transition-colors ${readerSurface}`}
              style={{
                fontSize: `${settings.readerFontSize}px`,
                lineHeight: settings.readerLineHeight,
                fontFamily: fontFamilyCss,
              }}
            >
              <pre className="whitespace-pre-wrap break-words font-[inherit]">
                {textContent}
              </pre>
            </div>
          ) : objectUrl ? (
            <iframe
              src={objectUrl}
              title={file.name}
              className="w-full h-[70vh] min-h-[420px] rounded-2xl bg-slate-900 border border-white/15"
            />
          ) : (
            <div className="py-16 text-center space-y-3">
              <FileText className="w-12 h-12 mx-auto text-cyan-300 opacity-75" />
              <p className="font-display font-bold text-base text-white">
                {file.name}
              </p>
              <p className="text-xs text-slate-300 max-w-md mx-auto leading-relaxed">
                {file.previewText ||
                  'تم تسجيل بيانات هذا الملف. إذا تم رفعه من جهاز آخر، يمكنك إعادة رفعه محلياً لفتحه هنا دون إنترنت.'}
              </p>
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
