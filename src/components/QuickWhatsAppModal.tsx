import React, { useMemo, useState } from 'react';
import { ExternalLink, MessageCircle, Phone, Send, X } from 'lucide-react';
import { buildWhatsAppSendUrl, normalizeWhatsAppPhone } from '../utils/platformPlusStore';

interface QuickWhatsAppModalProps {
  open: boolean;
  initialMessage?: string;
  initialPhone?: string;
  title?: string;
  onClose: () => void;
}

export const QuickWhatsAppModal: React.FC<QuickWhatsAppModalProps> = ({
  open,
  initialMessage = '',
  initialPhone = '',
  title = 'إرسال سريع إلى واتساب',
  onClose,
}) => {
  const [phone, setPhone] = useState(initialPhone);
  const [message, setMessage] = useState(initialMessage);

  React.useEffect(() => {
    if (open) {
      setMessage(initialMessage);
      if (initialPhone) setPhone(initialPhone);
    }
  }, [initialMessage, initialPhone, open]);

  const cleanDigits = useMemo(() => normalizeWhatsAppPhone(phone), [phone]);
  const waUrl = useMemo(() => buildWhatsAppSendUrl(phone, message), [phone, message]);

  if (!open) return null;

  return (
    <div
      dir="rtl"
      onClick={onClose}
      className="fixed inset-0 z-[320] bg-black/80 backdrop-blur-md flex items-center justify-center p-4"
    >
      <div
        onClick={(e) => e.stopPropagation()}
        className="w-full max-w-md rounded-3xl bg-slate-950 border-2 border-emerald-400/70 p-5 space-y-4 shadow-[0_0_40px_rgba(16,185,129,0.3)]"
      >
        <div className="flex items-center justify-between border-b border-white/10 pb-2.5">
          <div className="flex items-center gap-2 text-emerald-300 font-display font-black text-sm">
            <MessageCircle className="w-5 h-5" />
            <span>{title}</span>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="w-8 h-8 rounded-full bg-slate-900 border border-white/20 text-slate-300 flex items-center justify-center cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <label className="space-y-1.5 block">
          <span className="text-xs font-bold text-slate-200 flex items-center gap-1.5">
            <Phone className="w-3.5 h-3.5 text-emerald-400" />
            <span>رقم واتساب مع رمز الدولة (اختياري):</span>
          </span>
          <input
            type="tel"
            dir="ltr"
            value={phone}
            onChange={(e) => setPhone(e.target.value)}
            placeholder="+966501234567"
            className="w-full rounded-xl bg-slate-900 border border-white/15 focus:border-emerald-400 px-3.5 py-2.5 text-sm text-white outline-none text-left"
          />
          <span className="text-[10.5px] text-slate-400 block">
            {cleanDigits
              ? `سيفتح المحادثة مباشرة مع الرقم: +${cleanDigits}`
              : 'اترك الرقم فارغاً لاختيار جهة اتصال من داخل واتساب'}
          </span>
        </label>

        <label className="space-y-1.5 block">
          <span className="text-xs font-bold text-slate-200 flex items-center gap-1.5">
            <Send className="w-3.5 h-3.5 text-emerald-400" />
            <span>نص الرسالة / الاقتباس:</span>
          </span>
          <textarea
            rows={4}
            value={message}
            onChange={(e) => setMessage(e.target.value)}
            placeholder="اكتب الرسالة أو الاقتباس الجاهز للإرسال..."
            className="w-full rounded-xl bg-slate-900 border border-white/15 focus:border-emerald-400 px-3.5 py-2.5 text-xs text-white outline-none resize-none leading-relaxed"
          />
        </label>

        <p className="text-[10.5px] text-slate-400 leading-relaxed rounded-xl bg-emerald-950/35 border border-emerald-500/25 p-2.5">
          يتم الإرسال عبر رابط واتساب الرسمي المباشر. أما استقبال الرسائل التلقائي داخل التطبيق فلا يتوفر إلا عبر WhatsApp Business Cloud API الرسمي.
        </p>

        <div className="flex items-center gap-2 pt-1">
          <button
            type="button"
            onClick={onClose}
            className="px-4 py-2.5 rounded-xl bg-slate-900 border border-white/20 text-slate-300 text-xs font-bold cursor-pointer"
          >
            إلغاء
          </button>
          <a
            href={waUrl}
            target="_blank"
            rel="noopener noreferrer"
            onClick={onClose}
            className="flex-1 py-2.5 rounded-xl bg-gradient-to-r from-emerald-500 to-teal-400 text-slate-950 text-xs font-display font-black flex items-center justify-center gap-2 hover:brightness-110 shadow-md"
          >
            <ExternalLink className="w-4 h-4" />
            <span>فتح واتساب وإرسال الآن</span>
          </a>
        </div>
      </div>
    </div>
  );
};
