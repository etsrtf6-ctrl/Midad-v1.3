import React, { useState, useRef, useEffect, useId } from 'react';
import { motion, AnimatePresence } from 'motion/react';
import {
  BookOpen,
  Hourglass,
  CheckCircle2,
  MoreVertical,
  Mic,
  Send,
  StopCircle,
  MessageSquare,
  PenTool,
  Image as ImageIcon,
  Terminal,
  Share2,
  Dna,
  Settings2,
  Sun,
  Moon,
  Monitor,
} from 'lucide-react';
import noorBrainArtwork from '../assets/images/noor_assistant_artwork_1797876874942.jpg';
import {
  NOOR_QUICK_ACTIONS,
  NOOR_SUGGESTED_QUERIES,
  NoorQuickAction,
  formatHeaderHijriDate,
} from '../lib/noorTheme';
import { ViewMode } from '../types';

interface NoorAIHubViewProps {
  onSendPrompt: (prompt: string) => void;
  onNavigateView: (view: ViewMode) => void;
  onOpenAIHubTab: (tab: 'chat' | 'opencode' | 'shared' | 'image' | 'alphagenome') => void;
  onOpenMidad: () => void;
  onOpenSettings: () => void;
  onToggleTheme: () => void;
  themeMode: 'light' | 'dark' | 'auto';
}

export const NoorAtomEmblem: React.FC<{ className?: string }> = ({ className = 'w-11 h-11' }) => {
  const uid = useId().replace(/:/g, '');
  const gradId = `noorAtomGrad-${uid}`;
  const glowId = `noorGlow-${uid}`;
  return (
    <svg
      viewBox="0 0 64 64"
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
      className={className}
      aria-hidden="true"
    >
      <defs>
        <linearGradient id={gradId} x1="8" y1="8" x2="56" y2="56" gradientUnits="userSpaceOnUse">
          <stop offset="0%" stopColor="#34f5a8" />
          <stop offset="52%" stopColor="#1cc98d" />
          <stop offset="100%" stopColor="#e6c687" />
        </linearGradient>
        <filter id={glowId} x="-25%" y="-25%" width="150%" height="150%">
          <feGaussianBlur stdDeviation="2.4" result="blur" />
          <feMerge>
            <feMergeNode in="blur" />
            <feMergeNode in="SourceGraphic" />
          </feMerge>
        </filter>
      </defs>
      <g filter={`url(#${glowId})`}>
        <ellipse
          cx="32"
          cy="32"
          rx="24"
          ry="10"
          transform="rotate(0 32 32)"
          stroke={`url(#${gradId})`}
          strokeWidth="2.1"
          strokeOpacity="0.92"
        />
        <ellipse
          cx="32"
          cy="32"
          rx="24"
          ry="10"
          transform="rotate(60 32 32)"
          stroke={`url(#${gradId})`}
          strokeWidth="2.1"
          strokeOpacity="0.92"
        />
        <ellipse
          cx="32"
          cy="32"
          rx="24"
          ry="10"
          transform="rotate(120 32 32)"
          stroke={`url(#${gradId})`}
          strokeWidth="2.1"
          strokeOpacity="0.92"
        />
        <circle cx="32" cy="32" r="11.5" fill="#0d1a17" stroke={`url(#${gradId})`} strokeWidth="1.6" />
        <text
          x="32"
          y="36.2"
          textAnchor="middle"
          fill="#f3efe6"
          fontSize="12.5"
          fontWeight="700"
          fontFamily="system-ui, -apple-system, sans-serif"
          letterSpacing="0.5"
        >
          AI
        </text>
        <circle cx="56" cy="32" r="2.2" fill="#e6c687" />
        <circle cx="19" cy="12" r="2" fill="#34f5a8" />
      </g>
    </svg>
  );
};

