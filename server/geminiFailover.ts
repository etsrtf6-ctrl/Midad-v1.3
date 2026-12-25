export interface GeminiKeyCandidate {
  key: string;
  source: 'app' | 'bearer' | 'env_gemini' | 'env_api';
}

export interface ParsedGeminiError {
  httpStatus: number;
  statusText: string;
  message: string;
  isQuota: boolean;
  isBillingQuota: boolean;
  isAuthInvalid: boolean;
}

export function parseGeminiErrorDetails(err: unknown): ParsedGeminiError {
  const rawMessage =
    typeof err === 'string'
      ? err
      : err instanceof Error
        ? err.message
        : JSON.stringify(err ?? '');

  let parsed: any = err;
  if (typeof rawMessage === 'string' && rawMessage.trim().startsWith('{')) {
    try {
      parsed = JSON.parse(rawMessage);
    } catch {
      // keep raw
    }
  }
  const inner = parsed?.error || parsed;
  const httpStatus = Number(
    (err as any)?.status ||
      (err as any)?.httpStatus ||
      inner?.code ||
      inner?.statusCode ||
      0
  );
  const statusText = String(inner?.status || '');
  const message = String(inner?.message || rawMessage || 'Unknown error');
  const combined = `${httpStatus} ${statusText} ${message}`.toLowerCase();

  const isQuota =
    httpStatus === 429 ||
    statusText === 'RESOURCE_EXHAUSTED' ||
    combined.includes('resource_exhausted') ||
    combined.includes('exceeded your current quota') ||
    combined.includes('rate limit') ||
    combined.includes('rate-limit') ||
    combined.includes('too many requests');

  const isBillingQuota =
    isQuota &&
    (combined.includes('plan and billing') ||
      combined.includes('limit: 0') ||
      combined.includes('free_tier'));

  const isAuthInvalid =
    httpStatus === 401 ||
    httpStatus === 403 ||
    statusText === 'PERMISSION_DENIED' ||
    statusText === 'UNAUTHENTICATED' ||
    /api key not valid|api_key_invalid|permission denied|unauthenticated/i.test(combined);

  return {
    httpStatus: Number.isFinite(httpStatus) ? httpStatus : 0,
    statusText,
    message,
    isQuota,
    isBillingQuota,
    isAuthInvalid,
  };
}

export function formatFailoverTrace(
  scope: string,
  model: string,
  source: string,
  err: unknown
): string {
  const info = parseGeminiErrorDetails(err);
  const reason = info.isBillingQuota
    ? 'quota_billing_429'
    : info.isQuota
      ? 'rate_limit_429'
      : info.isAuthInvalid
        ? `auth_${info.httpStatus || 401}`
        : info.httpStatus
          ? `http_${info.httpStatus}`
          : info.statusText || 'error';
  return `[${scope}] Failover from ${model} (${source}) -> next candidate (${reason})`;
}

export class GeminiQuotaCooldownTracker {
  private modelCooldowns = new Map<string, number>();
  private keyCooldowns = new Map<string, number>();
  private billingErrorModelsByKey = new Map<string, Set<string>>();

  private getKeyId(key: string): string {
    return key.length <= 12 ? key : `${key.slice(0, 6)}...${key.slice(-4)}`;
  }

  private getPairId(key: string, model: string): string {
    return `${this.getKeyId(key)}::${model}`;
  }

  markFailure(
    key: string,
    source: GeminiKeyCandidate['source'],
    model: string,
    err: unknown,
    now: number = Date.now()
  ): ParsedGeminiError {
    const info = parseGeminiErrorDetails(err);
    const keyId = this.getKeyId(key);
    const pairId = this.getPairId(key, model);

    if (info.isAuthInvalid) {
      this.keyCooldowns.set(keyId, now + 5 * 60_000);
      return info;
    }

    if (info.isBillingQuota) {
      this.modelCooldowns.set(pairId, now + 5 * 60_000);
      const set = this.billingErrorModelsByKey.get(keyId) || new Set<string>();
      set.add(model);
      this.billingErrorModelsByKey.set(keyId, set);

      if ((source === 'env_gemini' || source === 'env_api') && set.size >= 2) {
        this.keyCooldowns.set(keyId, now + 3 * 60_000);
      }
      return info;
    }

    if (info.isQuota) {
      this.modelCooldowns.set(pairId, now + 90_000);
      return info;
    }

    return info;
  }

  isKeyCooledDown(key: string, now: number = Date.now()): boolean {
    const keyId = this.getKeyId(key);
    const until = this.keyCooldowns.get(keyId);
    if (!until) return false;
    if (now >= until) {
      this.keyCooldowns.delete(keyId);
      this.billingErrorModelsByKey.delete(keyId);
      return false;
    }
    return true;
  }

  isModelCooledDown(key: string, model: string, now: number = Date.now()): boolean {
    if (this.isKeyCooledDown(key, now)) return true;
    const pairId = this.getPairId(key, model);
    const until = this.modelCooldowns.get(pairId);
    if (!until) return false;
    if (now >= until) {
      this.modelCooldowns.delete(pairId);
      return false;
    }
    return true;
  }

