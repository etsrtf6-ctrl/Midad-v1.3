import React from 'react';
import { BookOpen, CheckCircle2, Play, Target } from 'lucide-react';
import { KhatmahState, calculateKhatmahStats } from '../lib/khatmahTracker';

interface KhatmahProgressCardProps {
  khatmahState: KhatmahState;
  onResumeReading: () => void;
  onChangeDailyGoal: (goal: number) => void;
}

export const KhatmahProgressCard: React.FC<KhatmahProgressCardProps> = ({
  khatmahState,
  onResumeReading,
  onChangeDailyGoal,
}) => {
  const stats = calculateKhatmahStats(khatmahState);
  const { lastRead } = khatmahState;

  return (
    <section
      aria-label="متابعة القراءة والختمة"
      dir="rtl"
      className="rounded-[1.75rem] border border-emerald-900/12 dark:border-[#e6c687]/22 bg-white/88 dark:bg-[#101a18]/92 backdrop-blur-md p-4 sm:p-5 shadow-md transition-colors"
    >
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
        {/* Last read / Resume block */}
        <div className="flex items-start sm:items-center gap-3.5 min-w-0">
          <div className="w-12 h-12 rounded-2xl bg-[#0d8a60]/12 dark:bg-[#2bd496]/14 border border-[#0d8a60]/25 dark:border-[#2bd496]/25 flex items-center justify-center text-[#0c7f57] dark:text-[#34f5a8] shrink-0">
            <BookOpen size={22} />
          </div>
          <div className="min-w-0 space-y-1">
            <div className="flex flex-wrap items-center gap-2">
              <span className="text-xs font-extrabold text-[#0c7f57] dark:text-[#34f5a8] bg-[#0d8a60]/10 dark:bg-[#2bd496]/12 px-2.5 py-0.5 rounded-lg">
                {lastRead ? 'آخر موضع قراءة' : 'ابدأ ختمتك اليوم'}
              </span>
              <span className="text-xs font-bold text-[#8a6523] dark:text-[#e6c687] tabular-nums">
                {stats.currentJuz.name}
              </span>
            </div>
            <h2 className="text-base sm:text-lg font-extrabold text-[#11221d] dark:text-[#f3efe6] truncate">
              {lastRead
                ? `سورة ${lastRead.surahName} — الآية ${lastRead.ayahId} (صفحة ${lastRead.pageNumber})`
                : 'سورة الفاتحة — صفحة 1'}
            </h2>
            <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-xs font-bold text-[#526860] dark:text-[#9fb1ab] tabular-nums">
              <span className="inline-flex items-center gap-1">
                <CheckCircle2 size={14} className="text-[#0d8a60] dark:text-[#34f5a8]" />
                السور المنجزة: {stats.completedSurahsCount} / {stats.totalSurahs} ({stats.surahPercentage}%)
              </span>
              <span className="inline-flex items-center gap-1">
                <Target size={14} className="text-[#b68a38] dark:text-[#e6c687]" />
                الورد اليومي: {khatmahState.pagesReadToday} / {khatmahState.dailyPageGoal} صفحة
              </span>
            </div>
          </div>
        </div>

        {/* Actions: Daily goal + Resume button */}
        <div className="flex flex-wrap items-center gap-2.5 shrink-0">
          <div className="min-h-[40px] flex items-center gap-1.5 bg-[#f4f1e8] dark:bg-[#0b1412] border border-emerald-900/12 dark:border-white/[0.1] rounded-xl px-3 py-1.5">
            <label htmlFor="daily-wird-goal" className="text-xs font-bold text-[#526860] dark:text-[#9fb1ab]">
              الهدف:
            </label>
            <select
              id="daily-wird-goal"
              aria-label="هدف الصفحات اليومي"
              value={khatmahState.dailyPageGoal}
              onChange={(e) => onChangeDailyGoal(Number(e.target.value))}
              className="bg-transparent text-xs sm:text-sm font-extrabold text-[#11221d] dark:text-[#e6c687] outline-none cursor-pointer"
            >
              <option value={5}>5 صفحات/يوم</option>
              <option value={10}>10 صفحات/يوم</option>
              <option value={20}>20 صفحة (جزء)/يوم</option>
              <option value={40}>40 صفحة (جزآن)/يوم</option>
            </select>
          </div>

          <button
            type="button"
            onClick={onResumeReading}
            className="min-h-[40px] inline-flex items-center justify-center gap-2 px-4 py-2 rounded-xl bg-[#0d8a60] hover:bg-[#0b7450] dark:bg-[#2bd496] dark:hover:bg-[#34f5a8] text-white dark:text-[#052016] font-extrabold text-xs sm:text-sm shadow-sm transition-all cursor-pointer"
          >
            <Play size={15} fill="currentColor" />
            <span>{lastRead ? 'متابعة القراءة' : 'ابدأ القراءة'}</span>
          </button>
        </div>
      </div>

      {/* Slim Dual Progress Bar */}
      <div className="mt-3.5 pt-3 border-t border-emerald-900/10 dark:border-white/[0.08] grid grid-cols-1 sm:grid-cols-2 gap-3">
        <div>
          <div className="flex justify-between text-[11px] font-bold text-[#526860] dark:text-[#9fb1ab] mb-1 tabular-nums">
            <span>تقدم الختمة ({stats.visitedPagesCount} / 604 صفحة)</span>
            <span>{stats.pagePercentage}%</span>
          </div>
          <div className="h-2 rounded-full bg-emerald-900/10 dark:bg-white/[0.08] overflow-hidden">
            <div
              className="h-full rounded-full bg-gradient-to-l from-[#0d8a60] to-[#34f5a8] transition-all duration-500"
              style={{ width: `${Math.max(stats.pagePercentage, khatmahState.visitedPages.length > 0 ? 2 : 0)}%` }}
            />
          </div>
        </div>

        <div>
          <div className="flex justify-between text-[11px] font-bold text-[#526860] dark:text-[#9fb1ab] mb-1 tabular-nums">
            <span>ورد اليوم ({khatmahState.pagesReadToday} / {khatmahState.dailyPageGoal} صفحة)</span>
            <span>{stats.dailyProgressPercent}%</span>
          </div>
          <div className="h-2 rounded-full bg-amber-900/10 dark:bg-white/[0.08] overflow-hidden">
            <div
              className="h-full rounded-full bg-gradient-to-l from-[#b68a38] to-[#e6c687] transition-all duration-500"
              style={{ width: `${stats.dailyProgressPercent}%` }}
            />
          </div>
        </div>
      </div>
    </section>
  );
};
