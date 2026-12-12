import React, { useEffect, useState } from 'react';
import { Film, Image as ImageIcon, Maximize2, X } from 'lucide-react';
import type { SocialPost } from '../../types';
import { loadLocalMediaUrl } from '../../utils/mediaStorage';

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
  const [resolvedUrl, setResolvedUrl] = useState<string | undefined>(
    post.mediaUrl
  );
  const [lightboxOpen, setLightboxOpen] = useState(false);

  useEffect(() => {
    let revokedUrl: string | null = null;
    let active = true;

    if (post.mediaUrl) {
      setResolvedUrl(post.mediaUrl);
    } else if (post.hasLocalBlob && post.mediaType === 'video') {
      void loadLocalMediaUrl(post.id).then((url) => {
        if (!active) {
          if (url) URL.revokeObjectURL(url);
          return;
        }
        if (url) {
          revokedUrl = url;
          setResolvedUrl(url);
        }
      });
    } else {
      setResolvedUrl(undefined);
    }

    return () => {
      active = false;
      if (revokedUrl) URL.revokeObjectURL(revokedUrl);
    };
  }, [post.id, post.mediaUrl, post.hasLocalBlob, post.mediaType]);

  if (!post.mediaType) return null;

  const borderClass =
    darkSurface === 'facebook'
      ? 'border-[#3e4042] bg-[#18191a]'
      : darkSurface === 'whatsapp'
      ? 'border-[#2a3942] bg-[#0b141a]'
      : 'border-cyan-400/35 bg-slate-950/90';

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
    return (
      <div
        onClick={(e) => e.stopPropagation()}
        className={`relative rounded-xl overflow-hidden border ${borderClass}`}
      >
        {resolvedUrl ? (
          <video
            src={resolvedUrl}
            poster={post.mediaPosterUrl}
            controls={!compact}
            muted={compact}
            playsInline
            preload="metadata"
            className={`w-full bg-black object-contain ${
              compact ? 'max-h-24 pointer-events-none' : 'max-h-[420px]'
            }`}
          />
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