  filterModelsForKey(
    key: string,
    models: string[],
    now: number = Date.now()
  ): string[] {
    if (this.isKeyCooledDown(key, now)) return [];
    return models.filter((m) => !this.isModelCooledDown(key, m, now));
  }

  clear(): void {
    this.modelCooldowns.clear();
    this.keyCooldowns.clear();
    this.billingErrorModelsByKey.clear();
  }
}

export const FAST_KILO_GATEWAY_URL = 'https://api.kilo.ai/api/gateway/chat/completions';
export const FALLBACK_KILO_OPENROUTER_URL = 'https://api.kilo.ai/api/openrouter/chat/completions';

export const FAST_KILO_FREE_MODELS = [
  'nvidia/nemotron-3.5-lightning:free',
  'kilo-auto/free',
  'nvidia/nemotron-3.5-super-vl:free',
  'nvidia/nemotron-3-nano-omni-30b-a3b-reasoning:free',
] as const;

export function getFastKiloEndpoints(): string[] {
  return [FAST_KILO_GATEWAY_URL, FALLBACK_KILO_OPENROUTER_URL];
}

export function buildFastKiloModelCandidates(
  requestedModel?: string,
  includeDefaults: boolean = true
): string[] {
  const clean = String(requestedModel || '').trim();
  const candidates: string[] = [];
  const isSlowAutoRouter = clean === 'openrouter/free';
  const isFreeCandidate =
    clean.length > 0 &&
    (clean.endsWith(':free') || clean.endsWith('-free') || clean === 'kilo-auto/free');

  if (isFreeCandidate && !isSlowAutoRouter) {
    candidates.push(clean);
  }
  if (includeDefaults) {
    for (const modelId of FAST_KILO_FREE_MODELS) {
      if (!candidates.includes(modelId)) {
        candidates.push(modelId);
      }
    }
  }
  if (clean && !candidates.includes(clean) && !includeDefaults) {
    candidates.push(clean);
  }
  return candidates;
}

export function isSpecializedNonChatGeminiModel(model?: string | null): boolean {
  const clean = String(model || '').trim().toLowerCase();
  if (!clean) return false;
  return (
    clean.includes('robotics') ||
    clean.includes('tts') ||
    clean.includes('image') ||
    clean.includes('imagen') ||
    clean.includes('nano-banana') ||
    clean.includes('transcribe') ||
    clean.includes('embedding')
  );
}

export function shouldAbortHostLoop(status: number, errorMessage?: string): boolean {
  if (status === 502 || status === 504) return true;
  const msg = String(errorMessage || '').toLowerCase();
  return (
    msg.includes('timeouterror') ||
    msg.includes('timed out') ||
    msg.includes('timeout') ||
    msg.includes('networkerror') ||
    msg.includes('انتهت مهلة')
  );
}

export async function withTimeout<T>(
  promise: Promise<T>,
  timeoutMs: number,
  message: string = 'Request timed out'
): Promise<T> {
  if (!Number.isFinite(timeoutMs) || timeoutMs <= 0) {
    return promise;
  }
  let timer: ReturnType<typeof setTimeout> | undefined;
  const timeoutPromise = new Promise<never>((_resolve, reject) => {
    timer = setTimeout(() => {
      const err = new Error(message);
      err.name = 'TimeoutError';
      reject(err);
    }, timeoutMs);
  });
  try {
    return await Promise.race([promise, timeoutPromise]);
  } finally {
    if (timer !== undefined) {
      clearTimeout(timer);
    }
  }
}

export function extractThoughtBlocks(
  rawContent: string,
  nativeReasoning?: string
): { thinking: string; content: string } {
  let content = rawContent || '';
  const thoughtParts: string[] = [];

  if (nativeReasoning && nativeReasoning.trim()) {
    thoughtParts.push(nativeReasoning.trim());
  }

  const closedRegex = /<(?:think|thought)>([\s\S]*?)<\/(?:think|thought)>/gi;
  let match: RegExpExecArray | null;
  while ((match = closedRegex.exec(content)) !== null) {
    if (match[1]?.trim()) {
      thoughtParts.push(match[1].trim());
    }
  }
  content = content.replace(closedRegex, '').trim();

  // Handle malformed preview tags like `<thought\n...` (missing closing `>`) followed by answer or end
  const unclosedTagMatch = content.match(/<(?:think|thought)(?:>|\s)([\s\S]*)$/i);
  if (unclosedTagMatch) {
    const inner = String(unclosedTagMatch[1] || '').trim();
    const before = content.slice(0, unclosedTagMatch.index).trim();
    if (inner) {
      thoughtParts.push(inner);
    }
    content = before;
  }

  content = content.replace(/<\/(?:think|thought)>/gi, '').trim();

  const combinedThinking = thoughtParts.join('\n\n---\n\n').trim();
  return { thinking: combinedThinking, content };
}

