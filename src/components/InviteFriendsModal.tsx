import React, { useMemo, useRef, useState } from 'react';
import {
  Copy,
  MessageSquare,
  Phone,
  Plus,
  Search,
  Share2,
  Smartphone,
  Trash2,
  Upload,
  UserPlus,
  X,
} from 'lucide-react';

interface PhoneContactItem {
  id: string;
  name: string;
  phone: string;
}

interface InviteFriendsModalProps {
  isOpen: boolean;
  onClose: () => void;
  onToast: (msg: string) => void;
  userName?: string;
}

const SAVED_CONTACTS_KEY = 'assem_invite_phone_contacts_v1';

function loadSavedContacts(): PhoneContactItem[] {
  if (typeof localStorage === 'undefined') return [];
  try {
    const raw = localStorage.getItem(SAVED_CONTACTS_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

function saveContacts(list: PhoneContactItem[]): void {
  if (typeof localStorage === 'undefined') return;
  try {
    localStorage.setItem(SAVED_CONTACTS_KEY, JSON.stringify(list.slice(0, 500)));
  } catch {
    // Quota safe
  }
}

/** Parse standard .vcf (vCard) phone export files offline on any phone/desktop. */
function parseVcfContacts(vcfText: string): PhoneContactItem[] {
  const results: PhoneContactItem[] = [];
  const cards = vcfText.split(/BEGIN:VCARD/i);
  for (const card of cards) {
    if (!card.trim()) continue;
    const fnMatch = card.match(/^FN(?:;[^:]*)?:(.*)$/im);
    const nMatch = card.match(/^N(?:;[^:]*)?:(.*)$/im);
    const telMatches = Array.from(card.matchAll(/^TEL(?:;[^:]*)?:(.*)$/gim));
    const rawName = (
      fnMatch?.[1] ||
      (nMatch?.[1] ? nMatch[1].replace(/;/g, ' ') : '') ||
      'جهة اتصال'
    ).trim();
    for (const tm of telMatches) {
      const phone = (tm[1] || '').trim();
      if (!phone) continue;
      results.push({
        id: `vcf_${results.length}_${Date.now()}_${Math.random().toString(36).slice(2, 5)}`,
        name: rawName || phone,
        phone,
      });
    }
  }
  return results;
}

function buildSmsHref(phone: string, inviteText: string): string {
  const cleanPhone = phone.replace(/[^\d+]/g, '');
  const isIos =
    typeof navigator !== 'undefined' &&
    /iPad|iPhone|iPod/i.test(navigator.userAgent);
  const sep = isIos ? '&' : '?';
  return `sms:${cleanPhone}${sep}body=${encodeURIComponent(inviteText)}`;
}

export const InviteFriendsModal: React.FC<InviteFriendsModalProps> = ({
  isOpen,
  onClose,
  onToast,
  userName = 'صديقك',
}) => {
  const [contacts, setContacts] = useState<PhoneContactItem[]>(() =>
    loadSavedContacts()
  );
  const [search, setSearch] = useState('');
  const [manualName, setManualName] = useState('');
  const [manualPhone, setManualPhone] = useState('');
  const [loadingPicker, setLoadingPicker] = useState(false);
  const vcfInputRef = useRef<HTMLInputElement | null>(null);

  const appUrl =
    typeof window !== 'undefined'
      ? window.location.origin
      : 'https://assem-platform.app';

  const inviteText = `أهلاً! أدعوك للانضمام إليّ في منصة عاصم للقراءة والقصص والتواصل الفوري — بحث مباشر في المكتبات الرقمية الحقيقية ونشر أعمال الأعضاء. افتح الرابط الآن: ${appUrl} (بدعوة من ${userName})`;

  const supportsContactPicker =
    typeof navigator !== 'undefined' &&
    'contacts' in navigator &&
    typeof (navigator as unknown as { contacts?: { select?: unknown } }).contacts
      ?.select === 'function';

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    if (!q) return contacts;
    return contacts.filter(
      (c) =>
        c.name.toLowerCase().includes(q) ||
        c.phone.replace(/\s+/g, '').includes(q.replace(/\s+/g, ''))
    );
  }, [contacts, search]);

  if (!isOpen) return null;

  const mergeContacts = (incoming: PhoneContactItem[]) => {
    setContacts((prev) => {
      const seen = new Set(prev.map((c) => c.phone.replace(/[^\d+]/g, '')));
      const merged = [...prev];
      let added = 0;
      for (const item of incoming) {
        const key = item.phone.replace(/[^\d+]/g, '');
        if (!key || seen.has(key)) continue;
        seen.add(key);
        merged.unshift(item);
        added++;
      }
      saveContacts(merged);
      if (added > 0) onToast(`تم تحميل ${added} رقم هاتف بنجاح`);
      return merged;
    });
  };

  const handleLoadFromPhonePicker = async () => {
    if (!supportsContactPicker) {
      onToast(
        'متصفحك لا يدعم قراءة دليل الهاتف مباشرة — استخدم زر «استيراد ملف أرقام .vcf» أو أضف الرقم يدوياً'
      );
      return;
    }
    setLoadingPicker(true);
    try {
      const api = (
        navigator as unknown as {
          contacts: {
            select: (
              props: string[],
              opts?: { multiple?: boolean }
            ) => Promise<Array<{ name?: string[]; tel?: string[] }>>;
          };
        }
      ).contacts;
      const picked = await api.select(['name', 'tel'], { multiple: true });
      const mapped: PhoneContactItem[] = [];
      for (const entry of picked || []) {
        const displayName = entry.name?.[0] || 'صديق';
        for (const tel of entry.tel || []) {
          if (!tel.trim()) continue;
          mapped.push({
            id: `pick_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
            name: displayName,
            phone: tel.trim(),
          });
        }
      }
      if (mapped.length > 0) {
        mergeContacts(mapped);
      }
    } catch {
      onToast('تم إلغاء اختيار الأرقام أو لم يُمنح الإذن');
    } finally {
      setLoadingPicker(false);
    }
  };

  const handleImportVcf = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    try {
      const text = await file.text();
      const parsed = parseVcfContacts(text);
      if (parsed.length === 0) {
        onToast('لم يُعثر على أرقام داخل الملف المحدد');
        return;
      }
      mergeContacts(parsed);
    } catch {
      onToast('تعذر قراءة ملف جهات الاتصال');
    }
  };

  const handleAddManual = (e: React.FormEvent) => {
    e.preventDefault();
    const phone = manualPhone.trim();
    if (!phone) {
      onToast('يرجى كتابة رقم الهاتف أولاً');
      return;
    }
    mergeContacts([
      {
        id: `man_${Date.now()}`,
        name: manualName.trim() || phone,
        phone,
      },
    ]);
    setManualName('');
    setManualPhone('');
  };

  const handleDeleteContact = (id: string) => {
    setContacts((prev) => {
      const next = prev.filter((c) => c.id !== id);
      saveContacts(next);
      return next;
    });
  };

  const handleCopyInvite = async () => {
    try {
      await navigator.clipboard.writeText(inviteText);
      onToast('تم نسخ رسالة الدعوة بنجاح');
    } catch {
      onToast('تعذر النسخ التلقائي');
    }
  };

  const handleNativeShare = async () => {
    if (navigator.share) {
      try {
        await navigator.share({ title: 'دعوة لمنصة عاصم', text: inviteText, url: appUrl });
      } catch {
        // User dismissed share sheet
      }
    } else {
      void handleCopyInvite();
    }
  };

  return (
    <div
      dir="rtl"
      onClick={onClose}
      className="fixed inset-0 z-[120] bg-black/80 backdrop-blur-md flex items-center justify-center p-3 sm:p-5"
    >
      <input
        ref={vcfInputRef}
        type="file"
        accept=".vcf,text/vcard"
        onChange={(e) => void handleImportVcf(e)}
        className="hidden"
      />
      <div
        onClick={(e) => e.stopPropagation()}
        className="w-full max-w-xl max-h-[90vh] flex flex-col rounded-3xl cosmic-panel cosmic-panel-cyan overflow-hidden shadow-2xl"
      >
        {/* Header */}
        <div className="flex items-center justify-between gap-3 px-4 sm:px-5 py-4 border-b border-cyan-400/25 bg-slate-950/70">
          <div className="flex items-center gap-2.5">
            <div className="w-10 h-10 rounded-2xl bg-emerald-500/20 border border-emerald-400/50 flex items-center justify-center">
              <UserPlus className="w-5 h-5 text-emerald-300" />
            </div>
            <div>
              <h3 className="font-display font-extrabold text-sm sm:text-base text-white">
                دعوة صديق عبر أرقام الهاتف والرسائل النصية
              </h3>
              <p className="text-[11px] text-cyan-200/80">
                اضغط على أي رقم ليفتح تطبيق الرسائل النصية مباشرة برسالة الدعوة الجاهزة
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="إغلاق"
            className="w-9 h-9 rounded-full bg-slate-900 hover:bg-rose-600/80 border border-white/20 text-white flex items-center justify-center cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Actions: Phone Contact Picker + VCF Import + Quick Share */}
        <div className="p-4 space-y-3 border-b border-white/10 bg-slate-950/40">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
            <button
              type="button"
              onClick={() => void handleLoadFromPhonePicker()}
              disabled={loadingPicker}
              className="flex items-center justify-center gap-2 py-2.5 px-3 rounded-xl bg-gradient-to-l from-emerald-500 to-teal-500 hover:brightness-110 text-slate-950 font-extrabold text-xs cursor-pointer disabled:opacity-60"
            >
              <Smartphone className="w-4 h-4" />
              <span>
                {loadingPicker
                  ? 'جاري قراءة الأرقام...'
                  : 'جلب جميع الأرقام من الهاتف'}
              </span>
            </button>

            <button
              type="button"
              onClick={() => vcfInputRef.current?.click()}
              className="flex items-center justify-center gap-2 py-2.5 px-3 rounded-xl bg-cyan-500/20 hover:bg-cyan-500/35 border border-cyan-400/50 text-cyan-100 font-bold text-xs cursor-pointer"
            >
              <Upload className="w-4 h-4" />
              <span>استيراد ملف جهات اتصال (.vcf)</span>
            </button>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={() => void handleCopyInvite()}
              className="flex-1 min-w-[130px] flex items-center justify-center gap-1.5 py-2 px-3 rounded-xl bg-slate-900 hover:bg-slate-800 border border-white/15 text-xs font-bold text-white cursor-pointer"
            >
              <Copy className="w-3.5 h-3.5 text-amber-300" />
              <span>نسخ رسالة الدعوة</span>
            </button>
            <button
              type="button"
              onClick={() => void handleNativeShare()}
              className="flex-1 min-w-[130px] flex items-center justify-center gap-1.5 py-2 px-3 rounded-xl bg-purple-500/20 hover:bg-purple-500/35 border border-purple-400/45 text-xs font-bold text-purple-100 cursor-pointer"
            >
              <Share2 className="w-3.5 h-3.5" />
              <span>مشاركة سريعة</span>
            </button>
          </div>

          {/* Add Phone Manually */}
          <form onSubmit={handleAddManual} className="flex flex-wrap gap-2">
            <input
              type="text"
              value={manualName}
              onChange={(e) => setManualName(e.target.value)}
              placeholder="اسم الصديق (اختياري)"
              className="flex-1 min-w-[120px] px-3 py-2 rounded-xl bg-slate-950/85 border border-white/15 text-xs text-white placeholder:text-slate-400 outline-none focus:border-cyan-400"
            />
            <input
              type="tel"
              dir="ltr"
              value={manualPhone}
              onChange={(e) => setManualPhone(e.target.value)}
              placeholder="+9665XXXXXXXX"
              className="flex-1 min-w-[140px] px-3 py-2 rounded-xl bg-slate-950/85 border border-white/15 text-xs text-white placeholder:text-slate-400 outline-none focus:border-cyan-400"
            />
            <button
              type="submit"
              className="px-3.5 py-2 rounded-xl bg-amber-500/25 hover:bg-amber-500/40 border border-amber-400/50 text-amber-100 text-xs font-bold flex items-center gap-1 cursor-pointer"
            >
              <Plus className="w-4 h-4" />
              <span>إضافة</span>
            </button>
          </form>
        </div>

        {/* Search */}
        {contacts.length > 0 && (
          <div className="px-4 pt-3">
            <div className="flex items-center gap-2 px-3 py-2 rounded-xl bg-slate-950/80 border border-white/15">
              <Search className="w-4 h-4 text-cyan-300 shrink-0" />
              <input
                type="text"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="ابحث بالاسم أو الرقم..."
                className="flex-1 bg-transparent text-xs text-white placeholder:text-slate-400 outline-none"
              />
              <span className="text-[11px] font-bold text-cyan-300 tabular-nums">
                {filtered.length}
              </span>
            </div>
          </div>
        )}

        {/* Contacts List */}
        <div className="flex-1 overflow-y-auto cosmic-scroll p-4 space-y-2">
          {filtered.length === 0 ? (
            <div className="text-center py-8 space-y-2">
              <Phone className="w-9 h-9 text-cyan-400/60 mx-auto" />
              <p className="text-xs sm:text-sm font-bold text-slate-200">
                اضغط «جلب جميع الأرقام من الهاتف» أو أضف أي رقم أعلاه
              </p>
              <p className="text-[11px] text-slate-400 max-w-sm mx-auto leading-relaxed">
                بمجرد ظهور الأرقام، اضغط على أي رقم لفتح الرسائل النصية (SMS) تلقائياً برسالة دعوة جاهزة للإرسال.
              </p>
            </div>
          ) : (
            filtered.map((item) => (
              <div
                key={item.id}
                className="flex items-center justify-between gap-2 p-2.5 rounded-2xl bg-slate-950/75 border border-cyan-400/20 hover:border-emerald-400/60 transition-colors"
              >
                <a
                  href={buildSmsHref(item.phone, inviteText)}
                  onClick={() => onToast(`فتح الرسائل النصية لدعوة ${item.name}`)}
                  className="flex items-center gap-3 min-w-0 flex-1 text-right cursor-pointer"
                >
                  <div className="w-9 h-9 rounded-xl bg-emerald-500/20 border border-emerald-400/40 flex items-center justify-center shrink-0">
                    <MessageSquare className="w-4 h-4 text-emerald-300" />
                  </div>
                  <div className="min-w-0">
                    <p className="font-display font-bold text-xs sm:text-sm text-white truncate">
                      {item.name}
                    </p>
                    <p dir="ltr" className="text-[11px] text-cyan-300 truncate text-right">
                      {item.phone}
                    </p>
                  </div>
                </a>

                <div className="flex items-center gap-1.5 shrink-0">
                  <a
                    href={buildSmsHref(item.phone, inviteText)}
                    onClick={() => onToast(`فتح الرسائل النصية لدعوة ${item.name}`)}
                    className="px-3 py-1.5 rounded-xl bg-emerald-500/25 hover:bg-emerald-500/45 border border-emerald-400/50 text-emerald-100 text-[11px] font-bold flex items-center gap-1 cursor-pointer"
                  >
                    <MessageSquare className="w-3.5 h-3.5" />
                    <span>إرسال SMS</span>
                  </a>
                  <button
                    type="button"
                    onClick={() => handleDeleteContact(item.id)}
                    aria-label="حذف الرقم"
                    className="w-7 h-7 rounded-lg bg-slate-900 hover:bg-rose-500/30 text-slate-400 hover:text-rose-200 flex items-center justify-center cursor-pointer"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                  </button>
                </div>
              </div>
            ))
          )}
        </div>
      </div>
    </div>
  );
};
