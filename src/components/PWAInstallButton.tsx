import React, { useEffect, useState } from 'react';
import { Download, Smartphone, X } from 'lucide-react';
import { useModalBehavior } from '../hooks/useModalBehavior';

interface BeforeInstallPromptEvent extends Event {
  prompt: () => Promise<void>;
  userChoice: Promise<{ outcome: 'accepted' | 'dismissed'; platform: string }>;
}

export const PWAInstallButton: React.FC = () => {
  const [deferredPrompt, setDeferredPrompt] = useState<BeforeInstallPromptEvent | null>(() =>
    typeof window !== 'undefined' ? (window as any).__deferredPWAInstallPrompt || null : null
  );
  const [isInstalled, setIsInstalled] = useState(false);
  const [isIOS, setIsIOS] = useState(false);
  const [showIOSGuide, setShowIOSGuide] = useState(false);

  useModalBehavior(showIOSGuide, () => setShowIOSGuide(false));

  useEffect(() => {
    const isStandalone =
      window.matchMedia('(display-mode: standalone)').matches ||
      (window.navigator as unknown as { standalone?: boolean }).standalone === true;
    setIsInstalled(isStandalone);

    const userAgent = window.navigator.userAgent.toLowerCase();
    const isIOSDevice = /iphone|ipad|ipod/.test(userAgent);
    setIsIOS(isIOSDevice);

    const existingPrompt = (window as any).__deferredPWAInstallPrompt;
    if (existingPrompt) {
      setDeferredPrompt(existingPrompt);
    }

    const handleBeforeInstallPrompt = (e: Event) => {
      e.preventDefault();
      setDeferredPrompt(e as BeforeInstallPromptEvent);
    };

    const handleCustomAvailable = () => {
      const promptObj = (window as any).__deferredPWAInstallPrompt;
      if (promptObj) {
        setDeferredPrompt(promptObj as BeforeInstallPromptEvent);
      }
    };

    const handleAppInstalled = () => {
      setIsInstalled(true);
      setDeferredPrompt(null);
    };

    window.addEventListener('beforeinstallprompt', handleBeforeInstallPrompt);
    window.addEventListener('midad:pwa-install-available', handleCustomAvailable);
    window.addEventListener('appinstalled', handleAppInstalled);

    return () => {
      window.removeEventListener('beforeinstallprompt', handleBeforeInstallPrompt);
      window.removeEventListener('midad:pwa-install-available', handleCustomAvailable);
      window.removeEventListener('appinstalled', handleAppInstalled);
    };
  }, []);

  const handleInstall = async () => {
    if (!deferredPrompt) return;
    await deferredPrompt.prompt();
    const { outcome } = await deferredPrompt.userChoice;
    if (outcome === 'accepted') {
      setIsInstalled(true);
      setDeferredPrompt(null);
    }
  };

  if (isInstalled) {
    return null;
  }

  if (isInstallable(deferredPrompt) || isIOS) {
    return (
      <>
        <button
          type="button"
          onClick={() => {
            if (isIOS) {
              setShowIOSGuide(true);
            } else {
              handleInstall();
            }
          }}
          className="flex items-center gap-2 px-3 py-1.5 bg-[#0d8a60] hover:bg-[#0b7450] dark:bg-[#2bd496] dark:hover:bg-[#34f5a8] text-white dark:text-[#052016] rounded-xl text-xs font-bold shadow-sm transition-all active:scale-95 cursor-pointer"
          title="تثبيت التطبيق على الجهاز"
        >
          <Download size={15} />
          <span className="hidden sm:inline">تثبيت التطبيق</span>
        </button>

        {showIOSGuide && (
          <div
            role="dialog"
            aria-modal="true"
            aria-label="تثبيت التطبيق على آيفون وآيباد"
            onClick={(e) => {
              if (e.target === e.currentTarget) setShowIOSGuide(false);
            }}
            className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 backdrop-blur-xs p-4"
          >
            <div className="w-full max-w-sm rounded-2xl bg-[#fbfaf6] dark:bg-[#101a18] border border-emerald-900/15 dark:border-[#e6c687]/30 p-6 shadow-2xl text-right" dir="rtl">
              <div className="flex justify-between items-center mb-4">
                <h3 className="text-base font-bold text-[#11221d] dark:text-[#e6c687] flex items-center gap-2">
                  <Smartphone size={18} className="text-[#0d8a60] dark:text-[#34f5a8]" />
                  تثبيت التطبيق على آيفون / آيباد
                </h3>
                <button
                  type="button"
                  aria-label="إغلاق"
                  onClick={() => setShowIOSGuide(false)}
                  className="p-1 rounded-lg text-[#526860] dark:text-[#e6c687] hover:bg-emerald-900/[0.06] dark:hover:bg-white/10 cursor-pointer"
                >
                  <X size={18} />
                </button>
              </div>
              <p className="text-xs text-[#526860] dark:text-[#9fb1ab] leading-relaxed mb-4">
                1. اضغط على زر <strong>المشاركة (Share)</strong> في شريط متصفح سفاري.<br />
                2. انزل لأسفل القائمة واختر <strong>إضافة إلى الشاشة الرئيسية (Add to Home Screen)</strong>.
              </p>
              <button
                type="button"
                onClick={() => setShowIOSGuide(false)}
                className="w-full py-2.5 bg-[#0d8a60] hover:bg-[#0b7450] dark:bg-[#2bd496] dark:hover:bg-[#34f5a8] text-white dark:text-[#052016] rounded-xl text-xs font-bold transition-all cursor-pointer"
              >
                حسناً، فهمت
              </button>
            </div>
          </div>
        )}
      </>
    );
  }

  return null;
};

function isInstallable(prompt: BeforeInstallPromptEvent | null) {
  return !!prompt;
}
