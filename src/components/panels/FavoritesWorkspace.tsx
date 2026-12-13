import React, { useState } from 'react';
import {
  Bookmark,
  BookOpen,
  CheckCircle2,
  Download,
  Heart,
  MessageCircle,
  Share2,
  Trash2,
  Users,
} from 'lucide-react';
import type { Novel, SocialPost } from '../../types';
import { BookCoverArt, UserAvatar } from '../Artwork';
import { PostMediaBlock } from './PostMediaBlock';

interface FavoritesWorkspaceProps {
  favoritePosts: SocialPost[];
  favoriteNovels: Novel[];
  userName: string;
  photoUrl?: string;
  variant?: 'cosmic' | 'whatsapp' | 'facebook';
  onToggleFavoritePost?: (post: SocialPost) => void;
  onToggleFavoriteNovel?: (novel: Novel) => void;
  onToggleLike?: (postId: string) => void;
  onSharePost?: (post: SocialPost) => void;
  onOpenNovel?: (novelId: string) => void;
  onDownloadNovel?: (novel: Novel) => void;
}

export const FavoritesWorkspace: React.FC<FavoritesWorkspaceProps> = ({
  favoritePosts,
  favoriteNovels,
  userName,
  photoUrl,
  variant = 'cosmic',
  onToggleFavoritePost,
  onToggleFavoriteNovel,
  onToggleLike,
  onSharePost,
  onOpenNovel,
  onDownloadNovel,
}) => {
  const [subTab, setSubTab] = useState<'all' | 'posts' | 'novels'>('all');

  const isWA = variant === 'whatsapp';
  const isFB = variant === 'facebook';

  const cardSurface = isWA
    ? 'bg-[#202c33] border-[#2a3942]'
    : isFB
    ? 'bg-[#242526] border-[#3e4042]'
    : 'bg-slate-950/85 border-amber-400/35';

  const innerSurface = isWA
    ? 'bg-[#111b21] border-[#2a3942]'
    : isFB
    ? 'bg-[#18191a] border-[#3e4042]'
    : 'bg-slate-900/85 border-white/10';

  const accentBtn = isWA
    ? 'bg-[#00a884] text-[#111b21]'
    : isFB
    ? 'bg-[#1877f2] text-white'
    : 'bg-gradient-to-r from-amber-500 to-yellow-400 text-slate-950';

  const showPosts = subTab === 'all' || subTab === 'posts';
  const showNovels = subTab === 'all' || subTab === 'novels';
  const totalCount = favoritePosts.length + favoriteNovels.length;

  return (
    <div dir="rtl" className="max-w-5xl mx-auto space-y-5">
      {/* Header & Filter Pills */}
      <div className={`rounded-2xl border p-4 sm:p-5 space-y-3 ${cardSurface}`}>
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-xl bg-amber-500/20 border border-amber-400/55 flex items-center justify-center shrink-0">
              <Bookmark className="w-5 h-5 text-amber-300 fill-amber-300" />
            </div>
            <div>
              <h2 className="font-display font-black text-base sm:text-lg text-white">
                المحفوظات والمفضلة ({totalCount})
              </h2>
              <p className="text-xs text-slate-300">
                منشوراتك ورواياتك المحفوظة في المفضلة للوصول السريع في أي وقت
              </p>
            </div>
          </div>

          <div className={`inline-flex rounded-xl border p-1 gap-1 ${innerSurface}`}>
            {(
              [
                ['all', `الكل (${totalCount})`],
                ['posts', `المنشورات (${favoritePosts.length})`],
                ['novels', `الروايات (${favoriteNovels.length})`],
              ] as const
            ).map(([key, label]) => (
              <button
                key={key}
                type="button"
                onClick={() => setSubTab(key)}
                className={`px-3 py-1.5 rounded-lg text-xs font-extrabold cursor-pointer transition-colors ${
                  subTab === key ? accentBtn : 'text-slate-300 hover:text-white'
                }`}
              >
                {label}
              </button>
            ))}
          </div>
        </div>
      </div>

      {totalCount === 0 && (
        <div className={`rounded-2xl border border-dashed p-10 text-center space-y-2 ${cardSurface}`}>
          <Bookmark className="w-9 h-9 text-amber-300/80 mx-auto" />
          <p className="font-display font-bold text-base text-white">
            قائمة المحفوظات فارغة حالياً
          </p>
          <p className="text-xs text-slate-300">
            اضغط على زر «حفظ في المفضلة» على أي منشور أو رواية لتجدها محفوظة هنا دائماً.
          </p>
        </div>
      )}

      {/* Favorited Novels Section */}
      {showNovels && favoriteNovels.length > 0 && (
        <section className="space-y-3">
          <h3 className="font-display font-extrabold text-sm text-amber-200 flex items-center gap-2 px-1">
            <BookOpen className="w-4 h-4 text-amber-300" />
            <span>الروايات المحفوظة في المفضلة ({favoriteNovels.length})</span>
          </h3>

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
            {favoriteNovels.map((novel) => (
              <div
                key={novel.id}
                className={`rounded-2xl border p-4 flex flex-col justify-between gap-3 ${cardSurface}`}
              >
                <div className="flex items-start gap-3">
                  <div className="w-16 aspect-[180/250] shrink-0">
                    <BookCoverArt
                      theme={novel.coverTheme}
                      title={novel.title}
                      className="w-full h-full"
                    />
                  </div>
                  <div className="min-w-0 flex-1 space-y-1">
                    <h4 className="font-display font-extrabold text-sm text-white truncate">
                      {novel.title}
                    </h4>
                    <p className="text-[11px] text-cyan-300 truncate">
                      {novel.author} • {novel.chapters.length} فصول
                    </p>
                    <p className="text-xs text-slate-300 line-clamp-2">
                      {novel.tagline || novel.gradeLabel}
                    </p>
                  </div>
                </div>

                <div className="flex items-center gap-2 pt-1">
                  {onOpenNovel && (
                    <button
                      type="button"
                      onClick={() => onOpenNovel(novel.id)}
                      className={`flex-1 py-1.5 rounded-xl font-bold text-xs flex items-center justify-center gap-1 cursor-pointer ${accentBtn}`}
                    >
                      <BookOpen className="w-3.5 h-3.5" />
                      <span>قراءة</span>
                    </button>
                  )}
                  {onDownloadNovel && (
                    <button
                      type="button"
                      onClick={() => onDownloadNovel(novel)}
                      className={`px-3 py-1.5 rounded-xl border text-xs font-bold text-slate-200 hover:text-white flex items-center gap-1 cursor-pointer ${innerSurface}`}
                    >
                      <Download className="w-3.5 h-3.5" />
                      <span>تحميل</span>
                    </button>
                  )}
                  {onToggleFavoriteNovel && (
                    <button
                      type="button"
                      onClick={() => onToggleFavoriteNovel(novel)}
                      title="إزالة من المفضلة"
                      className="p-2 rounded-xl bg-rose-500/20 hover:bg-rose-500/35 border border-rose-400/40 text-rose-200 cursor-pointer"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  )}
                </div>
              </div>
            ))}
          </div>
        </section>
      )}

      {/* Favorited Posts Section */}
      {showPosts && favoritePosts.length > 0 && (
        <section className="space-y-3">
          <h3 className="font-display font-extrabold text-sm text-purple-200 flex items-center gap-2 px-1">
            <Users className="w-4 h-4 text-purple-300" />
            <span>المنشورات المحفوظة في المفضلة ({favoritePosts.length})</span>
          </h3>

          <div className="space-y-3">
            {favoritePosts.map((post) => (
              <article
                key={post.id}
                className={`rounded-2xl border p-4 space-y-3 ${cardSurface}`}
              >
                <div className="flex items-center justify-between gap-2">
                  <div className="flex items-center gap-2.5 min-w-0">
                    <UserAvatar
                      size="sm"
                      photoUrl={
                        post.authorPhoto ??
                        (post.author === userName ? photoUrl : undefined)
                      }
                    />
                    <div className="min-w-0">
                      <div className="flex items-center gap-1.5">
                        <span className="font-display font-bold text-sm text-white truncate">
                          {post.author}
                        </span>
                        {post.verified && (
                          <CheckCircle2 className="w-3.5 h-3.5 text-sky-400 shrink-0" />
                        )}
                        <span className="text-[11px] text-slate-400">
                          · {post.category}
                        </span>
                      </div>
                      <p className="text-[10px] text-slate-400" dir="ltr">
                        {post.timestamp}
                      </p>
                    </div>
                  </div>

                  {onToggleFavoritePost && (
                    <button
                      type="button"
                      onClick={() => onToggleFavoritePost(post)}
                      className="px-2.5 py-1 rounded-lg bg-amber-500/25 border border-amber-400/60 text-amber-200 text-[11px] font-bold flex items-center gap-1 cursor-pointer hover:bg-rose-500/25 hover:border-rose-400/60 hover:text-rose-200 transition-colors"
                      title="إزالة من المفضلة"
                    >
                      <Bookmark className="w-3.5 h-3.5 fill-amber-300" />
                      <span>إزالة</span>
                    </button>
                  )}
                </div>

                <p className="text-sm text-slate-100 leading-relaxed">
                  {post.content}
                </p>

                {post.mediaType && (
                  <PostMediaBlock
                    post={post}
                    darkSurface={isFB ? 'facebook' : undefined}
                  />
                )}

                <div className="flex items-center gap-5 pt-2 border-t border-white/10 text-xs text-slate-300">
                  {onToggleLike ? (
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
                  ) : (
                    <span className="flex items-center gap-1.5">
                      <Heart className="w-4 h-4 text-rose-400" />
                      <span className="tabular-nums">{post.likes} إعجاب</span>
                    </span>
                  )}

                  <span className="flex items-center gap-1.5">
                    <MessageCircle className="w-4 h-4 text-sky-300" />
                    <span>التعليقات ({post.comments.length})</span>
                  </span>

                  {onSharePost && (
                    <button
                      type="button"
                      onClick={() => onSharePost(post)}
                      className="flex items-center gap-1.5 hover:text-cyan-300 cursor-pointer"
                    >
                      <Share2 className="w-4 h-4 text-cyan-300" />
                      <span>مشاركة</span>
                    </button>
                  )}
                </div>
              </article>
            ))}
          </div>
        </section>
      )}
    </div>
  );
};
