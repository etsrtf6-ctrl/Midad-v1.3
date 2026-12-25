export interface ReadableChatMessage {
  key: string;
  role: 'user' | 'assistant';
  content: string;
  previousUserContent?: string;
  isStreaming?: boolean;
}

export interface TtsContextProfile {
  cleanedText: string;
  language: string;
  speechStyle: string;
  contextCategory: string;
}

export interface AnalyzeSpeechContextInput {
  text: string;
  previousUserText?: string;
  persona?: 'midad' | 'noor' | 'general';
  voiceDesc?: string;
}

/**
 * Deterministic lightweight hash for cache invalidation by voice + content + style.
 */
export const hashTtsText = (str: string): string => {
  let hash = 0;
  for (let i = 0; i < str.length; i++) {
    const char = str.charCodeAt(i);
    hash = (hash << 5) - hash + char;
    hash = hash & hash;
  }
  return Math.abs(hash).toString(36);
};

/**
 * Cleans markdown/code syntax from a full message for natural spoken TTS delivery
 * WITHOUT splitting or truncating the message so it is sent in one single request.
 */
export const cleanMessageForSpeech = (rawText: string): string => {
  if (!rawText) return '';

  let cleaned = rawText
    // Replace markdown code blocks with a gentle natural pause around inner text (or skip raw noisy punctuation)
    .replace(/```[\w-]*\n?([\s\S]*?)```/g, (_match, inner: string) => {
      const trimmedInner = String(inner || '').trim();
      return trimmedInner ? `\n${trimmedInner}\n` : '\n';
    })
    // Convert markdown links [label](url) -> label
    .replace(/\[([^\]]+)\]\((https?:\/\/[^\s)]+)\)/g, '$1')
    // Remove standalone URLs that TTS would spell out awkwardly
    .replace(/https?:\/\/[^\s<>()]+/g, '')
    // Strip markdown heading markers, blockquotes, emphasis symbols, inline code backticks
    .replace(/^#{1,6}\s+/gm, '')
    .replace(/^>\s?/gm, '')
    .replace(/[*_~`]/g, '')
    // Convert markdown list prefixes to clean sentence breaks
    .replace(/^\s*[-•+]\s+/gm, '')
    .replace(/^\s*\d+[.)]\s+/gm, '')
    // Normalize horizontal rules
    .replace(/^[-*_]{3,}$/gm, '')
    // Normalize whitespace & newlines for fluent pacing
    .replace(/[ \t]+/g, ' ')
    .replace(/\n{3,}/g, '\n\n')
    .trim();

  return cleaned;
};

/**
 * Builds a deterministic, context-aware Gemini TTS delivery profile from both
 * the message content and the surrounding conversation prompt ("سياق الحديث والكلام").
 */
export const analyzeSpeechContext = ({
  text,
  previousUserText = '',
  persona = 'general',
  voiceDesc = '',
}: AnalyzeSpeechContextInput): TtsContextProfile => {
  const cleanedText = cleanMessageForSpeech(text);
  const combined = `${previousUserText}\n${cleanedText}`;
  const arabicMatches = cleanedText.match(/[\u0600-\u06FF]/g) || [];
  const latinMatches = cleanedText.match(/[A-Za-z]/g) || [];
  const isArabicDominant = arabicMatches.length >= latinMatches.length * 0.35;
  const language = isArabicDominant ? 'ar-SA' : 'en-US';

  // Detect thematic & conversational context
  const hasQuranMarkers =
    /﴿|﴾|[\u06D6-\u06ED]/.test(cleanedText) ||
    /(سورة\s+[\u0600-\u06FF]+|تفسير\s+(?:الآية|سورة|القرآن)|تجويد|أسباب النزول|الآية\s+\d+|قال تعالى|قوله تعالى|بِسْمِ اللَّهِ|\bquran\b|\bsurah\b|\bayah\b|\btafsir\b)/i.test(
      combined
    );

  const hasDuaMarkers =
    /(اللهم|يا رب|ربنا|سبحان الله|الحمد لله|أستغفر الله|لا إله إلا الله|أذكار|دعاء|مناجاة|تقبل منا|\bdua\b|\bsupplication\b|\badhkar\b)/i.test(
      combined
    );

  const hasComfortMarkers =
    /(لا تحزن|القلق|التوتر|الحزن|الصبر|التوكل|الطمأنينة|السكينة|تهدئة|فرج الله|أمل|ثق بالله|\banxiety\b|\bcomfort\b|\bpatience\b|\bpeace\b)/i.test(
      combined
    );

  const hasFiqhHadithMarkers =
    /(حكم\s|فقه|فتوى|حديث|رواه\s|البخاري|مسلم|الترمذي|شروط\s|أركان\s|سنة\s|واجب|مستحب|حلال|حرام|أدلة|\bfiqh\b|\bhadith\b|\bruling\b)/i.test(
      combined
    );

  const hasNarrativeMarkers =
    /(السيرة|النبي صلى الله|غزوة|قصة|أصحاب|في عهد|حدثنا|تاريخ|العصر الذهبي|الصحابة|\bstory\b|\bseerah\b|\bhistory\b)/i.test(
      combined
    );

  const hasTechnicalMarkers =
    /```|`[^`]+`|\b(typescript|javascript|react|api|http|json|sql|server|npm|opencode|function|const)\b|كود|برمجة|تطبيق|خطوات التنفيذ/i.test(
      combined
    );

  const wantsConciseOrSimple =
    /(لخص|باختصار|مبسط|سريع|ببساطة|نقاط|ملخص|\bsummary\b|\bbriefly\b|\bsimple\b)/i.test(previousUserText);

  let contextCategory = 'حوار متزن';
  let baseStyle =
    'Read in a natural, warm, articulate, and respectful Islamic assistant voice with balanced expressive inflection.';

  if (hasQuranMarkers) {
    contextCategory = 'تفسير وقرآن';
    baseStyle =
      'Read in a deeply reverent, serene, and articulate classical tone; pause gently before and after Quranic verses with careful pronunciation and spiritual clarity.';
  } else if (hasDuaMarkers) {
    contextCategory = 'دعاء وخشوع';
    baseStyle =
      'Read in a humble, heartfelt, devout, and soothing tone with unhurried spiritual warmth and gentle pauses between supplications.';
  } else if (hasComfortMarkers) {
    contextCategory = 'طمأنينة وإرشاد';
    baseStyle =
      'Read in a gentle, compassionate, reassuring, and warm comforting voice with a calm steady pace that brings peace of mind.';
  } else if (hasFiqhHadithMarkers) {
    contextCategory = 'فقه وعلم';
    baseStyle =
      'Read in an eloquent, dignified, scholarly tone with crisp articulation, clear emphasis on rulings and evidence, and well-paced logical pauses.';
  } else if (hasNarrativeMarkers) {
    contextCategory = 'سيرة وقصص';
    baseStyle =
      'Read in an engaging, warm storytelling voice with natural narrative rhythm, expressive phrasing, and vivid yet dignified delivery.';
  } else if (hasTechnicalMarkers) {
    contextCategory = 'شرح عملي';
    baseStyle =
      'Read in a crisp, clear, practical, and structured instructional assistant tone with clean pauses between steps.';
  } else if (!isArabicDominant) {
    contextCategory = 'General Dialogue';
    baseStyle =
      'Read in a warm, clear, articulate, and thoughtful conversational voice with natural phrasing.';
  }

  const modifiers: string[] = [];
  if (wantsConciseOrSimple) {
    modifiers.push('Keep the pacing slightly brisker, crisp, and easy to follow.');
  }
  if (persona === 'midad') {
    modifiers.push('Maintain the contemplative depth and eloquent warmth of Midad Al-Rahman.');
  } else if (persona === 'noor') {
    modifiers.push('Maintain the approachable, bright, helpful clarity of Noor Assistant.');
  }
  if (voiceDesc && voiceDesc.trim()) {
    modifiers.push(`Vocal character cue: ${voiceDesc.trim()}.`);
  }

  const speechStyle = [baseStyle, ...modifiers].join(' ').trim();

  return {
    cleanedText,
    language,
    speechStyle,
    contextCategory,
  };
};

export const buildTtsCacheKey = (
  messageKey: string,
  voice: string,
  cleanedText: string,
  speechStyle: string
): string => {
  return `${messageKey}_${voice}_${hashTtsText(`${cleanedText}::${speechStyle}`)}`;
};

export const findNextReadableIndex = (
  items: ReadableChatMessage[],
  currentIndex: number
): number | null => {
  for (let i = currentIndex + 1; i < items.length; i++) {
    const item = items[i];
    if (!item || item.role !== 'assistant' || item.isStreaming) continue;
    if (cleanMessageForSpeech(item.content).length > 0) {
      return i;
    }
  }
  return null;
};

export const findFirstReadableIndex = (items: ReadableChatMessage[]): number | null => {
  return findNextReadableIndex(items, -1);
};

export interface AudioPlaybackHandle {
  play: () => Promise<void>;
  pause: () => void;
  onEnded: (cb: () => void) => void;
  onError: (cb: (err: unknown) => void) => void;
  dispose?: () => void;
}

export interface PreparedAudioResult {
  url: string;
  blob?: Blob;
  cacheKey?: string;
}

export interface SequentialTtsState {
  activeKey: string | null;
  status: 'idle' | 'loading' | 'playing';
  preparingNextKey: string | null;
  readyNextKey: string | null;
  activeContextCategory: string | null;
  currentIndex: number | null;
  totalReadableCount: number;
  currentReadableOrdinal: number;
}

export interface SequentialTtsEngineDeps {
  prepareAudio: (
    item: ReadableChatMessage,
    profile: TtsContextProfile,
    signal: AbortSignal
  ) => Promise<PreparedAudioResult>;
  createAudioHandle: (url: string) => AudioPlaybackHandle;
  onStateChange: (state: SequentialTtsState) => void;
  onError?: (error: Error, item: ReadableChatMessage) => void;
}

interface PrefetchEntry {
  cacheKey: string;
  controller: AbortController;
  promise: Promise<PreparedAudioResult>;
  resolved?: PreparedAudioResult;
}

export class SequentialTtsEngine {
  private deps: SequentialTtsEngineDeps;
  private items: ReadableChatMessage[] = [];
  private persona: 'midad' | 'noor' | 'general' = 'general';
  private voice = 'Zephyr';
  private voiceDesc = '';

  private sessionToken = 0;
  private activeKey: string | null = null;
  private status: 'idle' | 'loading' | 'playing' = 'idle';
  private activeContextCategory: string | null = null;
  private currentAudio: AudioPlaybackHandle | null = null;
  private activeFetchController: AbortController | null = null;

  private prefetches = new Map<string, PrefetchEntry>();
  private readyNextKey: string | null = null;
  private preparingNextKey: string | null = null;

  constructor(deps: SequentialTtsEngineDeps) {
    this.deps = deps;
  }

  public updateConfig(voice: string, voiceDesc = '', persona: 'midad' | 'noor' | 'general' = 'general') {
    const voiceChanged = this.voice !== voice;
    this.voice = voice;
    this.voiceDesc = voiceDesc;
    this.persona = persona;
    if (voiceChanged) {
      this.abortAllPrefetches();
    }
  }

  public updatePlaylist(items: ReadableChatMessage[]) {
    this.items = items;
    if (this.status === 'playing' && this.activeKey) {
      this.scheduleLookaheadForActive();
    } else {
      this.emitState();
    }
  }

  public getState(): SequentialTtsState {
    const readableKeys = this.items
      .filter((m) => m.role === 'assistant' && !m.isStreaming && cleanMessageForSpeech(m.content).length > 0)
      .map((m) => m.key);
    const currentIndex = this.activeKey ? this.items.findIndex((m) => m.key === this.activeKey) : -1;
    const currentReadableOrdinal = this.activeKey ? readableKeys.indexOf(this.activeKey) + 1 : 0;

    return {
      activeKey: this.activeKey,
      status: this.status,
      preparingNextKey: this.preparingNextKey,
      readyNextKey: this.readyNextKey,
      activeContextCategory: this.activeContextCategory,
      currentIndex: currentIndex >= 0 ? currentIndex : null,
      totalReadableCount: readableKeys.length,
      currentReadableOrdinal: Math.max(0, currentReadableOrdinal),
    };
  }

  public async playFromKey(key: string): Promise<void> {
    const targetIndex = this.items.findIndex((m) => m.key === key);
    if (targetIndex < 0) return;

    // Toggle off if user clicks the currently active message again
    if (this.activeKey === key && this.status !== 'idle') {
      this.stop();
      return;
    }

    this.stop();
    const mySession = ++this.sessionToken;
    await this.playIndexInternal(targetIndex, mySession);
  }

  public async playAll(): Promise<void> {
    if (this.status !== 'idle') {
      this.stop();
      return;
    }
    const firstIndex = findFirstReadableIndex(this.items);
    if (firstIndex === null) return;

    this.stop();
    const mySession = ++this.sessionToken;
    await this.playIndexInternal(firstIndex, mySession);
  }

  public stop(): void {
    this.sessionToken++;
    if (this.activeFetchController) {
      this.activeFetchController.abort();
      this.activeFetchController = null;
    }
    if (this.currentAudio) {
      try {
        this.currentAudio.pause();
        this.currentAudio.dispose?.();
      } catch {
        // Ignore audio teardown error
      }
      this.currentAudio = null;
    }
    this.abortAllPrefetches();
    this.activeKey = null;
    this.status = 'idle';
    this.activeContextCategory = null;
    this.preparingNextKey = null;
    this.readyNextKey = null;
    this.emitState();
  }

  public destroy(): void {
    this.stop();
  }

  private emitState() {
    this.deps.onStateChange(this.getState());
  }

  private abortAllPrefetches(keepKey?: string) {
    for (const [k, entry] of this.prefetches.entries()) {
      if (keepKey && k === keepKey) continue;
      entry.controller.abort();
      this.prefetches.delete(k);
    }
    if (!keepKey) {
      this.preparingNextKey = null;
      this.readyNextKey = null;
    }
  }

  private buildProfileForItem(item: ReadableChatMessage): TtsContextProfile {
    return analyzeSpeechContext({
      text: item.content,
      previousUserText: item.previousUserContent,
      persona: this.persona,
      voiceDesc: this.voiceDesc,
    });
  }

  private scheduleLookaheadForActive(): void {
    if (this.status !== 'playing' || !this.activeKey) return;
    const currentIndex = this.items.findIndex((m) => m.key === this.activeKey);
    if (currentIndex < 0) return;

    const nextIndex = findNextReadableIndex(this.items, currentIndex);
    if (nextIndex === null) {
      this.abortAllPrefetches();
      this.emitState();
      return;
    }

    const nextItem = this.items[nextIndex];
    const nextProfile = this.buildProfileForItem(nextItem);
    const nextCacheKey = buildTtsCacheKey(
      nextItem.key,
      this.voice,
      nextProfile.cleanedText,
      nextProfile.speechStyle
    );

    const existing = this.prefetches.get(nextItem.key);
    if (existing && existing.cacheKey === nextCacheKey) {
      if (existing.resolved) {
        this.preparingNextKey = null;
        this.readyNextKey = nextItem.key;
      } else {
        this.preparingNextKey = nextItem.key;
        this.readyNextKey = null;
      }
      this.emitState();
      return;
    }

    // Abort any stale prefetch for other keys
    this.abortAllPrefetches();

    const controller = new AbortController();
    const capturedSession = this.sessionToken;
    this.preparingNextKey = nextItem.key;
    this.readyNextKey = null;
    this.emitState();

    const promise = this.deps
      .prepareAudio(nextItem, nextProfile, controller.signal)
      .then((res) => {
        const entry = this.prefetches.get(nextItem.key);
        if (entry && entry.controller === controller && !controller.signal.aborted && this.sessionToken === capturedSession) {
          entry.resolved = res;
          if (this.preparingNextKey === nextItem.key) {
            this.preparingNextKey = null;
            this.readyNextKey = nextItem.key;
            this.emitState();
          }
        }
        return res;
      })
      .catch((err) => {
        const entry = this.prefetches.get(nextItem.key);
        if (entry && entry.controller === controller) {
          this.prefetches.delete(nextItem.key);
        }
        if (this.preparingNextKey === nextItem.key) {
          this.preparingNextKey = null;
          this.emitState();
        }
        throw err;
      });

    this.prefetches.set(nextItem.key, {
      cacheKey: nextCacheKey,
      controller,
      promise,
    });
    promise.catch(() => {});
  }

  private async playIndexInternal(index: number, session: number): Promise<void> {
    if (session !== this.sessionToken) return;
    const item = this.items[index];
    if (!item || item.role !== 'assistant' || item.isStreaming) {
      this.stopIfSameSession(session);
      return;
    }

    const profile = this.buildProfileForItem(item);
    if (!profile.cleanedText) {
      const nextIdx = findNextReadableIndex(this.items, index);
      if (nextIdx !== null) {
        await this.playIndexInternal(nextIdx, session);
      } else {
        this.stopIfSameSession(session);
      }
      return;
    }

    const cacheKey = buildTtsCacheKey(
      item.key,
      this.voice,
      profile.cleanedText,
      profile.speechStyle
    );

    this.activeKey = item.key;
    this.activeContextCategory = profile.contextCategory;
    this.preparingNextKey = null;
    this.readyNextKey = null;

    let prepared: PreparedAudioResult | undefined;
    const prefetched = this.prefetches.get(item.key);

    if (prefetched && prefetched.cacheKey === cacheKey) {
      if (prefetched.resolved) {
        prepared = prefetched.resolved;
        this.prefetches.delete(item.key);
      } else {
        this.status = 'loading';
        this.emitState();
        try {
          prepared = await prefetched.promise;
          this.prefetches.delete(item.key);
        } catch (err) {
          this.prefetches.delete(item.key);
          if (session !== this.sessionToken || (err as Error)?.name === 'AbortError') return;
        }
      }
    } else {
      this.abortAllPrefetches();
    }

    if (!prepared) {
      if (session !== this.sessionToken) return;
      this.status = 'loading';
      this.emitState();
      const controller = new AbortController();
      this.activeFetchController = controller;
      try {
        prepared = await this.deps.prepareAudio(item, profile, controller.signal);
      } catch (err) {
        if (this.activeFetchController === controller) {
          this.activeFetchController = null;
        }
        if (session !== this.sessionToken || (err as Error)?.name === 'AbortError') {
          return;
        }
        this.deps.onError?.(err instanceof Error ? err : new Error(String(err)), item);
        this.stopIfSameSession(session);
        return;
      }
      if (this.activeFetchController === controller) {
        this.activeFetchController = null;
      }
    }

    if (session !== this.sessionToken || !prepared?.url) return;

    const audio = this.deps.createAudioHandle(prepared.url);
    this.currentAudio = audio;

    let completed = false;
    const handleComplete = () => {
      if (completed || session !== this.sessionToken) return;
      completed = true;
      try {
        audio.dispose?.();
      } catch {
        // ignore
      }
      if (this.currentAudio === audio) {
        this.currentAudio = null;
      }
      const latestIndex = this.items.findIndex((m) => m.key === item.key);
      const anchorIndex = latestIndex >= 0 ? latestIndex : index;
      const nextIndex = findNextReadableIndex(this.items, anchorIndex);
      if (nextIndex !== null) {
        void this.playIndexInternal(nextIndex, session);
      } else {
        this.stopIfSameSession(session);
      }
    };

    audio.onEnded(handleComplete);
    audio.onError((err) => {
      if (session !== this.sessionToken) return;
      console.error('Audio playback error:', err);
      handleComplete();
    });

    try {
      await audio.play();
    } catch (err) {
      if (session !== this.sessionToken || (err as Error)?.name === 'AbortError') {
        return;
      }
      this.deps.onError?.(err instanceof Error ? err : new Error(String(err)), item);
      this.stopIfSameSession(session);
      return;
    }

    if (session !== this.sessionToken) {
      try {
        audio.pause();
        audio.dispose?.();
      } catch {
        // ignore
      }
      return;
    }

    // Current message has ACTUALLY started playing -> immediately prepare ONLY the next message
    this.status = 'playing';
    this.emitState();
    this.scheduleLookaheadForActive();
  }

  private stopIfSameSession(session: number) {
    if (session !== this.sessionToken) return;
    this.activeKey = null;
    this.status = 'idle';
    this.activeContextCategory = null;
    this.preparingNextKey = null;
    this.readyNextKey = null;
    this.abortAllPrefetches();
    this.emitState();
  }
}
