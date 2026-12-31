import React, { useState } from 'react';
import {
  CheckCircle2,
  Circle,
  Clock,
  Folder,
  Lock,
  MessageSquare,
  Plus,
  Send,
  Sparkles,
  Trash2,
  Unlock,
  X,
} from 'lucide-react';
import {
  CHAT_CUSTOM_FOLDERS,
  type ChatCustomFolderId,
  type ChatTaskItem,
  type ChatThreadReply,
  type QuickReplyTemplate,
} from '../../utils/superSuiteStore';

interface LockedChatsPinModalProps {
  open: boolean;
  expectedPin: string;
  onUnlock: () => void;
  onClose: () => void;
}

export const LockedChatsPinModal: React.FC<LockedChatsPinModalProps> = ({
  open,
  expectedPin,
  onUnlock,
  onClose,
}) => {
  const [pin, setPin] = useState('');
  const [err, setErr] = useState('');

  if (!open) return null;

  const submit = (e: React.FormEvent) => {
    e.preventDefault();
    if (pin === (expectedPin || '1234')) {
      setErr('');
      setPin('');
      onUnlock();
      onClose();
    } else {
      setErr('الرمز غير صحيح — حاول مرة أخرى (الافتراضي: 1234)');
    }
  };

  return (
    <div className="fixed inset-0 z-[165] bg-black/80 backdrop-blur-sm flex items-center justify-center p-4" onClick={onClose}>
      <form
        dir="rtl"
        onSubmit={submit}
        onClick={(e) => e.stopPropagation()}
        className="w-full max-w-xs rounded-2xl border border-amber-400/50 bg-[#07102a] p-4 space-y-3 shadow-2xl"
      >
        <div className="flex items-center justify-between">
          <h4 className="font-display font-extrabold text-sm text-white flex items-center gap-2">
            <Lock className="w-4 h-4 text-amber-300" />
            <span>فتح مجلد المحادثات المقفلة</span>
          </h4>
          <button type="button" onClick={onClose} className="text-slate-400 hover:text-white cursor-pointer">
            <X className="w-4 h-4" />
          </button>
        </div>
        <input
          type="password"
          inputMode="numeric"
          autoFocus
          value={pin}
          onChange={(e) => {
            setPin(e.target.value);
            setErr('');
          }}
          placeholder="أدخل رمز القفل السري"
          className="w-full rounded-xl bg-slate-900 border border-white/15 px-3 py-2.5 text-center text-sm tracking-widest text-white outline-none focus:border-amber-400"
        />
        {err && <p className="text-[11px] font-bold text-rose-300 text-center">{err}</p>}
        <div className="flex gap-2">
          <button type="button" onClick={onClose} className="flex-1 py-2 rounded-xl bg-slate-900 border border-white/15 text-xs font-bold text-slate-300 cursor-pointer">
            إلغاء
          </button>
          <button type="submit" className="flex-1 py-2 rounded-xl bg-amber-400 text-slate-950 text-xs font-extrabold cursor-pointer">
            فتح المجلد
          </button>
        </div>
      </form>
    </div>
  );
};

interface QuickTemplatesModalProps {
  open: boolean;
  templates: QuickReplyTemplate[];
  onClose: () => void;
  onInsert: (text: string) => void;
  onSaveTemplates: (items: QuickReplyTemplate[]) => void;
}

