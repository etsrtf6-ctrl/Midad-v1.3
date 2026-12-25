import React, { useEffect, useState } from 'react';
import { Home, BookOpen, Compass, MoreHorizontal, Settings2, Sun, Moon, Monitor } from 'lucide-react';
import { NoorNavTab, formatHeaderHijriDate } from '../lib/noorTheme';
import { PWAInstallButton } from './PWAInstallButton';

interface NoorNavProps {
  activeTab: NoorNavTab;
  onSelectTab: (tab: NoorNavTab) => void;
}

interface NoorDesktopNavProps extends NoorNavProps {
  onOpenSettings: () => void;
  onToggleTheme: () => void;
  themeMode: 'light' | 'dark' | 'auto';
}

const VoiceHeadIcon: React.FC<{ active: boolean; className?: string }> = ({
  active,
  className = 'w-6 h-6',
}) => (
  <svg
    viewBox="0 0 28 28"
    fill="none"
    xmlns="http://www.w3.org/2000/svg"
    className={className}
    aria-hidden="true"
  >
    <path
      d="M15.4 6.2C11.4 6.2 8.2 9.4 8.2 13.4C8.2 15.6 9.2 17.6 10.8 18.9V21.8H16.2V19.6H18.1C19.2 19.6 20 18.8 20 17.7V16.2L21.3 15.4C21.8 15.1 21.8 14.3 21.3 14L20 13.2C19.9 9.3 18.3 6.2 15.4 6.2Z"
      fill={active ? 'currentColor' : 'none'}
      stroke="currentColor"
      strokeWidth={active ? '1.3' : '1.7'}
      strokeLinejoin="round"
    />
    <path
      d="M22.8 10.8C23.9 12.1 23.9 15.5 22.8 16.8"
      stroke="currentColor"
      strokeWidth="1.6"
      strokeLinecap="round"
    />
    <path
      d="M5.4 10.8C4.3 12.1 4.3 15.5 5.4 16.8"
      stroke="currentColor"
      strokeWidth="1.6"
      strokeLinecap="round"
    />
    <path
      d="M3.1 8.8C1.7 11.4 1.7 16.2 3.1 18.8"
      stroke="currentColor"
      strokeOpacity={active ? '0.65' : '0.5'}
      strokeWidth="1.5"
      strokeLinecap="round"
    />
  </svg>
);

const NAV_ITEMS: { id: NoorNavTab; label: string }[] = [
  { id: 'home', label: 'الرئيسية' },
  { id: 'quran', label: 'القرآن' },
  { id: 'assistant', label: 'المساعد' },
  { id: 'qibla', label: 'القبلة' },
  { id: 'more', label: 'المزيد' },
];

const renderNavIcon = (id: NoorNavTab, active: boolean, sizeClass = 'w-5 h-5') => {
  switch (id) {
    case 'home':
      return <Home className={sizeClass} strokeWidth={active ? 2.2 : 1.75} />;
    case 'quran':
      return <BookOpen className={sizeClass} strokeWidth={active ? 2.2 : 1.75} />;
    case 'assistant':
      return <VoiceHeadIcon active={active} className={sizeClass === 'w-5 h-5' ? 'w-[25px] h-[25px]' : 'w-5 h-5'} />;
    case 'qibla':
      return <Compass className={sizeClass} strokeWidth={active ? 2.2 : 1.75} />;
    case 'more':
      return <MoreHorizontal className={sizeClass} strokeWidth={active ? 2.2 : 1.75} />;
  }
};

export const NoorBottomNav: React.FC<NoorNavProps> = ({ activeTab, onSelectTab }) => {
  return (
    <nav
      aria-label="التنقل الرئيسي"
      dir="rtl"
      className="md:hidden fixed bottom-0 inset-x-0 z-40 bg-[#fbfaf6]/95 dark:bg-[#091110]/96 backdrop-blur-xl border-t border-emerald-900/12 dark:border-white/[0.08] px-1.5 pb-[max(env(safe-area-inset-bottom),6px)] shadow-[0_-10px_28px_rgba(17,28,25,0.08)] dark:shadow-[0_-10px_30px_rgba(0,0,0,0.5)] transition-colors duration-300"
    >
      <div className="max-w-[460px] mx-auto grid grid-cols-5 items-stretch">
        {NAV_ITEMS.map((item) => {
          const isActive = activeTab === item.id;
          const isAssistant = item.id === 'assistant';
          return (
            <button
              key={item.id}
              type="button"
              onClick={() => onSelectTab(item.id)}
              aria-current={isActive ? 'page' : undefined}
              className={`relative flex flex-col items-center justify-center gap-1 min-h-[60px] px-1 pt-2 pb-1 transition-colors cursor-pointer whitespace-nowrap shrink-0 ${
                isActive
                  ? isAssistant
                    ? 'text-[#0c875d] dark:text-[#34f5a8]'
                    : 'text-[#8a6523] dark:text-[#e6c687]'
                  : 'text-[#526860] hover:text-[#11221d] dark:text-[#b7b1a1]/80 dark:hover:text-[#e8e4da]'
              }`}
            >
              {isActive && (
                <span
                  className={`absolute top-0 inset-x-3 h-[2.5px] rounded-full ${
                    isAssistant
                      ? 'bg-[#0d9968] dark:bg-[#2bd496] shadow-[0_0_10px_rgba(13,153,104,0.45)] dark:shadow-[0_0_12px_#2bd496]'
                      : 'bg-[#b68a38] dark:bg-[#e6c687] shadow-[0_0_8px_rgba(182,138,56,0.4)] dark:shadow-[0_0_10px_rgba(230,198,135,0.65)]'
                  }`}
                />
              )}
              <span
                className={`flex items-center justify-center h-6 ${
                  isActive && isAssistant ? 'noor-tab-glow' : ''
                }`}
              >
                {renderNavIcon(item.id, isActive, 'w-[22px] h-[22px]')}
              </span>
              <span className="text-[11px] font-semibold leading-none tracking-tight">
                {item.label}
              </span>
            </button>
          );
        })}
      </div>
    </nav>
  );
};

