import React from 'react';
import { AlertTriangle, RotateCcw } from 'lucide-react';

interface AppErrorBoundaryProps {
  children: React.ReactNode;
  compact?: boolean;
  fallbackTitle?: string;
}

interface AppErrorBoundaryState {
  hasError: boolean;
  errorMessage: string;
}

export class AppErrorBoundary extends React.Component<
  AppErrorBoundaryProps,
  AppErrorBoundaryState
> {
  constructor(props: AppErrorBoundaryProps) {
    super(props);
    this.state = { hasError: false, errorMessage: '' };
  }

  static getDerivedStateFromError(error: unknown): AppErrorBoundaryState {
    return {
      hasError: true,
      errorMessage: error instanceof Error ? error.message : String(error || 'خطأ غير متوقع'),
    };
  }

  componentDidCatch(error: unknown, info: React.ErrorInfo): void {
    console.error('UI ErrorBoundary caught error:', error, info.componentStack);
  }

  private handleReset = (): void => {
    this.setState({ hasError: false, errorMessage: '' });
  };

  render(): React.ReactNode {
    if (!this.state.hasError) {
      return this.props.children;
    }

    const title = this.props.fallbackTitle || 'حدث عطل مؤقت في هذه الواجهة';

    if (this.props.compact) {
      return (
        <div
          dir="rtl"
          className="rounded-2xl bg-slate-950/95 border border-rose-400/45 p-6 text-center space-y-3 shadow-xl"
        >
          <AlertTriangle className="w-10 h-10 text-amber-300 mx-auto" />
          <h3 className="font-display font-black text-base text-white">{title}</h3>
          <p className="text-xs text-slate-300 max-w-md mx-auto">
            تم احتواء الخطأ تلقائياً دون التأثير على باقي المنصة أو بياناتك المحفوظة.
          </p>
          <button
            type="button"
            onClick={this.handleReset}
            className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-cyan-500 hover:bg-cyan-400 text-slate-950 font-display font-extrabold text-xs cursor-pointer"
          >
            <RotateCcw className="w-3.5 h-3.5" />
            <span>إعادة تشغيل هذه اللوحة</span>
          </button>
        </div>
      );
    }

    return (
      <div
        dir="rtl"
        className="min-h-screen w-full bg-slate-950 text-white flex items-center justify-center p-6"
      >
        <div className="max-w-md w-full rounded-3xl bg-slate-900/95 border border-cyan-400/40 p-7 text-center space-y-4 shadow-2xl">
          <div className="w-14 h-14 rounded-2xl bg-rose-500/15 border border-rose-400/40 flex items-center justify-center mx-auto">
            <AlertTriangle className="w-7 h-7 text-amber-300" />
          </div>
          <h2 className="font-display font-black text-xl text-white">{title}</h2>
          <p className="text-xs sm:text-sm text-slate-300 leading-relaxed">
            تم إيقاف العطل لحماية بياناتك. يمكنك إعادة المحاولة أو تحديث الصفحة للاستمرار بسلاسة.
          </p>
          {this.state.errorMessage && (
            <p className="text-[11px] text-rose-200/80 bg-slate-950/80 border border-white/10 rounded-xl px-3 py-2 break-words" dir="ltr">
              {this.state.errorMessage.slice(0, 180)}
            </p>
          )}
          <div className="flex flex-wrap items-center justify-center gap-2 pt-2">
            <button
              type="button"
              onClick={this.handleReset}
              className="inline-flex items-center gap-1.5 px-5 py-2.5 rounded-xl bg-cyan-500 hover:bg-cyan-400 text-slate-950 font-display font-black text-xs cursor-pointer"
            >
              <RotateCcw className="w-4 h-4" />
              <span>إعادة المحاولة</span>
            </button>
            <button
              type="button"
              onClick={() => window.location.reload()}
              className="inline-flex items-center gap-1.5 px-5 py-2.5 rounded-xl bg-slate-800 hover:bg-slate-700 border border-white/15 text-white font-display font-bold text-xs cursor-pointer"
            >
              <span>تحديث الصفحة</span>
            </button>
          </div>
        </div>
      </div>
    );
  }
}
