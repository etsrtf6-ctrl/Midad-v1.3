import { useState } from 'react';
import { Calendar as CalendarIcon, ChevronLeft, ChevronRight, Star, X } from 'lucide-react';
import { motion, AnimatePresence } from 'motion/react';

interface Occasion {
  day: number;
  month: number;
  name: string;
  description?: string;
  type: 'holiday' | 'event' | 'sunnah';
}

const ISLAMIC_OCCASIONS: Occasion[] = [
  { day: 1, month: 1, name: 'رأس السنة الهجرية', type: 'holiday' },
  { day: 10, month: 1, name: 'يوم عاشوراء', type: 'sunnah' },
  { day: 12, month: 3, name: 'المولد النبوي الشريف', type: 'event' },
  { day: 27, month: 7, name: 'الإسراء والمعراج', type: 'event' },
  { day: 15, month: 8, name: 'ليلة النصف من شعبان', type: 'event' },
  { day: 1, month: 9, name: 'أول أيام رمضان المبارك', type: 'holiday' },
  { day: 17, month: 9, name: 'غزوة بدر الكبرى', type: 'event' },
  { day: 27, month: 9, name: 'ليلة القدر (تحري)', type: 'event' },
  { day: 1, month: 10, name: 'عيد الفطر السعيد', type: 'holiday' },
  { day: 8, month: 12, name: 'يوم التروية', type: 'event' },
  { day: 9, month: 12, name: 'يوم عرفة', type: 'holiday' },
  { day: 10, month: 12, name: 'عيد الأضحى المبارك', type: 'holiday' },
  { day: 11, month: 12, name: 'أيام التشريق', type: 'event' },
  { day: 12, month: 12, name: 'أيام التشريق', type: 'event' },
  { day: 13, month: 12, name: 'أيام التشريق', type: 'event' },
];