const FiqhQAIcon: React.FC<{ className?: string }> = ({ className = 'w-7 h-7' }) => (
  <svg
    viewBox="0 0 36 36"
    fill="none"
    xmlns="http://www.w3.org/2000/svg"
    className={className}
    aria-hidden="true"
  >
    <circle cx="14" cy="15" r="9.5" stroke="#2bd496" strokeWidth="1.9" fill="rgba(43,212,150,0.08)" />
    <path d="M9.5 23.2L8.2 27L12.3 24.4" stroke="#2bd496" strokeWidth="1.9" strokeLinecap="round" strokeLinejoin="round" />
    <text
      x="14"
      y="19"
      textAnchor="middle"
      fill="#34f5a8"
      fontSize="10.5"
      fontWeight="700"
      fontFamily="system-ui, sans-serif"
    >
      Q
    </text>
    <circle cx="24" cy="22" r="7.5" fill="#0e1917" stroke="#2bd496" strokeWidth="1.7" />
    <path d="M27.8 28.4L29 31L25.6 29.2" stroke="#2bd496" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round" />
    <text
      x="24"
      y="25.5"
      textAnchor="middle"
      fill="#e6c687"
      fontSize="8.5"
      fontWeight="700"
      fontFamily="system-ui, sans-serif"
    >
      A
    </text>
  </svg>
);

const NoorFallbackBrainSvg: React.FC = () => (
  <div className="w-full h-full flex items-center justify-center bg-[#091210] relative overflow-hidden">
    <div className="absolute inset-0 bg-[radial-gradient(circle_at_35%_50%,rgba(43,212,150,0.22),transparent_52%),radial-gradient(circle_at_68%_50%,rgba(230,198,135,0.22),transparent_52%)]" />
    <NoorAtomEmblem className="w-28 h-28 relative z-10 opacity-90" />
  </div>
);

