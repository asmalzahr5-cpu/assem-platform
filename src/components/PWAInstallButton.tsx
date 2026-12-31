import React, { useState } from 'react';
import {
  Check,
  CheckCircle2,
  Copy,
  Download,
  ExternalLink,
  MoreVertical,
  Share2,
  Smartphone,
  X,
} from 'lucide-react';
import { usePWAInstall } from '../hooks/usePWAInstall';

interface PWAInstallButtonProps {
  compact?: boolean;
  className?: string;
  alwaysShowInBrowser?: boolean;
  showInstalledBadge?: boolean;
  label?: string;
}

export const PWAInstallButton: React.FC<PWAInstallButtonProps> = ({
  compact = false,
  className = '',
  alwaysShowInBrowser = false,
  showInstalledBadge = false,
  label,
}) => {
  const {
    isInstallable,
    isInstalled,
    isIOS,
    isAndroid,
    isInAppBrowser,
    browserName,
    install,
  } = usePWAInstall();
  const [showGuide, setShowGuide] = useState(false);
  const [copied, setCopied] = useState(false);

  const handleCopyLink = async () => {
    const url = typeof window !== 'undefined' ? window.location.origin : '';
    try {
      await navigator.clipboard.writeText(url);
      setCopied(true);
      window.setTimeout(() => setCopied(false), 2200);
    } catch {
      // Fallback via hidden input
      const input = document.createElement('input');
      input.value = url;
      document.body.appendChild(input);
      input.select();
      try {
        document.execCommand('copy');
        setCopied(true);
        window.setTimeout(() => setCopied(false), 2200);
      } catch {
        // ignore
      }
      document.body.removeChild(input);
    }
  };

  if (isInstalled) {
    if (!showInstalledBadge) return null;
    return (
      <span
        className={`inline-flex items-center justify-center gap-1.5 rounded-xl border border-emerald-400/40 bg-emerald-500/15 text-emerald-200 font-bold ${
          compact ? 'px-2.5 py-1.5 text-[11px]' : 'px-3.5 py-2 text-xs'
        } ${className}`}
        title="التطبيق مثبّت بالفعل على جهازك"
      >
        <CheckCircle2 className={compact ? 'w-3.5 h-3.5' : 'w-4 h-4'} />
        <span>مثبّت ✓</span>
      </span>
    );
  }

  const handleClick = async () => {
    if (isInstallable) {
      const ok = await install();
      if (!ok) {
        // Keep silent if user dismissed
      }
      return;
    }
    setShowGuide(true);
  };

  const shouldRender = isInstallable || isIOS || alwaysShowInBrowser;
  if (!shouldRender) return null;

  const buttonText =
    label ?? (compact ? 'تثبيت' : isInstallable ? 'تثبيت التطبيق' : 'تثبيت التطبيق');

  const isAmberStyle = !isInstallable && isIOS;

  return (
    <>
      <button
        type="button"
        onClick={() => void handleClick()}
        className={`inline-flex items-center justify-center gap-1.5 rounded-xl border font-bold transition active:scale-95 cursor-pointer ${
          isAmberStyle
            ? 'border-amber-400/55 bg-amber-500/20 hover:bg-amber-500/35 text-amber-100 shadow-[0_0_16px_rgba(251,191,36,0.18)]'
            : 'border-cyan-400/60 bg-gradient-to-l from-cyan-500/30 to-blue-500/25 hover:from-cyan-500/45 hover:to-blue-500/40 text-cyan-50 shadow-[0_0_16px_rgba(34,211,238,0.22)]'
        } ${
          compact ? 'px-2.5 py-1.5 text-[11px]' : 'px-3.5 py-2 text-xs'
        } ${className}`}
        title="تثبيت منصة عاصم كتطبيق على الشاشة الرئيسية"
      >
        {isAmberStyle ? (
          <Smartphone className={compact ? 'w-3.5 h-3.5 shrink-0' : 'w-4 h-4 shrink-0'} />
        ) : (
          <Download className={compact ? 'w-3.5 h-3.5 shrink-0' : 'w-4 h-4 shrink-0'} />
        )}
        <span className="truncate">{buttonText}</span>
      </button>

      {showGuide && (
        <div
          className="fixed inset-0 z-[120] flex items-center justify-center bg-black/75 backdrop-blur-sm p-4"
          onClick={() => setShowGuide(false)}
        >
          <div
            className="w-full max-w-md rounded-2xl border border-cyan-400/45 bg-[#07102a] p-5 text-start shadow-2xl space-y-4"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-start justify-between gap-2">
              <div className="flex items-center gap-2.5">
                <div className="w-10 h-10 rounded-xl bg-cyan-500/20 border border-cyan-400/50 flex items-center justify-center shrink-0">
                  <Smartphone className="w-5 h-5 text-cyan-300" />
                </div>
                <div>
                  <h3 className="font-display font-extrabold text-sm sm:text-base text-white">
                    تثبيت منصة عاصم على الشاشة الرئيسية
                  </h3>
                  <p className="text-[11px] text-sky-200/80">
                    {isInAppBrowser
                      ? 'أنت تتصفح الرابط داخل تطبيق خارجي'
                      : isIOS
                      ? 'خطوات التثبيت لأجهزة iPhone / iPad'
                      : isAndroid
                      ? 'خطوات التثبيت لهواتف Android'
                      : 'خطوات التثبيت على الكمبيوتر والمتصفح'}
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setShowGuide(false)}
                className="p-1.5 rounded-lg hover:bg-white/10 text-slate-300 cursor-pointer"
                aria-label="إغلاق"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            {isInAppBrowser ? (
              <ol className="text-xs leading-7 text-slate-200 space-y-2 list-decimal list-inside bg-slate-900/75 rounded-xl p-3.5 border border-amber-400/30">
                <li>
                  اضغط على أيقونة القائمة{' '}
                  <strong className="text-amber-300 inline-flex items-center gap-0.5">
                    <MoreVertical className="w-3.5 h-3.5" /> أو <ExternalLink className="w-3.5 h-3.5" />
                  </strong>{' '}
                  في زاوية الشاشة.
                </li>
                <li>
                  اختر <strong className="text-cyan-300">«فتح في المتصفح»</strong> (Chrome أو Safari).
                </li>
                <li>
                  بعد فتح الرابط في المتصفح اضغط <strong className="text-emerald-300">«تثبيت التطبيق»</strong> من الإعدادات ليُضاف إلى شاشتك الرئيسية.
                </li>
              </ol>
            ) : isIOS ? (
              <ol className="text-xs leading-7 text-slate-200 space-y-2 list-decimal list-inside bg-slate-900/75 rounded-xl p-3.5 border border-cyan-400/25">
                <li>
                  افتح الرابط في متصفح <strong className="text-cyan-300">Safari</strong> ثم اضغط زر{' '}
                  <strong className="text-cyan-300 inline-flex items-center gap-1">
                    المشاركة <Share2 className="w-3.5 h-3.5" />
                  </strong>.
                </li>
                <li>
                  مرّر للأسفل واختر <strong className="text-amber-300">«إضافة إلى الشاشة الرئيسية»</strong>.
                </li>
                <li>
                  اضغط <strong className="text-emerald-300">«إضافة»</strong> ليظهر التطبيق بأيقونته الخاصة على الشاشة.
                </li>
              </ol>
            ) : isAndroid ? (
              <ol className="text-xs leading-7 text-slate-200 space-y-2 list-decimal list-inside bg-slate-900/75 rounded-xl p-3.5 border border-cyan-400/25">
                <li>
                  اضغط على زر القائمة{' '}
                  <strong className="text-cyan-300 inline-flex items-center gap-0.5">
                    <MoreVertical className="w-3.5 h-3.5" />
                  </strong>{' '}
                  في أعلى متصفح {browserName === 'samsung' ? 'Samsung Internet' : browserName === 'firefox' ? 'Firefox' : 'Chrome'}.
                </li>
                <li>
                  اختر <strong className="text-amber-300">«تثبيت التطبيق»</strong> أو <strong className="text-amber-300">«الإضافة إلى الشاشة الرئيسية»</strong>.
                </li>
                <li>
                  أكد الاختيار بالضغط على <strong className="text-emerald-300">«تثبيت»</strong> ليعمل كتطبيق مستقل وسريع.
                </li>
              </ol>
            ) : (
              <ol className="text-xs leading-7 text-slate-200 space-y-2 list-decimal list-inside bg-slate-900/75 rounded-xl p-3.5 border border-cyan-400/25">
                <li>
                  اضغط على أيقونة التثبيت <strong className="text-cyan-300">⊕ / 💻</strong> في شريط العنوان أعلى المتصفح.
                </li>
                <li>
                  أو افتح قائمة المتصفح واختر <strong className="text-amber-300">«تثبيت منصة عاصم»</strong> / <strong className="text-amber-300">«Add to Dock»</strong>.
                </li>
                <li>
                  سيظهر التطبيق كبرنامج مستقل على سطح المكتب أو شاشة هاتفك.
                </li>
              </ol>
            )}

            <div className="flex items-center gap-2 pt-1">
              <button
                type="button"
                onClick={() => void handleCopyLink()}
                className="flex-1 inline-flex items-center justify-center gap-1.5 py-2.5 px-3 rounded-xl bg-slate-900 border border-white/20 hover:border-cyan-400/60 text-slate-100 text-xs font-bold cursor-pointer transition"
              >
                {copied ? (
                  <>
                    <Check className="w-3.5 h-3.5 text-emerald-300" />
                    <span className="text-emerald-200">تم نسخ الرابط ✓</span>
                  </>
                ) : (
                  <>
                    <Copy className="w-3.5 h-3.5 text-cyan-300" />
                    <span>نسخ الرابط</span>
                  </>
                )}
              </button>
              <button
                type="button"
                onClick={() => setShowGuide(false)}
                className="flex-1 py-2.5 px-3 rounded-xl bg-cyan-500/25 border border-cyan-400/55 text-cyan-100 text-xs font-bold hover:bg-cyan-500/40 cursor-pointer transition"
              >
                حسناً، فهمت
              </button>
            </div>
          </div>
        </div>
      )}
    </>
  );
};