export const NoorDesktopNav: React.FC<NoorDesktopNavProps> = ({
  activeTab,
  onSelectTab,
  onOpenSettings,
  onToggleTheme,
  themeMode,
}) => {
  const [hijriLabel, setHijriLabel] = useState(() => formatHeaderHijriDate());

  useEffect(() => {
    const interval = setInterval(() => setHijriLabel(formatHeaderHijriDate()), 60 * 60 * 1000);
    return () => clearInterval(interval);
  }, []);

  return (
    <header
      dir="rtl"
      className="hidden md:block sticky top-0 z-40 w-full bg-[#fbfaf6]/92 dark:bg-[#08100f]/90 backdrop-blur-xl border-b border-emerald-900/10 dark:border-white/[0.07] transition-colors duration-300"
    >
      <div className="max-w-[1240px] mx-auto px-4 lg:px-5 h-16 flex items-center justify-between gap-2 lg:gap-4">
        {/* Start Zone (Right in RTL): Brand + Hijri */}
        <div className="flex items-center gap-2.5 lg:gap-3 min-w-0 shrink-0">
          <button
            type="button"
            onClick={() => onSelectTab('assistant')}
            className="min-h-[38px] px-2 py-1.5 -mr-2 rounded-lg text-base lg:text-lg font-extrabold leading-normal text-[#8a6523] hover:text-[#6f4f18] dark:text-[#e6c687] font-vazir whitespace-nowrap shrink-0 cursor-pointer dark:hover:text-[#f3dfb0] transition-colors inline-flex items-center"
          >
            مداد الرحمن
          </button>
          <span className="hidden lg:inline-block h-4 w-px bg-emerald-900/15 dark:bg-white/[0.12] shrink-0" />
          <span
            dir="ltr"
            className="hidden lg:inline-block text-xs font-medium text-[#526860] dark:text-[#9fb1ab] whitespace-nowrap shrink-0 tabular-nums"
          >
            {hijriLabel}
          </span>
        </div>

        {/* Center Zone: Primary Navigation */}
        <nav aria-label="التنقل الرئيسي لسطح المكتب" className="flex items-center justify-center gap-1 min-w-0">
          {NAV_ITEMS.map((item) => {
            const isActive = activeTab === item.id;
            const isAssistant = item.id === 'assistant';
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => onSelectTab(item.id)}
                aria-current={isActive ? 'page' : undefined}
                className={`relative px-2.5 lg:px-3.5 py-2 rounded-xl flex items-center gap-1.5 text-[12.5px] lg:text-[13px] font-bold whitespace-nowrap shrink-0 transition-all cursor-pointer ${
                  isActive
                    ? isAssistant
                      ? 'bg-[#0d9968]/12 text-[#0c7f57] border border-[#0d9968]/35 dark:bg-[#2bd496]/14 dark:text-[#34f5a8] dark:border-[#2bd496]/35'
                      : 'bg-[#c9a45c]/16 text-[#7d5a1e] border border-[#b68a38]/40 dark:bg-[#e6c687]/14 dark:text-[#f0d69c] dark:border-[#e6c687]/35'
                    : 'text-[#526860] border border-transparent hover:text-[#11221d] hover:bg-emerald-900/[0.05] dark:text-[#b7b1a1] dark:hover:text-[#f3efe6] dark:hover:bg-white/[0.05]'
                }`}
              >
                {renderNavIcon(item.id, isActive, 'w-4 h-4')}
                <span>{item.label}</span>
              </button>
            );
          })}
        </nav>

        {/* End Zone (Left in RTL): Utility Controls */}
        <div className="flex items-center justify-end gap-1.5 lg:gap-2 shrink-0">
          <PWAInstallButton />
          <button
            type="button"
            onClick={onToggleTheme}
            title={
              themeMode === 'dark'
                ? 'الوضع الداكن'
                : themeMode === 'light'
                ? 'الوضع الفاتح'
                : 'المظهر التلقائي'
            }
            aria-label="تبديل المظهر"
            className="w-9 h-9 rounded-xl bg-emerald-900/[0.04] hover:bg-emerald-900/[0.09] border border-emerald-900/12 text-[#8a6523] dark:bg-white/[0.04] dark:hover:bg-white/[0.09] dark:border-white/[0.08] dark:text-[#e6c687] flex items-center justify-center transition-colors cursor-pointer shrink-0"
          >
            {themeMode === 'dark' ? (
              <Moon className="w-4 h-4" />
            ) : themeMode === 'light' ? (
              <Sun className="w-4 h-4" />
            ) : (
              <Monitor className="w-4 h-4 text-[#0d9968] dark:text-[#2bd496]" />
            )}
          </button>
          <button
            type="button"
            onClick={onOpenSettings}
            title="الإعدادات"
            aria-label="الإعدادات"
            aria-haspopup="dialog"
            className="w-9 h-9 rounded-xl bg-emerald-900/[0.04] hover:bg-emerald-900/[0.09] border border-emerald-900/12 text-[#11221d] dark:bg-white/[0.04] dark:hover:bg-white/[0.09] dark:border-white/[0.08] dark:text-[#e8e4da] flex items-center justify-center transition-colors cursor-pointer shrink-0"
          >
            <Settings2 className="w-4 h-4" />
          </button>
        </div>
      </div>
    </header>
  );
};
