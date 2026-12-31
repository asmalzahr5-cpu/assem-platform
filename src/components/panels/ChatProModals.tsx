import React, { useState } from 'react';
import {
  BarChart3,
  Clock,
  EyeOff,
  Forward,
  Image as ImageIcon,
  Link2,
  Mic,
  Pin,
  Plus,
  Send,
  Settings,
  Star,
  Trash2,
  Video,
  X,
} from 'lucide-react';
import type { AppSettings, DirectChatMessage, RegisteredUser } from '../../types';
import { UserAvatar } from '../Artwork';
import { buildMessageGalleryStats, QUICK_CHAT_REACTIONS } from '../../utils/chatProHelpers';

interface ForwardModalProps {
  message: DirectChatMessage | null;
  users: RegisteredUser[];
  currentUid: string;
  onClose: () => void;
  onForward: (peerIds: string[], message: DirectChatMessage) => Promise<void>;
}

export const ForwardMessageModal: React.FC<ForwardModalProps> = ({
  message,
  users,
  currentUid,
  onClose,
  onForward,
}) => {
  const [selectedIds, setSelectedIds] = useState<string[]>([]);
  const [search, setSearch] = useState('');
  const [busy, setBusy] = useState(false);

  if (!message) return null;

  const filtered = users
    .filter((u) => u.uid !== currentUid)
    .filter((u) => !search.trim() || u.displayName.toLowerCase().includes(search.toLowerCase()))
    .slice(0, 40);

  const toggle = (uid: string) => {
    setSelectedIds((prev) =>
      prev.includes(uid) ? prev.filter((x) => x !== uid) : [...prev, uid]
    );
  };

  return (
    <div
      className="fixed inset-0 z-[130] flex items-center justify-center bg-black/75 backdrop-blur-sm p-4"
      onClick={onClose}
    >
      <div
        className="w-full max-w-md rounded-2xl border border-cyan-400/45 bg-[#07102a] p-4 space-y-3 shadow-2xl"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-center justify-between border-b border-white/10 pb-2.5">
          <h4 className="font-display font-extrabold text-sm text-white flex items-center gap-2">
            <Forward className="w-4 h-4 text-cyan-300" />
            <span>إعادة توجيه الرسالة</span>
          </h4>
          <button
            type="button"
            onClick={onClose}
            className="p-1 rounded-lg hover:bg-white/10 text-slate-300 cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <input
          type="text"
          value={search}
          onChange={(e) => setSearch(e.target.value)}
          placeholder="ابحث عن مستلم..."
          className="w-full rounded-xl bg-slate-900 border border-white/15 px-3 py-2 text-xs text-white placeholder:text-slate-400 outline-none focus:border-cyan-400"
        />

        <div className="max-h-60 overflow-y-auto cosmic-scroll space-y-1.5">
          {filtered.map((u) => {
            const active = selectedIds.includes(u.uid);
            return (
              <button
                key={u.uid}
                type="button"
                onClick={() => toggle(u.uid)}
                className={`w-full flex items-center justify-between gap-2 p-2 rounded-xl border cursor-pointer transition ${
                  active
                    ? 'bg-cyan-500/25 border-amber-300/70'
                    : 'bg-slate-900/70 border-white/10 hover:border-cyan-400/40'
                }`}
              >
                <div className="flex items-center gap-2 min-w-0">
                  <UserAvatar size="sm" photoUrl={u.photoDataUrl} withCrown={u.showCrown} />
                  <span className="text-xs font-bold text-white truncate">{u.displayName}</span>
                </div>
                <span
                  className={`w-4 h-4 rounded-full border shrink-0 ${
                    active ? 'bg-amber-300 border-amber-100' : 'border-white/30'
                  }`}
                />
              </button>
            );
          })}
          {filtered.length === 0 && (
            <p className="text-center text-xs text-slate-400 py-5">لا يوجد أعضاء مطابقون</p>
          )}
        </div>

        <div className="flex items-center gap-2 pt-1">
          <button
            type="button"
            onClick={onClose}
            className="flex-1 py-2 rounded-xl bg-slate-900 border border-white/15 text-xs font-bold text-slate-200 cursor-pointer"
          >
            إلغاء
          </button>
          <button
            type="button"
            disabled={selectedIds.length === 0 || busy}
            onClick={async () => {
              setBusy(true);
              try {
                await onForward(selectedIds, message);
                onClose();
              } finally {
                setBusy(false);
              }
            }}
            className="flex-1 py-2 rounded-xl bg-gradient-to-l from-cyan-400 to-blue-400 text-slate-950 text-xs font-extrabold disabled:opacity-45 cursor-pointer inline-flex items-center justify-center gap-1.5"
          >
            <Send className="w-3.5 h-3.5" />
            <span>إرسال ({selectedIds.length})</span>
          </button>
        </div>
      </div>
    </div>
  );
};

