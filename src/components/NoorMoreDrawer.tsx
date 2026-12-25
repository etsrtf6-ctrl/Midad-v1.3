import React from 'react';
import { motion, AnimatePresence } from 'motion/react';
import {
  X,
  PenTool,
  Heart,
  Hash,
  Calendar,
  Bookmark,
  Image as ImageIcon,
  Sparkles,
  Terminal,
  Share2,
  Dna,
  Settings2,
  BookOpen,
  Sun,
  Moon,
  Monitor,
} from 'lucide-react';
import { ViewMode } from '../types';
import { PWAInstallButton } from './PWAInstallButton';
import { useModalBehavior } from '../hooks/useModalBehavior';

interface NoorMoreDrawerProps {
  isOpen: boolean;
  onClose: () => void;
  onNavigateView: (view: ViewMode) => void;
  onOpenMidad: () => void;
  onOpenAIHubTab: (tab: 'chat' | 'opencode' | 'shared' | 'image' | 'alphagenome') => void;
  onOpenSettings: () => void;
  onOpenGuide: () => void;
  onOpenSpiritualVision: () => void;
  onToggleTheme: () => void;
  themeMode: 'light' | 'dark' | 'auto';
}

interface DrawerItem {
  id: string;
  label: string;
  subtitle: string;
  icon: React.ReactNode;
  accent: 'gold' | 'emerald';
  action: () => void;
}

