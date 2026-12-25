import React from 'react';
import { Loader2 } from 'lucide-react';

interface SectionFallbackProps {
  label?: string;
  compact?: boolean;
}

export const SectionFallback: React.FC<SectionFallbackProps> = ({
  label = 'جاري تحميل القسم...',
  compact = false,
}) => {
  if (compact) {
    return (
      <div
        role="status"
        aria-live="polite"
        dir="rtl"
        className="flex flex-col items-center justify-center gap-2.5 py-10 px-4 text-center rounded-2xl bg-[#fbfaf6]/85 dark:bg-[#101a18]/85 border border-emerald-900/10 dark:border-white/[0.08]"
      >
        <Loader2 className="w-6 h-6 animate-spin text-[#0d8a60] dark:text-[#2bd496]" />
        <p className="text-xs sm:text-sm font-bold text-[#526860] dark:text-[#9fb1ab]">
          {label}
        </p>
      </div>
    );
  }

  return (
    <div
      role="status"
      aria-live="polite"
      dir="rtl"
      className="w-full max-w-2xl mx-auto my-4 p-8 sm:p-12 rounded-3xl bg-[#fbfaf6]/90 dark:bg-[#101a18]/90 border border-emerald-900/12 dark:border-[#2bd496]/20 shadow-lg flex flex-col items-center justify-center gap-3 text-center"
    >
      <div className="w-12 h-12 rounded-2xl bg-[#0d8a60]/12 dark:bg-[#2bd496]/14 border border-[#0d8a60]/25 dark:border-[#2bd496]/25 flex items-center justify-center">
        <Loader2 className="w-6 h-6 animate-spin text-[#0d8a60] dark:text-[#34f5a8]" />
      </div>
      <p className="text-sm sm:text-base font-bold text-[#11221d] dark:text-[#e6c687]">
        {label}
      </p>
      <div className="w-40 h-1.5 rounded-full bg-emerald-900/10 dark:bg-white/[0.08] overflow-hidden mt-1">
        <div className="h-full w-1/2 rounded-full bg-gradient-to-l from-[#0d8a60] to-[#34f5a8] animate-pulse" />
      </div>
    </div>
  );
};
