import React from 'react';
import { motion } from 'motion/react';
import { X, Settings2, RotateCcw, RefreshCw, Activity, ChevronDown } from 'lucide-react';
import { AI_PROVIDERS, AIProviderKey, VOICES, getDynamicModelsList, getSavedProviderModel, saveProviderModel, getAllModelIds, getModelsLastSyncAt, OpenCodeServerStatus } from '../services/aiService';
import { TRANSLATIONS, QIRAAT, RECITERS, TAFASIR } from '../constants';
import { RecitationSettings, Reciter, Tafsir, Translation } from '../types';
import { ARABIC_FONTS, ARABIC_FONT_CATEGORY_LABELS, ArabicFontCategory, getArabicFontCss, isArabicTafsir, reciterMatchesQiraat } from '../lib/quranCatalog';
import { OpenCodeAuthCard } from './OpenCodeAuthCard';
import { PuterOpenRouterCard } from './PuterOpenRouterCard';

interface SettingsPanelProps {
  show: boolean;
  onClose: () => void;
  provider: AIProviderKey;
  onProviderChange: (provider: AIProviderKey) => void;
  apiKeyInput: string;
  onApiKeyChange: (key: string) => void;
  selectedTranslation: string;
  onTranslationChange: (id: string) => void;
  selectedQiraat: string;
  onQiraatChange: (id: string) => void;
  selectedTafsir?: string;
  onTafsirChange?: (id: string) => void;
  selectedReciter?: string;
  onReciterChange?: (id: string) => void;
  isTajweed?: boolean;
  onTajweedChange?: (val: boolean) => void;
  fontSize: number;
  onFontSizeChange: (size: number) => void;
  fontFamily: string;
  onFontFamilyChange: (family: string) => void;
  uiFontFamily?: string;
  onUiFontFamilyChange?: (family: string) => void;
  applyFontToUI?: boolean;
  onApplyFontToUIChange?: (val: boolean) => void;
  allReciters?: Reciter[];
  allTafsirs?: Tafsir[];
  allTranslations?: Translation[];
  onRefreshCatalog?: () => Promise<void>;
  isLoadingCatalog?: boolean;
  catalogError?: string | null;
  selectedVoice: string;
  onVoiceChange: (voice: string) => void;
  ttsModel: string;
  onTtsModelChange: (model: string) => void;
  aiRecitationSettings: RecitationSettings;
  onAiRecitationSettingsChange: (settings: RecitationSettings) => void;
  humanRecitationSettings: RecitationSettings;
  onHumanRecitationSettingsChange: (settings: RecitationSettings) => void;
  disableAutoFallback: boolean;
  onDisableAutoFallbackChange: (val: boolean) => void;
  onResetApp: () => void;
  onRefreshModels: () => Promise<void>;
}

