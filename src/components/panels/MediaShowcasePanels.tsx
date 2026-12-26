import React, { useMemo, useRef, useState } from 'react';
import {
  Film,
  Image as ImageIcon,
  Maximize2,
  Play,
  Plus,
  Sparkles,
  UploadCloud,
} from 'lucide-react';
import type { MediaFileItem, Novel, SocialPost } from '../../types';
import { AssemEmblemA3D } from '../Artwork';
import { PostMediaBlock } from './PostMediaBlock';
import { AssemBrowserPanel } from './AssemBrowserPanel';
import { createDoubleActionProps } from '../../utils/doubleTap';

interface FloatingPhotosMiniPanelProps {
  posts: SocialPost[];
  files: MediaFileItem[];
  onQuickUploadPhoto: (file: File) => void;
  onExpand: () => void;
}

export const FloatingPhotosMiniPanel: React.FC<FloatingPhotosMiniPanelProps> = ({
  posts,
  files,
  onQuickUploadPhoto,
  onExpand,
}) => {
  const inputRef = useRef<HTMLInputElement | null>(null);

  const photoItems = useMemo(() => {
    const fromPosts = posts
      .filter((p) => p.mediaType === 'image' && p.mediaUrl)
      .map((p) => ({
        id: p.id,
        url: p.mediaUrl!,
        label: p.mediaName || p.content,
      }));
    const fromFiles = files
      .filter((f) => f.type === 'image' && f.mediaUrl)
      .map((f) => ({
        id: f.id,
        url: f.mediaUrl!,
        label: f.name,
      }));
    return [...fromPosts, ...fromFiles];
  }, [posts, files]);

  const doubleProps = createDoubleActionProps(onExpand);

  return (
    <div
      {...doubleProps}
      onClick={onExpand}
      title="انقر أو اضغط مرتين لفتح معرض الصور المحلق بملء الشاشة"
      className="cosmic-float-a cosmic-panel cosmic-panel-cyan rounded-2xl px-3 py-2 relative overflow-hidden cursor-pointer group flex items-center justify-between gap-2.5 h-[72px]"
    >
      <input
        ref={inputRef}
        type="file"
        accept="image/*"
        onChange={(e) => {
          const f = e.target.files?.[0];
          if (f) onQuickUploadPhoto(f);
          e.target.value = '';
        }}
        className="hidden"
      />

      {/* Ambient Cosmic Glow Ring */}
      <div className="pointer-events-none absolute -right-8 -top-8 w-24 h-24 rounded-full bg-cyan-400/15 blur-xl" />

      <div className="flex items-center gap-2.5 min-w-0">
        <div className="w-10 h-10 rounded-xl bg-gradient-to-br from-cyan-400/35 to-sky-500/25 border border-cyan-300/60 flex items-center justify-center shadow-[0_0_18px_rgba(34,211,238,0.5)] shrink-0">
          <ImageIcon className="w-5 h-5 text-cyan-200" />
        </div>
        <div className="min-w-0">
          <div className="flex items-center gap-1.5">
            <h4 className="font-display font-extrabold text-xs sm:text-sm text-white truncate">
              قائمة الصور المحلقة
            </h4>
            <Sparkles className="w-3.5 h-3.5 text-amber-300 shrink-0" />
          </div>
          <p className="text-[10.5px] text-cyan-200/85 truncate tabular-nums">
            {photoItems.length > 0
              ? `${photoItems.length} صورة مشتركة · تطفو هنا`
              : 'ألبوم صور المجتمع · ارفع أول صورة'}
          </p>
        </div>
      </div>

      {/* Floating Mini Thumbnails Preview */}
      <div className="hidden xl:flex items-center gap-1.5 shrink-0">
        {photoItems.slice(0, 3).map((item) => (
          <img
            key={item.id}
            src={item.url}
            alt={item.label}
            referrerPolicy="no-referrer"
            className="w-11 h-11 rounded-lg object-cover border border-cyan-300/50 shadow-[0_0_12px_rgba(34,211,238,0.3)]"
          />
        ))}
      </div>

      <div
        onClick={(e) => e.stopPropagation()}
        className="flex items-center gap-1.5 shrink-0"
      >
        <button
          type="button"
          onClick={() => inputRef.current?.click()}
          title="مشاركة صورة جديدة"
          className="btn-3d-cyan px-2.5 py-1.5 rounded-xl bg-cyan-500/25 hover:bg-cyan-500/40 border border-cyan-300/60 text-cyan-50 text-[11px] font-bold flex items-center gap-1 cursor-pointer"
        >
          <Plus className="w-3.5 h-3.5" />
          <span>رفع صورة</span>
        </button>
        <button
          type="button"
          onClick={onExpand}
          aria-label="تكبير قائمة الصور"
          className="w-8 h-8 rounded-xl bg-slate-900/80 hover:bg-cyan-500/30 border border-cyan-400/45 text-cyan-200 flex items-center justify-center cursor-pointer"
        >
          <Maximize2 className="w-3.5 h-3.5" />
        </button>
      </div>
    </div>
  );
};