interface PollModalProps {
  open: boolean;
  onClose: () => void;
  onCreate: (question: string, options: string[]) => Promise<void>;
}

export const CreateChatPollModal: React.FC<PollModalProps> = ({ open, onClose, onCreate }) => {
  const [question, setQuestion] = useState('');
  const [options, setOptions] = useState(['', '']);
  const [busy, setBusy] = useState(false);

  if (!open) return null;

  const cleanOpts = options.map((o) => o.trim()).filter(Boolean);
  const canSend = question.trim().length > 0 && cleanOpts.length >= 2;

  return (
    <div
      className="fixed inset-0 z-[130] flex items-center justify-center bg-black/75 backdrop-blur-sm p-4"
      onClick={onClose}
    >
      <div
        className="w-full max-w-md rounded-2xl border border-amber-400/45 bg-[#07102a] p-4 space-y-3 shadow-2xl"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-center justify-between border-b border-white/10 pb-2.5">
          <h4 className="font-display font-extrabold text-sm text-white flex items-center gap-2">
            <BarChart3 className="w-4 h-4 text-amber-300" />
            <span>استطلاع رأي داخل المحادثة</span>
          </h4>
          <button
            type="button"
            onClick={onClose}
            className="p-1 rounded-lg hover:bg-white/10 text-slate-300 cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <input
          type="text"
          value={question}
          onChange={(e) => setQuestion(e.target.value)}
          placeholder="اكتب سؤال الاستطلاع..."
          maxLength={140}
          className="w-full rounded-xl bg-slate-900 border border-white/15 px-3 py-2 text-xs sm:text-sm text-white placeholder:text-slate-400 outline-none focus:border-amber-300"
        />

        <div className="space-y-2">
          {options.map((opt, idx) => (
            <div key={idx} className="flex items-center gap-2">
              <input
                type="text"
                value={opt}
                onChange={(e) =>
                  setOptions((prev) => prev.map((v, i) => (i === idx ? e.target.value : v)))
                }
                placeholder={`الخيار ${idx + 1}`}
                maxLength={60}
                className="flex-1 rounded-xl bg-slate-900 border border-white/15 px-3 py-2 text-xs text-white placeholder:text-slate-400 outline-none focus:border-cyan-400"
              />
              {options.length > 2 && (
                <button
                  type="button"
                  onClick={() => setOptions((prev) => prev.filter((_, i) => i !== idx))}
                  className="p-2 rounded-xl bg-rose-500/15 text-rose-300 cursor-pointer"
                >
                  <Trash2 className="w-3.5 h-3.5" />
                </button>
              )}
            </div>
          ))}
          {options.length < 4 && (
            <button
              type="button"
              onClick={() => setOptions((prev) => [...prev, ''])}
              className="inline-flex items-center gap-1 text-xs font-bold text-cyan-300 hover:text-cyan-200 cursor-pointer"
            >
              <Plus className="w-3.5 h-3.5" />
              <span>إضافة خيار آخر</span>
            </button>
          )}
        </div>

        <div className="flex items-center gap-2 pt-1">
          <button
            type="button"
            onClick={onClose}
            className="flex-1 py-2 rounded-xl bg-slate-900 border border-white/15 text-xs font-bold text-slate-200 cursor-pointer"
          >
            إلغاء
          </button>
          <button
            type="button"
            disabled={!canSend || busy}
            onClick={async () => {
              setBusy(true);
              try {
                await onCreate(question.trim(), cleanOpts);
                setQuestion('');
                setOptions(['', '']);
                onClose();
              } finally {
                setBusy(false);
              }
            }}
            className="flex-1 py-2 rounded-xl bg-gradient-to-l from-amber-400 to-orange-400 text-slate-950 text-xs font-extrabold disabled:opacity-45 cursor-pointer"
          >
            إرسال الاستطلاع
          </button>
        </div>
      </div>
    </div>
  );
};

interface ScheduleModalProps {
  open: boolean;
  draftText: string;
  onClose: () => void;
  onSchedule: (sendAtMs: number) => void;
}