export const QuickTemplatesModal: React.FC<QuickTemplatesModalProps> = ({
  open,
  templates,
  onClose,
  onInsert,
  onSaveTemplates,
}) => {
  const [cmd, setCmd] = useState('');
  const [text, setText] = useState('');

  if (!open) return null;

  const handleAdd = (e: React.FormEvent) => {
    e.preventDefault();
    const cleanCmd = cmd.trim().replace(/^\/+/, '').replace(/\s+/g, '');
    const cleanText = text.trim();
    if (!cleanCmd || !cleanText) return;
    const next: QuickReplyTemplate[] = [
      { id: `tpl_${Date.now()}`, command: cleanCmd, text: cleanText },
      ...templates.filter((t) => t.command !== cleanCmd),
    ];
    onSaveTemplates(next);
    setCmd('');
    setText('');
  };

  return (
    <div className="fixed inset-0 z-[165] bg-black/80 backdrop-blur-sm flex items-center justify-center p-4" onClick={onClose}>
      <div
        dir="rtl"
        onClick={(e) => e.stopPropagation()}
        className="w-full max-w-md max-h-[85vh] overflow-y-auto cosmic-scroll rounded-2xl border border-cyan-400/50 bg-[#07102a] p-4 space-y-3 shadow-2xl"
      >
        <div className="flex items-center justify-between border-b border-white/10 pb-2.5">
          <h4 className="font-display font-extrabold text-sm text-white flex items-center gap-2">
            <Sparkles className="w-4 h-4 text-cyan-300" />
            <span>الردود السريعة الجاهزة (/)</span>
          </h4>
          <button type="button" onClick={onClose} className="text-slate-400 hover:text-white cursor-pointer">
            <X className="w-4 h-4" />
          </button>
        </div>

        <form onSubmit={handleAdd} className="rounded-xl bg-slate-900/80 border border-white/10 p-3 space-y-2">
          <input
            value={cmd}
            onChange={(e) => setCmd(e.target.value)}
            placeholder="الاختصار بدون شرطة (مثال: عنوان)"
            className="w-full rounded-lg bg-slate-950 border border-white/15 px-3 py-1.5 text-xs text-white outline-none focus:border-cyan-400"
          />
          <textarea
            value={text}
            onChange={(e) => setText(e.target.value)}
            rows={2}
            placeholder="النص الذي سيُدرج فوراً..."
            className="w-full rounded-lg bg-slate-950 border border-white/15 px-3 py-1.5 text-xs text-white outline-none focus:border-cyan-400 resize-none"
          />
          <button
            type="submit"
            className="w-full py-1.5 rounded-lg bg-cyan-500 text-slate-950 text-xs font-extrabold flex items-center justify-center gap-1 cursor-pointer"
          >
            <Plus className="w-3.5 h-3.5" />
            <span>حفظ الاختصار</span>
          </button>
        </form>

        <div className="space-y-2">
          {templates.map((tpl) => (
            <div key={tpl.id} className="rounded-xl bg-slate-900 border border-white/10 p-2.5 flex items-start justify-between gap-2">
              <button
                type="button"
                onClick={() => {
                  onInsert(tpl.text);
                  onClose();
                }}
                className="flex-1 text-right cursor-pointer"
              >
                <span className="text-[11px] font-extrabold text-cyan-300 block">/{tpl.command}</span>
                <span className="text-xs text-slate-200 leading-relaxed">{tpl.text}</span>
              </button>
              <button
                type="button"
                onClick={() => onSaveTemplates(templates.filter((t) => t.id !== tpl.id))}
                className="p-1.5 rounded-lg hover:bg-rose-500/20 text-rose-300 cursor-pointer shrink-0"
                title="حذف"
              >
                <Trash2 className="w-3.5 h-3.5" />
              </button>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
};

interface ChatTasksModalProps {
  open: boolean;
  tasks: ChatTaskItem[];
  onClose: () => void;
  onSaveTasks: (items: ChatTaskItem[]) => void;
}

export const ChatTasksModal: React.FC<ChatTasksModalProps> = ({
  open,
  tasks,
  onClose,
  onSaveTasks,
}) => {
  const [text, setText] = useState('');
  const [due, setDue] = useState('');

  if (!open) return null;

  const handleAdd = (e: React.FormEvent) => {
    e.preventDefault();
    if (!text.trim()) return;
    const item: ChatTaskItem = {
      id: `tsk_${Date.now()}`,
      text: text.trim(),
      dueAtMs: due ? new Date(due).getTime() : undefined,
      done: false,
      createdAtMs: Date.now(),
    };
    onSaveTasks([item, ...tasks]);
    setText('');
    setDue('');
  };

  return (
    <div className="fixed inset-0 z-[165] bg-black/80 backdrop-blur-sm flex items-center justify-center p-4" onClick={onClose}>
      <div
        dir="rtl"
        onClick={(e) => e.stopPropagation()}
        className="w-full max-w-md max-h-[85vh] overflow-y-auto cosmic-scroll rounded-2xl border border-emerald-400/50 bg-[#07102a] p-4 space-y-3 shadow-2xl"
      >
        <div className="flex items-center justify-between border-b border-white/10 pb-2.5">
          <h4 className="font-display font-extrabold text-sm text-white flex items-center gap-2">
            <CheckCircle2 className="w-4 h-4 text-emerald-300" />
            <span>المهام والتذكيرات من المحادثات ({tasks.length})</span>
          </h4>
          <button type="button" onClick={onClose} className="text-slate-400 hover:text-white cursor-pointer">
            <X className="w-4 h-4" />
          </button>
        </div>

        <form onSubmit={handleAdd} className="space-y-2 rounded-xl bg-slate-900/80 border border-white/10 p-3">
          <input
            value={text}
            onChange={(e) => setText(e.target.value)}
            placeholder="أضف مهمة أو تذكيراً..."
            className="w-full rounded-lg bg-slate-950 border border-white/15 px-3 py-1.5 text-xs text-white outline-none focus:border-emerald-400"
          />
          <div className="flex gap-2">
            <input
              type="datetime-local"
              value={due}
              onChange={(e) => setDue(e.target.value)}
              className="flex-1 rounded-lg bg-slate-950 border border-white/15 px-2.5 py-1.5 text-[11px] text-white outline-none"
            />
            <button type="submit" className="px-3.5 py-1.5 rounded-lg bg-emerald-400 text-slate-950 text-xs font-extrabold cursor-pointer">
              إضافة
            </button>
          </div>
        </form>

        <div className="space-y-2">
          {tasks.length === 0 ? (
            <p className="text-xs text-slate-400 text-center py-4">لا توجد مهام محفوظة بعد — اضغط أيقونة المهمة بجانب أي رسالة.</p>
          ) : (
            tasks.map((t) => (
              <div key={t.id} className="rounded-xl bg-slate-900 border border-white/10 p-2.5 flex items-start gap-2">
                <button
                  type="button"
                  onClick={() => onSaveTasks(tasks.map((x) => (x.id === t.id ? { ...x, done: !x.done } : x)))}
                  className="mt-0.5 text-emerald-300 cursor-pointer shrink-0"
                >
                  {t.done ? <CheckCircle2 className="w-4 h-4" /> : <Circle className="w-4 h-4 text-slate-400" />}
                </button>
                <div className="flex-1 min-w-0">
                  <p className={`text-xs leading-relaxed ${t.done ? 'line-through text-slate-400' : 'text-white'}`}>
                    {t.text}
                  </p>
                  <div className="flex flex-wrap items-center gap-2 mt-1 text-[10px] text-slate-400">
                    {t.peerName && <span>من: {t.peerName}</span>}
                    {t.dueAtMs && (
                      <span className="inline-flex items-center gap-0.5 text-amber-300">
                        <Clock className="w-2.5 h-2.5" />
                        {new Date(t.dueAtMs).toLocaleString('ar-EG', {
                          month: 'short',
                          day: 'numeric',
                          hour: '2-digit',
                          minute: '2-digit',
                        })}
                      </span>
                    )}
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => onSaveTasks(tasks.filter((x) => x.id !== t.id))}
                  className="text-rose-300 hover:bg-rose-500/15 p-1 rounded-lg cursor-pointer shrink-0"
                >
                  <Trash2 className="w-3.5 h-3.5" />
                </button>
              </div>
            ))
          )}
        </div>
      </div>
    </div>
  );
};

interface MessageThreadModalProps {
  open: boolean;
  parentText: string;
  parentSender: string;
  replies: ChatThreadReply[];
  onClose: () => void;
  onAddReply: (text: string) => void;
}

export const MessageThreadModal: React.FC<MessageThreadModalProps> = ({
  open,
  parentText,
  parentSender,
  replies,
  onClose,
  onAddReply,
}) => {
  const [draft, setDraft] = useState('');

  if (!open) return null;

  const submit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!draft.trim()) return;
    onAddReply(draft.trim());
    setDraft('');
  };

  return (
    <div className="fixed inset-0 z-[165] bg-black/80 backdrop-blur-sm flex items-center justify-center p-4" onClick={onClose}>
      <div
        dir="rtl"
        onClick={(e) => e.stopPropagation()}
        className="w-full max-w-md max-h-[82vh] flex flex-col rounded-2xl border border-purple-400/50 bg-[#07102a] shadow-2xl overflow-hidden"
      >
        <div className="flex items-center justify-between px-4 py-3 border-b border-white/10">
          <h4 className="font-display font-extrabold text-sm text-white flex items-center gap-2">
            <MessageSquare className="w-4 h-4 text-purple-300" />
            <span>سلسلة ردود منظمة ({replies.length})</span>
          </h4>
          <button type="button" onClick={onClose} className="text-slate-400 hover:text-white cursor-pointer">
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="px-4 py-2.5 bg-purple-950/35 border-b border-white/10">
          <p className="text-[10.5px] font-bold text-purple-200">{parentSender}</p>
          <p className="text-xs text-white line-clamp-3">{parentText}</p>
        </div>

        <div className="flex-1 overflow-y-auto cosmic-scroll p-3 space-y-2 min-h-[140px]">
          {replies.length === 0 ? (
            <p className="text-xs text-slate-400 text-center py-6">لا توجد ردود في هذه السلسلة بعد.</p>
          ) : (
            replies.map((r) => (
              <div key={r.id} className="rounded-xl bg-slate-900 border border-white/10 px-3 py-2">
                <div className="flex items-center justify-between text-[10px] text-cyan-300 font-bold mb-0.5">
                  <span>{r.senderName}</span>
                  <span className="text-slate-400">
                    {new Date(r.createdAtMs).toLocaleTimeString('ar-EG', { hour: '2-digit', minute: '2-digit' })}
                  </span>
                </div>
                <p className="text-xs text-white leading-relaxed">{r.text}</p>
              </div>
            ))
          )}
        </div>

        <form onSubmit={submit} className="p-3 border-t border-white/10 flex gap-2">
          <input
            value={draft}
            onChange={(e) => setDraft(e.target.value)}
            placeholder="أضف رداً داخل السلسلة..."
            className="flex-1 rounded-xl bg-slate-900 border border-white/15 px-3 py-2 text-xs text-white outline-none focus:border-purple-400"
          />
          <button type="submit" className="w-9 h-9 rounded-xl bg-purple-500 text-white flex items-center justify-center shrink-0 cursor-pointer">
            <Send className="w-4 h-4" />
          </button>
        </form>
      </div>
    </div>
  );
};

interface AssignChatFolderModalProps {
  open: boolean;
  peerName: string;
  currentFolder: ChatCustomFolderId;
  isLocked: boolean;
  onClose: () => void;
  onSelectFolder: (folder: ChatCustomFolderId) => void;
  onToggleLock: () => void;
}

export const AssignChatFolderModal: React.FC<AssignChatFolderModalProps> = ({
  open,
  peerName,
  currentFolder,
  isLocked,
  onClose,
  onSelectFolder,
  onToggleLock,
}) => {
  if (!open) return null;

  return (
    <div className="fixed inset-0 z-[165] bg-black/80 backdrop-blur-sm flex items-center justify-center p-4" onClick={onClose}>
      <div
        dir="rtl"
        onClick={(e) => e.stopPropagation()}
        className="w-full max-w-sm rounded-2xl border border-cyan-400/50 bg-[#07102a] p-4 space-y-3 shadow-2xl"
      >
        <div className="flex items-center justify-between border-b border-white/10 pb-2.5">
          <h4 className="font-display font-extrabold text-sm text-white flex items-center gap-2">
            <Folder className="w-4 h-4 text-cyan-300" />
            <span>تنظيم محادثة {peerName}</span>
          </h4>
          <button type="button" onClick={onClose} className="text-slate-400 hover:text-white cursor-pointer">
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="grid grid-cols-2 gap-1.5">
          {CHAT_CUSTOM_FOLDERS.filter((f) => f.id !== 'unread' && f.id !== 'locked').map((f) => (
            <button
              key={f.id}
              type="button"
              onClick={() => {
                onSelectFolder(f.id);
                onClose();
              }}
              className={`px-3 py-2 rounded-xl border text-xs font-bold flex items-center gap-1.5 cursor-pointer ${
                currentFolder === f.id
                  ? 'bg-cyan-500/25 border-cyan-300 text-white'
                  : 'bg-slate-900 border-white/10 text-slate-300 hover:border-white/25'
              }`}
            >
              <span>{f.emoji}</span>
              <span>{f.label}</span>
            </button>
          ))}
        </div>

        <button
          type="button"
          onClick={() => {
            onToggleLock();
            onClose();
          }}
          className={`w-full py-2.5 rounded-xl border text-xs font-extrabold flex items-center justify-center gap-2 cursor-pointer ${
            isLocked
              ? 'bg-emerald-500/20 border-emerald-400 text-emerald-100'
              : 'bg-amber-500/20 border-amber-400 text-amber-100'
          }`}
        >
          {isLocked ? <Unlock className="w-4 h-4" /> : <Lock className="w-4 h-4" />}
          <span>{isLocked ? 'إلغاء قفل هذه المحادثة' : 'نقل إلى المحادثات المقفلة برمز'}</span>
        </button>
      </div>
    </div>
  );
};
