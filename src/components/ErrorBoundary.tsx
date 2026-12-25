import { Component, ErrorInfo, ReactNode } from "react";

interface Props {
  children: ReactNode;
  variant?: "page" | "section";
  resetKey?: string | number;
  sectionLabel?: string;
}

interface State {
  hasError: boolean;
  error: Error | null;
}

export class ErrorBoundary extends Component<Props, State> {
  public state: State = {
    hasError: false,
    error: null,
  };

  public static getDerivedStateFromError(error: Error): State {
    return { hasError: true, error };
  }

  public componentDidUpdate(prevProps: Props) {
    if (
      this.state.hasError &&
      this.props.resetKey !== undefined &&
      this.props.resetKey !== prevProps.resetKey
    ) {
      this.setState({ hasError: false, error: null });
    }
  }

  public componentDidCatch(error: Error, errorInfo: ErrorInfo) {
    console.error("Uncaught error:", error, errorInfo);
  }

  private handleRetry = () => {
    this.setState({ hasError: false, error: null });
  };

  public render() {
    if (!this.state.hasError) {
      return this.props.children;
    }

    const isSection = this.props.variant === "section";
    const isChunkError = /loading chunk|dynamically imported module|failed to fetch/i.test(
      this.state.error?.message || ""
    );

    if (isSection) {
      return (
        <div
          dir="rtl"
          className="w-full max-w-xl mx-auto my-4 p-6 sm:p-8 bg-[#fbfaf6] dark:bg-[#101a18] rounded-3xl shadow-xl border border-rose-200/80 dark:border-rose-900/50 text-center space-y-4"
        >
          <h2 className="text-lg sm:text-xl font-bold text-rose-700 dark:text-rose-400">
            تعذر عرض {this.props.sectionLabel || "هذا القسم"}
          </h2>
          <p className="text-xs sm:text-sm text-[#526860] dark:text-[#9fb1ab] leading-relaxed">
            {isChunkError
              ? "يبدو أن الاتصال تعثر أثناء تحميل القسم. يمكنك إعادة المحاولة أو تحديث الصفحة."
              : "حدث خطأ غير متوقع في هذا القسم دون التأثير على باقي المنصة."}
          </p>
          <div className="flex flex-wrap items-center justify-center gap-2.5 pt-1">
            <button
              type="button"
              onClick={this.handleRetry}
              className="px-5 py-2.5 bg-[#0d8a60] hover:bg-[#0a6d4c] dark:bg-[#2bd496] dark:hover:bg-[#34f5a8] text-white dark:text-[#052016] rounded-xl font-bold text-xs sm:text-sm transition-colors cursor-pointer"
            >
              إعادة المحاولة
            </button>
            <button
              type="button"
              onClick={() => window.location.reload()}
              className="px-5 py-2.5 bg-emerald-900/[0.06] hover:bg-emerald-900/[0.12] dark:bg-white/[0.07] dark:hover:bg-white/[0.12] text-[#11221d] dark:text-[#e6c687] rounded-xl font-bold text-xs sm:text-sm transition-colors cursor-pointer"
            >
              تحديث الصفحة
            </button>
          </div>
          {(import.meta as any).env?.DEV && this.state.error && (
            <pre
              dir="ltr"
              className="mt-3 p-3 bg-black/5 dark:bg-black/30 rounded-lg text-left text-[11px] overflow-auto max-h-32 text-rose-500"
            >
              {this.state.error.toString()}
            </pre>
          )}
        </div>
      );
    }

    return (
      <div
        dir="rtl"
        className="min-h-screen flex items-center justify-center bg-[#f7f4ec] dark:bg-[#08100f] p-4 text-center"
      >
        <div className="max-w-md p-8 bg-[#fbfaf6] dark:bg-[#101a18] rounded-3xl shadow-2xl border border-rose-200 dark:border-rose-900/60">
          <h1 className="text-2xl font-bold text-rose-700 dark:text-rose-400 mb-4">
            عذراً، حدث خطأ غير متوقع
          </h1>
          <p className="text-[#11221d] dark:text-[#f3efe6] mb-6">
            {isChunkError
              ? "تعذر تحميل جزء من التطبيق بسبب تحديث أو ضعف الاتصال. يرجى إعادة تحميل الصفحة."
              : "نعتذر عن هذا الخلل. يرجى محاولة إعادة تحميل الصفحة."}
          </p>
          <button
            type="button"
            onClick={() => window.location.reload()}
            className="px-6 py-3 bg-[#0d8a60] hover:bg-[#0a6d4c] dark:bg-[#2bd496] dark:hover:bg-[#34f5a8] text-white dark:text-[#052016] rounded-xl font-bold transition-colors cursor-pointer"
          >
            إعادة تحميل الصفحة
          </button>
          {(import.meta as any).env?.DEV && (
            <pre
              dir="ltr"
              className="mt-6 p-4 bg-black/5 dark:bg-black/30 rounded-lg text-left text-xs overflow-auto max-h-40 text-rose-500"
            >
              {this.state.error?.toString()}
            </pre>
          )}
        </div>
      </div>
    );
  }
}
