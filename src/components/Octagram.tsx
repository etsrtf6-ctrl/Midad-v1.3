import { useState, KeyboardEvent } from 'react';
import { motion, AnimatePresence } from 'motion/react';

interface OctagramPoint {
  name: string;
  positionClass: string;
}

const OCTAGRAM_POINTS: OctagramPoint[] = [
  { name: 'الله جل جلاله', positionClass: 'top-1 left-1/2 -translate-x-1/2 text-center' },
  { name: 'جبريل عليه السلام', positionClass: 'top-[19%] right-1 sm:right-2 text-right' },
  { name: 'محمد صلى الله عليه وسلم', positionClass: 'top-[19%] left-1 sm:left-2 text-left' },
  { name: 'أبو بكر الصديق', positionClass: 'top-1/2 -translate-y-1/2 right-0 sm:right-1 text-right' },
  { name: 'عمر بن الخطاب', positionClass: 'bottom-[19%] right-1 sm:right-2 text-right' },
  { name: 'عثمان بن عفان', positionClass: 'bottom-1 left-1/2 -translate-x-1/2 text-center' },
  { name: 'علي بن أبي طالب', positionClass: 'bottom-[19%] left-1 sm:left-2 text-left' },
  { name: 'الحسن والحسين', positionClass: 'top-1/2 -translate-y-1/2 left-0 sm:left-1 text-left' },
];

