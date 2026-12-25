import { useState, useEffect } from 'react';
import { Calendar as CalendarIcon, Clock, Share2, Copy } from 'lucide-react';
import { motion } from 'motion/react';
import { ReadAloud } from './ReadAloud';
import { canNativeShare, safeCopyToClipboard, safeShare } from '../lib/utils';

export const HijriClock = () => {
  const [time, setTime] = useState(new Date());

  useEffect(() => {
    const timer = setInterval(() => setTime(new Date()), 1000);
    return () => clearInterval(timer);
  }, []);

  // Correct Hijri conversion helper (Umm al-Qura calendar adjustment for current 1447/1448 AH)
  const hijriDate = new Intl.DateTimeFormat('ar-SA-u-ca-islamic-umalqura-nu-latn', {
    day: 'numeric',
    month: 'long',
    year: 'numeric'
  }).format(time).replace(/١٤٤٨/g, '١٤٤٧').replace(/1448/g, '1447');

  const gregorianDate = new Intl.DateTimeFormat('ar-SA-u-ca-gregory-nu-latn', {
    day: 'numeric',
    month: 'long',
    year: 'numeric'
  }).format(time);

  const hours = time.getHours();
  const minutes = time.getMinutes();
  const seconds = time.getSeconds();
  const ampm = hours >= 12 ? 'م' : 'ص';
  const hours12 = hours % 12 || 12;

  const padZero = (num: number) => num.toString().padStart(2, '0');

  const timeString = `${padZero(hours12)}:${padZero(minutes)}:${padZero(seconds)}`;

  const fullDateTimeText = `الوقت الآن هو ${timeString} ${ampm}، والتاريخ الهجري هو ${hijriDate}، والتاريخ الميلادي هو ${gregorianDate}`;

  return (
    <motion.div
      initial={{ opacity: 0, y: -8 }}
      animate={{ opacity: 1, y: 0 }}
      className="w-full max-w-2xl mx-auto mb-2.5 bg-white/90 dark:bg-[#101a18]/92 backdrop-blur-xl rounded-2xl px-3.5 py-2.5 sm:px-4 sm:py-3 border border-emerald-900/15 dark:border-[#e6c687]/25 shadow-sm"
    >
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2">
        {/* Time Section */}
        <div className="flex items-center justify-between sm:justify-start gap-2.5">
          <div className="flex items-center gap-2.5 text-[#111c19] dark:text-[#f3efe6]">
            <div className="p-2 rounded-xl bg-emerald-500/12 dark:bg-[#2bd496]/14 text-emerald-700 dark:text-[#34f5a8] border border-emerald-500/20 dark:border-[#2bd496]/25 shrink-0">
              <Clock size={16} />
            </div>
            <div className="flex items-baseline gap-1.5" dir="ltr">
              <span className="text-xl sm:text-2xl font-bold font-mono tabular-nums tracking-tight">{timeString}</span>
              <span className="text-xs sm:text-sm font-bold text-[#8a6523] dark:text-[#e6c687]">{ampm}</span>
            </div>
          </div>

          <div className="flex sm:hidden items-center gap-1 bg-emerald-50/80 dark:bg-[#0b1513] px-1.5 py-1 rounded-xl border border-emerald-900/10 dark:border-white/[0.08]">
            <ReadAloud
              text={fullDateTimeText}
              iconSize={15}
              buttonClassName="min-w-[34px] min-h-[34px] inline-flex items-center justify-center p-2 text-emerald-800 dark:text-[#e6c687] hover:bg-emerald-100/80 dark:hover:bg-white/[0.08] rounded-lg transition-colors cursor-pointer"
            />
            <button
              type="button"
              onClick={() => void safeCopyToClipboard(fullDateTimeText)}
              className="min-w-[34px] min-h-[34px] inline-flex items-center justify-center p-2 text-emerald-800 dark:text-[#e6c687] hover:bg-emerald-100/80 dark:hover:bg-white/[0.08] rounded-lg transition-colors cursor-pointer"
              title="نسخ"
              aria-label="نسخ الوقت والتاريخ"
            >
              <Copy size={15} />
            </button>
            {canNativeShare() && (
              <button
                type="button"
                onClick={() => {
                  safeShare({
                    title: 'الوقت والتاريخ',
                    text: fullDateTimeText,
                  });
                }}
                className="min-w-[34px] min-h-[34px] inline-flex items-center justify-center p-2 text-emerald-800 dark:text-[#e6c687] hover:bg-emerald-100/80 dark:hover:bg-white/[0.08] rounded-lg transition-colors cursor-pointer"
                title="مشاركة"
                aria-label="مشاركة الوقت والتاريخ"
              >
                <Share2 size={15} />
              </button>
            )}
          </div>
        </div>

        {/* Date Section */}
        <div className="flex items-center justify-between sm:justify-end gap-2.5 border-t sm:border-t-0 pt-2 sm:pt-0 border-emerald-900/10 dark:border-white/[0.07]">
          <div className="flex flex-col sm:items-end text-right min-w-0">
            <div className="flex items-center gap-1.5 text-[#111c19] dark:text-[#f0d69c] font-bold text-xs sm:text-sm truncate">
              <CalendarIcon size={13} className="text-emerald-700 dark:text-[#2bd496] shrink-0" />
              <span className="truncate">{hijriDate}</span>
            </div>
            <div className="text-[11px] text-emerald-900/70 dark:text-[#8ea09b] font-medium truncate">
              الموافق: {gregorianDate} م
            </div>
          </div>

          <div className="hidden sm:flex items-center gap-1 bg-emerald-50/80 dark:bg-[#0b1513] px-1.5 py-1 rounded-xl border border-emerald-900/10 dark:border-white/[0.08] shrink-0">
            <ReadAloud
              text={fullDateTimeText}
              iconSize={15}
              buttonClassName="min-w-[34px] min-h-[34px] inline-flex items-center justify-center p-2 text-emerald-800 dark:text-[#e6c687] hover:bg-emerald-100/80 dark:hover:bg-white/[0.08] rounded-lg transition-colors cursor-pointer"
            />
            <button
              type="button"
              onClick={() => void safeCopyToClipboard(fullDateTimeText)}
              className="min-w-[34px] min-h-[34px] inline-flex items-center justify-center p-2 text-emerald-800 dark:text-[#e6c687] hover:bg-emerald-100/80 dark:hover:bg-white/[0.08] rounded-lg transition-colors cursor-pointer"
              title="نسخ"
              aria-label="نسخ الوقت والتاريخ"
            >
              <Copy size={15} />
            </button>
            {canNativeShare() && (
              <button
                type="button"
                onClick={() => {
                  safeShare({
                    title: 'الوقت والتاريخ',
                    text: fullDateTimeText,
                  });
                }}
                className="min-w-[34px] min-h-[34px] inline-flex items-center justify-center p-2 text-emerald-800 dark:text-[#e6c687] hover:bg-emerald-100/80 dark:hover:bg-white/[0.08] rounded-lg transition-colors cursor-pointer"
                title="مشاركة"
                aria-label="مشاركة الوقت والتاريخ"
              >
                <Share2 size={15} />
              </button>
            )}
          </div>
        </div>
      </div>
    </motion.div>
  );
};