export const NoorAIHubView: React.FC<NoorAIHubViewProps> = ({
  onSendPrompt,
  onNavigateView,
  onOpenAIHubTab,
  onOpenMidad,
  onOpenSettings,
  onToggleTheme,
  themeMode,
}) => {
  const [inputValue, setInputValue] = useState('');
  const [isListening, setIsListening] = useState(false);
  const [voiceError, setVoiceError] = useState<string | null>(null);
  const [showCardMenu, setShowCardMenu] = useState(false);
  const [artworkFailed, setArtworkFailed] = useState(false);
  const [hijriLabel, setHijriLabel] = useState(() => formatHeaderHijriDate());
  const recognitionRef = useRef<any>(null);
  const menuContainerRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const interval = setInterval(() => {
      setHijriLabel(formatHeaderHijriDate());
    }, 60 * 60 * 1000);
    return () => clearInterval(interval);
  }, []);

  useEffect(() => {
    const handleOutsideClick = (event: MouseEvent) => {
      if (
        menuContainerRef.current &&
        !menuContainerRef.current.contains(event.target as Node)
      ) {
        setShowCardMenu(false);
      }
    };
    if (showCardMenu) {
      document.addEventListener('mousedown', handleOutsideClick);
    }
    return () => document.removeEventListener('mousedown', handleOutsideClick);
  }, [showCardMenu]);

  useEffect(() => {
    return () => {
      if (recognitionRef.current) {
        try {
          recognitionRef.current.stop();
        } catch {
          // Ignore stop errors on unmount
        }
      }
    };
  }, []);

  const handleActionClick = (action: NoorQuickAction) => {
    if (action.targetType === 'ai-prompt' && action.prompt) {
      onSendPrompt(action.prompt);
    } else if (action.viewMode) {
      onNavigateView(action.viewMode);
    }
  };

  const handleSubmit = (e?: React.FormEvent) => {
    if (e) e.preventDefault();
    const trimmed = inputValue.trim();
    if (!trimmed) return;
    setInputValue('');
    setVoiceError(null);
    onSendPrompt(trimmed);
  };

  const toggleVoiceInput = () => {
    setVoiceError(null);
    if (isListening && recognitionRef.current) {
      try {
        recognitionRef.current.stop();
      } catch {
        // Ignore stop error
      }
      setIsListening(false);
      return;
    }

    const SpeechRecognition =
      (window as any).SpeechRecognition || (window as any).webkitSpeechRecognition;

    if (!SpeechRecognition) {
      setVoiceError('المتصفح الحالي لا يدعم الإدخال الصوتي المباشر. يمكنك الكتابة في الحقل.');
      return;
    }

    try {
      const recognition = new SpeechRecognition();
      recognition.lang = 'ar-SA';
      recognition.interimResults = true;
      recognition.continuous = false;

      recognition.onstart = () => setIsListening(true);
      recognition.onresult = (event: any) => {
        let transcript = '';
        for (let i = 0; i < event.results.length; i++) {
          transcript += event.results[i][0].transcript;
        }
        setInputValue(transcript);
      };
      recognition.onerror = () => {
        setIsListening(false);
        setVoiceError('تعذّر التقاط الصوت، يرجى التحقق من إذن الميكروفون أو الكتابة مباشرة.');
      };
      recognition.onend = () => {
        setIsListening(false);
      };

      recognitionRef.current = recognition;
      recognition.start();
    } catch {
      setIsListening(false);
      setVoiceError('تعذّر تشغيل الميكروفون حالياً.');
    }
  };

  const renderQuickActionIcon = (id: NoorQuickAction['id']) => {
    switch (id) {
      case 'tafsir':
        return (
          <div className="w-9 h-9 sm:w-10 sm:h-10 rounded-xl bg-[#c9a45c]/16 dark:bg-[#e6c687]/10 border border-[#b68a38]/30 dark:border-[#e6c687]/25 flex items-center justify-center shrink-0 text-[#8a6523] dark:text-[#f0d69c]">
            <BookOpen className="w-[18px] h-[18px] sm:w-5 sm:h-5" strokeWidth={1.8} />
          </div>
        );
      case 'fiqh':
        return (
          <div className="w-9 h-9 sm:w-10 sm:h-10 rounded-xl bg-[#0d9968]/12 dark:bg-[#2bd496]/10 border border-[#0d9968]/25 dark:border-[#2bd496]/25 flex items-center justify-center shrink-0">
            <FiqhQAIcon className="w-6 h-6 sm:w-7 sm:h-7" />
          </div>
        );
      case 'prayer-adhkar':
        return (
          <div className="w-9 h-9 sm:w-10 sm:h-10 rounded-xl bg-[#0d9968]/12 dark:bg-[#2bd496]/10 border border-[#0d9968]/25 dark:border-[#2bd496]/25 flex items-center justify-center shrink-0 text-[#0c7f57] dark:text-[#34f5a8]">
            <Hourglass className="w-[18px] h-[18px] sm:w-5 sm:h-5" strokeWidth={1.8} />
          </div>
        );
      case 'memorize':
        return (
          <div className="w-9 h-9 sm:w-10 sm:h-10 rounded-xl bg-[#c9a45c]/16 dark:bg-[#e6c687]/10 border border-[#b68a38]/30 dark:border-[#e6c687]/25 flex items-center justify-center shrink-0 text-[#8a6523] dark:text-[#f0d69c]">
            <CheckCircle2 className="w-[18px] h-[18px] sm:w-5 sm:h-5" strokeWidth={1.8} />
          </div>
        );
    }
  };

  const hasText = inputValue.trim().length > 0;

  return (
    <section
      className="w-full max-w-[440px] md:max-w-3xl lg:max-w-[1240px] mx-auto px-3.5 sm:px-5 pt-2.5 md:pt-5 pb-28 md:pb-10"
      dir="rtl"
    >
      {/* Mobile-only top brand + Hijri row matching the reference mockup 1:1 */}
      <div className="flex md:hidden items-center justify-between gap-2 mb-2 px-0.5">
        <span className="text-[17px] font-extrabold leading-normal text-[#8a6523] dark:text-[#e6c687] font-vazir">
          مداد الرحمن
        </span>
        <span
          dir="ltr"
          className="text-[13px] font-medium text-[#526860] dark:text-[#e8e4da]/90 tracking-wide tabular-nums"
        >
          {hijriLabel}
        </span>
      </div>

      {/* Main Centered / Balanced Headline */}
      <motion.div
        initial={{ opacity: 0, y: 8 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.35 }}
        className="text-center lg:text-right mb-3.5 md:mb-6"
      >
        <h1 className="text-[23px] sm:text-[26px] lg:text-[34px] font-extrabold tracking-tight bg-gradient-to-l from-[#115e46] via-[#8a6523] to-[#b68a38] dark:from-[#f3dfb0] dark:via-[#e6c687] dark:to-[#caa258] bg-clip-text text-transparent leading-snug">
          مركز مساعد الذكاء الاصطناعي
        </h1>
      </motion.div>

      {/* Responsive Layout: faithful vertical stack on mobile, spacious 2-column studio on desktop */}
      <div className="flex flex-col lg:grid lg:grid-cols-12 lg:gap-7 lg:items-stretch gap-3.5">
        {/* Hero Card: Noor AI Assistant */}
        <motion.div
          initial={{ opacity: 0, y: 12 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.4, delay: 0.05 }}
          className="lg:col-span-6 relative rounded-[24px] bg-white/95 dark:bg-[#101a18]/92 border border-emerald-900/12 dark:border-white/[0.08] shadow-[0_16px_44px_-22px_rgba(17,28,25,0.2)] dark:shadow-[0_24px_60px_-24px_rgba(0,0,0,0.85)] overflow-visible flex flex-col"
        >
          {/* Card Header */}
          <div className="flex items-center justify-between gap-3 px-4 pt-3.5 pb-2.5">
            <div className="flex items-center gap-2.5 min-w-0">
              <NoorAtomEmblem className="w-11 h-11 shrink-0" />
              <div className="min-w-0 text-right">
                <h2 className="text-[17px] sm:text-[18px] font-bold text-[#11221d] dark:text-[#f3efe6] leading-tight truncate">
                  نور - مساعدك الإسلامي
                </h2>
                <p className="text-[12.5px] text-[#0c7f57] dark:text-[#34f5a8] font-medium leading-snug mt-0.5">
                  جاهز لمساعدتك
                </p>
              </div>
            </div>

            {/* Overflow Menu Trigger */}
            <div className="relative shrink-0" ref={menuContainerRef}>
              <button
                type="button"
                onClick={() => setShowCardMenu((prev) => !prev)}
                aria-label="خيارات المساعد"
                aria-expanded={showCardMenu}
                className="w-9 h-9 rounded-xl flex items-center justify-center text-[#526860] hover:text-[#11221d] hover:bg-emerald-900/[0.06] dark:text-[#9fb1ab] dark:hover:text-[#f3efe6] dark:hover:bg-white/[0.06] transition-colors cursor-pointer"
              >
                <MoreVertical className="w-5 h-5" />
              </button>

              <AnimatePresence>
                {showCardMenu && (
                  <motion.div
                    initial={{ opacity: 0, scale: 0.94, y: -4 }}
                    animate={{ opacity: 1, scale: 1, y: 0 }}
                    exit={{ opacity: 0, scale: 0.94, y: -4 }}
                    transition={{ duration: 0.16 }}
                    className="absolute left-0 top-11 w-56 rounded-2xl bg-[#fbfaf6] dark:bg-[#101c19] border border-[#b68a38]/25 dark:border-[#e6c687]/20 shadow-[0_20px_50px_rgba(17,28,25,0.18)] dark:shadow-[0_20px_50px_rgba(0,0,0,0.7)] py-1.5 z-50 backdrop-blur-xl"
                  >
                    <button
                      type="button"
                      onClick={() => {
                        setShowCardMenu(false);
                        onOpenAIHubTab('chat');
                      }}
                      className="w-full px-3.5 py-2.5 text-right text-sm text-[#11221d] dark:text-[#f3efe6] hover:bg-emerald-900/[0.05] dark:hover:bg-white/[0.06] flex items-center gap-2.5 transition-colors cursor-pointer"
                    >
                      <MessageSquare className="w-4 h-4 text-[#0d9968] dark:text-[#2bd496]" />
                      <span>فتح المحادثة الكاملة</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        setShowCardMenu(false);
                        onOpenMidad();
                      }}
                      className="w-full px-3.5 py-2.5 text-right text-sm text-[#11221d] dark:text-[#f3efe6] hover:bg-emerald-900/[0.05] dark:hover:bg-white/[0.06] flex items-center gap-2.5 transition-colors cursor-pointer"
                    >
                      <PenTool className="w-4 h-4 text-[#8a6523] dark:text-[#e6c687]" />
                      <span>مداد الرحمن</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        setShowCardMenu(false);
                        onOpenAIHubTab('image');
                      }}
                      className="w-full px-3.5 py-2.5 text-right text-sm text-[#11221d] dark:text-[#f3efe6] hover:bg-emerald-900/[0.05] dark:hover:bg-white/[0.06] flex items-center gap-2.5 transition-colors cursor-pointer"
                    >
                      <ImageIcon className="w-4 h-4 text-[#0d9968] dark:text-[#2bd496]" />
                      <span>مولد الصور</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        setShowCardMenu(false);
                        onOpenAIHubTab('opencode');
                      }}
                      className="w-full px-3.5 py-2.5 text-right text-sm text-[#11221d] dark:text-[#f3efe6] hover:bg-emerald-900/[0.05] dark:hover:bg-white/[0.06] flex items-center gap-2.5 transition-colors cursor-pointer"
                    >
                      <Terminal className="w-4 h-4 text-[#8a6523] dark:text-[#e6c687]" />
                      <span>مختبر OpenCode</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        setShowCardMenu(false);
                        onOpenAIHubTab('shared');
                      }}
                      className="w-full px-3.5 py-2.5 text-right text-sm text-[#11221d] dark:text-[#f3efe6] hover:bg-emerald-900/[0.05] dark:hover:bg-white/[0.06] flex items-center gap-2.5 transition-colors cursor-pointer"
                    >
                      <Share2 className="w-4 h-4 text-[#0d9968] dark:text-[#2bd496]" />
                      <span>المساحة المشتركة</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        setShowCardMenu(false);
                        onOpenAIHubTab('alphagenome');
                      }}
                      className="w-full px-3.5 py-2.5 text-right text-sm text-[#11221d] dark:text-[#f3efe6] hover:bg-emerald-900/[0.05] dark:hover:bg-white/[0.06] flex items-center gap-2.5 transition-colors cursor-pointer"
                    >
                      <Dna className="w-4 h-4 text-[#8a6523] dark:text-[#e6c687]" />
                      <span>AlphaGenome</span>
                    </button>
                    <div className="my-1 h-px bg-emerald-900/10 dark:bg-white/[0.08]" />
                    <button
                      type="button"
                      onClick={() => {
                        setShowCardMenu(false);
                        onToggleTheme();
                      }}
                      className="w-full px-3.5 py-2.5 text-right text-sm text-[#11221d] dark:text-[#f3efe6] hover:bg-emerald-900/[0.05] dark:hover:bg-white/[0.06] flex items-center justify-between transition-colors cursor-pointer"
                    >
                      <span className="flex items-center gap-2.5">
                        {themeMode === 'dark' ? (
                          <Moon className="w-4 h-4 text-[#e6c687]" />
                        ) : themeMode === 'light' ? (
                          <Sun className="w-4 h-4 text-[#9a7128]" />
                        ) : (
                          <Monitor className="w-4 h-4 text-[#0d9968] dark:text-[#2bd496]" />
                        )}
                        <span>المظهر</span>
                      </span>
                      <span className="text-xs text-[#526860] dark:text-[#8ea09b]">
                        {themeMode === 'dark' ? 'داكن' : themeMode === 'light' ? 'فاتح' : 'تلقائي'}
                      </span>
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        setShowCardMenu(false);
                        onOpenSettings();
                      }}
                      className="w-full px-3.5 py-2.5 text-right text-sm text-[#11221d] dark:text-[#f3efe6] hover:bg-emerald-900/[0.05] dark:hover:bg-white/[0.06] flex items-center gap-2.5 transition-colors cursor-pointer"
                    >
                      <Settings2 className="w-4 h-4 text-[#526860] dark:text-[#9fb1ab]" />
                      <span>الإعدادات</span>
                    </button>
                  </motion.div>
                )}
              </AnimatePresence>
            </div>
          </div>

          {/* Centerpiece Islamic Mandala & Neural Light Artwork */}
          <div className="relative mx-2.5 mb-2.5 rounded-[18px] overflow-hidden bg-transparent border border-emerald-900/15 dark:border-white/[0.06] aspect-[4/3] lg:flex-1 lg:min-h-[300px]">
            {artworkFailed ? (
              <NoorFallbackBrainSvg />
            ) : (
              <img
                src={noorBrainArtwork}
                alt="نور - مساعدك الإسلامي الذكي"
                onError={() => setArtworkFailed(true)}
                referrerPolicy="no-referrer"
                className="w-full h-full object-cover object-center select-none pointer-events-none dark:mix-blend-normal mix-blend-multiply contrast-125 brightness-110"
              />
            )}
            <div className="absolute inset-0 pointer-events-none bg-gradient-to-t from-white/70 via-transparent to-transparent dark:from-transparent dark:via-transparent dark:to-transparent" />
          </div>
        </motion.div>

        {/* Right / Secondary Column on Desktop, Below Hero on Mobile */}
        <div className="lg:col-span-6 flex flex-col justify-center gap-5">
          {/* 2x2 Quick Action Grid */}
          <motion.div
            initial={{ opacity: 0, y: 12 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.4, delay: 0.1 }}
            className="grid grid-cols-2 gap-3"
          >
            {NOOR_QUICK_ACTIONS.map((action) => {
              const isGold = action.accent === 'gold';
              return (
                <button
                  key={action.id}
                  type="button"
                  onClick={() => handleActionClick(action)}
                  className={`group text-right rounded-[18px] px-2.5 py-3 sm:px-4 sm:py-4 transition-all duration-200 cursor-pointer active:scale-[0.98] flex items-center gap-2 sm:gap-3.5 min-h-[76px] sm:min-h-[84px] ${
                    isGold ? 'noor-card-gold' : 'noor-card-emerald'
                  }`}
                >
                  {renderQuickActionIcon(action.id)}
                  <div className="min-w-0 flex-1">
                    <div className="text-[13.5px] sm:text-[15.5px] font-bold text-[#11221d] dark:text-[#f3efe6] leading-tight group-hover:text-black dark:group-hover:text-white transition-colors truncate">
                      {action.title}
                    </div>
                    <div className="text-[10.5px] sm:text-[12px] text-[#526860] dark:text-[#9fb1ab] leading-snug mt-1 truncate">
                      {action.subtitle}
                    </div>
                  </div>
                </button>
              );
            })}
          </motion.div>

          {/* Suggested Queries Section */}
          <motion.div
            initial={{ opacity: 0, y: 12 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.4, delay: 0.15 }}
            className="space-y-2.5"
          >
            <h3 className="text-[16px] sm:text-[17px] font-bold text-[#11221d] dark:text-[#f3efe6] text-right px-0.5">
              استفسارات مقترحة
            </h3>
            <div className="relative">
              <div className="flex gap-2 overflow-x-auto hide-scrollbar pb-1 -mx-0.5 px-0.5 pl-6 lg:pl-0 lg:flex-wrap lg:overflow-visible lg:gap-2">
                {NOOR_SUGGESTED_QUERIES.map((query) => (
                  <button
                    key={query.id}
                    type="button"
                    onClick={() => onSendPrompt(query.prompt)}
                    className="shrink-0 whitespace-nowrap min-h-[36px] px-3.5 py-1.5 rounded-xl bg-white/90 hover:bg-emerald-50 border border-emerald-900/12 hover:border-[#0d9968]/45 text-[12.5px] font-semibold text-[#1e352e] hover:text-[#0c7f57] dark:bg-[#111b19]/90 dark:hover:bg-[#172824] dark:border-white/[0.11] dark:hover:border-[#2bd496]/45 dark:text-[#e8e4da] dark:hover:text-white transition-all cursor-pointer active:scale-95"
                  >
                    {query.label}
                  </button>
                ))}
              </div>
              <div
                aria-hidden="true"
                className="lg:hidden pointer-events-none absolute inset-y-0 left-0 w-7 bg-gradient-to-r from-[#f7f4ec] dark:from-[#08100f] to-transparent"
              />
            </div>
          </motion.div>

          {/* Input Bar + Glowing Emerald Microphone / Send Button */}
          <motion.form
            initial={{ opacity: 0, y: 12 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.4, delay: 0.2 }}
            onSubmit={handleSubmit}
            className="space-y-1.5"
          >
            <div className="flex items-center gap-2.5">
              <div className="flex-1 min-w-0 relative">
                <input
                  type="text"
                  value={inputValue}
                  onChange={(e) => {
                    setInputValue(e.target.value);
                    if (voiceError) setVoiceError(null);
                  }}
                  placeholder='تحدث مع مساعد "نور"...'
                  aria-label='تحدث مع مساعد نور'
                  dir="rtl"
                  className="w-full h-12 rounded-2xl bg-white/95 dark:bg-[#101917]/95 border border-emerald-900/15 dark:border-white/[0.1] focus:border-[#0d9968]/60 dark:focus:border-[#2bd496]/55 focus:ring-2 focus:ring-[#0d9968]/15 dark:focus:ring-[#2bd496]/15 px-4 text-[14px] text-[#11221d] dark:text-[#f3efe6] placeholder:text-[#526860]/75 dark:placeholder:text-[#8ea09b] outline-none transition-all shadow-xs"
                />
              </div>

              <button
                type={hasText ? 'submit' : 'button'}
                onClick={hasText ? undefined : toggleVoiceInput}
                aria-label={
                  hasText
                    ? 'إرسال السؤال لمساعد نور'
                    : isListening
                    ? 'إيقاف الاستماع الصوتي'
                    : 'التحدث الصوتي مع مساعد نور'
                }
                className={`w-12 h-12 rounded-full shrink-0 flex items-center justify-center transition-all cursor-pointer active:scale-95 ${
                  isListening
                    ? 'bg-rose-500 text-white shadow-[0_0_24px_rgba(244,63,94,0.65)] animate-pulse'
                    : 'noor-mic-glow text-white dark:text-[#052016]'
                }`}
              >
                {hasText ? (
                  <Send className="w-5 h-5 rtl:-scale-x-100" strokeWidth={2.2} />
                ) : isListening ? (
                  <StopCircle className="w-5 h-5" strokeWidth={2.2} />
                ) : (
                  <Mic className="w-5 h-5" strokeWidth={2.2} />
                )}
              </button>
            </div>

            {voiceError && (
              <p className="text-[11.5px] text-[#8a6523] dark:text-[#f0d69c] text-right px-2 leading-snug">
                {voiceError}
              </p>
            )}
          </motion.form>
        </div>
      </div>
    </section>
  );
};
