import React, { useState } from 'react';
import { Download, Share2, X, Smartphone } from 'lucide-react';
import { usePWAInstall } from '../hooks/usePWAInstall';

interface PWAInstallButtonProps {
  compact?: boolean;
  className?: string;
}

export const PWAInstallButton: React.FC<PWAInstallButtonProps> = ({
  compact = false,
  className = '',
}) => {
  const { isInstallable, isInstalled, isIOS, install } = usePWAInstall();
  const [showIOSGuide, setShowIOSGuide] = useState(false);

  if (isInstalled) {
    return null;
  }

  if (isInstallable) {
    return (
      <button
        type="button"
        onClick={() => void install()}
        className={`inline-flex items-center justify-center gap-1.5 rounded-xl border border-cyan-400/60 bg-cyan-500/20 hover:bg-cyan-500/35 text-cyan-100 font-bold shadow-[0_0_16px_rgba(34,211,238,0.22)] transition cursor-pointer ${
          compact ? 'px-2.5 py-1.5 text-[11px]' : 'px-3.5 py-2 text-xs'
        } ${className}`}
        title="تثبيت منصة عاصم كتطبيق على جهازك"
      >
        <Download className={compact ? 'w-3.5 h-3.5' : 'w-4 h-4'} />
        <span>{compact ? 'تثبيت' : 'تثبيت التطبيق'}</span>
      </button>
    );
  }

  if (isIOS) {
    return (
      <>
        <button
          type="button"
          onClick={() => setShowIOSGuide(true)}
          className={`inline-flex items-center justify-center gap-1.5 rounded-xl border border-amber-400/50 bg-amber-500/15 hover:bg-amber-500/30 text-amber-100 font-bold transition cursor-pointer ${
            compact ? 'px-2.5 py-1.5 text-[11px]' : 'px-3.5 py-2 text-xs'
          } ${className}`}
          title="تثبيت منصة عاصم على آيفون أو آيباد"
        >
          <Smartphone className={compact ? 'w-3.5 h-3.5' : 'w-4 h-4'} />
          <span>{compact ? 'تثبيت' : 'تثبيت على iOS'}</span>
        </button>

        {showIOSGuide && (
          <div
            className="fixed inset-0 z-[100] flex items-center justify-center bg-black/70 backdrop-blur-sm p-4"
            onClick={() => setShowIOSGuide(false)}
          >
            <div
              className="w-full max-w-sm rounded-2xl border border-cyan-400/40 bg-[#07102a] p-5 text-right shadow-2xl space-y-3"
              dir="rtl"
              onClick={(e) => e.stopPropagation()}
            >
              <div className="flex items-center justify-between">
                <h3 className="font-display font-extrabold text-base text-amber-200">
                  تثبيت منصة عاصم على iPhone / iPad
                </h3>
                <button
                  type="button"
                  onClick={() => setShowIOSGuide(false)}
                  className="p-1 rounded-lg hover:bg-white/10 text-slate-300 cursor-pointer"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>
              <ol className="text-xs leading-7 text-slate-200 space-y-1.5 list-decimal list-inside">
                <li>
                  اضغط على زر <strong className="text-cyan-300 inline-flex items-center gap-1">المشاركة <Share2 className="w-3.5 h-3.5" /></strong> في شريط متصفح Safari.
                </li>
                <li>
                  مرر للأسفل ثم اختر <strong className="text-amber-300">«إضافة إلى الشاشة الرئيسية»</strong>.
                </li>
                <li>
                  اضغط <strong className="text-emerald-300">«إضافة»</strong> ليظهر التطبيق بأيقونته الخاصة ويعمل بدون إنترنت.
                </li>
              </ol>
              <button
                type="button"
                onClick={() => setShowIOSGuide(false)}
                className="w-full py-2 rounded-xl bg-cyan-500/25 border border-cyan-400/50 text-cyan-100 text-xs font-bold hover:bg-cyan-500/40 cursor-pointer"
              >
                حسناً، فهمت
              </button>
            </div>
          </div>
        )}
      </>
    );
  }

  return null;
};
