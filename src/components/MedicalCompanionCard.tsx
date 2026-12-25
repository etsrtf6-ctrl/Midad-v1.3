import React, { useEffect, useMemo, useState } from 'react';
import { Dna, RefreshCw } from 'lucide-react';
import {
  AI_PROVIDERS,
  AIProviderKey,
  fetchAndUpdateModels,
  getDynamicModelsList,
  getMedicalCompanionProviderKeys,
  getPreferredCompanionProviderAndModel,
  getSavedProviderModel,
  saveMedicalCompanion,
} from '../services/aiService';
import {
  MEDICAL_COMPANION_UPDATED_EVENT,
  filterCompanionModels,
  formatPairedModelLabel,
} from '../lib/medicalCompanion';

interface MedicalCompanionCardProps {
  /** Currently active medical/genomic model shown in the live pairing preview. */
  medicalModel?: string;
  /** Compact variant for inline embedding inside the Lab or AIHub sidebar. */
  compact?: boolean;
  /** Single-row inline bar shown automatically when a medical model is active in chat. */
  inline?: boolean;
  /** Optional callback fired whenever the user changes the companion provider/model. */
  onChange?: (provider: AIProviderKey, model: string) => void;
  /** Optional suffix to keep HTML IDs unique across simultaneously mounted instances. */
  instanceId?: string;
}