export const ScheduleMessageModal: React.FC<ScheduleModalProps> = ({
  open,
  draftText,
  onClose,
  onSchedule,
}) => {
  const [dateTimeVal, setDateTimeVal] = useState('');

  if (!open) return null;

  const presets = [
    { label: 'بعد 5 دقائق', deltaMs: 5 * 60_000 },
    { label: 'بعد 30 دقيقة', deltaMs: 30 * 60_000 },
    { label: 'بعد ساعة', deltaMs: 60 * 60_000 },
    { label: 'بعد 3 ساعات', deltaMs: 3 * 60 * 60_000 },
    { label: 'غداً صباحاً', deltaMs: 14 * 60 * 60_000 },
  ];

  return (
    <div
      className="fixed inset-0 z-[130] flex items-center justify-center bg-black/75 backdrop-blur-sm p-4"
      onClick={onClose}
    >
      <div
        className="w-full max-w-md rounded-2xl border border-purple-400/45 bg-[#07102a] p-4 space-y-3 shadow-2xl"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-center justify-between border-b border-white/10 pb-2.5">
          <h4 className="font-display font-extrabold text-sm text-white flex items-center gap-2">
            <Clock className="w-4 h-4 text-purple-300" />
            <span>جدولة إرسال الرسالة</span>
          </h4>
          <button
            type="button"
            onClick={onClose}
            className="p-1 rounded-lg hover:bg-white/10 text-slate-300 cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <p className="text-xs text-slate-300 bg-slate-900/75 border border-white/10 rounded-xl p-2.5 line-clamp-2">
          {draftText.trim() || 'اكتب رسالة أولاً ليتم جدولتها'}
        </p>

        <div className="flex flex-wrap gap-1.5">
          {presets.map((p) => (
            <button
              key={p.label}
              type="button"
              onClick={() => {
                onSchedule(Date.now() + p.deltaMs);
                onClose();
              }}
              className="px-3 py-1.5 rounded-xl bg-purple-500/20 hover:bg-purple-500/35 border border-purple-400/40 text-purple-100 text-xs font-bold cursor-pointer"
            >
              {p.label}
            </button>
          ))}
        </div>

        <div className="space-y-1.5">
          <span className="text-[11px] font-bold text-slate-300">أو اختر وقتاً محدداً:</span>
          <input
            type="datetime-local"
            value={dateTimeVal}
            onChange={(e) => setDateTimeVal(e.target.value)}
            className="w-full rounded-xl bg-slate-900 border border-white/15 px-3 py-2 text-xs text-white outline-none focus:border-cyan-400"
          />
        </div>

        <div className="flex items-center gap-2 pt-1">
          <button
            type="button"
            onClick={onClose}
            className="flex-1 py-2 rounded-xl bg-slate-900 border border-white/15 text-xs font-bold text-slate-200 cursor-pointer"
          >
            إلغاء
          </button>
          <button
            type="button"
            disabled={!dateTimeVal}
            onClick={() => {
              const ms = new Date(dateTimeVal).getTime();
              if (Number.isFinite(ms) && ms > Date.now() + 10_000) {
                onSchedule(ms);
                onClose();
              }
            }}
            className="flex-1 py-2 rounded-xl bg-gradient-to-l from-purple-400 to-cyan-400 text-slate-950 text-xs font-extrabold disabled:opacity-45 cursor-pointer"
          >
            تأكيد الجدولة
          </button>
        </div>
      </div>
    </div>
  );
};

interface SharedGalleryModalProps {
  open: boolean;
  peerName: string;
  messages: DirectChatMessage[];
  currentUid: string;
  onClose: () => void;
  onJumpToMessage?: (msgId: string) => void;
}

