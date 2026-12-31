import React, { useState } from 'react';
import {
  BarChart3,
  Clock,
  EyeOff,
  Lock,
  Share2,
  Shield,
  Trash2,
  X,
} from 'lucide-react';
import type { CloudStoryDoc } from '../../utils/superFeaturesCloud';
import type { ScheduledStoryItem } from '../../utils/chatProHelpers';
import {
  STORY_AUDIENCE_META,
  STORY_REPLY_POLICY_META,
  type StoryAudience,
  type StoryReplyPolicy,
} from '../../utils/storySettingsStore';

interface PostPublishPrivacyModalProps {
  open: boolean;
  story: CloudStoryDoc | null;
  onClose: () => void;
  onSave: (patch: {
    audience: StoryAudience;
    replyPolicy: StoryReplyPolicy;
    allowReactions: boolean;
    allowReshare: boolean;
    protectContent: boolean;
    viewOnce: boolean;
  }) => Promise<void>;
}

export const PostPublishPrivacyModal: React.FC<PostPublishPrivacyModalProps> = ({
  open,
  story,
  onClose,
  onSave,
}) => {
  const [audience, setAudience] = useState<StoryAudience>(
    (story?.audience as StoryAudience) || 'everyone'
  );
  const [replyPolicy, setReplyPolicy] = useState<StoryReplyPolicy>(
    (story?.replyPolicy as StoryReplyPolicy) || 'everyone'
  );
  const [allowReactions, setAllowReactions] = useState(story?.allowReactions !== false);
  const [allowReshare, setAllowReshare] = useState(story?.allowReshare !== false);
  const [protectContent, setProtectContent] = useState(Boolean(story?.protectContent));
  const [viewOnce, setViewOnce] = useState(Boolean(story?.viewOnce));
  const [busy, setBusy] = useState(false);

  if (!open || !story) return null;

  return (
    <div
      className="fixed inset-0 z-[160] flex items-center justify-center bg-black/80 backdrop-blur-sm p-4"
      onClick={onClose}
    >
      <div
        className="w-full max-w-md rounded-2xl border border-cyan-400/50 bg-[#07102a] p-4 space-y-3 shadow-2xl max-h-[88vh] overflow-y-auto cosmic-scroll"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-center justify-between border-b border-white/10 pb-2.5">
          <h4 className="font-display font-extrabold text-sm text-white flex items-center gap-2">
            <Shield className="w-4 h-4 text-cyan-300" />
            <span>تعديل خصوصية القصة بعد النشر</span>
          </h4>
          <button
            type="button"
            onClick={onClose}
            className="p-1 rounded-lg hover:bg-white/10 text-slate-300 cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="space-y-1.5">
          <p className="text-xs font-bold text-sky-200">من يمكنه مشاهدة هذه القصة؟</p>
          <div className="grid grid-cols-2 gap-1.5">
            {(Object.keys(STORY_AUDIENCE_META) as StoryAudience[]).map((k) => (
              <button
                key={k}
                type="button"
                onClick={() => setAudience(k)}
                className={`px-2.5 py-2 rounded-xl border text-[11px] font-bold text-start cursor-pointer ${
                  audience === k
                    ? 'bg-cyan-500/25 border-amber-300/75 text-white'
                    : 'bg-slate-900 border-white/10 text-slate-300'
                }`}
              >
                {STORY_AUDIENCE_META[k].label}
              </button>
            ))}
          </div>
        </div>

        <div className="space-y-1.5">
          <p className="text-xs font-bold text-sky-200">من يمكنه الرد؟</p>
          <div className="grid grid-cols-2 gap-1.5">
            {(Object.keys(STORY_REPLY_POLICY_META) as StoryReplyPolicy[]).map((k) => (
              <button
                key={k}
                type="button"
                onClick={() => setReplyPolicy(k)}
                className={`px-2.5 py-2 rounded-xl border text-[11px] font-bold text-start cursor-pointer ${
                  replyPolicy === k
                    ? 'bg-purple-500/25 border-purple-300 text-white'
                    : 'bg-slate-900 border-white/10 text-slate-300'
                }`}
              >
                {STORY_REPLY_POLICY_META[k].label}
              </button>
            ))}
          </div>
        </div>

        <div className="space-y-1.5">
          <label className="flex items-center justify-between gap-2 p-2.5 rounded-xl bg-slate-900/80 border border-white/10 cursor-pointer">
            <span className="inline-flex items-center gap-1.5 text-xs font-bold text-amber-200">
              <EyeOff className="w-3.5 h-3.5" />
              <span>مشاهدة لمرة واحدة فقط</span>
            </span>
            <input
              type="checkbox"
              checked={viewOnce}
              onChange={(e) => setViewOnce(e.target.checked)}
              className="w-4 h-4 accent-amber-400"
            />
          </label>
          <label className="flex items-center justify-between gap-2 p-2.5 rounded-xl bg-slate-900/80 border border-white/10 cursor-pointer">
            <span className="inline-flex items-center gap-1.5 text-xs font-bold text-slate-200">
              <Lock className="w-3.5 h-3.5 text-cyan-300" />
              <span>حماية المحتوى ومنع النسخ</span>
            </span>
            <input
              type="checkbox"
              checked={protectContent}
              onChange={(e) => setProtectContent(e.target.checked)}
              className="w-4 h-4 accent-cyan-400"
            />
          </label>
          <label className="flex items-center justify-between gap-2 p-2.5 rounded-xl bg-slate-900/80 border border-white/10 cursor-pointer">
            <span className="text-xs font-bold text-slate-200">السماح بالتفاعلات السريعة</span>
            <input
              type="checkbox"
              checked={allowReactions}
              onChange={(e) => setAllowReactions(e.target.checked)}
              className="w-4 h-4 accent-emerald-400"
            />
          </label>
          <label className="flex items-center justify-between gap-2 p-2.5 rounded-xl bg-slate-900/80 border border-white/10 cursor-pointer">
            <span className="text-xs font-bold text-slate-200">السماح بإعادة المشاركة</span>
            <input
              type="checkbox"
              checked={allowReshare}
              onChange={(e) => setAllowReshare(e.target.checked)}
              className="w-4 h-4 accent-cyan-400"
            />
          </label>
        </div>

        <div className="flex gap-2 pt-1">
          <button
            type="button"
            onClick={onClose}
            className="flex-1 py-2 rounded-xl bg-slate-900 border border-white/15 text-xs font-bold text-slate-200 cursor-pointer"
          >
            إلغاء
          </button>
          <button
            type="button"
            disabled={busy}
            onClick={async () => {
              setBusy(true);
              try {
                await onSave({
                  audience,
                  replyPolicy,
                  allowReactions,
                  allowReshare,
                  protectContent,
                  viewOnce,
                });
                onClose();
              } finally {
                setBusy(false);
              }
            }}
            className="flex-1 py-2 rounded-xl bg-gradient-to-l from-cyan-400 to-emerald-400 text-slate-950 text-xs font-extrabold cursor-pointer"
          >
            حفظ التعديلات
          </button>
        </div>
      </div>
    </div>
  );
};