export const IslamicCalendar = () => {
  const [currentDate] = useState(new Date());
  const [viewDate, setViewDate] = useState(new Date());
  const [selectedOccasion, setSelectedOccasion] = useState<Occasion | null>(null);

  const getHijriInfo = (date: Date) => {
    const parts = new Intl.DateTimeFormat('en-u-ca-islamic-umalqura-nu-latn', {
      day: 'numeric',
      month: 'numeric',
      year: 'numeric'
    }).formatToParts(date);
    
    const day = parseInt(parts.find(p => p.type === 'day')?.value || '0');
    const month = parseInt(parts.find(p => p.type === 'month')?.value || '0');
    const year = parseInt(parts.find(p => p.type === 'year')?.value || '0');
    
    const monthName = new Intl.DateTimeFormat('ar-SA-u-ca-islamic-umalqura', {
      month: 'long'
    }).format(date);

    return { day, month, year, monthName };
  };

  const getOccasion = (hijriDay: number, hijriMonth: number) => {
    return ISLAMIC_OCCASIONS.find(o => o.day === hijriDay && o.month === hijriMonth);
  };

  const hijriToday = getHijriInfo(currentDate);
  const todayOccasion = getOccasion(hijriToday.day, hijriToday.month);

  const renderCalendarDays = () => {
    const days = [];
    const startOfMonth = new Date(viewDate.getFullYear(), viewDate.getMonth(), 1);
    const endOfMonth = new Date(viewDate.getFullYear(), viewDate.getMonth() + 1, 0);
    
    // Get the day of the week for the first day of the month
    const startDay = startOfMonth.getDay();
    
    // Add empty slots for days before the start of the month
    for (let i = 0; i < startDay; i++) {
      days.push(<div key={`empty-${i}`} className="h-12 md:h-16" />);
    }

    for (let d = 1; d <= endOfMonth.getDate(); d++) {
      const date = new Date(viewDate.getFullYear(), viewDate.getMonth(), d);
      const hijri = getHijriInfo(date);
      const occasion = getOccasion(hijri.day, hijri.month);
      const isToday = date.toDateString() === currentDate.toDateString();

      days.push(
        <motion.div
          key={d}
          whileHover={{ scale: 1.03 }}
          onClick={() => occasion && setSelectedOccasion(occasion)}
          className={`relative min-h-[58px] sm:min-h-[72px] flex flex-col items-center justify-center rounded-xl border transition-all p-1 ${occasion ? 'cursor-pointer' : ''}
            ${isToday
              ? 'bg-[#0d8a60]/14 border-[#0d8a60]/50 dark:bg-[#2bd496]/18 dark:border-[#2bd496]/50 shadow-inner'
              : 'bg-white/80 border-emerald-900/10 dark:bg-[#101a18]/70 dark:border-white/[0.08]'}
            ${occasion ? 'ring-2 ring-[#b68a38] dark:ring-[#e6c687] ring-inset bg-[#c9a45c]/10 dark:bg-[#e6c687]/10' : ''}
          `}
        >
          <span className="text-[9px] text-[#526860] dark:text-[#8ea09b] absolute top-0.5 right-1 font-mono tabular-nums">{d}</span>
          <span className={`text-base sm:text-lg font-bold tabular-nums ${isToday ? 'text-[#0c7f57] dark:text-[#34f5a8]' : 'text-[#11221d] dark:text-[#f3efe6]'}`}>{hijri.day}</span>
          {occasion && (
            <div className="mt-0.5 w-full text-center">
              <span className={`text-[8px] font-bold px-1 py-0.5 rounded line-clamp-1 leading-tight
                ${occasion.type === 'holiday' ? 'bg-rose-100 text-rose-700 dark:bg-rose-900/40 dark:text-rose-300' :
                  occasion.type === 'sunnah' ? 'bg-[#0d8a60]/15 text-[#0c7f57] dark:bg-[#2bd496]/20 dark:text-[#34f5a8]' :
                  'bg-[#c9a45c]/20 text-[#8a6523] dark:bg-[#e6c687]/20 dark:text-[#e6c687]'}
              `}>
                {occasion.name}
              </span>
            </div>
          )}
        </motion.div>
      );
    }

    return days;
  };

  const nextMonth = () => {
    setViewDate(new Date(viewDate.getFullYear(), viewDate.getMonth() + 1, 1));
  };

  const prevMonth = () => {
    setViewDate(new Date(viewDate.getFullYear(), viewDate.getMonth() - 1, 1));
  };

  const resetToToday = () => {
    setViewDate(new Date());
    setSelectedOccasion(null);
  };

  const viewHijri = getHijriInfo(viewDate);
  const isCurrentMonth =
    viewDate.getFullYear() === currentDate.getFullYear() &&
    viewDate.getMonth() === currentDate.getMonth();

  return (
    <motion.div
      initial={{ opacity: 0, scale: 0.98 }}
      animate={{ opacity: 1, scale: 1 }}
      className="w-full max-w-2xl mx-auto bg-[#fbfaf6]/95 dark:bg-[#0d1715]/95 backdrop-blur-md rounded-3xl p-4 sm:p-6 border border-emerald-900/12 dark:border-white/[0.08] shadow-xl"
    >
      <div className="flex flex-wrap items-center justify-between gap-3 mb-5">
        <div className="flex items-center gap-3">
          <div className="p-2.5 bg-[#0d8a60]/12 dark:bg-[#2bd496]/15 rounded-xl text-[#0c7f57] dark:text-[#34f5a8] border border-[#0d8a60]/20 dark:border-[#2bd496]/25">
            <CalendarIcon size={20} />
          </div>
          <div>
            <h2 className="text-lg sm:text-xl font-bold text-[#11221d] dark:text-[#e6c687]">اليومية الإسلامية</h2>
            <p className="text-xs sm:text-sm text-[#526860] dark:text-[#9fb1ab]">{viewHijri.monthName} {viewHijri.year} هـ</p>
          </div>
        </div>
        <div className="flex items-center gap-1.5">
          {!isCurrentMonth && (
            <button
              onClick={resetToToday}
              className="px-2.5 py-1 text-xs font-bold bg-[#0d8a60]/12 dark:bg-[#2bd496]/15 text-[#0c7f57] dark:text-[#34f5a8] rounded-lg hover:bg-[#0d8a60]/20 transition-colors cursor-pointer"
            >
              اليوم
            </button>
          )}
          <button onClick={prevMonth} aria-label="الشهر السابق" className="p-2 hover:bg-emerald-900/10 dark:hover:bg-white/10 rounded-xl transition-colors text-[#11221d] dark:text-[#e6c687] cursor-pointer" title="الشهر السابق">
            <ChevronRight size={18} />
          </button>
          <button onClick={nextMonth} aria-label="الشهر التالي" className="p-2 hover:bg-emerald-900/10 dark:hover:bg-white/10 rounded-xl transition-colors text-[#11221d] dark:text-[#e6c687] cursor-pointer" title="الشهر التالي">
            <ChevronLeft size={18} />
          </button>
        </div>
      </div>

      <AnimatePresence>
        {(selectedOccasion || todayOccasion) && (
          <motion.div
            initial={{ opacity: 0, y: 10 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -10 }}
            className="mb-5 p-3.5 bg-[#c9a45c]/12 dark:bg-[#e6c687]/10 border border-[#b68a38]/30 dark:border-[#e6c687]/25 rounded-2xl flex items-center justify-between gap-3"
          >
            <div className="flex items-center gap-3">
              <div className="p-2.5 bg-[#b68a38] dark:bg-[#e6c687] rounded-xl text-white dark:text-[#11221d] shrink-0">
                <Star size={18} className="fill-current" />
              </div>
              <div>
                <p className="text-[11px] text-[#8a6523] dark:text-[#e6c687] font-bold">
                  {selectedOccasion ? 'المناسبة المختارة' : 'مناسبة اليوم'}
                </p>
                <h3 className="text-base font-bold text-[#11221d] dark:text-[#f3efe6]">
                  {(selectedOccasion || todayOccasion)!.name}
                </h3>
                {(selectedOccasion || todayOccasion)?.description && (
                  <p className="text-xs text-[#526860] dark:text-[#9fb1ab] mt-0.5">
                    {(selectedOccasion || todayOccasion)!.description}
                  </p>
                )}
              </div>
            </div>
            {selectedOccasion && (
              <button
                onClick={() => setSelectedOccasion(null)}
                aria-label="إغلاق المناسبة"
                className="p-1.5 rounded-lg hover:bg-emerald-900/10 dark:hover:bg-white/10 text-[#8a6523] dark:text-[#e6c687] cursor-pointer"
                title="إغلاق"
              >
                <X size={16} />
              </button>
            )}
          </motion.div>
        )}
      </AnimatePresence>

      <div className="grid grid-cols-7 gap-1 sm:gap-2 mb-4">
        {['أحد', 'إثنين', 'ثلاثاء', 'أربعاء', 'خميس', 'جمعة', 'سبت'].map(day => (
          <div key={day} className="text-center text-[10px] sm:text-xs font-bold text-[#8a6523] dark:text-[#e6c687] py-1.5 truncate">
            {day}
          </div>
        ))}
        {renderCalendarDays()}
      </div>

      <div className="mt-6 space-y-3">
        <h3 className="text-base font-bold text-[#11221d] dark:text-[#f3efe6] flex items-center gap-2">
          <Star size={16} className="text-[#b68a38] dark:text-[#e6c687]" />
          أهم المناسبات في {viewHijri.monthName}
        </h3>
        <div className="grid gap-2.5">
          {ISLAMIC_OCCASIONS.filter(o => o.month === viewHijri.month).map((o, idx) => (
            <motion.div
              key={idx}
              initial={{ opacity: 0, x: -12 }}
              animate={{ opacity: 1, x: 0 }}
              transition={{ delay: idx * 0.05 }}
              className="p-3 bg-[#f8f6f0] dark:bg-[#101a18] border border-emerald-900/10 dark:border-white/[0.08] rounded-xl flex items-center justify-between gap-2"
            >
              <div className="flex items-center gap-2.5 min-w-0">
                <div className={`w-2 h-2 rounded-full shrink-0 ${o.type === 'holiday' ? 'bg-rose-500' : o.type === 'sunnah' ? 'bg-[#0d8a60] dark:bg-[#2bd496]' : 'bg-[#b68a38] dark:bg-[#e6c687]'}`} />
                <span className="font-bold text-sm text-[#11221d] dark:text-[#f3efe6] truncate">{o.name}</span>
              </div>
              <span className="text-xs font-mono bg-[#c9a45c]/15 dark:bg-[#e6c687]/12 px-2.5 py-1 rounded-full text-[#8a6523] dark:text-[#e6c687] shrink-0">
                {o.day} {viewHijri.monthName}
              </span>
            </motion.div>
          ))}
          {ISLAMIC_OCCASIONS.filter(o => o.month === viewHijri.month).length === 0 && (
            <p className="text-center text-xs text-[#526860] dark:text-[#8ea09b] py-3 italic">لا توجد مناسبات رئيسية في هذا الشهر</p>
          )}
        </div>
      </div>

      <div className="mt-5 pt-4 border-t border-emerald-900/10 dark:border-white/[0.08] flex flex-wrap justify-between items-center gap-2 text-[11px] text-[#526860] dark:text-[#9fb1ab]">
        <div className="flex flex-wrap gap-3">
          <div className="flex items-center gap-1">
            <div className="w-2 h-2 rounded-full bg-rose-500" />
            <span>عطلة رسمية</span>
          </div>
          <div className="flex items-center gap-1">
            <div className="w-2 h-2 rounded-full bg-[#0d8a60] dark:bg-[#2bd496]" />
            <span>سنة نبوية</span>
          </div>
          <div className="flex items-center gap-1">
            <div className="w-2 h-2 rounded-full bg-[#b68a38] dark:bg-[#e6c687]" />
            <span>حدث تاريخي</span>
          </div>
        </div>
        <div className="font-medium">المصدر: تقويم أم القرى</div>
      </div>
    </motion.div>
  );
};