interface FloatingVideosMiniPanelProps {
  posts: SocialPost[];
  files: MediaFileItem[];
  onQuickUploadVideo: (file: File) => void;
  onExpand: () => void;
  onOpenVidMate?: () => void;
}

export const FloatingVideosMiniPanel: React.FC<FloatingVideosMiniPanelProps> = ({
  posts,
  files,
  onQuickUploadVideo,
  onExpand,
  onOpenVidMate,
}) => {
  const inputRef = useRef<HTMLInputElement | null>(null);

  const videoPosts = useMemo(
    () => posts.filter((p) => p.mediaType === 'video'),
    [posts]
  );
  const videoFilesCount = useMemo(
    () => files.filter((f) => f.type === 'video').length,
    [files]
  );
  const totalCount = videoPosts.length + videoFilesCount;

  const doubleProps = createDoubleActionProps(onExpand);

  return (
    <div
      {...doubleProps}
      onClick={onExpand}
      title="انقر أو اضغط مرتين لفتح مسرح الفيديو المحلق بملء الشاشة"
      className="cosmic-float-b cosmic-panel cosmic-panel-purple rounded-2xl px-3 py-2 relative overflow-hidden cursor-pointer group flex items-center justify-between gap-2.5 h-[72px]"
    >
      <input
        ref={inputRef}
        type="file"
        accept="video/*"
        onChange={(e) => {
          const f = e.target.files?.[0];
          if (f) onQuickUploadVideo(f);
          e.target.value = '';
        }}
        className="hidden"
      />

      <div className="pointer-events-none absolute -left-8 -top-8 w-24 h-24 rounded-full bg-fuchsia-500/20 blur-xl" />

      <div className="flex items-center gap-2.5 min-w-0">
        <div className="w-10 h-10 rounded-xl bg-gradient-to-br from-fuchsia-500/40 to-purple-600/30 border border-fuchsia-300/60 flex items-center justify-center shadow-[0_0_18px_rgba(192,132,252,0.55)] shrink-0">
          <Film className="w-5 h-5 text-fuchsia-200" />
        </div>
        <div className="min-w-0">
          <div className="flex items-center gap-1.5">
            <h4 className="font-display font-extrabold text-xs sm:text-sm text-white truncate">
              قائمة الفيديو المحلقة
            </h4>
            <Sparkles className="w-3.5 h-3.5 text-fuchsia-300 shrink-0" />
          </div>
          <p className="text-[10.5px] text-purple-200/85 truncate tabular-nums">
            {totalCount > 0
              ? `${totalCount} مقاطع فيديو · جاهزة للعرض`
              : 'مقاطع الفيديو الفضائية · ومتصفح عاصم'}
          </p>
        </div>
      </div>

      {/* Floating Mini Video Poster Strip */}
      <div className="hidden xl:flex items-center gap-1.5 shrink-0">
        {videoPosts.slice(0, 2).map((vp) => (
          <div
            key={vp.id}
            className="relative w-14 h-11 rounded-lg overflow-hidden border border-fuchsia-300/55 bg-slate-950 flex items-center justify-center"
          >
            {vp.mediaPosterUrl ? (
              <img
                src={vp.mediaPosterUrl}
                alt={vp.mediaName || 'فيديو'}
                referrerPolicy="no-referrer"
                className="w-full h-full object-cover opacity-80"
              />
            ) : (
              <div className="w-full h-full bg-gradient-to-br from-purple-950 to-slate-950" />
            )}
            <Play className="w-4 h-4 text-white fill-white/80 absolute drop-shadow" />
          </div>
        ))}
      </div>

      <div
        onClick={(e) => e.stopPropagation()}
        className="flex items-center gap-1.5 shrink-0"
      >
        {onOpenVidMate && (
          <button
            type="button"
            onClick={onOpenVidMate}
            title="فتح متصفح عاصم الحقيقي 𝓐"
            className="px-2 py-1 rounded-xl bg-slate-900/90 hover:bg-cyan-500/20 border border-cyan-400/65 text-white text-[11px] font-black flex items-center gap-1.5 cursor-pointer shadow-[0_0_16px_rgba(34,211,238,0.35)]"
          >
            <AssemEmblemA3D size="xs" />
            <span>متصفح عاصم</span>
          </button>
        )}
        <button
          type="button"
          onClick={() => inputRef.current?.click()}
          title="رفع مقطع فيديو"
          className="btn-3d-purple px-2.5 py-1.5 rounded-xl bg-fuchsia-500/25 hover:bg-fuchsia-500/40 border border-fuchsia-300/60 text-fuchsia-50 text-[11px] font-bold flex items-center gap-1 cursor-pointer"
        >
          <Plus className="w-3.5 h-3.5" />
          <span className="hidden lg:inline">رفع فيديو</span>
        </button>
        <button
          type="button"
          onClick={onExpand}
          aria-label="تكبير قائمة الفيديو"
          className="w-8 h-8 rounded-xl bg-slate-900/80 hover:bg-purple-500/30 border border-purple-400/45 text-purple-200 flex items-center justify-center cursor-pointer"
        >
          <Maximize2 className="w-3.5 h-3.5" />
        </button>
      </div>
    </div>
  );
};