export const NoorMoreDrawer: React.FC<NoorMoreDrawerProps> = ({
  isOpen,
  onClose,
  onNavigateView,
  onOpenMidad,
  onOpenAIHubTab,
  onOpenSettings,
  onOpenGuide,
  onOpenSpiritualVision,
  onToggleTheme,
  themeMode,
}) => {
  useModalBehavior(isOpen, onClose);

  const wrap = (fn: () => void) => () => {
    onClose();
    fn();
  };

  const items: DrawerItem[] = [
    {
      id: 'midad',
      label: 'مداد الرحمن',
      subtitle: 'المصحف والكتابة التفاعلية',
      icon: <PenTool className="w-5 h-5" />,
      accent: 'gold',
      action: wrap(onOpenMidad),
    },
    {
      id: 'duas',
      label: 'الأدعية والأذكار',
      subtitle: 'أدعية مأثورة وأذكار اليوم',
      icon: <Heart className="w-5 h-5" />,
      accent: 'emerald',
      action: wrap(() => onNavigateView('duas')),
    },
    {
      id: 'tasbih',
      label: 'السبحة',
      subtitle: 'عداد الذكر والتسبيح',
      icon: <Hash className="w-5 h-5" />,
      accent: 'emerald',
      action: wrap(() => onNavigateView('tasbih')),
    },
    {
      id: 'calendar',
      label: 'اليومية الهجرية',
      subtitle: 'المناسبات والتقويم الإسلامي',
      icon: <Calendar className="w-5 h-5" />,
      accent: 'gold',
      action: wrap(() => onNavigateView('calendar')),
    },
    {
      id: 'bookmarks',
      label: 'المحفوظات',
      subtitle: 'الآيات والعلامات المرجعية',
      icon: <Bookmark className="w-5 h-5" />,
      accent: 'gold',
      action: wrap(() => onNavigateView('bookmarks')),
    },
    {
      id: 'image-gen',
      label: 'مولد الصور',
      subtitle: 'تصميم بطاقات ولوحات إسلامية',
      icon: <ImageIcon className="w-5 h-5" />,
      accent: 'emerald',
      action: wrap(() => onOpenAIHubTab('image')),
    },
    {
      id: 'vision',
      label: 'رؤية روحية',
      subtitle: 'إشراقة وتأمل قرآني لحظي',
      icon: <Sparkles className="w-5 h-5" />,
      accent: 'emerald',
      action: wrap(onOpenSpiritualVision),
    },
    {
      id: 'opencode',
      label: 'مختبر OpenCode',
      subtitle: 'وحدة التحكم البرمجية الذكية',
      icon: <Terminal className="w-5 h-5" />,
      accent: 'gold',
      action: wrap(() => onOpenAIHubTab('opencode')),
    },
    {
      id: 'shared',
      label: 'المساحة المشتركة',
      subtitle: 'لوحة الرسائل والعلامات',
      icon: <Share2 className="w-5 h-5" />,
      accent: 'gold',
      action: wrap(() => onOpenAIHubTab('shared')),
    },
    {
      id: 'alphagenome',
      label: 'AlphaGenome',
      subtitle: 'مختبر التحليل الجينومي العلمي',
      icon: <Dna className="w-5 h-5" />,
      accent: 'emerald',
      action: wrap(() => onOpenAIHubTab('alphagenome')),
    },
    {
      id: 'settings',
      label: 'الإعدادات',
      subtitle: 'القرّاء، الخطوط، ومزودي الذكاء',
      icon: <Settings2 className="w-5 h-5" />,
      accent: 'emerald',
      action: wrap(onOpenSettings),
    },
    {
      id: 'guide',
      label: 'دليل الاستخدام',
      subtitle: 'شرح ميزات المنصة والاختصارات',
      icon: <BookOpen className="w-5 h-5" />,
      accent: 'gold',
      action: wrap(onOpenGuide),
    },
  ];

  return (
    <AnimatePresence>
      {isOpen && (
        <div className="fixed inset-0 z-50 flex items-end md:items-center justify-center" dir="rtl">
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.2 }}
            onClick={onClose}
            className="absolute inset-0 bg-emerald-950/35 dark:bg-black/70 backdrop-blur-sm"
          />

          <motion.div
            role="dialog"
            aria-modal="true"
            aria-label="المزيد من أقسام مداد الرحمن"
            initial={{ opacity: 0, y: 40, scale: 0.98 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: 40, scale: 0.98 }}
            transition={{ type: 'spring', damping: 28, stiffness: 320 }}
            className="relative w-full md:max-w-2xl max-h-[85dvh] rounded-t-[28px] md:rounded-[28px] bg-[#fbfaf6] dark:bg-[#0d1715] border border-[#b68a38]/30 dark:border-[#e6c687]/20 shadow-[0_-20px_50px_rgba(17,28,25,0.18)] dark:shadow-[0_-20px_60px_rgba(0,0,0,0.75)] flex flex-col overflow-hidden transition-colors"
          >
            {/* Mobile Drag Handle */}
            <div className="md:hidden flex justify-center pt-2.5 pb-1">
              <div className="w-10 h-1 rounded-full bg-emerald-900/15 dark:bg-white/15" />
            </div>

            {/* Header */}
            <div className="flex items-center justify-between gap-3 px-5 pt-3 pb-3.5 border-b border-emerald-900/10 dark:border-white/[0.08]">
              <div className="text-right">
                <h2 className="text-lg font-extrabold leading-normal text-[#8a6523] dark:text-[#e6c687] font-vazir">
                  المزيد من الأدوات
                </h2>
                <p className="text-xs text-[#526860] dark:text-[#8ea09b] mt-0.5">
                  كافة أقسام منصة مداد الرحمن في مكان واحد
                </p>
              </div>
              <button
                type="button"
                onClick={onClose}
                aria-label="إغلاق القائمة"
                className="w-9 h-9 rounded-xl bg-emerald-900/[0.05] hover:bg-emerald-900/[0.1] border border-emerald-900/12 text-[#11221d] dark:bg-white/[0.05] dark:hover:bg-white/[0.1] dark:border-white/[0.08] dark:text-[#e8e4da] flex items-center justify-center transition-colors cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            {/* Grid of Secondary Tools */}
            <div className="relative flex-1 min-h-0 flex flex-col">
              <div className="flex-1 overflow-y-auto custom-scrollbar p-4 sm:p-5 pb-7">
                <div className="grid grid-cols-2 sm:grid-cols-3 gap-2.5 sm:gap-3">
                  {items.map((item) => {
                    const isGold = item.accent === 'gold';
                    return (
                      <button
                        key={item.id}
                        type="button"
                        onClick={item.action}
                        className={`text-right rounded-2xl p-3 sm:p-3.5 transition-all cursor-pointer active:scale-[0.97] flex flex-col gap-2 min-h-[88px] ${
                          isGold ? 'noor-card-gold' : 'noor-card-emerald'
                        }`}
                      >
                        <div
                          className={`w-9 h-9 rounded-xl flex items-center justify-center ${
                            isGold
                              ? 'bg-[#c9a45c]/16 text-[#8a6523] border border-[#b68a38]/30 dark:bg-[#e6c687]/12 dark:text-[#f0d69c] dark:border-[#e6c687]/25'
                              : 'bg-[#0d9968]/12 text-[#0c7f57] border border-[#0d9968]/25 dark:bg-[#2bd496]/12 dark:text-[#34f5a8] dark:border-[#2bd496]/25'
                          }`}
                        >
                          {item.icon}
                        </div>
                        <div>
                          <div className="text-[13.5px] font-bold text-[#11221d] dark:text-[#f3efe6] leading-tight">
                            {item.label}
                          </div>
                          <div className="text-[11px] text-[#526860] dark:text-[#8ea09b] leading-snug mt-0.5 line-clamp-1">
                            {item.subtitle}
                          </div>
                        </div>
                      </button>
                    );
                  })}
                </div>
              </div>
              <div
                aria-hidden="true"
                className="pointer-events-none absolute bottom-0 inset-x-0 h-6 bg-gradient-to-t from-[#fbfaf6] dark:from-[#0d1715] to-transparent"
              />
            </div>

            {/* Footer Controls */}
            <div className="px-5 py-3.5 border-t border-emerald-900/10 dark:border-white/[0.08] bg-[#f2efe6] dark:bg-[#0a1311] flex items-center justify-between gap-3 flex-wrap">
              <button
                type="button"
                onClick={onToggleTheme}
                className="flex items-center gap-2 px-3.5 py-2 rounded-xl bg-white hover:bg-emerald-50 border border-emerald-900/12 text-[#11221d] dark:bg-white/[0.05] dark:hover:bg-white/[0.1] dark:border-white/[0.09] text-sm font-semibold dark:text-[#f3efe6] transition-colors cursor-pointer"
              >
                {themeMode === 'dark' ? (
                  <Moon className="w-4 h-4 text-[#e6c687]" />
                ) : themeMode === 'light' ? (
                  <Sun className="w-4 h-4 text-[#9a7128]" />
                ) : (
                  <Monitor className="w-4 h-4 text-[#0d9968] dark:text-[#2bd496]" />
                )}
                <span>
                  المظهر:{' '}
                  {themeMode === 'dark'
                    ? 'الليلي'
                    : themeMode === 'light'
                    ? 'النهاري'
                    : 'التلقائي'}
                </span>
              </button>

              <PWAInstallButton />
            </div>
          </motion.div>
        </div>
      )}
    </AnimatePresence>
  );
};
