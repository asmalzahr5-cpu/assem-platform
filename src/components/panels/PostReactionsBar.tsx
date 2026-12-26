import React, { useMemo, useRef, useState } from 'react';
import { Heart, Loader2, SmilePlus, X } from 'lucide-react';
import type { PostReactionType, SocialPost } from '../../types';
import {
  fetchPostReactors,
  formatArabicTimeLabel,
  POST_REACTIONS,
  REACTION_BY_TYPE,
  type PostReactorItem,
} from '../../utils/socialRealtime';
import { UserAvatar } from '../Artwork';

interface PostReactionsBarProps {
  post: SocialPost;
  onReact: (postId: string, reaction: PostReactionType) => void;
  compact?: boolean;
}

export const PostReactionsBar: React.FC<PostReactionsBarProps> = ({
  post,
  onReact,
  compact = false,
}) => {
  const [pickerOpen, setPickerOpen] = useState(false);
  const [reactorsOpen, setReactorsOpen] = useState(false);
  const [reactorsLoading, setReactorsLoading] = useState(false);
  const [reactors, setReactors] = useState<PostReactorItem[]>([]);
  const [reactorFilter, setReactorFilter] = useState<PostReactionType | 'all'>('all');
  const holdTimerRef = useRef<number | null>(null);

  const activeReaction: PostReactionType | null = post.myReaction
    ? post.myReaction
    : post.likedByMe
    ? 'like'
    : null;
  const activeMeta = activeReaction ? REACTION_BY_TYPE[activeReaction] : null;

  const topReactionEmojis = useMemo(() => {
    const summary = post.reactionsSummary ?? {};
    const ranked = POST_REACTIONS.map((r) => ({
      meta: r,
      count: Number(summary[r.type] ?? 0),
    }))
      .filter((x) => x.count > 0)
      .sort((a, b) => b.count - a.count);
    if (ranked.length === 0 && post.likes > 0) {
      return [{ meta: REACTION_BY_TYPE.like, count: post.likes }];
    }
    return ranked;
  }, [post.reactionsSummary, post.likes]);

  const handleOpenReactors = async () => {
    if (post.likes <= 0) return;
    setReactorsOpen(true);
    setReactorFilter('all');
    setReactorsLoading(true);
    try {
      const list = await fetchPostReactors(post.id);
      setReactors(list);
    } catch {
      setReactors([]);
    } finally {
      setReactorsLoading(false);
    }
  };

  const filteredReactors = useMemo(() => {
    if (reactorFilter === 'all') return reactors;
    return reactors.filter((r) => r.reaction === reactorFilter);
  }, [reactors, reactorFilter]);

  const startHold = () => {
    if (holdTimerRef.current) window.clearTimeout(holdTimerRef.current);
    holdTimerRef.current = window.setTimeout(() => {
      setPickerOpen(true);
    }, 380);
  };

  const clearHold = () => {
    if (holdTimerRef.current) {
      window.clearTimeout(holdTimerRef.current);
      holdTimerRef.current = null;
    }
  };

  return (
    <div className="relative flex items-center gap-1.5">
      {/* Main React Button */}
      <button
        type="button"
        onClick={() => {
          onReact(post.id, activeReaction ?? 'like');
          setPickerOpen(false);
        }}
        onPointerDown={startHold}
        onPointerUp={clearHold}
        onPointerLeave={clearHold}
        onContextMenu={(e) => {
          e.preventDefault();
          setPickerOpen((v) => !v);
        }}
        className={`flex items-center gap-1.5 px-2 py-1 rounded-xl border transition-all cursor-pointer select-none ${
          activeMeta
            ? `${activeMeta.bgClass} font-bold`
            : 'border-transparent hover:bg-white/5 text-slate-300 hover:text-rose-300'
        } ${compact ? 'text-[10.5px]' : 'text-xs sm:text-sm'}`}
        title="اضغط للإعجاب أو اضغط مطوّلاً لاختيار تفاعل"
      >
        {activeMeta ? (
          <span className={compact ? 'text-xs leading-none' : 'text-sm leading-none'}>
            {activeMeta.emoji}
          </span>
        ) : (
          <Heart className={`${compact ? 'w-3 h-3' : 'w-4 h-4'} text-rose-400`} />
        )}
        <span className="tabular-nums">
          {compact ? post.likes : activeMeta ? `${activeMeta.label} (${post.likes})` : `${post.likes} إعجاب`}
        </span>
      </button>

      {/* Dedicated Reactions Picker Toggle */}
      {!compact && (
        <button
          type="button"
          onClick={() => setPickerOpen((v) => !v)}
          aria-label="اختيار تفاعل"
          title="تفاعلات سريعة"
          className={`p-1.5 rounded-xl border transition-colors cursor-pointer ${
            pickerOpen
              ? 'bg-amber-500/20 border-amber-400/50 text-amber-200'
              : 'border-white/10 bg-slate-900/60 text-slate-300 hover:text-amber-200 hover:border-amber-400/40'
          }`}
        >
          <SmilePlus className="w-3.5 h-3.5" />
        </button>
      )}

      {/* Compact stacked reaction emojis -> opens Reactors Modal */}
      {!compact && topReactionEmojis.length > 0 && (
        <button
          type="button"
          onClick={() => void handleOpenReactors()}
          className="flex items-center gap-1 px-2 py-0.5 rounded-full bg-white/5 hover:bg-white/10 border border-white/10 text-[11px] text-slate-200 cursor-pointer transition-colors"
          title="عرض من تفاعل مع المنشور"
        >
          <span className="flex items-center -space-x-1 space-x-reverse">
            {topReactionEmojis.slice(0, 3).map((x) => (
              <span key={x.meta.type} className="text-xs leading-none">
                {x.meta.emoji}
              </span>
            ))}
          </span>
          {post.lastReactionBy && (
            <span className="hidden md:inline text-[10px] text-slate-300 truncate max-w-[110px]">
              {post.lastReactionBy}
            </span>
          )}
        </button>
      )}

      {/* Floating 6-Reaction Picker */}
      {pickerOpen && (
        <>
          <div
            className="fixed inset-0 z-40"
            onClick={() => setPickerOpen(false)}
          />
          <div
            className="absolute bottom-full right-0 mb-2 z-50 flex items-center gap-1 px-2 py-1.5 rounded-2xl bg-slate-950/95 border border-cyan-400/45 shadow-[0_12px_36px_rgba(0,0,0,0.65)] backdrop-blur-md"
            role="menu"
          >
            {POST_REACTIONS.map((item) => {
              const selected = activeReaction === item.type;
              return (
                <button
                  key={item.type}
                  type="button"
                  onClick={() => {
                    onReact(post.id, item.type);
                    setPickerOpen(false);
                  }}
                  title={item.label}
                  className={`flex flex-col items-center justify-center px-2 py-1 rounded-xl transition-transform hover:scale-115 cursor-pointer ${
                    selected ? item.bgClass : 'hover:bg-white/10'
                  }`}
                >
                  <span className="text-lg leading-none">{item.emoji}</span>
                  <span className="text-[9.5px] font-bold text-slate-200 mt-0.5 whitespace-nowrap">
                    {item.label}
                  </span>
                </button>
              );
            })}
          </div>
        </>
      )}

      {/* Reactors Breakdown Modal */}
      {reactorsOpen && (
        <div
          className="fixed inset-0 z-[90] flex items-center justify-center p-4 bg-slate-950/75 backdrop-blur-sm"
          onClick={() => setReactorsOpen(false)}
        >
          <div
            dir="rtl"
            className="w-full max-w-md rounded-2xl bg-slate-950 border border-cyan-400/40 shadow-2xl overflow-hidden"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between px-4 py-3 border-b border-white/10 bg-slate-900/80">
              <div className="flex items-center gap-2">
                <span className="text-base">✨</span>
                <h4 className="font-display font-bold text-sm text-white">
                  المتفاعلون مع المنشور ({post.likes})
                </h4>
              </div>
              <button
                type="button"
                onClick={() => setReactorsOpen(false)}
                aria-label="إغلاق"
                className="p-1.5 rounded-lg hover:bg-white/10 text-slate-300 cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            {/* Reaction Type Filters */}
            <div className="flex items-center gap-1.5 overflow-x-auto px-4 py-2.5 border-b border-white/10">
              <button
                type="button"
                onClick={() => setReactorFilter('all')}
                className={`px-2.5 py-1 rounded-full text-xs font-bold whitespace-nowrap cursor-pointer ${
                  reactorFilter === 'all'
                    ? 'bg-cyan-500/25 border border-cyan-400/60 text-cyan-100'
                    : 'bg-slate-900 border border-white/10 text-slate-300'
                }`}
              >
                الكل ({reactors.length || post.likes})
              </button>
              {POST_REACTIONS.map((item) => {
                const count = reactors.filter((r) => r.reaction === item.type).length;
                if (count === 0) return null;
                return (
                  <button
                    key={item.type}
                    type="button"
                    onClick={() => setReactorFilter(item.type)}
                    className={`px-2.5 py-1 rounded-full text-xs font-bold whitespace-nowrap flex items-center gap-1 cursor-pointer ${
                      reactorFilter === item.type
                        ? item.bgClass
                        : 'bg-slate-900 border border-white/10 text-slate-300'
                    }`}
                  >
                    <span>{item.emoji}</span>
                    <span className="tabular-nums">{count}</span>
                  </button>
                );
              })}
            </div>

            <div className="max-h-80 overflow-y-auto cosmic-scroll p-3 space-y-2">
              {reactorsLoading ? (
                <div className="py-10 flex items-center justify-center gap-2 text-xs text-cyan-200">
                  <Loader2 className="w-4 h-4 animate-spin" />
                  <span>جاري جلب المتفاعلين...</span>
                </div>
              ) : filteredReactors.length === 0 ? (
                <p className="py-8 text-center text-xs text-slate-400">
                  لا توجد تفاصيل متفاعلين مسجّلة لهذا الفلتر بعد.
                </p>
              ) : (
                filteredReactors.map((r) => {
                  const meta = REACTION_BY_TYPE[r.reaction];
                  return (
                    <div
                      key={r.uid}
                      className="flex items-center justify-between gap-3 rounded-xl bg-slate-900/75 border border-white/10 px-3 py-2"
                    >
                      <div className="flex items-center gap-2.5 min-w-0">
                        <UserAvatar size="sm" photoUrl={r.userPhoto} />
                        <div className="min-w-0">
                          <p className="text-xs font-bold text-white truncate">
                            {r.userName}
                          </p>
                          <p className="text-[10.5px] text-slate-400">
                            {formatArabicTimeLabel(r.likedAtMs)}
                          </p>
                        </div>
                      </div>
                      <span
                        className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-full border text-[11px] font-bold shrink-0 ${meta.bgClass}`}
                      >
                        <span>{meta.emoji}</span>
                        <span>{meta.label}</span>
                      </span>
                    </div>
                  );
                })
              )}
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
