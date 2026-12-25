import React from 'react';

interface MidadLogoProps {
  size?: number;
  className?: string;
  variant?: 'full' | 'emblem' | 'minimal';
}

export const MidadLogo: React.FC<MidadLogoProps> = ({
  size = 40,
  className = '',
  variant = 'emblem',
}) => {
  if (variant === 'emblem') {
    return (
      <svg
        width={size}
        height={size}
        viewBox="0 0 800 800"
        fill="none"
        xmlns="http://www.w3.org/2000/svg"
        className={`shrink-0 select-none drop-shadow-lg ${className}`}
        aria-label="شعار مداد الرحمن ونور"
      >
        <defs>
          <radialGradient id="emeraldBg" cx="50%" cy="50%" r="70%" fx="50%" fy="50%">
            <stop offset="0%" stopColor="#0f5132" />
            <stop offset="60%" stopColor="#06321b" />
            <stop offset="100%" stopColor="#02150a" />
          </radialGradient>
          <linearGradient id="gold" x1="0%" y1="0%" x2="100%" y2="100%">
            <stop offset="0%" stopColor="#bf953f" />
            <stop offset="25%" stopColor="#fcf6ba" />
            <stop offset="50%" stopColor="#b38728" />
            <stop offset="75%" stopColor="#fbf5b7" />
            <stop offset="100%" stopColor="#aa771c" />
          </linearGradient>
          <linearGradient id="goldLight" x1="100%" y1="0%" x2="0%" y2="100%">
            <stop offset="0%" stopColor="#d4af37" />
            <stop offset="50%" stopColor="#fff2b2" />
            <stop offset="100%" stopColor="#aa771c" />
          </linearGradient>
          <filter id="shadow" x="-20%" y="-20%" width="140%" height="140%">
            <feDropShadow dx="0" dy="8" stdDeviation="10" floodColor="#000000" floodOpacity="0.6" />
          </filter>
        </defs>

        <rect width="800" height="800" rx="160" fill="url(#emeraldBg)" />

        <g transform="translate(400, 400)" filter="url(#shadow)">
          <circle r="360" fill="none" stroke="url(#gold)" strokeWidth="3" opacity="0.6" />
          <circle r="345" fill="none" stroke="url(#gold)" strokeWidth="6" strokeDasharray="12 6" />
          <circle r="330" fill="none" stroke="url(#gold)" strokeWidth="2" opacity="0.8" />

          <g stroke="url(#gold)" strokeWidth="2" fill="url(#goldLight)" fillOpacity="0.1">
            <path d="M0,-320 L38,-117 L117,-297 L117,-117 L297,-117 L117,-38 L320,0 L117,38 L297,117 L117,117 L117,297 L38,117 L0,320 L-38,117 L-117,297 L-117,117 L-297,117 L-117,38 L-320,0 L-117,-38 L-297,-117 L-117,-117 L-117,-297 L-38,-117 Z" />
          </g>

          <g>
            <rect x="-220" y="-220" width="440" height="440" rx="15" fill="none" stroke="url(#gold)" strokeWidth="3.5" transform="rotate(0)" />
            <rect x="-220" y="-220" width="440" height="440" rx="15" fill="none" stroke="url(#gold)" strokeWidth="3.5" transform="rotate(22.5)" />
            <rect x="-220" y="-220" width="440" height="440" rx="15" fill="none" stroke="url(#gold)" strokeWidth="3.5" transform="rotate(45)" />
            <rect x="-220" y="-220" width="440" height="440" rx="15" fill="none" stroke="url(#gold)" strokeWidth="3.5" transform="rotate(67.5)" />
          </g>

          <g fill="url(#gold)" opacity="0.95">
            <path d="M 0,-180 L 45,-45 L 180,0 L 45,45 L 0,180 L -45,45 L -180,0 L -45,-45 Z" />
            <path d="M 0,-180 L 45,-45 L 180,0 L 45,45 L 0,180 L -45,45 L -180,0 L -45,-45 Z" transform="rotate(45)" />
          </g>

          <circle r="120" fill="#06321b" stroke="url(#gold)" strokeWidth="5" />
          <circle r="110" fill="none" stroke="url(#goldLight)" strokeWidth="1.5" strokeDasharray="6 4" />

          <g stroke="url(#gold)" strokeWidth="2" fill="url(#emeraldBg)">
            <path d="M0,-85 L22,-22 L85,-22 L33,15 L52,78 L0,40 L-52,78 L-33,15 L-85,-22 L-22,-22 Z" />
            <path d="M0,-85 L22,-22 L85,-22 L33,15 L52,78 L0,40 L-52,78 L-33,15 L-85,-22 L-22,-22 Z" transform="rotate(30)" opacity="0.7" />
          </g>

          <circle r="18" fill="url(#gold)" />
          <circle r="10" fill="#0f5132" />
          <circle r="4" fill="#fcf6ba" />
        </g>
      </svg>
    );
  }

  return (
    <div className={`inline-flex items-center gap-3 ${className}`}>
      <MidadLogo size={size} variant="emblem" />
      <div className="flex flex-col text-right">
        <span className="text-sm sm:text-base font-extrabold tracking-wide text-[#11221d] dark:text-[#e6c687] font-kufi">
          مداد الرحمن
        </span>
        <span className="text-[10.5px] font-medium text-[#526860] dark:text-[#8ea09b] tracking-wider">
          نور — المساعد الذكي
        </span>
      </div>
    </div>
  );
};