export const SettingsPanel: React.FC<SettingsPanelProps> = ({
  show,
  onClose,
  provider,
  onProviderChange,
  apiKeyInput,
  onApiKeyChange,
  selectedTranslation,
  onTranslationChange,
  selectedQiraat,
  onQiraatChange,
  selectedTafsir = 'none',
  onTafsirChange,
  selectedReciter = 'ar.alafasy',
  onReciterChange,
  isTajweed = true,
  onTajweedChange,
  fontSize,
  onFontSizeChange,
  fontFamily,
  onFontFamilyChange,
  uiFontFamily = 'font-vazir',
  onUiFontFamilyChange,
  applyFontToUI = false,
  onApplyFontToUIChange,
  allReciters = RECITERS,
  allTafsirs = TAFASIR,
  allTranslations = TRANSLATIONS,
  onRefreshCatalog,
  isLoadingCatalog = false,
  catalogError = null,
  selectedVoice,
  onVoiceChange,
  ttsModel,
  onTtsModelChange,
  aiRecitationSettings,
  onAiRecitationSettingsChange,
  humanRecitationSettings,
  onHumanRecitationSettingsChange,
  disableAutoFallback,
  onDisableAutoFallbackChange,
  onResetApp,
  onRefreshModels
}) => {
  const [searchTerm, setSearchTerm] = React.useState('');
  const [modelSearchTerm, setModelSearchTerm] = React.useState('');
  const [reciterSearchTerm, setReciterSearchTerm] = React.useState('');
  const [tafsirSearchTerm, setTafsirSearchTerm] = React.useState('');
  const [translationSearchTerm, setTranslationSearchTerm] = React.useState('');
  const [fontSearchTerm, setFontSearchTerm] = React.useState('');
  const [isRefreshingCatalog, setIsRefreshingCatalog] = React.useState(false);
  const [openSections, setOpenSections] = React.useState<{ ai: boolean; audio: boolean; mushaf: boolean }>({
    ai: false,
    audio: false,
    mushaf: false,
  });

  const toggleSection = (key: 'ai' | 'audio' | 'mushaf') => {
    setOpenSections((prev) => ({ ...prev, [key]: !prev[key] }));
  };

  React.useEffect(() => {
    if (!show) {
      setOpenSections({ ai: false, audio: false, mushaf: false });
    }
  }, [show]);
  const [geminiModels, setGeminiModels] = React.useState<string[]>(() => getDynamicModelsList('gemini'));
  const [providerModels, setProviderModels] = React.useState<string[]>(() => getDynamicModelsList(provider));
  const [selectedProviderModel, setSelectedProviderModel] = React.useState<string>(() => getSavedProviderModel(provider, 'midad'));
  const [totalModelsCount, setTotalModelsCount] = React.useState<number>(() => {
    return Object.values(getAllModelIds()).reduce((sum, list) => sum + list.length, 0);
  });
  const [lastSyncAt, setLastSyncAt] = React.useState<number>(() => getModelsLastSyncAt());

  React.useEffect(() => {
    setProviderModels(getDynamicModelsList(provider));
    setSelectedProviderModel(getSavedProviderModel(provider, 'midad'));
    setModelSearchTerm('');
  }, [provider]);

  React.useEffect(() => {
    const handleUpdate = () => {
      setGeminiModels(getDynamicModelsList('gemini'));
      setProviderModels(getDynamicModelsList(provider));
      setTotalModelsCount(Object.values(getAllModelIds()).reduce((sum, list) => sum + list.length, 0));
      setLastSyncAt(getModelsLastSyncAt());
    };
    const handleModelSelectionUpdate = (e: Event) => {
      const detail = (e as CustomEvent)?.detail as { provider?: AIProviderKey; model?: string } | undefined;
      if (detail?.provider === provider && detail?.model) {
        setSelectedProviderModel(detail.model);
      }
    };
    window.addEventListener('models_updated', handleUpdate);
    window.addEventListener('provider_model_updated', handleModelSelectionUpdate);
    return () => {
      window.removeEventListener('models_updated', handleUpdate);
      window.removeEventListener('provider_model_updated', handleModelSelectionUpdate);
    };
  }, [provider]);

  const filteredProviderModels = React.useMemo(() => {
    const q = modelSearchTerm.trim().toLowerCase();
    if (!q) return providerModels;
    const matched = providerModels.filter(m => m.toLowerCase().includes(q));
    if (selectedProviderModel && !matched.includes(selectedProviderModel) && providerModels.includes(selectedProviderModel)) {
      return [selectedProviderModel, ...matched];
    }
    return matched;
  }, [providerModels, modelSearchTerm, selectedProviderModel]);

  const ttsModels = React.useMemo(() => {
    const filtered = geminiModels.filter(m =>
      /-tts|tts-/i.test(m) &&
      !m.includes('image') &&
      !m.includes('embedding')
    );
    if (filtered.length > 0) {
      return Array.from(new Set(filtered));
    }
    return [ttsModel || 'gemini-3.8-flash-lite-tts'];
  }, [geminiModels, ttsModel]);

  const [isRefreshing, setIsRefreshing] = React.useState(false);
  const [refreshMessage, setRefreshMessage] = React.useState<{ text: string; type: 'success' | 'error' | 'loading' } | null>(null);
  const refreshMessageTimerRef = React.useRef<ReturnType<typeof setTimeout> | null>(null);

  React.useEffect(() => {
    return () => {
      if (refreshMessageTimerRef.current) clearTimeout(refreshMessageTimerRef.current);
    };
  }, []);

  const handleRefresh = async () => {
    if (isRefreshing) return;
    setIsRefreshing(true);
    setRefreshMessage({ text: 'جاري تحديث نماذج الذكاء الاصطناعي من السحاب...', type: 'loading' });
    if (refreshMessageTimerRef.current) clearTimeout(refreshMessageTimerRef.current);
    try {
      await onRefreshModels();
      setRefreshMessage({ text: 'تم تحديث النماذج بنجاح من السحاب!', type: 'success' });
      refreshMessageTimerRef.current = setTimeout(() => setRefreshMessage(null), 4000);
    } catch (e: any) {
      console.error(e);
      setRefreshMessage({ text: `فشل تحديث النماذج: ${e.message || e || 'خطأ غير معروف'}`, type: 'error' });
      refreshMessageTimerRef.current = setTimeout(() => setRefreshMessage(null), 5000);
    } finally {
      setIsRefreshing(false);
    }
  };

  const filteredVoices = React.useMemo(() => {
    const term = searchTerm.trim().toLowerCase();
    if (!term) return VOICES;
    return VOICES.filter(v => 
      v.name.toLowerCase().includes(term) || 
      v.desc.toLowerCase().includes(term)
    );
  }, [searchTerm]);

  const [ocPing, setOcPing] = React.useState<{
    checking: boolean;
    connected: boolean;
    latencyMs: number | null;
    mode?: OpenCodeServerStatus['mode'];
    isTermux?: boolean;
    isUbuntu?: boolean;
    serverUrl?: string;
    checkedAt?: number;
  }>({
    checking: true,
    connected: false,
    latencyMs: null,
  });

  const checkOpenCodeLatency = React.useCallback(async () => {
    setOcPing((prev) => ({ ...prev, checking: true }));
    const t0 = performance.now();
    const controller = new AbortController();
    const timeoutId = window.setTimeout(() => controller.abort(), 4500);
    try {
      const res = await fetch('/api/opencode/server/status', {
        cache: 'no-store',
        signal: controller.signal,
      });
      const elapsed = Math.max(1, Math.round(performance.now() - t0));
      const raw = await res.text().catch(() => '');
      const data = raw && !/^\s*</.test(raw) ? (JSON.parse(raw) as OpenCodeServerStatus) : null;
      if (res.ok && data?.connected) {
        setOcPing({
          checking: false,
          connected: true,
          latencyMs: elapsed,
          mode: data.mode,
          isTermux: Boolean(data.environment?.isTermux),
          isUbuntu: Boolean(data.environment?.isUbuntu),
          serverUrl: data.serverUrl,
          checkedAt: Date.now(),
        });
      } else {
        setOcPing({
          checking: false,
          connected: false,
          latencyMs: res.ok ? elapsed : null,
          checkedAt: Date.now(),
        });
      }
    } catch {
      setOcPing({
        checking: false,
        connected: false,
        latencyMs: null,
        checkedAt: Date.now(),
      });
    } finally {
      window.clearTimeout(timeoutId);
    }
  }, []);

  React.useEffect(() => {
    if (!show) return;
    checkOpenCodeLatency();
    const timer = window.setInterval(checkOpenCodeLatency, 8000);
    return () => window.clearInterval(timer);
  }, [show, checkOpenCodeLatency]);

  if (!show) return null;

  const fieldClass =
    'w-full p-2.5 rounded-xl border border-emerald-900/15 dark:border-white/[0.12] focus:border-[#0d8a60] dark:focus:border-[#2bd496] focus:ring-2 focus:ring-[#0d8a60]/15 dark:focus:ring-[#2bd496]/15 outline-none bg-white dark:bg-[#0b1513] text-[#11221d] dark:text-[#f3efe6] text-sm transition-all shadow-xs placeholder:text-[#526860]/65 dark:placeholder:text-[#8ea09b]';
  const labelClass = 'text-xs font-bold text-[#1e352e] dark:text-[#e6c687]';
  const sectionCardClass =
    'bg-[#f8f6f0] dark:bg-[#0b1513]/85 rounded-2xl border border-emerald-900/10 dark:border-white/[0.08] overflow-hidden transition-colors';
  const sectionHeaderBtnClass =
    'w-full flex items-center justify-between gap-3 px-4 py-3.5 sm:px-5 sm:py-4 text-right hover:bg-emerald-900/[0.03] dark:hover:bg-white/[0.03] transition-colors cursor-pointer focus:outline-none focus-visible:ring-2 focus-visible:ring-[#0d8a60]/30 dark:focus-visible:ring-[#2bd496]/30';
  const sectionChevronBoxClass =
    'w-8 h-8 rounded-xl bg-emerald-900/[0.05] dark:bg-white/[0.06] border border-emerald-900/10 dark:border-white/[0.08] flex items-center justify-center text-[#1e352e] dark:text-[#e6c687] shrink-0 transition-transform duration-200';
  const sectionBodyClass =
    'px-4 pb-4 pt-3 sm:px-5 sm:pb-5 sm:pt-3.5 border-t border-emerald-900/10 dark:border-white/[0.08] space-y-3';

  return (
    <motion.div
      initial={{ height: 0, opacity: 0, y: -12 }}
      animate={{ height: 'auto', opacity: 1, y: 0 }}
      exit={{ height: 0, opacity: 0, y: -12 }}
      transition={{ duration: 0.25, ease: 'easeInOut' }}
      className="mb-6 p-4 sm:p-6 bg-[#fbfaf6] dark:bg-[#101a18]/96 backdrop-blur-xl rounded-2xl border border-emerald-900/15 dark:border-[#e6c687]/25 shadow-xl overflow-hidden relative"
    >
      <div className="absolute top-0 left-0 w-full h-1 bg-gradient-to-r from-[#0d8a60] via-[#c9a45c] to-[#0d8a60] dark:from-[#2bd496] dark:via-[#e6c687] dark:to-[#2bd496]" />

      {/* Top Header: Single clean row (title on right, close on left) */}
      <div className="flex items-center justify-between gap-3 mb-4">
        <div className="flex items-center gap-2.5 min-w-0">
          <div className="p-2 bg-[#0d8a60]/12 dark:bg-[#2bd496]/14 border border-[#0d8a60]/25 dark:border-[#2bd496]/25 rounded-xl text-[#0d8a60] dark:text-[#34f5a8] shrink-0">
            <Settings2 size={19} />
          </div>
          <h3 className="text-lg sm:text-xl font-extrabold leading-normal text-[#11221d] dark:text-[#e6c687] font-vazir truncate">
            إعدادات التطبيق
          </h3>
        </div>

        <button
          type="button"
          onClick={onClose}
          aria-label="إغلاق الإعدادات"
          title="إغلاق الإعدادات"
          className="w-9 h-9 rounded-xl bg-emerald-900/[0.05] hover:bg-emerald-900/[0.1] dark:bg-white/[0.05] dark:hover:bg-white/[0.1] border border-emerald-900/12 dark:border-white/[0.08] text-[#11221d] dark:text-[#e6c687] flex items-center justify-center transition-all active:scale-95 shrink-0 cursor-pointer"
        >
          <X size={18} />
        </button>
      </div>

      {/* Compact status & refresh feedback strip */}
      <div className="flex flex-wrap items-center justify-between gap-2 mb-5 pb-3.5 border-b border-emerald-900/10 dark:border-white/[0.08]">
          <div
            className={`inline-flex items-center gap-2 px-3 py-1.5 rounded-xl border text-xs transition-colors ${
              ocPing.connected
                ? 'bg-[#0d8a60]/[0.08] dark:bg-[#2bd496]/10 border-[#0d8a60]/25 dark:border-[#2bd496]/30 text-[#0c6b4a] dark:text-[#d8f7ea]'
                : 'bg-rose-50 dark:bg-rose-950/30 border-rose-200 dark:border-rose-800/50 text-rose-800 dark:text-rose-200'
            }`}
            title={ocPing.serverUrl ? `خادم OpenCode: ${ocPing.serverUrl}` : 'حالة خادم OpenCode'}
          >
            <span
              className={`w-2 h-2 rounded-full shrink-0 ${
                ocPing.checking && ocPing.latencyMs === null
                  ? 'bg-[#c9a45c] animate-pulse'
                  : ocPing.connected
                  ? 'bg-[#0d9968] dark:bg-[#34f5a8] animate-pulse'
                  : 'bg-rose-500'
              }`}
            />
            <div className="flex items-center gap-1.5 font-bold">
              <Activity size={13} className={ocPing.connected ? 'text-[#0d8a60] dark:text-[#34f5a8]' : 'text-rose-600 dark:text-rose-400'} />
              <span dir="ltr">OpenCode</span>
              <span>· {ocPing.checking && ocPing.latencyMs === null ? 'جاري الفحص...' : ocPing.connected ? 'متصل' : 'غير متصل'}</span>
            </div>
            {ocPing.connected && ocPing.latencyMs !== null && (
              <span
                dir="ltr"
                className="font-mono tabular-nums text-[11px] font-bold px-1.5 py-0.5 rounded-md bg-white/90 dark:bg-black/30 border border-[#0d8a60]/20 dark:border-[#2bd496]/25 text-[#0c6b4a] dark:text-[#34f5a8]"
              >
                {ocPing.latencyMs} ms
              </span>
            )}
            {ocPing.connected && ocPing.mode && (
              <span className="hidden sm:inline text-[10px] font-medium opacity-80">
                ({ocPing.isTermux ? 'Termux' : ocPing.mode === 'embedded-runtime' ? 'مدمج' : 'محلي'})
              </span>
            )}
            <button
              type="button"
              onClick={checkOpenCodeLatency}
              disabled={ocPing.checking}
              className="p-1 rounded-lg hover:bg-emerald-900/[0.07] dark:hover:bg-white/10 transition-colors disabled:opacity-50"
              title="فحص زمن الاستجابة الآن"
            >
              <RefreshCw size={12} className={ocPing.checking ? 'animate-spin' : ''} />
            </button>
          </div>

          {refreshMessage && (
            <div
              className={`text-xs px-3 py-1.5 rounded-xl border transition-all font-medium ${
                refreshMessage.type === 'loading'
                  ? 'bg-[#c9a45c]/12 text-[#8a6523] border-[#b68a38]/30 dark:bg-[#e6c687]/10 dark:text-[#e6c687] dark:border-[#e6c687]/25'
                  : refreshMessage.type === 'success'
                  ? 'bg-[#0d8a60]/10 text-[#0c6b4a] border-[#0d8a60]/25 dark:bg-[#2bd496]/12 dark:text-[#34f5a8] dark:border-[#2bd496]/30'
                  : 'bg-rose-50 text-rose-700 border-rose-200 dark:bg-rose-950/30 dark:text-rose-300 dark:border-rose-900/40'
              }`}
            >
              {refreshMessage.text}
            </div>
          )}
        </div>

      {/* Organized collapsible 3-section layout (closed by default) */}
      <div className="flex flex-col gap-3 max-w-4xl mx-auto">
        {/* Section 1: AI Provider & Models */}
        <div className={sectionCardClass}>
          <button
            type="button"
            id="settings-section-ai-toggle"
            aria-expanded={openSections.ai}
            aria-controls="settings-section-ai-panel"
            onClick={() => toggleSection('ai')}
            className={sectionHeaderBtnClass}
          >
            <span className="text-[15px] font-bold text-[#11221d] dark:text-[#f3efe6] flex items-center gap-2.5 min-w-0">
              <span className="w-1 h-5 bg-[#0d8a60] dark:bg-[#2bd496] rounded-full shrink-0" />
              <span className="truncate">الذكاء الاصطناعي والنماذج</span>
            </span>
            <span className={`${sectionChevronBoxClass} ${openSections.ai ? 'rotate-180' : ''}`} aria-hidden="true">
              <ChevronDown size={17} />
            </span>
          </button>

          {openSections.ai && (
            <div id="settings-section-ai-panel" role="region" aria-labelledby="settings-section-ai-toggle" className={sectionBodyClass}>
              <div className="flex items-center justify-end">
                <button
                  type="button"
                  onClick={handleRefresh}
                  disabled={isRefreshing}
                  className="inline-flex items-center gap-1.5 px-2.5 py-1.5 bg-[#0d8a60]/10 hover:bg-[#0d8a60]/18 dark:bg-[#2bd496]/12 dark:hover:bg-[#2bd496]/20 border border-[#0d8a60]/20 dark:border-[#2bd496]/25 text-[#0c7f57] dark:text-[#34f5a8] rounded-xl text-[11px] font-bold transition-all active:scale-95 disabled:opacity-50 cursor-pointer"
                  title="تحديث النماذج"
                >
                  <RefreshCw size={13} className={isRefreshing ? 'animate-spin' : ''} />
                  {isRefreshing ? 'جاري التحديث...' : 'تحديث النماذج'}
                </button>
              </div>
              <div className="space-y-3">
            <div className="flex flex-col gap-1.5">
              <label className={labelClass}>مزود الذكاء الاصطناعي</label>
              <select
                value={provider}
                onChange={(e) => onProviderChange(e.target.value as AIProviderKey)}
                className={fieldClass}
              >
                {Object.entries(AI_PROVIDERS)
                  .filter(([key]) => key !== 'pollinations')
                  .map(([key, p]) => (
                    <option key={key} value={key}>
                      {p.name} {p.isFree ? '(مجاني)' : ''}
                    </option>
                  ))}
              </select>
            </div>

            <div className="flex flex-col gap-1.5">
              <label className={`${labelClass} flex items-center justify-between gap-2`}>
                <span>النموذج المختار ({providerModels.length})</span>
                <span className="text-[10.5px] font-medium text-[#526860] dark:text-[#8ea09b] tabular-nums">
                  {totalModelsCount} إجمالي{lastSyncAt ? ' • مزامنة يومية' : ''}
                </span>
              </label>
              {providerModels.length > 15 && (
                <input
                  type="text"
                  value={modelSearchTerm}
                  onChange={(e) => setModelSearchTerm(e.target.value)}
                  placeholder={`ابحث لتصفية ${providerModels.length} نموذج...`}
                  className={`${fieldClass} py-2 text-xs text-right`}
                  dir="rtl"
                />
              )}
              <select
                value={providerModels.includes(selectedProviderModel) ? selectedProviderModel : (providerModels[0] || '')}
                onChange={(e) => {
                  const mod = e.target.value;
                  setSelectedProviderModel(mod);
                  saveProviderModel(provider, mod, 'midad');
                }}
                className={`${fieldClass} text-xs font-mono`}
                dir="ltr"
              >
                {filteredProviderModels.map((m) => (
                  <option key={m} value={m}>
                    {m}
                  </option>
                ))}
              </select>
            </div>

            {/* Smart fallback toggle */}
            <div className="flex items-center justify-between gap-3 p-3 rounded-xl bg-[#0d8a60]/[0.06] dark:bg-[#2bd496]/[0.07] border border-[#0d8a60]/20 dark:border-[#2bd496]/22">
              <div className="flex flex-col gap-0.5 text-right min-w-0">
                <span className="text-xs font-bold text-[#11221d] dark:text-[#f3efe6]">
                  {disableAutoFallback ? 'الالتزام التام بالنموذج المختار' : 'التراجع التلقائي الذكي'}
                </span>
                <span className="text-[11px] text-[#526860] dark:text-[#9fb1ab] leading-snug">
                  {disableAutoFallback
                    ? 'بدون تراجع أو تبديل تلقائي عند الضغط أو الخطأ'
                    : 'يبدّل تلقائياً لنموذج بديل عند حدوث أي خطأ مؤقت'}
                </span>
              </div>
              <button
                type="button"
                role="switch"
                aria-checked={disableAutoFallback}
                aria-label="تبديل وضع الالتزام التام بالنموذج"
                onClick={() => onDisableAutoFallbackChange(!disableAutoFallback)}
                className={`relative inline-flex h-6 w-11 shrink-0 cursor-pointer rounded-full border-2 border-transparent transition-colors duration-200 ease-in-out focus:outline-none ${
                  disableAutoFallback
                    ? 'bg-[#0d8a60] dark:bg-[#2bd496]'
                    : 'bg-emerald-900/20 dark:bg-white/20'
                }`}
              >
                <span
                  className={`pointer-events-none inline-block h-5 w-5 transform rounded-full bg-white shadow-md transition duration-200 ease-in-out ${
                    disableAutoFallback ? 'translate-x-0' : '-translate-x-5'
                  }`}
                />
              </button>
            </div>

            {provider === 'opencode' ? (
              <OpenCodeAuthCard onAuthSuccess={() => { onRefreshModels().catch(() => {}); }} />
            ) : AI_PROVIDERS[provider]?.keyName ? (
              <div className="flex flex-col gap-1.5 pt-1">
                <label className={labelClass}>مفتاح API ({AI_PROVIDERS[provider]?.name || provider})</label>
                <input
                  type="password"
                  placeholder={
                    provider === 'kilogateway' || provider === 'openrouter'
                      ? `مفتاح ${AI_PROVIDERS[provider]?.name || ''} (اختياري)`
                      : `مفتاح ${AI_PROVIDERS[provider]?.name || ''} (اختياري)`
                  }
                  value={apiKeyInput}
                  onChange={(e) => onApiKeyChange(e.target.value)}
                  className={`${fieldClass} text-xs font-mono`}
                  dir={apiKeyInput ? 'ltr' : 'rtl'}
                />
                <p className="text-[11px] text-[#526860] dark:text-[#8ea09b] flex flex-wrap items-center justify-between gap-2">
                  <span>
                    {apiKeyInput.trim()
                      ? 'مفتاح مخصص مفعل (بأولوية على البيئة)'
                      : provider === 'kilogateway' || provider === 'openrouter'
                      ? 'يعمل تلقائياً بالبوابة المجهولة للنماذج المجانية'
                      : 'يعمل تلقائياً بمفتاح البيئة أو بالموجه العام'}
                  </span>
                  {provider === 'gemini' && (
                    <a
                      href="https://aistudio.google.com/app/apikey"
                      target="_blank"
                      rel="noopener noreferrer"
                      className="text-[#0c7f57] dark:text-[#34f5a8] underline font-bold shrink-0"
                    >
                      الحصول على مفتاح
                    </a>
                  )}
                </p>
                {provider === 'openrouter' && <PuterOpenRouterCard />}
              </div>
            ) : (
              <div className="p-2.5 rounded-xl bg-[#c9a45c]/12 dark:bg-[#e6c687]/10 border border-[#b68a38]/25 dark:border-[#e6c687]/20 text-[11px] text-[#6d5019] dark:text-[#f0d69c]">
                هذا المزود يعمل تلقائياً بمفتاح البيئة إن وُجد أو بالموجه العام دون اشتراط مفتاح.
              </div>
            )}
              </div>
            </div>
          )}
        </div>

        {/* Section 2: Audio & Recitation */}
        <div className={sectionCardClass}>
          <button
            type="button"
            id="settings-section-audio-toggle"
            aria-expanded={openSections.audio}
            aria-controls="settings-section-audio-panel"
            onClick={() => toggleSection('audio')}
            className={sectionHeaderBtnClass}
          >
            <span className="text-[15px] font-bold text-[#11221d] dark:text-[#f3efe6] flex items-center gap-2.5 min-w-0">
              <span className="w-1 h-5 bg-[#c9a45c] dark:bg-[#e6c687] rounded-full shrink-0" />
              <span className="truncate">الصوت والتلاوة</span>
            </span>
            <span className={`${sectionChevronBoxClass} ${openSections.audio ? 'rotate-180' : ''}`} aria-hidden="true">
              <ChevronDown size={17} />
            </span>
          </button>

          {openSections.audio && (
            <div id="settings-section-audio-panel" role="region" aria-labelledby="settings-section-audio-toggle" className={sectionBodyClass}>
              <div className="space-y-3">
              <div className="flex flex-col gap-1.5">
                <label className={labelClass}>نموذج الصوت (TTS)</label>
                <select
                  value={ttsModel}
                  onChange={(e) => onTtsModelChange(e.target.value)}
                  className={fieldClass}
                >
                  {ttsModels.map((m) => (
                    <option key={m} value={m}>
                      {m === 'gemini-3.8-flash-lite-tts'
                        ? 'Gemini 3.8 Flash Lite TTS'
                        : m === 'gemini-3.8-flash-tts'
                        ? 'Gemini 3.8 Flash TTS'
                        : m === 'gemini-3.1-flash-tts-preview'
                        ? 'Gemini 3.1 Flash TTS Preview'
                        : m === 'gemini-2.5-flash-preview-tts'
                        ? 'Gemini 2.5 Flash Preview TTS'
                        : m === 'gemini-2.5-pro-preview-tts'
                        ? 'Gemini 2.5 Pro Preview TTS'
                        : m}
                    </option>
                  ))}
                </select>
              </div>

              <div className="flex flex-col gap-1.5">
                <label className={`${labelClass} flex justify-between items-center`}>
                  <span>صوت القارئ (الذكاء الاصطناعي)</span>
                  {filteredVoices.length !== VOICES.length && (
                    <span className="text-[11px] text-[#526860] dark:text-[#8ea09b] font-medium">
                      {filteredVoices.length} / {VOICES.length}
                    </span>
                  )}
                </label>
                <input
                  type="text"
                  placeholder="ابحث عن قارئ أو نمط صوتي..."
                  value={searchTerm}
                  onChange={(e) => setSearchTerm(e.target.value)}
                  className={`${fieldClass} py-2 text-xs`}
                />
                <select
                  value={selectedVoice}
                  onChange={(e) => onVoiceChange(e.target.value)}
                  className={fieldClass}
                >
                  {filteredVoices.length === 0 ? (
                    <option value="" disabled>
                      لا يوجد نتائج تطابق بحثك
                    </option>
                  ) : (
                    filteredVoices.map((v) => (
                      <option key={v.id} value={v.id} title={v.desc}>
                        {v.name} ({v.desc})
                      </option>
                    ))
                  )}
                </select>
              </div>

              <div className="grid grid-cols-2 gap-3 pt-2 border-t border-emerald-900/10 dark:border-white/[0.07]">
                <div className="flex flex-col gap-1">
                  <label className="text-[11.5px] font-bold text-[#526860] dark:text-[#9fb1ab] flex justify-between">
                    <span>سرعة AI</span>
                    <span dir="ltr" className="font-mono tabular-nums text-[#11221d] dark:text-[#34f5a8]">
                      {aiRecitationSettings.rate.toFixed(1)}x
                    </span>
                  </label>
                  <input
                    type="range"
                    min="0.5"
                    max="2.0"
                    step="0.1"
                    value={aiRecitationSettings.rate}
                    onChange={(e) => onAiRecitationSettingsChange({ ...aiRecitationSettings, rate: parseFloat(e.target.value) })}
                    className="w-full accent-[#0d8a60] dark:accent-[#2bd496]"
                  />
                </div>
                <div className="flex flex-col gap-1">
                  <label className="text-[11.5px] font-bold text-[#526860] dark:text-[#9fb1ab] flex justify-between">
                    <span>نبرة AI</span>
                    <span dir="ltr" className="font-mono tabular-nums text-[#11221d] dark:text-[#34f5a8]">
                      {aiRecitationSettings.pitch.toFixed(1)}
                    </span>
                  </label>
                  <input
                    type="range"
                    min="0.5"
                    max="2.0"
                    step="0.1"
                    value={aiRecitationSettings.pitch}
                    onChange={(e) => onAiRecitationSettingsChange({ ...aiRecitationSettings, pitch: parseFloat(e.target.value) })}
                    className="w-full accent-[#0d8a60] dark:accent-[#2bd496]"
                  />
                </div>
                <div className="flex flex-col gap-1">
                  <label className="text-[11.5px] font-bold text-[#526860] dark:text-[#9fb1ab] flex justify-between">
                    <span>سرعة التلاوة</span>
                    <span dir="ltr" className="font-mono tabular-nums text-[#8a6523] dark:text-[#e6c687]">
                      {humanRecitationSettings.rate.toFixed(1)}x
                    </span>
                  </label>
                  <input
                    type="range"
                    min="0.5"
                    max="2.0"
                    step="0.1"
                    value={humanRecitationSettings.rate}
                    onChange={(e) => onHumanRecitationSettingsChange({ ...humanRecitationSettings, rate: parseFloat(e.target.value) })}
                    className="w-full accent-[#9a7128] dark:accent-[#e6c687]"
                  />
                </div>
                <div className="flex flex-col gap-1">
                  <label className="text-[11.5px] font-bold text-[#526860] dark:text-[#9fb1ab] flex justify-between">
                    <span>نبرة التلاوة</span>
                    <span dir="ltr" className="font-mono tabular-nums text-[#8a6523] dark:text-[#e6c687]">
                      {humanRecitationSettings.pitch.toFixed(1)}
                    </span>
                  </label>
                  <input
                    type="range"
                    min="0.5"
                    max="2.0"
                    step="0.1"
                    value={humanRecitationSettings.pitch}
                    onChange={(e) => onHumanRecitationSettingsChange({ ...humanRecitationSettings, pitch: parseFloat(e.target.value) })}
                    className="w-full accent-[#9a7128] dark:accent-[#e6c687]"
                  />
                </div>
              </div>
              </div>
            </div>
          )}
        </div>

        {/* Section 3: Display, Mushaf & Reading */}
        <div className={sectionCardClass}>
          <button
            type="button"
            id="settings-section-mushaf-toggle"
            aria-expanded={openSections.mushaf}
            aria-controls="settings-section-mushaf-panel"
            onClick={() => toggleSection('mushaf')}
            className={sectionHeaderBtnClass}
          >
            <span className="text-[15px] font-bold text-[#11221d] dark:text-[#f3efe6] flex items-center gap-2.5 min-w-0">
              <span className="w-1 h-5 bg-[#0d8a60] dark:bg-[#2bd496] rounded-full shrink-0" />
              <span className="truncate">المصحف والقراء والخطوط</span>
            </span>
            <span className={`${sectionChevronBoxClass} ${openSections.mushaf ? 'rotate-180' : ''}`} aria-hidden="true">
              <ChevronDown size={17} />
            </span>
          </button>

          {openSections.mushaf && (
            <div id="settings-section-mushaf-panel" role="region" aria-labelledby="settings-section-mushaf-toggle" className={sectionBodyClass}>
              {onRefreshCatalog && (
                <div className="flex items-center justify-end">
                  <button
                    type="button"
                    disabled={isRefreshingCatalog || isLoadingCatalog}
                    onClick={async () => {
                      setIsRefreshingCatalog(true);
                      try {
                        await onRefreshCatalog();
                      } finally {
                        setIsRefreshingCatalog(false);
                      }
                    }}
                    className="inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-xl text-[11px] font-bold bg-[#0d8a60]/10 dark:bg-[#2bd496]/15 border border-[#0d8a60]/20 dark:border-[#2bd496]/25 text-[#0c7f57] dark:text-[#34f5a8] hover:bg-[#0d8a60]/20 transition-colors cursor-pointer disabled:opacity-50"
                    title="تحديث قوائم القراء والتفاسير والترجمات"
                  >
                    <RefreshCw size={12} className={isRefreshingCatalog || isLoadingCatalog ? 'animate-spin' : ''} />
                    {isRefreshingCatalog || isLoadingCatalog ? 'جاري التحديث...' : 'تحديث المكتبة'}
                  </button>
                </div>
              )}
            {(isLoadingCatalog || catalogError) && (
              <div
                aria-live="polite"
                className={`text-[11px] font-bold rounded-xl px-3 py-2 border ${
                  catalogError
                    ? 'bg-amber-50/90 dark:bg-[#1b1710] text-amber-800 dark:text-[#e6c687] border-amber-300/60 dark:border-[#e6c687]/30'
                    : 'bg-[#0d8a60]/8 dark:bg-[#2bd496]/10 text-[#0c7f57] dark:text-[#34f5a8] border-[#0d8a60]/20 dark:border-[#2bd496]/25'
                }`}
              >
                {catalogError
                  ? catalogError
                  : 'جاري تحميل بقية القراء والتفاسير والترجمات الكاملة في الخلفية...'}
              </div>
            )}

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              {/* Qiraat */}
              <div className="flex flex-col gap-1.5 sm:col-span-2">
                <label className={labelClass} htmlFor="settings-qiraat-select">
                  القراءة والرواية ({QIRAAT.length})
                </label>
                <select
                  id="settings-qiraat-select"
                  value={selectedQiraat}
                  onChange={(e) => onQiraatChange(e.target.value)}
                  className={fieldClass}
                >
                  {QIRAAT.map((q) => (
                    <option key={q.id} value={q.id}>
                      {q.name}{q.hasDedicatedText ? ' ✓ نص مخصص' : ' (صوت الرواية + نص حفص)'}
                    </option>
                  ))}
                </select>
                {(() => {
                  const meta = QIRAAT.find((q) => q.id === selectedQiraat);
                  if (!meta || meta.hasDedicatedText) return null;
                  return (
                    <p className="text-[11px] text-[#8a6523] dark:text-[#e6c687] bg-[#c9a45c]/10 border border-[#b68a38]/25 rounded-lg px-2.5 py-1.5">
                      {meta.fallbackNote}
                    </p>
                  );
                })()}
              </div>

              {/* Reciter */}
              {onReciterChange && (() => {
                const q = reciterSearchTerm.trim().toLowerCase();
                const filteredReciters = q
                  ? allReciters.filter((r) => r.name.toLowerCase().includes(q) || (r.riwayah || '').toLowerCase().includes(q))
                  : allReciters;
                const matching = filteredReciters.filter((r) => r.source === 'mp3quran' && reciterMatchesQiraat(r, selectedQiraat));
                const ayahReciters = filteredReciters.filter((r) => r.source !== 'mp3quran');
                const otherMp3 = filteredReciters.filter((r) => r.source === 'mp3quran' && !reciterMatchesQiraat(r, selectedQiraat));
                return (
                  <div className="flex flex-col gap-1.5 sm:col-span-2">
                    <label className={`${labelClass} flex justify-between items-center`} htmlFor="settings-reciter-select">
                      <span>القارئ (آية بآية + جميع قراء MP3Quran)</span>
                      <span className="text-[11px] text-[#526860] dark:text-[#8ea09b] font-medium">
                        {filteredReciters.length} / {allReciters.length}
                      </span>
                    </label>
                    <input
                      type="text"
                      placeholder="ابحث باسم القارئ أو الرواية (مثلاً: ورش، قالون، الحصري)..."
                      value={reciterSearchTerm}
                      onChange={(e) => setReciterSearchTerm(e.target.value)}
                      className={`${fieldClass} py-2 text-xs`}
                    />
                    <select
                      id="settings-reciter-select"
                      value={selectedReciter}
                      onChange={(e) => onReciterChange(e.target.value)}
                      className={fieldClass}
                    >
                      {ayahReciters.length > 0 && (
                        <optgroup label={`تلاوات آية بآية (${ayahReciters.length})`}>
                          {ayahReciters.map((r) => (
                            <option key={r.id} value={r.id}>{r.name}</option>
                          ))}
                        </optgroup>
                      )}
                      {matching.length > 0 && (
                        <optgroup label={`موافقون لرواية القراءة المختارة (${matching.length})`}>
                          {matching.map((r) => (
                            <option key={r.id} value={r.id}>{r.name}</option>
                          ))}
                        </optgroup>
                      )}
                      {otherMp3.length > 0 && (
                        <optgroup label={`جميع القراء والروايات — سورة كاملة (${otherMp3.length})`}>
                          {otherMp3.map((r) => (
                            <option key={r.id} value={r.id}>{r.name}</option>
                          ))}
                        </optgroup>
                      )}
                    </select>
                  </div>
                );
              })()}

              {/* Tafsir */}
              {onTafsirChange && (() => {
                const q = tafsirSearchTerm.trim().toLowerCase();
                const filteredTafsirs = q
                  ? allTafsirs.filter((t) =>
                      t.id === 'none' ||
                      t.name.toLowerCase().includes(q) ||
                      (t.author || '').toLowerCase().includes(q) ||
                      (t.language || '').toLowerCase().includes(q)
                    )
                  : allTafsirs;
                const baseTafsirs = filteredTafsirs.filter((t) => t.id === 'none' || t.id === 'ai.explanation');
                const arabicTafsirs = filteredTafsirs.filter((t) => t.id !== 'none' && t.id !== 'ai.explanation' && isArabicTafsir(t));
                const otherLangTafsirs = filteredTafsirs.filter((t) => t.id !== 'none' && t.id !== 'ai.explanation' && !isArabicTafsir(t));
                return (
                  <div className="flex flex-col gap-1.5 sm:col-span-2">
                    <label className={`${labelClass} flex justify-between items-center`} htmlFor="settings-tafsir-select">
                      <span>التفسير (معطل افتراضياً)</span>
                      <span className="text-[11px] text-[#526860] dark:text-[#8ea09b] font-medium">
                        {Math.max(0, allTafsirs.length - 1)} تفسير ({arabicTafsirs.length} عربي{otherLangTafsirs.length > 0 ? ` + ${otherLangTafsirs.length} بلغات أخرى` : ''})
                      </span>
                    </label>
                    <input
                      type="text"
                      placeholder="ابحث في التفاسير (ابن كثير، السعدي، الطبري، English, Urdu...)..."
                      value={tafsirSearchTerm}
                      onChange={(e) => setTafsirSearchTerm(e.target.value)}
                      className={`${fieldClass} py-2 text-xs`}
                    />
                    <select
                      id="settings-tafsir-select"
                      value={selectedTafsir}
                      onChange={(e) => onTafsirChange(e.target.value)}
                      className={fieldClass}
                    >
                      {baseTafsirs.map((t) => (
                        <option key={t.id} value={t.id}>{t.name}</option>
                      ))}
                      {arabicTafsirs.length > 0 && (
                        <optgroup label={`تفاسير عربية (${arabicTafsirs.length})`}>
                          {arabicTafsirs.map((t) => (
                            <option key={t.id} value={t.id}>{t.name}</option>
                          ))}
                        </optgroup>
                      )}
                      {otherLangTafsirs.length > 0 && (
                        <optgroup label={`تفاسير بلغات أخرى (${otherLangTafsirs.length})`}>
                          {otherLangTafsirs.map((t) => (
                            <option key={t.id} value={t.id}>{t.name}</option>
                          ))}
                        </optgroup>
                      )}
                    </select>
                  </div>
                );
              })()}

              {/* Translation */}
              {(() => {
                const q = translationSearchTerm.trim().toLowerCase();
                const filteredTrans = q
                  ? allTranslations.filter((t) => t.id === 'none' || t.name.toLowerCase().includes(q) || t.language.toLowerCase().includes(q))
                  : allTranslations;
                return (
                  <div className="flex flex-col gap-1.5 sm:col-span-2">
                    <label className={`${labelClass} flex justify-between items-center`} htmlFor="settings-translation-select">
                      <span>ترجمة معاني القرآن (معطلة افتراضياً)</span>
                      <span className="text-[11px] text-[#526860] dark:text-[#8ea09b] font-medium">
                        {allTranslations.length - 1} ترجمة
                      </span>
                    </label>
                    <input
                      type="text"
                      placeholder="ابحث عن لغة أو ترجمة (English, Français, اردو, Türkçe...)..."
                      value={translationSearchTerm}
                      onChange={(e) => setTranslationSearchTerm(e.target.value)}
                      className={`${fieldClass} py-2 text-xs`}
                    />
                    <select
                      id="settings-translation-select"
                      value={selectedTranslation}
                      onChange={(e) => onTranslationChange(e.target.value)}
                      className={fieldClass}
                    >
                      {filteredTrans.map((t) => (
                        <option key={t.id} value={t.id}>
                          {t.name}
                        </option>
                      ))}
                    </select>
                  </div>
                );
              })()}

              {/* Tajweed Toggle */}
              {onTajweedChange && (
                <div className="flex items-center justify-between gap-3 sm:col-span-2 p-2.5 rounded-xl bg-[#f4f1e8]/70 dark:bg-[#0b1412]/70 border border-emerald-900/10 dark:border-white/[0.08]">
                  <label htmlFor="settings-tajweed-toggle" className="text-xs font-bold text-[#11221d] dark:text-[#f3efe6] cursor-pointer">
                    مصحف أحكام التجويد الملون (المدود، الغنن، القلقلة، الإخفاء)
                  </label>
                  <button
                    id="settings-tajweed-toggle"
                    type="button"
                    role="switch"
                    aria-checked={isTajweed}
                    onClick={() => onTajweedChange(!isTajweed)}
                    className={`w-11 h-6 rounded-full transition-colors p-0.5 cursor-pointer ${isTajweed ? 'bg-[#0d8a60] dark:bg-[#2bd496]' : 'bg-emerald-900/20 dark:bg-white/15'}`}
                  >
                    <span className={`block w-5 h-5 rounded-full bg-white shadow transition-transform ${isTajweed ? '-translate-x-5' : 'translate-x-0'}`} />
                  </button>
                </div>
              )}

              {/* Arabic & Mushaf Font Selector */}
              {(() => {
                const q = fontSearchTerm.trim().toLowerCase();
                const filteredFonts = q
                  ? ARABIC_FONTS.filter((f) => f.name.toLowerCase().includes(q) || f.id.toLowerCase().includes(q) || (f.note || '').toLowerCase().includes(q))
                  : ARABIC_FONTS;
                const categories: ArabicFontCategory[] = ['mushaf', 'naskh', 'calligraphy', 'modern'];
                return (
                  <div className="flex flex-col gap-1.5 sm:col-span-2 pt-2 border-t border-emerald-900/10 dark:border-white/[0.07]">
                    <label className={`${labelClass} flex justify-between items-center`} htmlFor="settings-font-select">
                      <span>خط المصحف والآيات (خطوط عربية ومصاحف)</span>
                      <span className="text-[11px] text-[#526860] dark:text-[#8ea09b] font-medium">
                        {ARABIC_FONTS.length} خطاً
                      </span>
                    </label>
                    <input
                      type="text"
                      placeholder="ابحث عن خط (حفص، ورش، قالون، النسخ، الكوفي، الرقعة، القاهرة...)..."
                      value={fontSearchTerm}
                      onChange={(e) => setFontSearchTerm(e.target.value)}
                      className={`${fieldClass} py-2 text-xs`}
                    />
                    <select
                      id="settings-font-select"
                      value={fontFamily}
                      onChange={(e) => onFontFamilyChange(e.target.value)}
                      className={fieldClass}
                    >
                      {categories.map((cat) => {
                        const group = filteredFonts.filter((f) => f.category === cat);
                        if (group.length === 0) return null;
                        return (
                          <optgroup key={cat} label={`${ARABIC_FONT_CATEGORY_LABELS[cat]} (${group.length})`}>
                            {group.map((f) => (
                              <option key={f.id} value={f.id}>
                                {f.name}{f.note ? ` — ${f.note}` : ''}
                              </option>
                            ))}
                          </optgroup>
                        );
                      })}
                    </select>
                    {/* Live Mushaf font preview */}
                    <div
                      dir="rtl"
                      className="mt-1 p-3 rounded-xl bg-[#fbfaf6] dark:bg-[#08100f] border border-emerald-900/12 dark:border-[#e6c687]/20 text-center text-[#11221d] dark:text-[#f3efe6] leading-loose"
                      style={{
                        fontFamily: getArabicFontCss(fontFamily),
                        fontSize: `${Math.max(18, Math.round(fontSize * 1.65))}px`,
                      }}
                    >
                      بِسْمِ اللَّهِ الرَّحْمَٰنِ الرَّحِيمِ ﴿١﴾ الْحَمْدُ لِلَّهِ رَبِّ الْعَالَمِينَ ﴿٢﴾
                    </div>
                  </div>
                );
              })()}

              {/* UI Font Selector + Apply toggle */}
              {onUiFontFamilyChange && (
                <div className="flex flex-col gap-1.5 sm:col-span-2">
                  <label className={labelClass} htmlFor="settings-ui-font-select">خط واجهة المنصة</label>
                  <select
                    id="settings-ui-font-select"
                    value={uiFontFamily}
                    onChange={(e) => onUiFontFamilyChange(e.target.value)}
                    disabled={applyFontToUI}
                    className={`${fieldClass} disabled:opacity-50`}
                  >
                    {(['modern', 'naskh', 'calligraphy', 'mushaf'] as ArabicFontCategory[]).map((cat) => {
                      const group = ARABIC_FONTS.filter((f) => f.category === cat);
                      return (
                        <optgroup key={cat} label={ARABIC_FONT_CATEGORY_LABELS[cat]}>
                          {group.map((f) => (
                            <option key={f.id} value={f.id}>{f.name}</option>
                          ))}
                        </optgroup>
                      );
                    })}
                  </select>
                  {onApplyFontToUIChange && (
                    <label className="flex items-center gap-2 text-xs text-[#526860] dark:text-[#9fb1ab] cursor-pointer mt-0.5">
                      <input
                        type="checkbox"
                        checked={applyFontToUI}
                        onChange={(e) => onApplyFontToUIChange(e.target.checked)}
                        className="accent-[#0d8a60] dark:accent-[#2bd496]"
                      />
                      تطبيق نفس خط المصحف على كامل واجهة المنصة
                    </label>
                  )}
                </div>
              )}

              {/* Font Size Slider (default 12px) */}
              <div className="flex flex-col gap-1.5 sm:col-span-2 pt-1">
                <label className={`${labelClass} flex items-center justify-between`} htmlFor="settings-font-size">
                  <span>حجم الخط (الافتراضي 12px)</span>
                  <span dir="ltr" className="font-mono tabular-nums text-[#0c7f57] dark:text-[#34f5a8]">
                    {fontSize}px
                  </span>
                </label>
                <input
                  id="settings-font-size"
                  type="range"
                  min="12"
                  max="32"
                  value={fontSize}
                  onChange={(e) => onFontSizeChange(parseInt(e.target.value, 10))}
                  className="w-full accent-[#0d8a60] dark:accent-[#2bd496] cursor-pointer"
                />
              </div>
            </div>

            <div className="pt-2 border-t border-emerald-900/10 dark:border-white/[0.07]">
              <button
                type="button"
                onClick={onResetApp}
                className="w-full flex items-center justify-center gap-2 p-2.5 bg-rose-50 hover:bg-rose-100 dark:bg-rose-950/30 dark:hover:bg-rose-900/40 text-rose-700 dark:text-rose-300 rounded-xl border border-rose-200 dark:border-rose-900/50 transition-all font-bold text-sm active:scale-95 cursor-pointer"
              >
                <RotateCcw size={15} />
                إعادة تعيين التطبيق
              </button>
            </div>
            </div>
          )}
        </div>
      </div>
    </motion.div>
  );
};