export const SharedChatGalleryModal: React.FC<SharedGalleryModalProps> = ({
  open,
  peerName,
  messages,
  currentUid,
  onClose,
}) => {
  const [tab, setTab] = useState<'media' | 'audio' | 'links' | 'pinned' | 'starred'>('media');

  if (!open) return null;

  const stats = buildMessageGalleryStats(messages);
  const starred = messages.filter((m) => (m.starredByIds || []).includes(currentUid));

  return (
    <div
      className="fixed inset-0 z-[130] flex items-center justify-center bg-black/75 backdrop-blur-sm p-4"
      onClick={onClose}
    >
      <div
        className="w-full max-w-lg rounded-2xl border border-cyan-400/45 bg-[#07102a] p-4 space-y-3 shadow-2xl max-h-[85vh] flex flex-col"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-center justify-between border-b border-white/10 pb-2.5">
          <h4 className="font-display font-extrabold text-sm text-white">
            الوسائط والروابط والمثبتة — {peerName}
          </h4>
          <button
            type="button"
            onClick={onClose}
            className="p-1 rounded-lg hover:bg-white/10 text-slate-300 cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="flex flex-wrap gap-1.5">
          {(
            [
              { id: 'media', label: `صور وفيديو (${stats.images.length + stats.videos.length})`, Icon: ImageIcon },
              { id: 'audio', label: `صوتيات (${stats.audios.length})`, Icon: Mic },
              { id: 'links', label: `روابط (${stats.links.length})`, Icon: Link2 },
              { id: 'pinned', label: `مثبتة (${stats.pinned.length})`, Icon: Pin },
              { id: 'starred', label: `مميزة (${starred.length})`, Icon: Star },
            ] as const
          ).map((item) => (
            <button
              key={item.id}
              type="button"
              onClick={() => setTab(item.id)}
              className={`inline-flex items-center gap-1 px-2.5 py-1.5 rounded-xl border text-[11px] font-bold cursor-pointer ${
                tab === item.id
                  ? 'bg-cyan-500/25 border-amber-300/75 text-white'
                  : 'bg-slate-900 border-white/10 text-slate-300'
              }`}
            >
              <item.Icon className="w-3.5 h-3.5" />
              <span>{item.label}</span>
            </button>
          ))}
        </div>

        <div className="flex-1 overflow-y-auto cosmic-scroll space-y-2 min-h-[180px]">
          {tab === 'media' && (
            <div className="grid grid-cols-3 gap-2">
              {stats.images.map((m) => (
                <img
                  key={m.id}
                  src={m.mediaDataUrl}
                  alt={m.mediaName || 'صورة'}
                  className="w-full h-24 object-cover rounded-xl border border-white/15"
                />
              ))}
              {stats.videos.map((m) => (
                <div
                  key={m.id}
                  className="h-24 rounded-xl border border-purple-400/35 bg-slate-900 flex flex-col items-center justify-center gap-1 text-purple-200 text-[10px] font-bold"
                >
                  <Video className="w-5 h-5" />
                  <span className="truncate max-w-[90%]">{m.mediaName || 'فيديو'}</span>
                </div>
              ))}
              {stats.images.length + stats.videos.length === 0 && (
                <p className="col-span-full text-center text-xs text-slate-400 py-8">
                  لا توجد صور أو فيديوهات مشتركة بعد
                </p>
              )}
            </div>
          )}

          {tab === 'audio' && (
            <>
              {stats.audios.map((m) => (
                <div
                  key={m.id}
                  className="rounded-xl bg-slate-900/80 border border-white/10 p-2.5 text-xs text-slate-200 space-y-1"
                >
                  <div className="flex items-center justify-between">
                    <span className="font-bold text-cyan-200">{m.senderName}</span>
                    <span className="text-[10px] text-slate-400">
                      {Math.round(m.audioDurationSec || 0)}ث
                    </span>
                  </div>
                  {m.audioTranscript && (
                    <p className="text-[11px] text-slate-300">{m.audioTranscript}</p>
                  )}
                </div>
              ))}
              {stats.audios.length === 0 && (
                <p className="text-center text-xs text-slate-400 py-8">لا توجد تسجيلات صوتية</p>
              )}
            </>
          )}

          {tab === 'links' && (
            <>
              {stats.links.map((lk, idx) => (
                <a
                  key={`${lk.msgId}_${idx}`}
                  href={lk.url}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="block rounded-xl bg-slate-900/80 border border-cyan-400/25 hover:border-cyan-300 p-2.5 text-xs text-cyan-200 truncate"
                >
                  <span dir="ltr" className="block truncate font-semibold">{lk.url}</span>
                  <span className="text-[10px] text-slate-400">{lk.senderName}</span>
                </a>
              ))}
              {stats.links.length === 0 && (
                <p className="text-center text-xs text-slate-400 py-8">لا توجد روابط مشتركة</p>
              )}
            </>
          )}

          {tab === 'pinned' && (
            <>
              {stats.pinned.map((m) => (
                <div
                  key={m.id}
                  className="rounded-xl bg-amber-500/10 border border-amber-400/35 p-2.5 text-xs text-white"
                >
                  <span className="text-[10px] font-bold text-amber-300 block mb-0.5">
                    {m.senderName}
                  </span>
                  <p className="leading-relaxed">{m.text || 'رسالة وسائط'}</p>
                </div>
              ))}
              {stats.pinned.length === 0 && (
                <p className="text-center text-xs text-slate-400 py-8">لا توجد رسائل مثبتة</p>
              )}
            </>
          )}

          {tab === 'starred' && (
            <>
              {starred.map((m) => (
                <div
                  key={m.id}
                  className="rounded-xl bg-purple-500/10 border border-purple-400/35 p-2.5 text-xs text-white"
                >
                  <span className="text-[10px] font-bold text-purple-300 block mb-0.5">
                    {m.senderName}
                  </span>
                  <p className="leading-relaxed">{m.text || 'رسالة وسائط'}</p>
                </div>
              ))}
              {starred.length === 0 && (
                <p className="text-center text-xs text-slate-400 py-8">لا توجد رسائل مميزة بنجمة</p>
              )}
            </>
          )}
        </div>
      </div>
    </div>
  );
};

