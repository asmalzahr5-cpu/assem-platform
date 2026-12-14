import React from 'react';
import { createPortal } from 'react-dom';
import { ArrowRightLeft, Check, X } from 'lucide-react';
import type { SavedAccountProfile } from '../types';
import { UserAvatar } from './Artwork';

interface AccountSwitchModalProps {
  pendingAccount: SavedAccountProfile | null;
  switchingAccount: SavedAccountProfile | null;
  onConfirm: () => void;
  onCancel: () => void;
}

export const AccountSwitchModal: React.FC<AccountSwitchModalProps> = ({
  pendingAccount,
  switchingAccount,
  onConfirm,
  onCancel,
}) => {
  if (!pendingAccount && !switchingAccount) return null;

  const content = (
    <div dir="rtl">
      {/* 1. Compact Confirmation Dialog Before Switching Accounts */}
      {pendingAccount && !switchingAccount && (
        <div
          onClick={onCancel}
          className="fixed inset-0 z-[150] flex items-center justify-center bg-slate-950/70 backdrop-blur-sm p-4"
          role="dialog"
          aria-modal="true"
          aria-label="تأكيد تبديل الحساب"
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="w-full max-w-sm cosmic-panel cosmic-panel-cyan rounded-2xl p-4 sm:p-5 space-y-4 shadow-[0_24px_70px_rgba(0,0,0,0.9)]"
          >
            <div className="flex items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                <div className="w-8 h-8 rounded-xl bg-cyan-500/20 border border-cyan-400/50 flex items-center justify-center text-cyan-300">
                  <ArrowRightLeft className="w-4 h-4" />
                </div>
                <h3 className="font-display font-extrabold text-sm sm:text-base text-white">
                  تأكيد تبديل الحساب
                </h3>
              </div>
              <button
                type="button"
                onClick={onCancel}
                aria-label="إغلاق"
                className="w-7 h-7 rounded-lg bg-slate-900/90 hover:bg-rose-500/25 border border-white/15 text-slate-300 flex items-center justify-center cursor-pointer"
              >
                <X className="w-3.5 h-3.5" />
              </button>
            </div>

            <div className="rounded-xl bg-slate-950/75 border border-white/15 p-3 flex items-center gap-3">
              <UserAvatar
                size="md"
                withCrown={pendingAccount.showCrown !== false}
                photoUrl={pendingAccount.photoUrl}
              />
              <div className="min-w-0 flex-1">
                <p className="font-display font-bold text-sm text-white truncate">
                  {pendingAccount.displayName}
                </p>
                <p dir="ltr" className="text-[11px] text-sky-300/85 truncate text-right">
                  {pendingAccount.contactValue || pendingAccount.role || 'حساب محفوظ'}
                </p>
              </div>
            </div>

            <p className="text-xs sm:text-sm text-slate-200 leading-relaxed text-center">
              هل تريد التبديل إلى حساب{' '}
              <span className="font-bold text-amber-300">
                «{pendingAccount.displayName}»
              </span>
              ؟
            </p>

            <div className="flex items-center gap-2 pt-1">
              <button
                type="button"
                onClick={onConfirm}
                className="flex-1 btn-3d-cyan py-2.5 rounded-xl bg-gradient-to-r from-cyan-500 to-blue-600 hover:brightness-110 text-white font-display font-extrabold text-xs sm:text-sm flex items-center justify-center gap-1.5 cursor-pointer"
              >
                <Check className="w-4 h-4" />
                <span>نعم، تبديل</span>
              </button>
              <button
                type="button"
                onClick={onCancel}
                className="flex-1 py-2.5 rounded-xl bg-slate-900/90 hover:bg-slate-800 border border-white/20 text-slate-200 font-display font-bold text-xs sm:text-sm cursor-pointer"
              >
                إلغاء
              </button>
            </div>
          </div>
        </div>
      )}

      {/* 2. Translucent Centered Circular Spinning Overlay During Switch */}
      {switchingAccount && (
        <div
          className="fixed inset-0 z-[160] flex flex-col items-center justify-center bg-slate-950/30 backdrop-blur-[2px] pointer-events-auto"
          aria-live="polite"
          aria-label="جاري تبديل الحساب"
        >
          <div className="relative w-28 h-28 rounded-full bg-slate-950/45 backdrop-blur-md border border-cyan-300/35 shadow-[0_0_45px_rgba(34,211,238,0.35)] flex items-center justify-center">
            <div
              className="absolute inset-1.5 rounded-full border-[3.5px] border-transparent border-t-cyan-300 border-r-amber-300 animate-spin"
              style={{ animationDuration: '0.85s' }}
            />
            <div
              className="absolute inset-3.5 rounded-full border-2 border-transparent border-b-purple-400/80 border-l-sky-300/80 animate-spin"
              style={{ animationDuration: '1.35s', animationDirection: 'reverse' }}
            />
            <div className="relative z-10 opacity-90">
              <UserAvatar
                size="sm"
                withCrown={false}
                photoUrl={switchingAccount.photoUrl}
              />
            </div>
          </div>
          <p className="mt-3 px-4 py-1 rounded-full bg-slate-950/60 backdrop-blur-md border border-white/15 text-xs font-display font-bold text-cyan-100 shadow-lg">
            جاري التبديل إلى {switchingAccount.displayName}...
          </p>
        </div>
      )}
    </div>
  );

  if (typeof document === 'undefined') return content;
  return createPortal(content, document.body);
};
