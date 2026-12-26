import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  Check,
  Copy,
  CornerUpLeft,
  Heart,
  Pencil,
  Pin,
  Radio,
  Search,
  Send,
  Trash2,
  X,
} from 'lucide-react';
import type { PostComment, SocialPost } from '../../types';
import {
  addCloudComment,
  deleteCloudComment,
  editCloudComment,
  QUICK_COMMENT_CHIPS,
  QUICK_COMMENT_EMOJIS,
  subscribeToPostComments,
  toggleCommentLikeCloud,
  togglePinCommentCloud,
} from '../../utils/socialRealtime';
import { UserAvatar } from '../Artwork';

type CommentSortMode = 'newest' | 'oldest' | 'top';

interface PostCommentsThreadProps {
  post: SocialPost;
  currentUid: string;
  userName: string;
  userPhoto?: string;
  isPostOwner: boolean;
  isWA?: boolean;
  onCommentsSynced?: (postId: string, comments: PostComment[]) => void;
  onFallbackLocalComment?: (postId: string, text: string) => void;
}

export const PostCommentsThread: React.FC<PostCommentsThreadProps> = ({
  post,
  currentUid,
  userName,
  userPhoto,
  isPostOwner,
  isWA = false,
  onCommentsSynced,
  onFallbackLocalComment,
}) => {
  const [liveComments, setLiveComments] = useState<PostComment[]>(post.comments);
  const [isLiveConnected, setIsLiveConnected] = useState(false);
  const [draft, setDraft] = useState('');
  const [sending, setSending] = useState(false);
  const [sendError, setSendError] = useState<string | null>(null);
  const [replyTarget, setReplyTarget] = useState<PostComment | null>(null);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [editDraft, setEditDraft] = useState('');
  const [sortMode, setSortMode] = useState<CommentSortMode>('oldest');
  const [searchQuery, setSearchQuery] = useState('');
  const [copiedId, setCopiedId] = useState<string | null>(null);
  const inputRef = useRef<HTMLInputElement | null>(null);

  const isCloudSyncedPost =
    Boolean(currentUid) &&
    post.privacy !== 'only_me' &&
    !post.id.startsWith('local_') &&
    !post.id.startsWith('init_');

  // Keep local mirror synced when parent updates offline cache
  useEffect(() => {
    if (!isLiveConnected) {
      setLiveComments(post.comments);
    }
  }, [post.comments, isLiveConnected]);

  // Real-time onSnapshot stream for comments on this open post
  useEffect(() => {
    if (!isCloudSyncedPost) {
      setIsLiveConnected(false);
      return;
    }
    const unsub = subscribeToPostComments(
      post.id,
      (comments) => {
        setLiveComments(comments);
        setIsLiveConnected(true);
        onCommentsSynced?.(post.id, comments);
      },
      () => {
        setIsLiveConnected(false);
      }
    );
    return () => {
      unsub();
      setIsLiveConnected(false);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [post.id, isCloudSyncedPost]);

  const sortedComments = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    const base = q
      ? liveComments.filter(
          (c) =>
            c.text.toLowerCase().includes(q) || c.author.toLowerCase().includes(q)
        )
      : [...liveComments];

    return base.sort((a, b) => {
      // Pinned comment always floats to the top
      if (Boolean(a.pinned) !== Boolean(b.pinned)) return a.pinned ? -1 : 1;
      if (sortMode === 'top') {
        const diff = (b.likesCount ?? 0) - (a.likesCount ?? 0);
        if (diff !== 0) return diff;
      }
      const ta = a.createdAtMs ?? 0;
      const tb = b.createdAtMs ?? 0;
      return sortMode === 'newest' ? tb - ta : ta - tb;
    });
  }, [liveComments, searchQuery, sortMode]);

  const handleSend = async (e?: React.FormEvent, overrideText?: string) => {
    e?.preventDefault();
    const clean = (overrideText ?? draft).trim();
    if (!clean || sending) return;
    setSendError(null);

    if (!isCloudSyncedPost) {
      onFallbackLocalComment?.(post.id, clean);
      setDraft('');
      setReplyTarget(null);
      return;
    }

    const commentId = `c_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`;
    const optimistic: PostComment = {
      id: commentId,
      authorId: currentUid,
      author: userName || 'عضو',
      authorPhoto: userPhoto,
      verified: true,
      timeLabel: 'الآن',
      text: clean,
      replyToId: replyTarget?.id,
      replyToAuthor: replyTarget?.author,
      replyToSnippet: replyTarget?.text.slice(0, 100),
      likesCount: 0,
      likedByIds: [],
      pinned: false,
      createdAtMs: Date.now(),
    };

    setLiveComments((prev) => [...prev, optimistic]);
    setDraft('');
    const currentReply = replyTarget;
    setReplyTarget(null);
    setSending(true);

    try {
      await addCloudComment({
        postId: post.id,
        commentId,
        authorId: currentUid,
        authorName: userName || 'عضو عاصم',
        authorPhoto: userPhoto,
        text: clean,
        postAuthorId: post.authorId,
        postContentPreview: post.content,
        replyTo: currentReply
          ? {
              id: currentReply.id,
              author: currentReply.author,
              authorId: currentReply.authorId,
              snippet: currentReply.text.slice(0, 110),
            }
          : null,
      });
    } catch {
      setLiveComments((prev) => prev.filter((c) => c.id !== commentId));
      setDraft(clean);
      setSendError('تعذر إرسال التعليق — تحقق من اتصال الإنترنت وحاول مجدداً.');
    } finally {
      setSending(false);
    }
  };

  const handleToggleCommentLike = async (comment: PostComment) => {
    if (!currentUid || !isCloudSyncedPost) return;
    const likedBy = comment.likedByIds ?? [];
    const currentlyLiked = likedBy.includes(currentUid);
    const nextIds = currentlyLiked
      ? likedBy.filter((id) => id !== currentUid)
      : [...likedBy, currentUid];
    const nextLikes = Math.max(0, (comment.likesCount ?? likedBy.length) + (currentlyLiked ? -1 : 1));

    setLiveComments((prev) =>
      prev.map((c) =>
        c.id === comment.id
          ? { ...c, likedByIds: nextIds, likesCount: nextLikes }
          : c
      )
    );

    try {
      await toggleCommentLikeCloud({
        postId: post.id,
        commentId: comment.id,
        userId: currentUid,
        userName: userName || 'عضو عاصم',
        userPhoto,
        currentlyLiked,
        commentAuthorId: comment.authorId,
        commentSnippet: comment.text,
      });
    } catch {
      // Revert on failure
      setLiveComments((prev) =>
        prev.map((c) =>
          c.id === comment.id
            ? { ...c, likedByIds: likedBy, likesCount: comment.likesCount ?? likedBy.length }
            : c
        )
      );
    }
  };

  const handleSaveEdit = async (commentId: string) => {
    const clean = editDraft.trim();
    if (!clean) return;
    const prevSnapshot = liveComments;
    setLiveComments((prev) =>
      prev.map((c) =>
        c.id === commentId ? { ...c, text: clean, editedAt: Date.now() } : c
      )
    );
    setEditingId(null);
    try {
      await editCloudComment(post.id, commentId, clean);
    } catch {
      setLiveComments(prevSnapshot);
      setSendError('تعذر حفظ تعديل التعليق.');
    }
  };

  const handleDelete = async (comment: PostComment) => {
    const prevSnapshot = liveComments;
    const nextCount = Math.max(0, liveComments.length - 1);
    setLiveComments((prev) => prev.filter((c) => c.id !== comment.id));
    try {
      await deleteCloudComment(post.id, comment.id, nextCount);
    } catch {
      setLiveComments(prevSnapshot);
      setSendError('تعذر حذف التعليق.');
    }
  };

  const handleTogglePin = async (comment: PostComment) => {
    const nextPinned = !comment.pinned;
    setLiveComments((prev) =>
      prev.map((c) => (c.id === comment.id ? { ...c, pinned: nextPinned } : c))
    );
    try {
      await togglePinCommentCloud(post.id, comment.id, nextPinned);
    } catch {
      setLiveComments((prev) =>
        prev.map((c) =>
          c.id === comment.id ? { ...c, pinned: !nextPinned } : c
        )
      );
    }
  };

  const handleCopy = (comment: PostComment) => {
    try {
      void navigator.clipboard.writeText(comment.text);
      setCopiedId(comment.id);
      window.setTimeout(() => setCopiedId((cur) => (cur === comment.id ? null : cur)), 1600);
    } catch {
      // Ignore clipboard failures on restricted contexts
    }
  };

  const inputSurface = isWA
    ? 'bg-[#111b21] border-[#2a3942]'
    : 'bg-slate-900/90 border-purple-400/35';

  return (
    <div className="pt-2.5 space-y-2.5 border-t border-white/10">
      {/* Live Status + Sort Controls */}
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-2">
          {isCloudSyncedPost && (
            <span
              className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-bold border ${
                isLiveConnected
                  ? 'bg-emerald-500/15 border-emerald-400/45 text-emerald-200'
                  : 'bg-slate-800/80 border-white/10 text-slate-300'
              }`}
            >
              <Radio className={`w-2.5 h-2.5 ${isLiveConnected ? 'animate-pulse text-emerald-300' : ''}`} />
              <span>{isLiveConnected ? 'بث حي للتعليقات' : 'جاري المزامنة...'}</span>
            </span>
          )}
          <span className="text-[11px] text-slate-400 tabular-nums">
            {liveComments.length} تعليق
          </span>
        </div>

        {liveComments.length > 1 && (
          <div className="flex items-center gap-1 text-[10.5px]">
            {(
              [
                ['oldest', 'الأقدم'],
                ['newest', 'الأحدث'],
                ['top', 'الأكثر إعجاباً'],
              ] as [CommentSortMode, string][]
            ).map(([mode, label]) => (
              <button
                key={mode}
                type="button"
                onClick={() => setSortMode(mode)}
                className={`px-2 py-0.5 rounded-lg border cursor-pointer transition-colors ${
                  sortMode === mode
                    ? 'bg-cyan-500/20 border-cyan-400/50 text-cyan-100 font-bold'
                    : 'bg-slate-900/60 border-white/10 text-slate-400 hover:text-slate-200'
                }`}
              >
                {label}
              </button>
            ))}
          </div>
        )}
      </div>

      {/* Search within comments when thread grows */}
      {liveComments.length >= 4 && (
        <div className={`flex items-center gap-2 rounded-xl border px-2.5 py-1.5 ${inputSurface}`}>
          <Search className="w-3.5 h-3.5 text-cyan-300 shrink-0" />
          <input
            type="text"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            placeholder="ابحث داخل التعليقات..."
            className="flex-1 bg-transparent text-[11.5px] text-white placeholder:text-slate-400 outline-none"
          />
          {searchQuery && (
            <button
              type="button"
              onClick={() => setSearchQuery('')}
              className="text-slate-400 hover:text-white cursor-pointer"
            >
              <X className="w-3 h-3" />
            </button>
          )}
        </div>
      )}

      {/* Comments List */}
      <div className="space-y-2 max-h-96 overflow-y-auto cosmic-scroll pr-0.5">
        {sortedComments.length === 0 ? (
          <p className="text-center text-xs text-slate-400 py-3">
            {searchQuery
              ? 'لا توجد تعليقات مطابقة للبحث.'
              : 'لا توجد تعليقات بعد — كن أول من يشارك برأيه!'}
          </p>
        ) : (
          sortedComments.map((c) => {
            const isCommentOwner = Boolean(
              c.authorId ? currentUid && c.authorId === currentUid : c.author === userName
            );
            const likedByMe = Boolean(currentUid && c.likedByIds?.includes(currentUid));
            const likesCount = c.likesCount ?? c.likedByIds?.length ?? 0;
            const isEditing = editingId === c.id;

            return (
              <div
                key={c.id}
                className={`rounded-xl border px-3 py-2.5 text-xs space-y-1.5 transition-colors ${
                  c.pinned
                    ? 'bg-amber-500/10 border-amber-400/50'
                    : c.replyToId
                    ? 'bg-slate-900/60 border-cyan-400/20 mr-4'
                    : 'bg-slate-900/75 border-white/10'
                }`}
              >
                {c.pinned && (
                  <div className="flex items-center gap-1 text-[10px] font-bold text-amber-300">
                    <Pin className="w-3 h-3" />
                    <span>تعليق مثبّت من صاحب المنشور</span>
                  </div>
                )}

                {c.replyToAuthor && (
                  <div className="flex items-center gap-1.5 px-2 py-1 rounded-lg bg-slate-950/65 border-r-2 border-cyan-400 text-[10.5px] text-slate-300">
                    <CornerUpLeft className="w-3 h-3 text-cyan-300 shrink-0" />
                    <span className="font-bold text-cyan-200 shrink-0">
                      رد على {c.replyToAuthor}:
                    </span>
                    <span className="truncate opacity-80">{c.replyToSnippet}</span>
                  </div>
                )}

                <div className="flex items-center justify-between gap-2">
                  <div className="flex items-center gap-2 min-w-0">
                    <UserAvatar
                      size="sm"
                      photoUrl={c.authorPhoto ?? (isCommentOwner ? userPhoto : undefined)}
                    />
                    <span className="font-bold text-cyan-200 truncate">{c.author}</span>
                    {c.editedAt && (
                      <span className="text-[10px] text-slate-400">(معدّل)</span>
                    )}
                  </div>
                  <span className="text-[10.5px] text-slate-400 shrink-0">
                    {c.timeLabel}
                  </span>
                </div>

                {isEditing ? (
                  <div className="space-y-1.5 pt-1">
                    <input
                      type="text"
                      value={editDraft}
                      onChange={(e) => setEditDraft(e.target.value)}
                      maxLength={1000}
                      className="w-full rounded-lg bg-slate-950 border border-cyan-400/50 px-2.5 py-1.5 text-xs text-white outline-none"
                    />
                    <div className="flex items-center justify-end gap-1.5">
                      <button
                        type="button"
                        onClick={() => setEditingId(null)}
                        className="px-2.5 py-1 rounded-lg bg-slate-800 text-slate-200 text-[10.5px] cursor-pointer"
                      >
                        إلغاء
                      </button>
                      <button
                        type="button"
                        onClick={() => void handleSaveEdit(c.id)}
                        className="px-2.5 py-1 rounded-lg bg-cyan-500 text-slate-950 font-bold text-[10.5px] cursor-pointer"
                      >
                        حفظ
                      </button>
                    </div>
                  </div>
                ) : (
                  <p className="text-slate-100 leading-relaxed whitespace-pre-wrap break-words">
                    {c.text}
                  </p>
                )}

                {/* Per-Comment Action Row */}
                <div className="flex flex-wrap items-center justify-between gap-2 pt-1 border-t border-white/5 text-[10.5px] text-slate-400">
                  <div className="flex items-center gap-3">
                    {isCloudSyncedPost && (
                      <button
                        type="button"
                        onClick={() => void handleToggleCommentLike(c)}
                        className={`flex items-center gap-1 cursor-pointer transition-colors ${
                          likedByMe ? 'text-rose-400 font-bold' : 'hover:text-rose-300'
                        }`}
                      >
                        <Heart className={`w-3 h-3 ${likedByMe ? 'fill-rose-400' : ''}`} />
                        <span className="tabular-nums">
                          {likesCount > 0 ? likesCount : 'إعجاب'}
                        </span>
                      </button>
                    )}

                    <button
                      type="button"
                      onClick={() => {
                        setReplyTarget(c);
                        inputRef.current?.focus();
                      }}
                      className="flex items-center gap-1 hover:text-cyan-200 cursor-pointer"
                    >
                      <CornerUpLeft className="w-3 h-3" />
                      <span>رد</span>
                    </button>

                    <button
                      type="button"
                      onClick={() => handleCopy(c)}
                      className="flex items-center gap-1 hover:text-emerald-200 cursor-pointer"
                      title="نسخ التعليق"
                    >
                      {copiedId === c.id ? (
                        <>
                          <Check className="w-3 h-3 text-emerald-300" />
                          <span className="text-emerald-300">نُسخ</span>
                        </>
                      ) : (
                        <>
                          <Copy className="w-3 h-3" />
                          <span>نسخ</span>
                        </>
                      )}
                    </button>
                  </div>

                  <div className="flex items-center gap-2">
                    {isPostOwner && isCloudSyncedPost && (
                      <button
                        type="button"
                        onClick={() => void handleTogglePin(c)}
                        title={c.pinned ? 'إلغاء التثبيت' : 'تثبيت التعليق'}
                        className={`p-1 rounded hover:bg-amber-500/20 cursor-pointer ${
                          c.pinned ? 'text-amber-300' : 'hover:text-amber-200'
                        }`}
                      >
                        <Pin className="w-3 h-3" />
                      </button>
                    )}

                    {isCommentOwner && isCloudSyncedPost && (
                      <button
                        type="button"
                        onClick={() => {
                          setEditingId(c.id);
                          setEditDraft(c.text);
                        }}
                        title="تعديل التعليق"
                        className="p-1 rounded hover:bg-cyan-500/20 hover:text-cyan-200 cursor-pointer"
                      >
                        <Pencil className="w-3 h-3" />
                      </button>
                    )}

                    {(isCommentOwner || isPostOwner) && isCloudSyncedPost && (
                      <button
                        type="button"
                        onClick={() => void handleDelete(c)}
                        title="حذف التعليق"
                        className="p-1 rounded hover:bg-rose-500/20 hover:text-rose-300 cursor-pointer"
                      >
                        <Trash2 className="w-3 h-3" />
                      </button>
                    )}
                  </div>
                </div>
              </div>
            );
          })
        )}
      </div>

      {/* Quick Reply Chips + Emojis */}
      <div className="space-y-1.5">
        <div className="flex items-center gap-1.5 overflow-x-auto pb-0.5">
          {QUICK_COMMENT_CHIPS.map((chip) => (
            <button
              key={chip}
              type="button"
              onClick={() => void handleSend(undefined, chip)}
              className="px-2.5 py-1 rounded-full bg-slate-900/80 hover:bg-cyan-500/20 border border-white/10 hover:border-cyan-400/45 text-[10.5px] text-slate-200 whitespace-nowrap cursor-pointer transition-colors"
            >
              {chip}
            </button>
          ))}
        </div>
        <div className="flex items-center gap-1">
          {QUICK_COMMENT_EMOJIS.map((em) => (
            <button
              key={em}
              type="button"
              onClick={() => {
                setDraft((prev) => `${prev}${em}`);
                inputRef.current?.focus();
              }}
              className="w-7 h-7 rounded-lg bg-slate-900/60 hover:bg-white/10 text-sm flex items-center justify-center cursor-pointer transition-transform hover:scale-110"
            >
              {em}
            </button>
          ))}
        </div>
      </div>

      {/* Active Reply Indicator */}
      {replyTarget && (
        <div className="flex items-center justify-between gap-2 px-3 py-1.5 rounded-xl bg-cyan-500/15 border border-cyan-400/40 text-[11px] text-cyan-100">
          <div className="flex items-center gap-1.5 min-w-0">
            <CornerUpLeft className="w-3.5 h-3.5 shrink-0" />
            <span className="font-bold shrink-0">رد على {replyTarget.author}:</span>
            <span className="truncate opacity-85">{replyTarget.text}</span>
          </div>
          <button
            type="button"
            onClick={() => setReplyTarget(null)}
            className="text-cyan-200 hover:text-white cursor-pointer shrink-0"
          >
            <X className="w-3.5 h-3.5" />
          </button>
        </div>
      )}

      {sendError && (
        <p className="text-[11px] text-rose-300 bg-rose-500/15 border border-rose-400/40 rounded-lg px-2.5 py-1.5">
          {sendError}
        </p>
      )}

      {/* Composer */}
      <form onSubmit={(e) => void handleSend(e)} className="flex items-center gap-2">
        <div className="flex-1 relative">
          <input
            ref={inputRef}
            type="text"
            value={draft}
            maxLength={1000}
            onChange={(e) => setDraft(e.target.value)}
            placeholder={
              replyTarget
                ? `اكتب ردك على ${replyTarget.author}...`
                : 'اكتب تعليقك وسيصل مباشرة في نفس اللحظة...'
            }
            className={`w-full border rounded-xl pl-14 pr-3 py-2 text-xs text-white placeholder:text-slate-400 outline-none focus:border-cyan-400 ${inputSurface}`}
          />
          {draft.length > 0 && (
            <span className="absolute left-2.5 top-1/2 -translate-y-1/2 text-[9.5px] text-slate-400 tabular-nums pointer-events-none">
              {draft.length}/1000
            </span>
          )}
        </div>
        <button
          type="submit"
          disabled={sending || !draft.trim()}
          className={`px-3.5 py-2 rounded-xl text-xs font-bold flex items-center gap-1.5 cursor-pointer disabled:opacity-50 transition-colors ${
            isWA
              ? 'bg-[#00a884] text-[#111b21]'
              : 'bg-gradient-to-r from-cyan-500 to-sky-500 text-slate-950'
          }`}
        >
          <Send className="w-3.5 h-3.5" />
          <span>{sending ? '...' : 'إرسال'}</span>
        </button>
      </form>
    </div>
  );
};