interface StoryInsightsProModalProps {
  open: boolean;
  story: CloudStoryDoc | null;
  onClose: () => void;
  onReshareAnswer: (answerText: string, prompt: string) => void;
}

export const StoryInsightsProModal: React.FC<StoryInsightsProModalProps> = ({
  open,
  story,
  onClose,
  onReshareAnswer,
}) => {
  if (!open || !story) return null;

  const views = Math.max(story.viewsCount || 0, story.viewerIds.length);
  const completed = (story.completedViewerIds || []).length;
  const completionPct = views > 0 ? Math.min(100, Math.round((completed / views) * 100)) : 0;
  const quizVoteValues = Object.values(story.quizVotes || {});
  const quizCorrectCount = quizVoteValues.filter((v) => v === (story.quizCorrectIndex ?? 0)).length;
  const pollTotal = Object.keys(story.pollVotes || {}).length;

  return (
    <div
      className="fixed inset-0 z-[160] flex items-center justify-center bg-black/80 backdrop-blur-sm p-4"
      onClick={onClose}
    >
      <div
        className="w-full max-w-md rounded-2xl border border-amber-400/50 bg-[#07102a] p-4 space-y-3 shadow-2xl max-h-[88vh] overflow-y-auto cosmic-scroll"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-center justify-between border-b border-white/10 pb-2.5">
          <h4 className="font-display font-extrabold text-sm text-white flex items-center gap-2">
            <BarChart3 className="w-4 h-4 text-amber-300" />
            <span>تحليلات القصة التفصيلية</span>
          </h4>
          <button
            type="button"
            onClick={onClose}
            className="p-1 rounded-lg hover:bg-white/10 text-slate-300 cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="grid grid-cols-2 sm:grid-cols-4 gap-2 text-center">
          <div className="rounded-xl bg-slate-900 border border-white/10 p-2.5">
            <p className="text-base font-extrabold text-cyan-300 tabular-nums">{views}</p>
            <p className="text-[10px] text-slate-300">المشاهدات</p>
          </div>
          <div className="rounded-xl bg-slate-900 border border-white/10 p-2.5">
            <p className="text-base font-extrabold text-emerald-300 tabular-nums">{completionPct}%</p>
            <p className="text-[10px] text-slate-300">نسبة الإكمال</p>
          </div>
          <div className="rounded-xl bg-slate-900 border border-white/10 p-2.5">
            <p className="text-base font-extrabold text-amber-300 tabular-nums">
              {story.reactions.length}
            </p>
            <p className="text-[10px] text-slate-300">التفاعلات</p>
          </div>
          <div className="rounded-xl bg-slate-900 border border-white/10 p-2.5">
            <p className="text-base font-extrabold text-purple-300 tabular-nums">
              {story.linkClicks || 0}
            </p>
            <p className="text-[10px] text-slate-300">نقرات الرابط</p>
          </div>
        </div>

        {story.pollQuestion && (
          <div className="rounded-xl bg-slate-900/80 border border-cyan-400/25 p-3 space-y-1">
            <p className="text-xs font-extrabold text-cyan-200">
              الاستطلاع: {story.pollQuestion} ({pollTotal} صوت)
            </p>
            {(story.pollOptions || []).map((opt, idx) => {
              const count = Object.values(story.pollVotes || {}).filter((v) => v === idx).length;
              const pct = pollTotal > 0 ? Math.round((count / pollTotal) * 100) : 0;
              return (
                <div key={idx} className="text-[11px] text-slate-200 flex justify-between">
                  <span>{opt}</span>
                  <span className="text-amber-300 font-bold tabular-nums">{pct}% ({count})</span>
                </div>
              );
            })}
          </div>
        )}

        {story.quizQuestion && (
          <div className="rounded-xl bg-slate-900/80 border border-emerald-400/25 p-3 space-y-1">
            <p className="text-xs font-extrabold text-emerald-200">
              الاختبار: {story.quizQuestion}
            </p>
            <p className="text-[11px] text-slate-300">
              إجمالي المشاركين: {quizVoteValues.length} • إجابات صحيحة: {quizCorrectCount}
            </p>
          </div>
        )}

        {story.questionResponses && story.questionResponses.length > 0 && (
          <div className="space-y-1.5">
            <p className="text-xs font-extrabold text-amber-200">
              أجوبة صندوق الأسئلة ({story.questionResponses.length})
            </p>
            {story.questionResponses.map((ans, idx) => (
              <div
                key={idx}
                className="rounded-xl bg-slate-900 border border-white/10 p-2.5 flex items-start justify-between gap-2"
              >
                <div className="min-w-0">
                  <p className="text-[10.5px] font-bold text-cyan-300">{ans.name}</p>
                  <p className="text-xs text-white leading-relaxed">{ans.text}</p>
                </div>
                <button
                  type="button"
                  onClick={() => onReshareAnswer(ans.text, story.questionPrompt || 'سؤال وجواب')}
                  className="shrink-0 inline-flex items-center gap-1 px-2 py-1 rounded-lg bg-amber-500/20 hover:bg-amber-500/35 border border-amber-400/40 text-amber-100 text-[10px] font-bold cursor-pointer"
                  title="مشاركة كقصة جديدة"
                >
                  <Share2 className="w-3 h-3" />
                  <span>كقصة</span>
                </button>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
};

interface ScheduledStoriesListProps {
  items: ScheduledStoryItem[];
  onPublishNow: (item: ScheduledStoryItem) => Promise<void>;
  onCancel: (id: string) => void;
}

export const ScheduledStoriesQueue: React.FC<ScheduledStoriesListProps> = ({
  items,
  onPublishNow,
  onCancel,
}) => {
  if (items.length === 0) return null;
  return (
    <div className="rounded-2xl bg-purple-950/35 border border-purple-400/35 p-3 space-y-2">
      <div className="flex items-center gap-2 text-xs font-extrabold text-purple-200">
        <Clock className="w-4 h-4" />
        <span>قصص مجدولة للنشر ({items.length})</span>
      </div>
      <div className="space-y-1.5">
        {items.map((item) => (
          <div
            key={item.id}
            className="flex items-center justify-between gap-2 rounded-xl bg-slate-950/70 border border-white/10 px-2.5 py-2"
          >
            <div className="min-w-0">
              <p className="text-xs font-bold text-white truncate">
                {item.payload.text || (item.payload.kind === 'voice' ? 'قصة صوتية' : 'قصة مصورة')}
              </p>
              <p className="text-[10px] text-purple-200/80">
                تُنشر في:{' '}
                {new Date(item.publishAtMs).toLocaleString('ar-EG', {
                  month: 'short',
                  day: 'numeric',
                  hour: '2-digit',
                  minute: '2-digit',
                })}
              </p>
            </div>
            <div className="flex items-center gap-1.5 shrink-0">
              <button
                type="button"
                onClick={() => void onPublishNow(item)}
                className="px-2 py-1 rounded-lg bg-emerald-500/20 border border-emerald-400/50 text-emerald-200 text-[10px] font-bold cursor-pointer"
              >
                نشر الآن
              </button>
              <button
                type="button"
                onClick={() => onCancel(item.id)}
                className="p-1 rounded-lg bg-rose-500/15 text-rose-300 cursor-pointer"
                title="إلغاء الجدولة"
              >
                <Trash2 className="w-3.5 h-3.5" />
              </button>
            </div>
          </div>
        ))}
      </div>
    </div>
  );
};
