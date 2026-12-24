import React, { useEffect, useState } from 'react';
import {
  BookOpen,
  Download,
  FileText,
  Film,
  Image as ImageIcon,
  Maximize2,
  X,
} from 'lucide-react';
import type { SocialPost } from '../../types';
import {
  loadLocalMediaBlob,
  loadLocalMediaDataUrl,
  loadLocalMediaUrl,
  loadLocalPdfBlob,
} from '../../utils/mediaStorage';
import { recordDownloadedItem } from '../../utils/downloadsTracker';
import { PdfCanvasReaderModal } from './PdfCanvasReaderModal';

interface PostMediaBlockProps {
  post: SocialPost;
  compact?: boolean;
  darkSurface?: 'cosmic' | 'facebook' | 'whatsapp';
}

export const PostMediaBlock: React.FC<PostMediaBlockProps> = ({
  post,
  compact = false,
  darkSurface = 'cosmic',
}) => {
  const [resolvedUrl, setResolvedUrl] = useState<string | undefined>(post.mediaUrl);
  const [resolvedPdfBlob, setResolvedPdfBlob] = useState<Blob | null>(null);
  const [lightboxOpen, setLightboxOpen] = useState(false);
  const [pdfReaderOpen, setPdfReaderOpen] = useState(false);
  const [videoFallbackTried, setVideoFallbackTried] = useState(false);
  const [videoFailed, setVideoFailed] = useState(false);

  useEffect(() => {
    let revokedUrl: string | null = null;
    let active = true;

    if (post.mediaType === 'pdf') {
      if (post.hasLocalBlob) {
        void loadLocalPdfBlob(post.id).then((blob) => {
          if (!active) return;
          if (blob) {
            setResolvedPdfBlob(blob);
            const url = URL.createObjectURL(
              blob.type === 'application/pdf'
                ? blob
                : new Blob([blob], { type: 'application/pdf' })
            );
            revokedUrl = url;
            setResolvedUrl(url);
          } else if (post.mediaUrl) {
            setResolvedUrl(post.mediaUrl);
          }
        });
      } else if (post.mediaUrl) {
        setResolvedUrl(post.mediaUrl);
      }
    } else if (post.hasLocalBlob && post.mediaType === 'video') {
      setVideoFallbackTried(false);
      setVideoFailed(false);
      void loadLocalMediaUrl(post.id, post.mediaName).then((url) => {
        if (!active) {
          if (url) URL.revokeObjectURL(url);
          return;
        }
        if (url) {
          revokedUrl = url;
          setResolvedUrl(url);
        } else if (post.mediaUrl) {
          setResolvedUrl(post.mediaUrl);
        }
      });
    } else if (post.mediaUrl) {
      setVideoFallbackTried(false);
      setVideoFailed(false);
      setResolvedUrl(post.mediaUrl);
    } else {
      setResolvedUrl(undefined);
    }

    return () => {
      active = false;
      if (revokedUrl) URL.revokeObjectURL(revokedUrl);
    };
  }, [post.id, post.mediaUrl, post.hasLocalBlob, post.mediaType, post.mediaName]);

  if (!post.mediaType) return null;

  const borderClass =
    darkSurface === 'facebook'
      ? 'border-[#3e4042] bg-[#18191a]'
      : darkSurface === 'whatsapp'
      ? 'border-[#2a3942] bg-[#0b141a]'
      : 'border-cyan-400/35 bg-slate-950/90';

  if (post.mediaType === 'pdf') {
    const fileName = post.mediaName || 'كتاب_مرفق.pdf';
    const displayTitle = fileName.replace(/\.pdf$/i, '');

    const handleDownloadPostPdf = async (e: React.MouseEvent) => {
      e.stopPropagation();
      if (resolvedPdfBlob) {
        const url = URL.createObjectURL(resolvedPdfBlob);
        const a = document.createElement('a');
        a.href = url;
        a.download = fileName;
        a.click();
        setTimeout(() => URL.revokeObjectURL(url), 1500);
        await recordDownloadedItem({
          title: displayTitle,
          author: post.author,
          libraryName: 'منشورات المجتمع',
          fileName,
          fileType: 'pdf',
          sizeBytes: resolvedPdfBlob.size,
          blob: resolvedPdfBlob,
        });
      } else if (resolvedUrl) {
        const a = document.createElement('a');
        a.href = resolvedUrl;
        a.download = fileName;
        a.click();
      }
    };

    return (
      <>
        <div
          onClick={(e) => e.stopPropagation()}
          className={`rounded-xl border ${borderClass} p-3 flex flex-wrap items-center justify-between gap-2.5`}
        >
          <div className="flex items-center gap-2.5 min-w-0 flex-1">
            <div className="w-10 h-10 rounded-xl bg-rose-500/20 border border-rose-400/50 flex items-center justify-center shrink-0">
              <FileText className="w-5 h-5 text-rose-300" />
            </div>
            <div className="min-w-0">
              <p className="font-display font-bold text-xs sm:text-sm text-white truncate">
                {displayTitle}
              </p>
              <p className="text-[11px] text-cyan-300 truncate">
                ملف PDF مرفق · جاهز للقراءة والتنزيل
              </p>
            </div>
          </div>

          {!compact && (resolvedPdfBlob || resolvedUrl) && (
            <div className="flex items-center gap-1.5 shrink-0">
              <button
                type="button"
                onClick={(e) => {
                  e.stopPropagation();
                  setPdfReaderOpen(true);
                }}
                className="px-3 py-1.5 rounded-lg bg-cyan-500/25 hover:bg-cyan-500/40 border border-cyan-400/50 text-cyan-100 text-xs font-bold flex items-center gap-1 cursor-pointer"
              >
                <BookOpen className="w-3.5 h-3.5" />
                <span>قراءة PDF</span>
              </button>
              <button
                type="button"
                onClick={(e) => void handleDownloadPostPdf(e)}
                className="px-3 py-1.5 rounded-lg bg-amber-500/25 hover:bg-amber-500/40 border border-amber-400/50 text-amber-100 text-xs font-bold flex items-center gap-1 cursor-pointer"
              >
                <Download className="w-3.5 h-3.5" />
                <span>تنزيل</span>
              </button>
            </div>
          )}
        </div>

        {pdfReaderOpen && (resolvedPdfBlob || resolvedUrl) && (
          <PdfCanvasReaderModal
            isOpen
            title={displayTitle}
            author={post.author}
            libraryName="منشورات المجتمع"
            pdfBlob={resolvedPdfBlob}
            blobUrl={!resolvedPdfBlob ? resolvedUrl : undefined}
            onClose={() => setPdfReaderOpen(false)}
          />
        )}
      </>
    );
  }

  if (post.mediaType === 'image' && resolvedUrl) {
    return (
      <>
        <div
          className={`relative rounded-xl overflow-hidden border ${borderClass} group/media`}
        >
          <img
            src={resolvedUrl}
            alt={post.mediaName || 'صورة منشورة'}
            onClick={(e) => {
              e.stopPropagation();
              setLightboxOpen(true);
            }}
            className={`w-full object-cover cursor-zoom-in transition-transform duration-300 group-hover/media:scale-[1.02] ${
              compact ? 'max-h-24' : 'max-h-[420px]'
            }`}
          />
          {!compact && (
            <button
              type="button"
              onClick={(e) => {
                e.stopPropagation();
                setLightboxOpen(true);
              }}
              aria-label="تكبير الصورة"
              className="absolute bottom-2 left-2 w-8 h-8 rounded-lg bg-slate-950/75 hover:bg-cyan-500/35 border border-white/20 text-white flex items-center justify-center opacity-0 group-hover/media:opacity-100 transition-opacity cursor-pointer"
            >
              <Maximize2 className="w-4 h-4" />
            </button>
          )}
        </div>

        {lightboxOpen && (
          <div
            onClick={() => setLightboxOpen(false)}
            className="fixed inset-0 z-[95] bg-black/90 backdrop-blur-md flex items-center justify-center p-4"
          >
            <button
              type="button"
              onClick={() => setLightboxOpen(false)}
              aria-label="إغلاق عرض الصورة"
              className="fixed top-4 left-4 w-10 h-10 rounded-full bg-slate-900 border border-white/25 text-white flex items-center justify-center cursor-pointer hover:bg-rose-600"
            >
              <X className="w-5 h-5" />
            </button>
            <img
              src={resolvedUrl}
              alt={post.mediaName || 'معاينة الصورة'}
              onClick={(e) => e.stopPropagation()}
              className="max-w-full max-h-[88vh] rounded-2xl border border-cyan-400/40 shadow-2xl object-contain"
            />
          </div>
        )}
      </>
    );
  }

  if (post.mediaType === 'video') {
    const handleVideoError = () => {
      if (!videoFallbackTried && post.hasLocalBlob) {
        setVideoFallbackTried(true);
        void loadLocalMediaDataUrl(post.id, post.mediaName).then((dataUrl) => {
          if (dataUrl) {
            setResolvedUrl(dataUrl);
          } else {
            setVideoFailed(true);
          }
        });
        return;
      }
      setVideoFailed(true);
    };

    const handleDownloadVideo = async () => {
      const fileName = post.mediaName || 'video.mp4';
      const blob = post.hasLocalBlob
        ? await loadLocalMediaBlob(post.id, post.mediaName)
        : null;
      if (blob) {
        const url = URL.createObjectURL(blob);
        const a = document.createElement('a');
        a.href = url;
        a.download = fileName;
        a.click();
        setTimeout(() => URL.revokeObjectURL(url), 1500);
        return;
      }
      if (resolvedUrl) {
        const a = document.createElement('a');
        a.href = resolvedUrl;
        a.download = fileName;
        a.click();
      }
    };

    return (
      <div
        onClick={(e) => e.stopPropagation()}
        className={`relative rounded-xl overflow-hidden border ${borderClass}`}
      >
        {resolvedUrl && !videoFailed ? (
          <video
            key={resolvedUrl}
            src={resolvedUrl}
            poster={post.mediaPosterUrl}
            controls={!compact}
            muted={compact}
            playsInline
            preload="metadata"
            onError={handleVideoError}
            className={`w-full bg-black object-contain ${
              compact ? 'max-h-24 pointer-events-none' : 'max-h-[420px]'
            }`}
          />
        ) : videoFailed && !compact ? (
          <div className="flex flex-col items-center justify-center gap-2.5 py-6 px-4 text-center bg-slate-950/90 text-slate-200">
            <Film className="w-7 h-7 text-cyan-300" />
            <p className="text-xs font-bold">
              {post.mediaName || 'مقطع الفيديو محفوظ بأمان'}
            </p>
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() => {
                  setVideoFailed(false);
                  setVideoFallbackTried(false);
                }}
                className="px-3 py-1.5 rounded-lg bg-cyan-500/25 hover:bg-cyan-500/40 border border-cyan-400/50 text-cyan-100 text-xs font-bold cursor-pointer"
              >
                إعادة التشغيل
              </button>
              <button
                type="button"
                onClick={() => void handleDownloadVideo()}
                className="px-3 py-1.5 rounded-lg bg-amber-500/25 hover:bg-amber-500/40 border border-amber-400/50 text-amber-100 text-xs font-bold flex items-center gap-1 cursor-pointer"
              >
                <Download className="w-3.5 h-3.5" />
                <span>تنزيل الفيديو</span>
              </button>
            </div>
          </div>
        ) : post.mediaPosterUrl ? (
          <div className="relative">
            <img
              src={post.mediaPosterUrl}
              alt={post.mediaName || 'معاينة الفيديو'}
              className={`w-full object-cover opacity-80 ${
                compact ? 'max-h-24' : 'max-h-72'
              }`}
            />
            <div className="absolute inset-0 flex flex-col items-center justify-center bg-slate-950/60 text-white p-3 text-center">
              <Film className="w-7 h-7 text-cyan-300 mb-1" />
              <span className="text-xs font-bold">
                فيديو محفوظ على جهاز الناشر
              </span>
            </div>
          </div>
        ) : (
          <div className="flex items-center justify-center gap-2 py-6 text-slate-300 text-xs">
            <ImageIcon className="w-4 h-4 text-cyan-300" />
            <span>{post.mediaName || 'مقطع فيديو مرفق'}</span>
          </div>
        )}
      </div>
    );
  }

  return null;
};