export const Octagram = () => {
  const [isGlowing, setIsGlowing] = useState(false);

  const toggleGlow = () => setIsGlowing((prev) => !prev);

  const handleKeyDown = (e: KeyboardEvent<HTMLDivElement>) => {
    if (e.key === 'Enter' || e.key === ' ') {
      e.preventDefault();
      toggleGlow();
    }
  };

  return (
    <div className="flex justify-center w-full overflow-visible">
      <motion.div
        role="button"
        tabIndex={0}
        aria-pressed={isGlowing}
        aria-label="النجمة الثمانية التفاعلية — انقر لتفعيل الإضاءة الهادئة"
        dir="ltr"
        className="relative w-full max-w-[360px] sm:max-w-[400px] h-[212px] sm:h-[228px] flex items-center justify-center cursor-pointer select-none group outline-none focus-visible:ring-2 focus-visible:ring-[#e6c687]/60 rounded-3xl"
        onClick={toggleGlow}
        onKeyDown={handleKeyDown}
        whileHover={{ scale: 1.03 }}
        whileTap={{ scale: 0.97 }}
      >
        {/* Dynamic Emerald & Antique-Gold Glow Aura */}
        <AnimatePresence>
          {isGlowing && (
            <motion.div
              initial={{ opacity: 0, scale: 0.75 }}
              animate={{
                opacity: [0.45, 0.75, 0.45],
                scale: [0.95, 1.18, 0.95],
                rotate: [0, 90, 180, 270, 360],
              }}
              exit={{ opacity: 0, scale: 0.5 }}
              transition={{
                duration: 6,
                repeat: Infinity,
                ease: 'linear',
              }}
              className="absolute w-36 h-36 sm:w-40 sm:h-40 bg-gradient-to-tr from-[#2bd496]/70 via-[#e6c687]/75 to-[#34f5a8]/65 blur-2xl rounded-full pointer-events-none"
            />
          )}
        </AnimatePresence>

        {/* Subtle resting ambient ring */}
        <div
          aria-hidden="true"
          className={`absolute w-28 h-28 sm:w-32 sm:h-32 rounded-full border transition-all duration-500 ${
            isGlowing
              ? 'border-[#34f5a8]/45 shadow-[0_0_28px_rgba(43,212,150,0.3)] scale-110'
              : 'border-emerald-700/15 dark:border-[#2bd496]/20'
          }`}
        />

        {/* Octagram rotated square layers */}
        <motion.div
          animate={isGlowing ? { rotate: 405, scale: 1.1 } : { rotate: 45, scale: 1 }}
          transition={{ type: 'spring', stiffness: 120, damping: 16 }}
          className={`absolute w-20 h-20 sm:w-24 sm:h-24 rounded-[3px] border-2 transition-colors duration-300 ${
            isGlowing
              ? 'border-[#e6c687] bg-[#e6c687]/[0.08] shadow-[0_0_20px_rgba(230,198,135,0.45)]'
              : 'border-emerald-800/40 dark:border-[#e6c687]/65 shadow-[0_0_14px_rgba(230,198,135,0.14)] group-hover:border-[#e6c687]'
          }`}
        />
        <motion.div
          animate={isGlowing ? { rotate: 360, scale: 1.1 } : { rotate: 0, scale: 1 }}
          transition={{ type: 'spring', stiffness: 120, damping: 16 }}
          className={`absolute w-20 h-20 sm:w-24 sm:h-24 rounded-[3px] border-2 transition-colors duration-300 ${
            isGlowing
              ? 'border-[#34f5a8] bg-[#2bd496]/[0.08] shadow-[0_0_20px_rgba(43,212,150,0.4)]'
              : 'border-emerald-700/35 dark:border-[#2bd496]/50 shadow-[0_0_14px_rgba(43,212,150,0.12)] group-hover:border-[#2bd496]/80'
          }`}
        />

        {/* Central Heart Node */}
        <motion.div
          animate={
            isGlowing
              ? {
                  scale: [1, 1.38, 1],
                  backgroundColor: ['#e6c687', '#34f5a8', '#e6c687'],
                  boxShadow: [
                    '0 0 12px rgba(230,198,135,0.75)',
                    '0 0 28px rgba(52,245,168,0.85)',
                    '0 0 12px rgba(230,198,135,0.75)',
                  ],
                }
              : { scale: 1 }
          }
          transition={{ duration: 2.2, repeat: isGlowing ? Infinity : 0 }}
          className="absolute w-5 h-5 sm:w-6 sm:h-6 rounded-full z-10 bg-emerald-700 dark:bg-[#e6c687] shadow-[0_0_12px_rgba(230,198,135,0.4)] border border-white/40 dark:border-[#08100f]/40"
        />

        {/* Decorative Particles when glowing */}
        {isGlowing &&
          [...Array(8)].map((_, i) => (
            <motion.div
              key={`particle-${i}`}
              initial={{ opacity: 0, scale: 0 }}
              animate={{
                opacity: [0, 1, 0],
                scale: [0, 1.35, 0],
                x: Math.cos((i * Math.PI) / 4) * 62,
                y: Math.sin((i * Math.PI) / 4) * 62,
              }}
              transition={{ duration: 2.1, repeat: Infinity, delay: i * 0.2 }}
              className={`absolute w-1.5 h-1.5 rounded-full blur-[0.5px] pointer-events-none ${
                i % 2 === 0 ? 'bg-[#e6c687]' : 'bg-[#34f5a8]'
              }`}
            />
          ))}

        {/* Eight Sacred Names */}
        {OCTAGRAM_POINTS.map((point, i) => (
          <motion.span
            key={point.name}
            dir="rtl"
            animate={isGlowing ? { y: [0, -3, 0] } : { y: 0 }}
            transition={{ duration: 3, repeat: isGlowing ? Infinity : 0, delay: i * 0.12 }}
            className={`absolute font-vazir font-bold leading-normal whitespace-nowrap z-20 text-[10px] sm:text-[11px] transition-colors duration-300 ${
              point.positionClass
            } ${
              isGlowing
                ? 'text-emerald-900 dark:text-[#f5dfa9] drop-shadow-[0_0_8px_rgba(230,198,135,0.5)]'
                : 'text-emerald-950/90 dark:text-[#f3efe6]/90 group-hover:text-emerald-900 dark:group-hover:text-[#e6c687]'
            }`}
          >
            {point.name}
          </motion.span>
        ))}
      </motion.div>
    </div>
  );
};
