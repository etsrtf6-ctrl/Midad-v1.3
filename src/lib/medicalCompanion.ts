export const MEDICAL_COMPANION_PROVIDER_KEY = 'midad_medical_companion_provider';
export const MEDICAL_COMPANION_MODEL_KEY = 'midad_medical_companion_model';
export const MEDICAL_COMPANION_UPDATED_EVENT = 'medical_companion_updated';

export const NON_COMPANION_PROVIDERS = new Set([
  'deepmind_med',
  'alphagenome',
  'pollinations',
]);

export function isMedicalOrGenomicProvider(provider?: string | null): boolean {
  return provider === 'deepmind_med' || provider === 'alphagenome';
}

export function isValidCompanionProvider(
  provider: string | null | undefined,
  availableProviderKeys: readonly string[]
): boolean {
  if (!provider) return false;
  const clean = provider.trim();
  if (!clean || NON_COMPANION_PROVIDERS.has(clean)) return false;
  return availableProviderKeys.includes(clean);
}

export function stripProviderPrefix(rawModel: string | null | undefined): string {
  const value = (rawModel || '').trim();
  if (!value) return '';
  return (value.includes('|') ? value.split('|')[1] : value).trim();
}

export interface ResolveCompanionInput<TProvider extends string> {
  explicitProvider?: string | null;
  explicitModel?: string | null;
  savedCompanionProvider?: string | null;
  savedCompanionModel?: string | null;
  activeProvider?: string | null;
  availableProviderKeys: readonly TProvider[];
  getSavedModelForProvider: (provider: TProvider) => string;
  defaultGeminiModel: string;
}

export interface ResolvedCompanion<TProvider extends string> {
  provider: TProvider;
  model: string;
}

/**
 * Resolves which LLM provider + model should accompany a medical/genomic model.
 * Priority:
 * 1. Explicit per-call override (if valid companion provider)
 * 2. Dedicated saved companion preference (set in Medad settings or Lab)
 * 3. Current active non-medical provider (midad_provider / ai_provider)
 * 4. Gemini + preferred Gemini text model
 */
export function resolveCompanionSelection<TProvider extends string>(
  input: ResolveCompanionInput<TProvider>
): ResolvedCompanion<TProvider> {
  const {
    explicitProvider,
    explicitModel,
    savedCompanionProvider,
    savedCompanionModel,
    activeProvider,
    availableProviderKeys,
    getSavedModelForProvider,
    defaultGeminiModel,
  } = input;

  const fallbackProvider = (availableProviderKeys.includes('gemini' as TProvider)
    ? 'gemini'
    : availableProviderKeys.find((k) => !NON_COMPANION_PROVIDERS.has(k)) || 'gemini') as TProvider;

  const pickModel = (provider: TProvider, candidate?: string | null): string => {
    const clean = stripProviderPrefix(candidate);
    if (clean) return clean;
    const saved = stripProviderPrefix(getSavedModelForProvider(provider));
    if (saved) return saved;
    return provider === 'gemini' ? defaultGeminiModel : '';
  };

  if (isValidCompanionProvider(explicitProvider, availableProviderKeys)) {
    const provider = explicitProvider!.trim() as TProvider;
    const model = pickModel(provider, explicitModel);
    if (model) return { provider, model };
  }

  if (isValidCompanionProvider(savedCompanionProvider, availableProviderKeys)) {
    const provider = savedCompanionProvider!.trim() as TProvider;
    const model = pickModel(provider, savedCompanionModel);
    if (model) return { provider, model };
  }

  if (isValidCompanionProvider(activeProvider, availableProviderKeys)) {
    const provider = activeProvider!.trim() as TProvider;
    const model = pickModel(provider, null);
    if (model) return { provider, model };
  }

  return {
    provider: fallbackProvider,
    model: pickModel(fallbackProvider, defaultGeminiModel) || defaultGeminiModel,
  };
}

/**
 * Formats the paired response badge displayed on messages, e.g.
 * `alphafold-db • gemini-3.1-flash-lite`.
 */
export function formatPairedModelLabel(
  medicalModel: string | null | undefined,
  companionModel: string | null | undefined
): string {
  const med = stripProviderPrefix(medicalModel);
  const comp = stripProviderPrefix(companionModel);
  if (!med) return comp;
  if (!comp) return med;
  if (med.includes('•')) return med;
  if (med === comp) return med;
  return `${med} • ${comp}`;
}

/**
 * Determines whether a medical model request should call the Vertex AI proxy
 * directly even without user/server Vertex credentials.
 * - Strict mode (`disableAutoFallback === true`) never synthesizes through a companion LLM.
 * - When real HF/Vertex credentials exist, those branches already execute first.
 * - Otherwise, companion synthesis should run so the user's chosen companion LLM handles it.
 */
export function shouldBypassCompanionForVertex(disableAutoFallback: boolean): boolean {
  return Boolean(disableAutoFallback);
}

const NON_CHAT_MODEL_PATTERN =
  /(?:^|:)(?:batch)$|\b(?:veo|lyria|imagen|nano-banana|whisper|playai-tts|orpheus|genie|aqa)\b|[-_/](?:tts|transcribe|embedding|robotics|image)(?:$|[-_/:])|prompt-guard|llama-guard|safeguard/i;

/**
 * Filters out non-conversational models (image, video, audio/TTS, transcription,
 * embeddings, robotics, safety guards, batch aliases) when listing companion LLMs.
 */
export function isValidCompanionModel(modelId: string | null | undefined): boolean {
  const clean = stripProviderPrefix(modelId).toLowerCase();
  if (!clean) return false;
  if (NON_CHAT_MODEL_PATTERN.test(clean)) return false;
  if (clean.includes('tts') || clean.includes('transcribe') || clean.includes('embedding')) {
    return false;
  }
  return true;
}

export function filterCompanionModels(models: readonly string[], preferred?: string | null): string[] {
  const unique = Array.from(new Set(models.map((m) => stripProviderPrefix(m)).filter(Boolean)));
  const filtered = unique.filter(isValidCompanionModel);
  const cleanPreferred = stripProviderPrefix(preferred);
  if (cleanPreferred && isValidCompanionModel(cleanPreferred) && !filtered.includes(cleanPreferred)) {
    return [cleanPreferred, ...filtered];
  }
  return filtered.length > 0 ? filtered : unique;
}
