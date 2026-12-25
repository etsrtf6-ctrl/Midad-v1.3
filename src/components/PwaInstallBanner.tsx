import React, { useEffect, useRef, useState } from 'react';
import { Download, Smartphone, X } from 'lucide-react';

export const PwaInstallBanner: React.FC = () => {
  const [deferredPrompt, setDeferredPrompt] = useState<any>(() =>
    typeof window !== 'undefined' ? (window as any).__deferredPWAInstallPrompt || null : null
  );
  const [isVisible, setIsVisible] = useState(false);
  const [isFading, setIsFading] = useState(false);
  const [isIOS, setIsIOS] = useState(false);
  const [isStandalone, setIsStandalone] = useState(false);
  const hideTimersRef = useRef<number[]>([]);

  const clearHideTimers = () => {
    hideTimersRef.current.forEach((id) => window.clearTimeout(id));
    hideTimersRef.current = [];
  };

  const dismissWithFade = (immediate = false) => {
    clearHideTimers();
    if (immediate) {
      setIsFading(true);
      const t = window.setTimeout(() => setIsVisible(false), 450);
      hideTimersRef.current.push(t);
      return;
    }
    // Fade smoothly after 2 seconds for eye comfort, then unmount
    const fadeTimer = window.setTimeout(() => {
      setIsFading(true);
      const unmountTimer = window.setTimeout(() => {
        setIsVisible(false);
      }, 700);
      hideTimersRef.current.push(unmountTimer);
    }, 2000);
    hideTimersRef.current.push(fadeTimer);
  };

  const triggerBanner = () => {
    try {
      if (window.sessionStorage.getItem('midad_pwa_banner_seen') === '1') {
        return;
      }
      window.sessionStorage.setItem('midad_pwa_banner_seen', '1');
    } catch {
      // ignore storage errors
    }
    setIsFading(false);
    setIsVisible(true);
    dismissWithFade(false);
  };

  useEffect(() => {
    const standalone =
      window.matchMedia('(display-mode: standalone)').matches ||
      (navigator as any).standalone === true;
    setIsStandalone(standalone);

    const userAgent = window.navigator.userAgent.toLowerCase();
    const ios = /iphone|ipad|ipod/.test(userAgent);
    setIsIOS(ios);

    if (standalone) return;

    const existingPrompt = (window as any).__deferredPWAInstallPrompt;
    if (existingPrompt) {
      setDeferredPrompt(existingPrompt);
      triggerBanner();
    } else {
      // Show a brief, gentle install hint once per session after initial settle
      const initialTimer = window.setTimeout(() => {
        triggerBanner();
      }, 9000);
      hideTimersRef.current.push(initialTimer);
    }

    const handleBeforeInstallPrompt = (e: Event) => {
      e.preventDefault();
      setDeferredPrompt(e);
      triggerBanner();
    };

    const handleCustomAvailable = () => {
      const promptObj = (window as any).__deferredPWAInstallPrompt;
      if (promptObj) {
        setDeferredPrompt(promptObj);
      }
    };

    const handleAppInstalled = () => {
      setDeferredPrompt(null);
      dismissWithFade(true);
    };

    window.addEventListener('beforeinstallprompt', handleBeforeInstallPrompt);
    window.addEventListener('midad:pwa-install-available', handleCustomAvailable);
    window.addEventListener('appinstalled', handleAppInstalled);

    return () => {
      window.removeEventListener('beforeinstallprompt', handleBeforeInstallPrompt);
      window.removeEventListener('midad:pwa-install-available', handleCustomAvailable);
      window.removeEventListener('appinstalled', handleAppInstalled);
      clearHideTimers();
    };
  }, []);

  const handleInstallClick = async () => {
    const promptToUse = deferredPrompt || (window as any).__deferredPWAInstallPrompt;
    if (!promptToUse) return;
    clearHideTimers();
    await promptToUse.prompt();
    const choiceResult = await promptToUse.userChoice;
    if (choiceResult.outcome === 'accepted') {
      setIsVisible(false);
    } else {
      dismissWithFade(true);
    }
    setDeferredPrompt(null);
    (window as any).__deferredPWAInstallPrompt = null;
  };

  if (isStandalone || !isVisible) return null;

  return (
    <div
      dir="rtl"
      className={`fixed top-3 md:top-auto md:bottom-5 left-3 right-3 sm:right-auto sm:left-5 sm:w-96 z-[46] rounded-2xl border p-3.5 shadow-xl backdrop-blur-md flex items-start gap-3 transition-all duration-500 ease-out bg-[#fbfaf6]/95 text-[#11221d] border-emerald-900/15 dark:bg-[#0d1715]/95 dark:text-[#f3efe6] dark:border-[#2bd496]/25 ${
        isFading
          ? 'opacity-0 translate-y-2 scale-[0.98] pointer-events-none'
          : 'opacity-98 translate-y-0 scale-100'
      }`}
    >
      <div className="p-2 rounded-xl bg-[#0d8a60]/12 dark:bg-[#2bd496]/15 text-[#0c7f57] dark:text-[#34f5a8] shrink-0">
        <Smartphone size={20} />
      </div>
      <div className="flex-1 min-w-0 space-y-1">
        <div className="flex items-center justify-between gap-2">
          <h4 className="font-bold text-xs sm:text-sm text-[#11221d] dark:text-[#e6c687] font-vazir leading-relaxed">
            تثبيت تطبيق مداد الرحمن
          </h4>
          <button
            type="button"
            onClick={() => dismissWithFade(true)}
            aria-label="إغلاق"
            className="p-1 rounded-lg hover:bg-emerald-900/10 dark:hover:bg-white/10 text-[#526860] dark:text-[#9fb1ab] transition-colors shrink-0 cursor-pointer"
          >
            <X size={15} />
          </button>
        </div>
        <p className="text-[11px] text-[#526860] dark:text-[#9fb1ab] leading-relaxed">
          {isIOS
            ? 'للتثبيت: اضغط على زر المشاركة (Share) في سفاري ثم «إضافة إلى الشاشة الرئيسية».'
            : 'ثبّت التطبيق على جهازك من قائمة المتصفح (النقاط الثلاث) لتجربة سريعة ومريحة.'}
        </p>
        {!isIOS && deferredPrompt && (
          <button
            type="button"
            onClick={handleInstallClick}
            className="mt-1.5 w-full py-1.5 px-3 bg-[#0d8a60] hover:bg-[#0a6d4c] dark:bg-[#2bd496] dark:hover:bg-[#34f5a8] text-white dark:text-[#052016] font-semibold rounded-xl text-xs flex items-center justify-center gap-1.5 transition-colors shadow-sm cursor-pointer"
          >
            <Download size={14} />
            تثبيت التطبيق الآن
          </button>
        )}
      </div>
    </div>
  );
};