interface MediaGalleryWorkspaceProps {
  mode: 'photos' | 'videos';
  posts: SocialPost[];
  files?: MediaFileItem[];
  variant?: 'cosmic' | 'whatsapp' | 'facebook';
  initialVideoTab?: 'gallery' | 'vidmate';
  novels?: Novel[];
  publishedNovels?: Novel[];
  favoriteNovelIds?: string[];
  onSelectNovel?: (id: string) => void;
  onSaveToLibrary?: (novel: Novel) => void;
  onPublishNovelToFeed?: (novel: Novel) => void;
  onToggleFavoriteNovel?: (novel: Novel) => void;
  onUploadMediaPost: (caption: string, file: File) => void | Promise<void>;
  onSaveToVault?: (file: File) => void | Promise<void>;
  onAttachToPost?: (file: File, caption: string) => void;
  onAttachToChat?: (file: File, caption: string) => void;
  onToast?: (msg: string) => void;
}

export const MediaGalleryWorkspace: React.FC<MediaGalleryWorkspaceProps> = ({
  mode,
  posts,
  files = [],
  variant = 'cosmic',
  initialVideoTab = 'gallery',
  novels = [],
  publishedNovels = [],
  favoriteNovelIds = [],
  onSelectNovel,
  onSaveToLibrary,
  onPublishNovelToFeed,
  onToggleFavoriteNovel,
  onUploadMediaPost,
  onSaveToVault,
  onAttachToPost,
  onAttachToChat,
  onToast,
}) => {
  const [caption, setCaption] = useState('');
  const [uploading, setUploading] = useState(false);
  const [videoTab, setVideoTab] = useState<'gallery' | 'vidmate'>(initialVideoTab);
  const uploadRef = useRef<HTMLInputElement | null>(null);

  const filteredPosts = useMemo(
    () =>
      posts.filter((p) =>
        mode === 'photos' ? p.mediaType === 'image' : p.mediaType === 'video'
      ),
    [posts, mode]
  );

  const handleFileChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setUploading(true);
    try {
      await onUploadMediaPost(
        caption.trim() ||
          (mode === 'photos'
            ? `صورة جديدة: ${file.name}`
            : `فيديو جديد: ${file.name}`),
        file
      );
      setCaption('');
    } finally {
      setUploading(false);
      e.target.value = '';
    }
  };

  return (
    <div className="max-w-5xl mx-auto space-y-5">
      <input
        ref={uploadRef}
        type="file"
        accept={mode === 'photos' ? 'image/*' : 'video/*,.mp4,.mov,.m4v,.webm,.3gp,.mkv'}
        onChange={(e) => void handleFileChange(e)}
        className="hidden"
      />

      {mode === 'videos' && (
        <div className="flex flex-wrap items-center gap-2 rounded-2xl bg-slate-950/75 border border-white/15 p-2">
          <button
            type="button"
            onClick={() => setVideoTab('gallery')}
            className={`px-4 py-2 rounded-xl text-xs font-extrabold flex items-center gap-1.5 cursor-pointer transition-colors ${
              videoTab === 'gallery'
                ? 'bg-gradient-to-r from-fuchsia-600 to-purple-600 text-white shadow'
                : 'text-slate-300 hover:bg-white/5'
            }`}
          >
            <Film className="w-4 h-4" />
            <span>فيديوهات المجتمع ({filteredPosts.length})</span>
          </button>

          <button
            type="button"
            onClick={() => setVideoTab('vidmate')}
            className={`px-4 py-2 rounded-xl text-xs font-extrabold flex items-center gap-1.5 cursor-pointer transition-colors ${
              videoTab === 'vidmate'
                ? 'bg-gradient-to-r from-cyan-500 via-indigo-500 to-purple-600 text-white shadow-[0_0_18px_rgba(34,211,238,0.45)]'
                : 'text-cyan-200 hover:bg-cyan-500/15'
            }`}
          >
            <AssemEmblemA3D size="xs" />
            <span>متصفح عاصم 𝓐</span>
          </button>
        </div>
      )}

      {mode === 'videos' && videoTab === 'vidmate' ? (
        <AssemBrowserPanel
          variant={variant}
          novels={novels}
          publishedNovels={publishedNovels}
          favoriteNovelIds={favoriteNovelIds}
          onSelectNovel={onSelectNovel}
          onSaveToLibrary={onSaveToLibrary}
          onPublishNovelToFeed={onPublishNovelToFeed}
          onToggleFavoriteNovel={onToggleFavoriteNovel}
          onAttachMediaToPost={onAttachToPost}
          onAttachMediaToChat={onAttachToChat}
          onToast={onToast ?? (() => {})}
        />
      ) : (
        <>
          {/* Upload Header Bar */}
          <div
            className={`cosmic-panel ${
              mode === 'photos' ? 'cosmic-panel-cyan' : 'cosmic-panel-purple'
            } rounded-2xl p-4 sm:p-5 flex flex-wrap items-center justify-between gap-3`}
          >
            <div className="space-y-1 flex-1 min-w-[220px]">
              <h3 className="font-display font-extrabold text-base text-white flex items-center gap-2">
                {mode === 'photos' ? (
                  <ImageIcon className="w-5 h-5 text-cyan-300" />
                ) : (
                  <Film className="w-5 h-5 text-fuchsia-300" />
                )}
                <span>
                  {mode === 'photos'
                    ? 'معرض الصور المحلق في عالم عاصم'
                    : 'مسرح الفيديو المحلق في عالم عاصم'}
                </span>
              </h3>
              <input
                type="text"
                value={caption}
                onChange={(e) => setCaption(e.target.value)}
                placeholder={
                  mode === 'photos'
                    ? 'أضف وصفاً اختيارياً للصورة قبل الرفع...'
                    : 'أضف عنواناً أو وصفاً اختيارياً للفيديو قبل الرفع...'
                }
                className="w-full mt-1.5 bg-slate-900/85 border border-white/15 focus:border-cyan-400 rounded-xl px-3 py-2 text-xs text-white placeholder:text-slate-400 outline-none"
              />
            </div>

            <button
              type="button"
              disabled={uploading}
              onClick={() => uploadRef.current?.click()}
              className={`${
                mode === 'photos' ? 'btn-3d-cyan' : 'btn-3d-purple'
              } px-5 py-2.5 rounded-xl bg-gradient-to-r ${
                mode === 'photos'
                  ? 'from-cyan-500 to-sky-400 text-slate-950'
                  : 'from-fuchsia-600 to-purple-500 text-white'
              } font-display font-extrabold text-xs sm:text-sm flex items-center gap-2 cursor-pointer disabled:opacity-60`}
            >
              <UploadCloud className="w-4 h-4" />
              <span>
                {uploading
                  ? 'جاري التحضير والمشاركة...'
                  : mode === 'photos'
                  ? 'مشاركة صورة جديدة'
                  : 'مشاركة فيديو جديد'}
              </span>
            </button>
          </div>

          {/* Grid of Shared Media Posts */}
          {filteredPosts.length === 0 ? (
            <div className="rounded-2xl bg-slate-950/70 border border-white/15 p-10 text-center space-y-3">
              <div className="w-14 h-14 mx-auto rounded-2xl bg-slate-900 border border-cyan-400/40 flex items-center justify-center">
                {mode === 'photos' ? (
                  <ImageIcon className="w-7 h-7 text-cyan-300" />
                ) : (
                  <Film className="w-7 h-7 text-fuchsia-300" />
                )}
              </div>
              <p className="font-display font-bold text-base text-white">
                {mode === 'photos'
                  ? 'لا توجد صور مشتركة بعد'
                  : 'لا توجد مقاطع فيديو مشتركة بعد'}
              </p>
              <p className="text-xs text-slate-300 max-w-md mx-auto">
                اضغط على زر المشاركة أعلاه أو افتح متصفح عاصم للبحث وتصفح الويب مباشرة.
              </p>
            </div>
          ) : (
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              {filteredPosts.map((post) => (
                <div
                  key={post.id}
                  className="rounded-2xl bg-slate-950/80 border border-white/15 overflow-hidden p-3.5 space-y-2.5"
                >
                  <PostMediaBlock post={post} />
                  <div className="flex items-center justify-between gap-2 pt-1">
                    <div className="min-w-0">
                      <p className="font-display font-bold text-xs text-white truncate">
                        {post.author} · {post.category}
                      </p>
                      <p className="text-xs text-slate-300 line-clamp-2 mt-0.5">
                        {post.content}
                      </p>
                    </div>
                    <span className="text-[10px] text-slate-400 shrink-0 tabular-nums">
                      {post.likes} إعجاب
                    </span>
                  </div>
                </div>
              ))}
            </div>
          )}
        </>
      )}
    </div>
  );
};

