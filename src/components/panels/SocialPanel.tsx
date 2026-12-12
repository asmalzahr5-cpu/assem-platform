import React, { useEffect, useRef, useState } from 'react';
import {
  Users,
  Send,
  Eye,
  MessageCircle,
  Heart,
  MoreVertical,
  CheckCircle2,
  Maximize2,
  Trash2,
  Image as ImageIcon,
  Video as VideoIcon,
  X,
} from 'lucide-react';
import type { SocialPost } from '../../types';
import { UserAvatar } from '../Artwork';
import { PostMediaBlock } from './PostMediaBlock';

interface SocialPanelProps {
  posts: SocialPost[];
  userName: string;
  photoUrl?: string;
  onAddPost: (
    content: string,
    category?: string,
    mediaFile?: File | null
  ) => void | Promise<void>;
  onToggleLike: (postId: string) => void;
  onAddComment: (postId: string, text: string) => void;
  onDeletePost: (postId: string) => void;
  onExpand: () => void;
  expanded?: boolean;
}

export const SocialPanel: React.FC<SocialPanelProps> = ({
  posts,
  userName,
  photoUrl,
  onAddPost,
  onToggleLike,
  onAddComment,
  onDeletePost,
  onExpand,
  expanded = false,
}) => {
  const [draft, setDraft] = useState('');
  const [category, setCategory] = useState('عام');
  const [commentDrafts, setCommentDrafts] = useState<Record<string, string>>({});
  const [openCommentsFor, setOpenCommentsFor] = useState<string | null>(null);
  const [filterCat, setFilterCat] = useState<string>('الكل');
  const [selectedFile, setSelectedFile] = useState<File | null>(null);
  const [previewUrl, setPreviewUrl] = useState<string | null>(null);
  const [publishing, setPublishing] = useState(false);

  const imageInputRef = useRef<HTMLInputElement | null>(null);
  const videoInputRef = useRef<HTMLInputElement | null>(null);

  useEffect(() => {
    if (!selectedFile) {
      setPreviewUrl(null);
      return;
    }
    const url = URL.createObjectURL(selectedFile);
    setPreviewUrl(url);
    return () => URL.revokeObjectURL(url);
  }, [selectedFile]);

  const handlePickFile = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (file) setSelectedFile(file);
    e.target.value = '';
  };

  const handlePublish = async (e: React.FormEvent) => {
    e.preventDefault();
    const clean = draft.trim();
    if (!clean && !selectedFile) return;
    setPublishing(true);
    try {
      const fallbackCaption = selectedFile
        ? selectedFile.type.startsWith('video/')
          ? `مشاركة فيديو: ${selectedFile.name}`
          : `مشاركة صورة: ${selectedFile.name}`
        : '';
      await onAddPost(clean || fallbackCaption, category, selectedFile);
      setDraft('');
      setSelectedFile(null);
    } finally {
      setPublishing(false);
    }
  };

  const handleCommentSubmit = (postId: string, e: React.FormEvent) => {
    e.preventDefault();
    const txt = (commentDrafts[postId] ?? '').trim();
    if (!txt) return;
    onAddComment(postId, txt);
    setCommentDrafts((prev) => ({ ...prev, [postId]: '' }));
  };

  const hiddenInputs = (
    <>
      <input
        ref={imageInputRef}
        type="file"
        accept="image/*"
        onChange={handlePickFile}
        className="hidden"
      />
      <input
        ref={videoInputRef}
        type="file"
        accept="video/*"
        onChange={handlePickFile}
        className="hidden"
      />
    </>
  );

  if (!expanded) {
    const featuredPost = posts[0];
    return (
      <div
        onDoubleClick={onExpand}
        className="card-3d-depth cosmic-panel cosmic-panel-purple rounded-2xl p-3.5 relative overflow-hidden group cursor-pointer h-full flex flex-col justify-between"
        title="انقر نقرتين للتكبير والطيران لملء الشاشة"
      >
        {hiddenInputs}

        <button
          type="button"
          onClick={(e) => {
            e.stopPropagation();
            onExpand();
          }}
          aria-label="تكبير تواصل اجتماعي والمنشورات"
          title="تكبير القائمة"
          className="absolute top-2.5 left-2.5 z-20 w-7 h-7 rounded-lg bg-slate-900/75 hover:bg-purple-500/30 border border-purple-400/40 text-purple-200 flex items-center justify-center opacity-80 group-hover:opacity-100 transition-all cursor-pointer"
        >
          <Maximize2 className="w-3.5 h-3.5" />
        </button>

        {/* Header */}
        <div className="flex items-center justify-between gap-2 pb-1.5 border-b border-purple-400/20">
          <div className="flex items-center gap-2">
            <div className="w-8 h-8 rounded-lg bg-gradient-to-br from-purple-500/40 to-fuchsia-500/30 border border-purple-300/50 flex items-center justify-center shadow-[0_0_12px_rgba(168,85,247,0.4)]">
              <Users className="w-4 h-4 text-purple-200" />
            </div>
            <h3 className="font-display font-bold text-sm sm:text-base text-white">
              تواصل اجتماعي والمنشورات
            </h3>
          </div>
        </div>

        {/* Composer with Photo & Video Buttons */}
        <form
          onSubmit={(e) => void handlePublish(e)}
          onClick={(e) => e.stopPropagation()}
          className="mt-2 space-y-1.5"
        >
          <div className="flex items-center gap-2">
            <UserAvatar size="sm" photoUrl={photoUrl} />
            <input
              type="text"
              value={draft}
              onChange={(e) => setDraft(e.target.value)}
              placeholder="شارك منشورك أو صورة أو فيديو..."
              className="flex-1 bg-slate-900/80 border border-purple-400/35 focus:border-cyan-400/70 rounded-xl px-3 py-1.5 text-xs text-white placeholder:text-slate-400 outline-none transition-colors min-w-0"
            />
          </div>

          {selectedFile && (
            <div className="flex items-center justify-between gap-2 px-2.5 py-1 rounded-lg bg-slate-900/90 border border-cyan-400/40 text-[11px] text-cyan-200">
              <span className="truncate">
                {selectedFile.type.startsWith('video/') ? '🎬' : '🖼️'}{' '}
                {selectedFile.name}
              </span>
              <button
                type="button"
                onClick={() => setSelectedFile(null)}
                aria-label="إزالة المرفق"
                className="text-rose-300 hover:text-rose-200 cursor-pointer shrink-0"
              >
                <X className="w-3.5 h-3.5" />
              </button>
            </div>
          )}

          <div className="flex items-center justify-between gap-2">
            <div className="flex items-center gap-1.5">
              <button
                type="button"
                onClick={() => imageInputRef.current?.click()}
                className="btn-3d-cyan flex items-center gap-1 px-2.5 py-1 rounded-lg bg-cyan-500/15 hover:bg-cyan-500/30 border border-cyan-400/45 text-[11px] font-bold text-cyan-100 cursor-pointer"
              >
                <ImageIcon className="w-3 h-3 text-cyan-300" />
                <span>صورة</span>
              </button>
              <button
                type="button"
                onClick={() => videoInputRef.current?.click()}
                className="btn-3d-purple flex items-center gap-1 px-2.5 py-1 rounded-lg bg-fuchsia-500/15 hover:bg-fuchsia-500/30 border border-fuchsia-400/45 text-[11px] font-bold text-fuchsia-100 cursor-pointer"
              >
                <VideoIcon className="w-3 h-3 text-fuchsia-300" />
                <span>فيديو</span>
              </button>
            </div>

            <button
              type="submit"
              disabled={publishing}
              className="shimmer-sweep btn-3d-purple flex items-center gap-1.5 px-4 py-1 rounded-full bg-gradient-to-r from-violet-600 via-purple-500 to-fuchsia-600 hover:from-violet-500 hover:to-fuchsia-500 text-white font-display font-bold text-xs border border-purple-300/60 cursor-pointer transition-transform disabled:opacity-60"
            >
              <Send className="w-3 h-3" />
              <span>{publishing ? 'جاري النشر...' : 'نشر منشور'}</span>
            </button>
          </div>
        </form>

        {/* Featured Post Card OR Clean Fresh Empty State */}
        {featuredPost ? (
          <div
            onClick={(e) => {
              e.stopPropagation();
              onExpand();
            }}
            className="mt-2 rounded-xl bg-slate-950/65 border border-purple-400/25 p-2.5 space-y-1.5 hover:border-cyan-400/45 transition-colors"
          >
            <div className="flex items-center justify-between gap-2">
              <div className="flex items-center gap-2 min-w-0">
                <UserAvatar
                  size="sm"
                  photoUrl={
                    featuredPost.authorPhoto ??
                    (featuredPost.author === userName ? photoUrl : undefined)
                  }
                />
                <div className="min-w-0">
                  <div className="flex items-center gap-1">
                    <span className="font-display font-bold text-xs text-white truncate">
                      بقلم: {featuredPost.author}
                    </span>
                    {featuredPost.verified && (
                      <CheckCircle2 className="w-3.5 h-3.5 text-sky-400 fill-sky-400/20 shrink-0" />
                    )}
                  </div>
                  <p className="text-[10px] text-slate-400 truncate" dir="ltr">
                    {featuredPost.timestamp}
                  </p>
                </div>
              </div>
              <MoreVertical className="w-4 h-4 text-slate-400 shrink-0" />
            </div>

            <p className="text-xs text-slate-200 leading-relaxed line-clamp-2">
              {featuredPost.content}
            </p>

            {featuredPost.mediaType && (
              <PostMediaBlock post={featuredPost} compact />
            )}

            <div className="flex items-center justify-between pt-1 border-t border-white/10 text-[11px] text-slate-300">
              <button
                type="button"
                onClick={(e) => {
                  e.stopPropagation();
                  onToggleLike(featuredPost.id);
                }}
                className="flex items-center gap-1 hover:text-rose-400 cursor-pointer"
              >
                <Heart
                  className={`w-3.5 h-3.5 ${
                    featuredPost.likedByMe
                      ? 'text-rose-500 fill-rose-500'
                      : 'text-rose-400'
                  }`}
                />
                <span className="tabular-nums">{featuredPost.likes}</span>
              </button>

              <span className="flex items-center gap-1">
                <MessageCircle className="w-3.5 h-3.5 text-sky-300" />
                <span>تعليقات ({featuredPost.comments.length})</span>
              </span>

              <span className="flex items-center gap-1">
                <Eye className="w-3.5 h-3.5 text-slate-300" />
                <span>قراءة</span>
              </span>
            </div>
          </div>
        ) : (
          <div className="mt-2 flex-1 rounded-xl bg-slate-950/55 border border-dashed border-purple-400/30 p-3 flex flex-col items-center justify-center text-center gap-1">
            <p className="font-display font-bold text-xs text-purple-100">
              ساحة المنشورات جديدة وفارغة
            </p>
            <p className="text-[11px] text-slate-300/80">
              اكتب أول منشور أو أرفق صورة أو فيديو ليظهر للجميع هنا.
            </p>
          </div>
        )}
      </div>
    );
  }

  // EXPANDED FULLSCREEN SOCIAL WORKSPACE
  const categories = ['الكل', 'صور وفيديو', 'إعلان المنصة', 'مراجعات القراء', 'عام'];
  const visiblePosts =
    filterCat === 'الكل'
      ? posts
      : filterCat === 'صور وفيديو'
      ? posts.filter((p) => Boolean(p.mediaType))
      : posts.filter((p) => p.category === filterCat);

  return (
    <div className="max-w-4xl mx-auto space-y-5">
      {hiddenInputs}

      {/* Full Post Composer with Photo & Video Upload */}
      <form
        onSubmit={(e) => void handlePublish(e)}
        className="rounded-2xl bg-slate-950/75 border border-purple-400/35 p-4 sm:p-5 space-y-3"
      >
        <div className="flex items-start gap-3">
          <UserAvatar size="md" withCrown photoUrl={photoUrl} />
          <div className="flex-1 space-y-3">
            <textarea
              rows={3}
              value={draft}
              onChange={(e) => setDraft(e.target.value)}
              placeholder={`شارك منشورك أو صورك أو مقاطع الفيديو مع المجتمع يا ${userName}...`}
              className="w-full bg-slate-900/85 border border-purple-400/35 focus:border-cyan-400 rounded-xl p-3 text-sm text-white placeholder:text-slate-400 outline-none resize-none"
            />

            {/* Selected Photo/Video Preview */}
            {selectedFile && previewUrl && (
              <div className="relative rounded-xl overflow-hidden border border-cyan-400/45 bg-slate-900/90 p-2">
                <button
                  type="button"
                  onClick={() => setSelectedFile(null)}
                  aria-label="إزالة الملف المرفق"
                  className="absolute top-3 left-3 z-10 w-8 h-8 rounded-full bg-rose-600/90 hover:bg-rose-500 text-white flex items-center justify-center shadow cursor-pointer"
                >
                  <X className="w-4 h-4" />
                </button>
                {selectedFile.type.startsWith('video/') ? (
                  <video
                    src={previewUrl}
                    controls
                    playsInline
                    className="w-full max-h-64 rounded-lg bg-black object-contain"
                  />
                ) : (
                  <img
                    src={previewUrl}
                    alt={selectedFile.name}
                    className="w-full max-h-64 rounded-lg object-contain"
                  />
                )}
                <p className="text-[11px] text-cyan-200 mt-1.5 px-1 truncate">
                  {selectedFile.name} · {(selectedFile.size / 1024).toFixed(0)} KB
                </p>
              </div>
            )}

            <div className="flex flex-wrap items-center justify-between gap-3">
              <div className="flex flex-wrap items-center gap-2">
                <button
                  type="button"
                  onClick={() => imageInputRef.current?.click()}
                  className="btn-3d-cyan flex items-center gap-1.5 px-3.5 py-1.5 rounded-xl bg-cyan-500/20 hover:bg-cyan-500/35 border border-cyan-400/55 text-cyan-100 text-xs font-bold cursor-pointer"
                >
                  <ImageIcon className="w-4 h-4 text-cyan-300" />
                  <span>إرفاق صورة</span>
                </button>
                <button
                  type="button"
                  onClick={() => videoInputRef.current?.click()}
                  className="btn-3d-purple flex items-center gap-1.5 px-3.5 py-1.5 rounded-xl bg-fuchsia-500/20 hover:bg-fuchsia-500/35 border border-fuchsia-400/55 text-fuchsia-100 text-xs font-bold cursor-pointer"
                >
                  <VideoIcon className="w-4 h-4 text-fuchsia-300" />
                  <span>إرفاق فيديو</span>
                </button>

                <div className="flex items-center gap-1.5">
                  {['عام', 'مراجعات القراء', 'إعلان المنصة'].map((cat) => (
                    <button
                      key={cat}
                      type="button"
                      onClick={() => setCategory(cat)}
                      className={`px-3 py-1 rounded-lg text-xs cursor-pointer transition-colors ${
                        category === cat
                          ? 'bg-purple-500/35 border border-purple-300/60 text-white'
                          : 'bg-slate-900/80 border border-white/10 text-slate-300'
                      }`}
                    >
                      {cat}
                    </button>
                  ))}
                </div>
              </div>

              <button
                type="submit"
                disabled={publishing}
                className="flex items-center gap-2 px-5 py-2 rounded-full bg-gradient-to-r from-violet-600 via-purple-500 to-fuchsia-600 text-white font-display font-bold text-sm shadow-[0_0_20px_rgba(168,85,247,0.45)] cursor-pointer disabled:opacity-60"
              >
                <Send className="w-4 h-4" />
                <span>{publishing ? 'جاري النشر...' : 'نشر المنشور'}</span>
              </button>
            </div>
          </div>
        </div>
      </form>

      {/* Filter Tabs */}
      <div className="flex items-center gap-2 overflow-x-auto pb-1">
        {categories.map((cat) => (
          <button
            key={cat}
            type="button"
            onClick={() => setFilterCat(cat)}
            className={`px-4 py-1.5 rounded-xl text-xs font-semibold whitespace-nowrap cursor-pointer transition-all ${
              filterCat === cat
                ? 'bg-cyan-500/25 border border-cyan-400/60 text-cyan-100'
                : 'bg-slate-900/60 border border-white/10 text-slate-400 hover:text-white'
            }`}
          >
            {cat}
          </button>
        ))}
      </div>

      {/* Posts Feed */}
      <div className="space-y-4">
        {visiblePosts.map((post) => {
          const showComments = openCommentsFor === post.id;
          return (
            <div
              key={post.id}
              className="rounded-2xl bg-slate-950/75 border border-purple-400/30 p-4 sm:p-5 space-y-3"
            >
              <div className="flex items-center justify-between">
                <div className="flex items-center gap-3">
                  <UserAvatar
                    size="md"
                    photoUrl={
                      post.authorPhoto ??
                      (post.author === userName ? photoUrl : undefined)
                    }
                  />
                  <div>
                    <div className="flex items-center gap-1.5">
                      <span className="font-display font-bold text-sm text-white">
                        بقلم: {post.author}
                      </span>
                      {post.verified && (
                        <CheckCircle2 className="w-4 h-4 text-sky-400" />
                      )}
                      <span className="text-xs text-purple-300/80">
                        · {post.category}
                      </span>
                    </div>
                    <p className="text-xs text-slate-400" dir="ltr">
                      {post.timestamp}
                    </p>
                  </div>
                </div>
                {post.author === userName && (
                  <button
                    type="button"
                    onClick={() => onDeletePost(post.id)}
                    aria-label="حذف المنشور"
                    className="p-2 rounded-lg hover:bg-rose-500/20 text-slate-400 hover:text-rose-300 cursor-pointer"
                  >
                    <Trash2 className="w-4 h-4" />
                  </button>
                )}
              </div>

              <p className="text-sm sm:text-base text-slate-100 leading-relaxed">
                {post.content}
              </p>

              {post.mediaType && <PostMediaBlock post={post} />}

              <div className="flex items-center gap-6 pt-2 border-t border-white/10 text-xs sm:text-sm text-slate-300">
                <button
                  type="button"
                  onClick={() => onToggleLike(post.id)}
                  className="flex items-center gap-1.5 hover:text-rose-400 cursor-pointer"
                >
                  <Heart
                    className={`w-4 h-4 ${
                      post.likedByMe
                        ? 'text-rose-500 fill-rose-500'
                        : 'text-rose-400'
                    }`}
                  />
                  <span className="tabular-nums">{post.likes} إعجاب</span>
                </button>

                <button
                  type="button"
                  onClick={() =>
                    setOpenCommentsFor(showComments ? null : post.id)
                  }
                  className="flex items-center gap-1.5 hover:text-cyan-300 cursor-pointer"
                >
                  <MessageCircle className="w-4 h-4 text-sky-300" />
                  <span>التعليقات ({post.comments.length})</span>
                </button>

                <span className="flex items-center gap-1.5 text-slate-400">
                  <Eye className="w-4 h-4" />
                  <span className="tabular-nums">{post.views} قراءة</span>
                </span>
              </div>

              {/* Comments Thread */}
              {(showComments || post.comments.length > 0) && (
                <div className="pt-2 space-y-2.5 border-t border-white/5">
                  {post.comments.map((c) => (
                    <div
                      key={c.id}
                      className="rounded-xl bg-slate-900/75 border border-white/10 px-3.5 py-2.5 text-xs space-y-1"
                    >
                      <div className="flex items-center justify-between">
                        <span className="font-bold text-cyan-200">
                          {c.author}
                        </span>
                        <span className="text-slate-400">{c.timeLabel}</span>
                      </div>
                      <p className="text-slate-200">{c.text}</p>
                    </div>
                  ))}

                  <form
                    onSubmit={(e) => handleCommentSubmit(post.id, e)}
                    className="flex items-center gap-2 pt-1"
                  >
                    <input
                      type="text"
                      value={commentDrafts[post.id] ?? ''}
                      onChange={(e) =>
                        setCommentDrafts((prev) => ({
                          ...prev,
                          [post.id]: e.target.value,
                        }))
                      }
                      placeholder="أضف تعليقك..."
                      className="flex-1 bg-slate-900/90 border border-purple-400/30 rounded-xl px-3 py-2 text-xs text-white placeholder:text-slate-400 outline-none focus:border-cyan-400"
                    />
                    <button
                      type="submit"
                      className="px-3.5 py-2 rounded-xl bg-cyan-500/25 border border-cyan-400/50 text-cyan-100 text-xs font-semibold cursor-pointer"
                    >
                      إرسال
                    </button>
                  </form>
                </div>
              )}
            </div>
          );
        })}
        {visiblePosts.length === 0 && (
          <div className="rounded-2xl bg-slate-950/65 border border-dashed border-purple-400/35 p-10 text-center space-y-2">
            <Users className="w-8 h-8 text-purple-300 mx-auto opacity-80" />
            <p className="font-display font-bold text-base text-white">
              لا توجد منشورات بعد
            </p>
            <p className="text-xs text-slate-300">
              المنصة جديدة وجاهزة — انشر أول نص أو صورة أو فيديو في الأعلى!
            </p>
          </div>
        )}
      </div>
    </div>
  );
};