export const MedicalCompanionCard: React.FC<MedicalCompanionCardProps> = ({
  medicalModel = 'alphafold-db',
  compact = false,
  inline = false,
  onChange,
  instanceId,
}) => {
  const providerKeys = useMemo(() => getMedicalCompanionProviderKeys(), []);
  const [companionProvider, setCompanionProvider] = useState<AIProviderKey>(
    () => getPreferredCompanionProviderAndModel().provider
  );
  const [companionModel, setCompanionModel] = useState<string>(
    () => getPreferredCompanionProviderAndModel().model
  );
  const [modelsVersion, setModelsVersion] = useState(0);
  const [isRefreshing, setIsRefreshing] = useState(false);

  useEffect(() => {
    const syncFromStorage = (event?: Event) => {
      const detail = (event as CustomEvent)?.detail as
        | { provider?: AIProviderKey; model?: string }
        | undefined;
      if (detail?.provider && detail?.model && providerKeys.includes(detail.provider)) {
        setCompanionProvider(detail.provider);
        setCompanionModel(detail.model);
        return;
      }
      const next = getPreferredCompanionProviderAndModel();
      setCompanionProvider(next.provider);
      setCompanionModel(next.model);
    };

    const onModelsUpdated = () => setModelsVersion((v) => v + 1);

    window.addEventListener(MEDICAL_COMPANION_UPDATED_EVENT, syncFromStorage);
    window.addEventListener('models_updated', onModelsUpdated);
    return () => {
      window.removeEventListener(MEDICAL_COMPANION_UPDATED_EVENT, syncFromStorage);
      window.removeEventListener('models_updated', onModelsUpdated);
    };
  }, [providerKeys]);

  const modelOptions = useMemo(() => {
    void modelsVersion;
    const dynamic = getDynamicModelsList(companionProvider);
    const defaultModel = AI_PROVIDERS[companionProvider]?.defaultModel;
    return filterCompanionModels(
      [companionModel, defaultModel, ...dynamic].filter(Boolean) as string[],
      companionModel || defaultModel
    );
  }, [companionProvider, companionModel, modelsVersion]);

  const safeSelectedModel = modelOptions.includes(companionModel)
    ? companionModel
    : modelOptions[0] || companionModel;

  const handleProviderChange = (nextProv: AIProviderKey) => {
    const saved = getSavedProviderModel(nextProv, 'midad');
    const dynamic = filterCompanionModels(
      [saved, AI_PROVIDERS[nextProv]?.defaultModel, ...getDynamicModelsList(nextProv)].filter(Boolean) as string[],
      saved || AI_PROVIDERS[nextProv]?.defaultModel
    );
    const nextMod =
      dynamic[0] ||
      AI_PROVIDERS[nextProv]?.defaultModel ||
      '';
    setCompanionProvider(nextProv);
    setCompanionModel(nextMod);
    saveMedicalCompanion(nextProv, nextMod);
    onChange?.(nextProv, nextMod);
  };

  const handleModelChange = (nextMod: string) => {
    setCompanionModel(nextMod);
    saveMedicalCompanion(companionProvider, nextMod);
    onChange?.(companionProvider, nextMod);
  };

  const handleRefresh = async () => {
    if (isRefreshing) return;
    setIsRefreshing(true);
    try {
      await fetchAndUpdateModels(companionProvider, undefined, true);
      setModelsVersion((v) => v + 1);
    } catch (err) {
      console.warn('Companion model refresh failed:', err);
    } finally {
      setIsRefreshing(false);
    }
  };

  const pairedLabel = formatPairedModelLabel(medicalModel, safeSelectedModel);
  const idPrefix = instanceId || (inline ? 'inline' : compact ? 'lab' : 'midad');

  if (inline) {
    return (
      <div
        className="mb-1.5 px-2.5 py-2 rounded-xl bg-[#0d8a60]/[0.07] dark:bg-[#2bd496]/[0.07] border border-[#0d8a60]/25 dark:border-[#2bd496]/25 flex flex-wrap items-center gap-2 text-[11px]"
        dir="rtl"
        data-testid="medical-companion-inline-bar"
      >
        <div className="flex items-center gap-1.5 font-bold text-[#0c7f57] dark:text-[#2bd496] shrink-0">
          <Dna size={13} />
          <span>مرافق:</span>
        </div>

        <select
          id={`${idPrefix}-companion-provider`}
          aria-label="مزود النموذج المرافق"
          data-testid="medical-companion-inline-provider"
          value={companionProvider}
          onChange={(e) => handleProviderChange(e.target.value as AIProviderKey)}
          className="px-2 py-1 rounded-lg bg-white dark:bg-[#08100f] border border-emerald-900/15 dark:border-white/[0.12] text-[11px] font-bold text-[#111c19] dark:text-[#f3efe6] focus:outline-none focus:border-[#0d8a60] max-w-[165px]"
        >
          {providerKeys.map((provKey) => (
            <option key={provKey} value={provKey}>
              {AI_PROVIDERS[provKey].name}
            </option>
          ))}
        </select>

        <select
          id={`${idPrefix}-companion-model`}
          aria-label="النموذج اللغوي المرافق"
          data-testid="medical-companion-inline-model"
          value={safeSelectedModel}
          onChange={(e) => handleModelChange(e.target.value)}
          dir="ltr"
          className="flex-1 min-w-[140px] max-w-[260px] px-2 py-1 rounded-lg bg-white dark:bg-[#08100f] border border-emerald-900/15 dark:border-white/[0.12] text-[11px] font-mono text-[#111c19] dark:text-[#f3efe6] focus:outline-none focus:border-[#0d8a60]"
        >
          {modelOptions.map((mId) => (
            <option key={mId} value={mId}>
              {mId}
            </option>
          ))}
        </select>

        <span
          className="hidden sm:inline font-mono text-[10.5px] font-bold text-[#0c7f57] dark:text-[#2bd496] mr-auto truncate max-w-[260px]"
          dir="ltr"
          title={pairedLabel}
        >
          {pairedLabel}
        </span>
      </div>
    );
  }

  return (
    <div
      className={
        compact
          ? 'space-y-2.5 p-3 rounded-xl bg-[#f4f1e8]/80 dark:bg-[#101a18] border border-[#0d8a60]/20 dark:border-[#2bd496]/22'
          : 'space-y-3 p-4 rounded-2xl bg-[#f4f1e8]/70 dark:bg-[#101a18] border border-[#0d8a60]/20 dark:border-[#2bd496]/22'
      }
      dir="rtl"
      data-testid="medical-companion-card"
    >
      <div className="flex items-center justify-between gap-2">
        <div className="flex items-center gap-1.5 min-w-0">
          <Dna size={compact ? 13 : 14} className="text-[#0d8a60] dark:text-[#2bd496] shrink-0" />
          <span className={`${compact ? 'text-[11px]' : 'text-xs'} font-bold text-[#111c19] dark:text-[#f3efe6] truncate`}>
            النموذج المرافق للنماذج الطبية
          </span>
        </div>
        <button
          type="button"
          disabled={isRefreshing}
          onClick={handleRefresh}
          className="px-2 py-1 rounded-lg bg-[#0d8a60]/12 dark:bg-[#2bd496]/14 text-[#0c7f57] dark:text-[#2bd496] text-[10.5px] font-bold flex items-center gap-1 hover:bg-[#0d8a60]/20 disabled:opacity-50 shrink-0 transition-colors cursor-pointer"
          title="تحديث نماذج المزود المرافق"
        >
          <RefreshCw size={11} className={isRefreshing ? 'animate-spin' : ''} />
          <span>تحديث</span>
        </button>
      </div>

      <p className="text-[11px] leading-relaxed text-[#526860] dark:text-[#8ea09b]">
        اختر النموذج اللغوي الذي يعمل مرافقاً لنماذج DeepMind الطبية والحيوية (AlphaFold DB وAlphaMissense وMedGemma وMedLM وAlphaGenome) لتحليل النتائج وشرحها بالعربية.
      </p>

      <div className={compact ? 'grid grid-cols-1 sm:grid-cols-2 gap-2' : 'space-y-2.5'}>
        <div className="space-y-1">
          <label
            htmlFor={`${idPrefix}-companion-provider`}
            className="text-[11px] font-bold text-[#526860] dark:text-[#9fb1ab] block"
          >
            مزود النموذج المرافق
          </label>
          <select
            id={`${idPrefix}-companion-provider`}
            data-testid="medical-companion-provider-select"
            value={companionProvider}
            onChange={(e) => handleProviderChange(e.target.value as AIProviderKey)}
            className="w-full px-3 py-2 rounded-xl bg-white dark:bg-[#08100f] border border-emerald-900/15 dark:border-white/[0.1] text-xs font-bold text-[#111c19] dark:text-[#f3efe6] focus:outline-none focus:border-[#0d8a60]"
          >
            {providerKeys.map((provKey) => (
              <option key={provKey} value={provKey}>
                {AI_PROVIDERS[provKey].name}
              </option>
            ))}
          </select>
        </div>

        <div className="space-y-1">
          <label
            htmlFor={`${idPrefix}-companion-model`}
            className="text-[11px] font-bold text-[#526860] dark:text-[#9fb1ab] block"
          >
            النموذج اللغوي المرافق ({modelOptions.length})
          </label>
          <select
            id={`${idPrefix}-companion-model`}
            data-testid="medical-companion-model-select"
            value={safeSelectedModel}
            onChange={(e) => handleModelChange(e.target.value)}
            dir="ltr"
            className="w-full px-3 py-2 rounded-xl bg-white dark:bg-[#08100f] border border-emerald-900/15 dark:border-white/[0.1] text-xs font-mono text-[#111c19] dark:text-[#f3efe6] focus:outline-none focus:border-[#0d8a60]"
          >
            {modelOptions.map((mId) => (
              <option key={mId} value={mId}>
                {mId}
              </option>
            ))}
          </select>
        </div>
      </div>

      <div className="flex items-center justify-between gap-2 pt-2 border-t border-emerald-900/10 dark:border-white/[0.08] text-[11px]">
        <span className="text-[#526860] dark:text-[#8ea09b] shrink-0">صيغة الاقتران:</span>
        <span
          data-testid="medical-companion-preview"
          className="font-mono font-bold text-[#0c7f57] dark:text-[#2bd496] truncate"
          dir="ltr"
          title={pairedLabel}
        >
          {pairedLabel}
        </span>
      </div>
    </div>
  );
};
