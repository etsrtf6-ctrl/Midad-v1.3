import React, { useEffect, useState } from 'react';
import { Globe, CheckCircle2, Loader2, LogIn } from 'lucide-react';
import {
  connectPuterAuth,
  getOpenRouterPuterMode,
  isPuterJsLoaded,
  isPuterSignedIn,
  setOpenRouterPuterMode,
} from '../services/aiService';

interface PuterOpenRouterCardProps {
  compact?: boolean;
}

export const PuterOpenRouterCard: React.FC<PuterOpenRouterCardProps> = ({ compact = false }) => {
  const [puterEnabled, setPuterEnabled] = useState<boolean>(() => getOpenRouterPuterMode());
  const [signedIn, setSignedIn] = useState<boolean>(() => isPuterSignedIn());
  const [jsLoaded, setJsLoaded] = useState<boolean>(() => isPuterJsLoaded());
  const [connecting, setConnecting] = useState(false);
  const [errMsg, setErrMsg] = useState<string | null>(null);

  useEffect(() => {
    const syncStatus = () => {
      setPuterEnabled(getOpenRouterPuterMode());
      setSignedIn(isPuterSignedIn());
      setJsLoaded(isPuterJsLoaded());
    };
    syncStatus();
    const timer = window.setInterval(syncStatus, 2500);
    window.addEventListener('puter_mode_updated', syncStatus);
    return () => {
      window.clearInterval(timer);
      window.removeEventListener('puter_mode_updated', syncStatus);
    };
  }, []);

  const handleToggle = () => {
    const next = !puterEnabled;
    setOpenRouterPuterMode(next);
    setPuterEnabled(next);
    setErrMsg(null);
  };

  const handleSignIn = async () => {
    setConnecting(true);
    setErrMsg(null);
    try {
      const ok = await connectPuterAuth();
      setSignedIn(ok);
      if (ok) {
        setPuterEnabled(true);
      }
    } catch (err: any) {
      setErrMsg(err?.message || 'تعذر تسجيل الدخول عبر Puter.js.');
    } finally {
      setConnecting(false);
    }
  };

  return (
    <div
      className={`${compact ? 'p-2.5' : 'p-3'} rounded-xl bg-[#fbfaf6] dark:bg-[#101a18] border border-emerald-900/12 dark:border-white/10 space-y-2`}
    >
      <div className="flex items-center justify-between gap-2">
        <div className="flex items-center gap-1.5 min-w-0">
          <Globe size={14} className="text-[#0c7f57] dark:text-[#34f5a8] shrink-0" />
          <span className="text-[11px] font-bold text-[#11221d] dark:text-[#e6c687] truncate">
            بوابة Puter.js (المستخدم يدفع · بدون مفتاح)
          </span>
        </div>
        <button
          type="button"
          onClick={handleToggle}
          aria-label="تفعيل أو تعطيل Puter.js لطلبات OpenRouter"
          className={`relative shrink-0 w-9 h-5 rounded-full transition-colors cursor-pointer ${
            puterEnabled ? 'bg-[#0d8a60] dark:bg-[#2bd496]' : 'bg-emerald-900/20 dark:bg-white/20'
          }`}
          dir="ltr"
          title="تفعيل أو تعطيل Puter.js لطلبات OpenRouter"
        >
          <span
            className={`block bg-white w-4 h-4 rounded-full shadow-xs transition-transform ${
              puterEnabled ? 'translate-x-4.5' : 'translate-x-0.5'
            }`}
          />
        </button>
      </div>

      <p className="text-[10px] text-[#526860] dark:text-[#9fb1ab] leading-relaxed">
        بدون مفتاح API يعمل OpenRouter تلقائياً عبر البوابة المجهولة (<code className="font-mono">Bearer anonymous</code>) للنماذج المجانية، أو فعّل Puter.js لاستدعاء مئات نماذج OpenRouter مباشرة من حسابك في Puter.
      </p>

      <div className="flex items-center justify-between gap-2 flex-wrap">
        <span className="text-[10px] font-medium flex items-center gap-1 text-[#11221d] dark:text-[#f3efe6]">
          {signedIn ? (
            <>
              <CheckCircle2 size={12} className="text-[#0c7f57] dark:text-[#34f5a8]" />
              متصل بحساب Puter.js
            </>
          ) : (
            <span className="opacity-75">
              {jsLoaded ? 'مكتبة Puter.js جاهزة' : 'جاري تحميل مكتبة Puter.js...'}
            </span>
          )}
        </span>

        <button
          type="button"
          onClick={handleSignIn}
          disabled={connecting || !jsLoaded}
          className="px-2.5 py-1 rounded-lg bg-[#0d8a60] hover:bg-[#0a6d4c] dark:bg-[#2bd496] dark:hover:bg-[#34f5a8] disabled:opacity-50 text-white dark:text-[#052016] text-[10px] font-bold flex items-center gap-1 transition-colors cursor-pointer"
        >
          {connecting ? <Loader2 size={11} className="animate-spin" /> : <LogIn size={11} />}
          {signedIn ? 'تحديث جلسة Puter' : 'تسجيل الدخول عبر Puter'}
        </button>
      </div>

      {errMsg && <p className="text-[10px] text-rose-600 dark:text-rose-400">{errMsg}</p>}
    </div>
  );
};