interface ViewOnceViewerProps {
  message: DirectChatMessage | null;
  onClose: () => void;
}

export const ViewOnceMediaViewer: React.FC<ViewOnceViewerProps> = ({ message, onClose }) => {
  if (!message) return null;
  return (
    <div
      className="fixed inset-0 z-[150] flex items-center justify-center bg-black/92 backdrop-blur-md p-4 select-none"
      onClick={onClose}
    >
      <div
        className="w-full max-w-lg rounded-2xl border border-amber-400/50 bg-[#050814] p-4 space-y-3"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-center justify-between">
          <span className="inline-flex items-center gap-1.5 text-xs font-extrabold text-amber-300">
            <EyeOff className="w-4 h-4" />
            <span>مشاهدة لمرة واحدة — ستُقفل بعد الإغلاق</span>
          </span>
          <button
            type="button"
            onClick={onClose}
            className="p-1.5 rounded-lg bg-white/10 text-white cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>
        {message.messageType === 'image' && message.mediaDataUrl && (
          <img
            src={message.mediaDataUrl}
            alt="مشاهدة لمرة واحدة"
            className="w-full max-h-[65vh] object-contain rounded-xl"
          />
        )}
        {message.text && (
          <p className="text-xs sm:text-sm text-center text-slate-100">{message.text}</p>
        )}
        <button
          type="button"
          onClick={onClose}
          className="w-full py-2.5 rounded-xl bg-amber-500/25 border border-amber-300/60 text-amber-100 text-xs font-extrabold cursor-pointer"
        >
          إغلاق وإخفاء المحتوى
        </button>
      </div>
    </div>
  );
};

interface ChatQuickSettingsDrawerProps {
  open: boolean;
  settings: AppSettings;
  onUpdateSettings?: (patch: Partial<AppSettings>) => void;
  onClose: () => void;
}

export const ChatQuickSettingsDrawer: React.FC<ChatQuickSettingsDrawerProps> = ({
  open,
  settings,
  onUpdateSettings,
  onClose,
}) => {
  if (!open || !onUpdateSettings) return null;

  const toggles: Array<{
    key: keyof AppSettings;
    label: string;
    desc: string;
    val: boolean;
  }> = [
    {
      key: 'chatTypingIndicatorEnabled',
      label: 'مؤشر «يكتب الآن…» و«يسجّل صوتاً…»',
      desc: 'إظهار حالة الكتابة والتسجيل للطرف الآخر فورياً',
      val: settings.chatTypingIndicatorEnabled !== false,
    },
    {
      key: 'chatSwipeToReplyEnabled',
      label: 'السحب للرد السريع',
      desc: 'اسحب أي رسالة جانباً لاقتباسها والرد عليها فوراً',
      val: settings.chatSwipeToReplyEnabled !== false,
    },
    {
      key: 'chatAutoTranslateEnabled',
      label: 'الترجمة التلقائية للرسائل الواردة',
      desc: 'ترجمة الرسائل إلى لغة التطبيق المختارة تلقائياً',
      val: Boolean(settings.chatAutoTranslateEnabled),
    },
    {
      key: 'chatAutoTranscribeVoice',
      label: 'تفريغ الرسائل الصوتية إلى نص',
      desc: 'تحويل صوتك إلى نص تلقائياً أثناء التسجيل',
      val: settings.chatAutoTranscribeVoice !== false,
    },
    {
      key: 'chatHighlightMentions',
      label: 'تمييز الإشارات (@mention) والروابط',
      desc: 'إبراز أسماء الأعضاء والروابط داخل الفقاعات',
      val: settings.chatHighlightMentions !== false,
    },
    {
      key: 'chatCompactBubbles',
      label: 'وضع الفقاعات المدمجة',
      desc: 'عرض رسائل أكثر على الشاشة بتباعد أنحف',
      val: Boolean(settings.chatCompactBubbles),
    },
  ];

  return (
    <div
      className="fixed inset-0 z-[130] flex items-center justify-center bg-black/75 backdrop-blur-sm p-4"
      onClick={onClose}
    >
      <div
        className="w-full max-w-md rounded-2xl border border-cyan-400/45 bg-[#07102a] p-4 space-y-3 shadow-2xl max-h-[85vh] overflow-y-auto cosmic-scroll"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-center justify-between border-b border-white/10 pb-2.5">
          <h4 className="font-display font-extrabold text-sm text-white flex items-center gap-2">
            <Settings className="w-4 h-4 text-cyan-300" />
            <span>إعدادات المحادثات المتقدمة</span>
          </h4>
          <button
            type="button"
            onClick={onClose}
            className="p-1 rounded-lg hover:bg-white/10 text-slate-300 cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="space-y-2">
          {toggles.map((item) => (
            <label
              key={String(item.key)}
              className="flex items-center justify-between gap-3 p-2.5 rounded-xl bg-slate-900/75 border border-white/10 cursor-pointer"
            >
              <div className="min-w-0">
                <p className="text-xs font-bold text-white">{item.label}</p>
                <p className="text-[10.5px] text-slate-400">{item.desc}</p>
              </div>
              <input
                type="checkbox"
                checked={item.val}
                onChange={(e) => onUpdateSettings({ [item.key]: e.target.checked })}
                className="w-4 h-4 accent-cyan-400 shrink-0"
              />
            </label>
          ))}
        </div>

        <div className="space-y-1.5 pt-1">
          <p className="text-xs font-bold text-sky-200">السرعة الافتراضية للصوتيات</p>
          <div className="grid grid-cols-3 gap-1.5">
            {([1, 1.5, 2] as const).map((sp) => (
              <button
                key={sp}
                type="button"
                onClick={() => onUpdateSettings({ chatDefaultAudioSpeed: sp })}
                className={`py-1.5 rounded-xl border text-xs font-bold cursor-pointer ${
                  (settings.chatDefaultAudioSpeed || 1) === sp
                    ? 'bg-cyan-500/25 border-amber-300/75 text-white'
                    : 'bg-slate-900 border-white/10 text-slate-300'
                }`}
              >
                {sp}x
              </button>
            ))}
          </div>
        </div>

        <div className="space-y-1.5">
          <p className="text-xs font-bold text-sky-200">تفاعل النقر المزدوج</p>
          <div className="flex flex-wrap gap-1.5">
            {QUICK_CHAT_REACTIONS.slice(0, 6).map((emoji) => (
              <button
                key={emoji}
                type="button"
                onClick={() => onUpdateSettings({ chatDoubleTapReaction: emoji })}
                className={`px-2.5 py-1 rounded-xl border text-sm cursor-pointer ${
                  (settings.chatDoubleTapReaction || '❤️') === emoji
                    ? 'bg-amber-500/25 border-amber-300'
                    : 'bg-slate-900 border-white/10'
                }`}
              >
                {emoji}
              </button>
            ))}
          </div>
        </div>

        <div className="space-y-1.5">
          <p className="text-xs font-bold text-sky-200">الاختفاء التلقائي الافتراضي للرسائل</p>
          <div className="grid grid-cols-4 gap-1.5">
            {(
              [
                { v: 0, l: 'معطّل' },
                { v: 1, l: '1س' },
                { v: 24, l: '24س' },
                { v: 168, l: '7 أيام' },
              ] as const
            ).map((opt) => (
              <button
                key={opt.v}
                type="button"
                onClick={() => onUpdateSettings({ chatDefaultDisappearHours: opt.v })}
                className={`py-1.5 rounded-xl border text-xs font-bold cursor-pointer ${
                  (settings.chatDefaultDisappearHours ?? 0) === opt.v
                    ? 'bg-purple-500/25 border-purple-300 text-white'
                    : 'bg-slate-900 border-white/10 text-slate-300'
                }`}
              >
                {opt.l}
              </button>
            ))}
          </div>
        </div>
      </div>
    </div>
  );
};
