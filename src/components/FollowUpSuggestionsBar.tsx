import React, { useEffect, useRef, useState } from 'react';
import { Globe, Lightbulb, Loader2, MessageSquare, Sparkles } from 'lucide-react';
import type { AssistantPersonaId } from '../lib/assistantPersonas';
import {
  SMART_FOLLOW_UP_MODEL,
  type FollowUpMessageLike,
  type SmartFollowUpSuggestion,
  parseFollowUpSuggestions,
} from '../lib/smartFollowUps';
import { safeLocalStorageGet } from '../lib/utils';

export interface UseSmartFollowUpsOptions {
  assistant: AssistantPersonaId;
  messages: FollowUpMessageLike[];
  isLoading: boolean;
  enabled?: boolean;
  chatKey?: string;
  surah?: string;
  ayah?: number | string;
  ayahText?: string;
  globalContext?: string;
}

export interface UseSmartFollowUpsResult {
  suggestions: SmartFollowUpSuggestion[];
  isGenerating: boolean;
  modelUsed: string | null;
  clearSuggestions: () => void;
}

export function useSmartFollowUps({
  assistant,
  messages,
  isLoading,
  enabled = true,
  chatKey,
  surah,
  ayah,
  ayahText,
  globalContext,
}: UseSmartFollowUpsOptions): UseSmartFollowUpsResult {
  const [suggestions, setSuggestions] = useState<SmartFollowUpSuggestion[]>([]);
  const [isGenerating, setIsGenerating] = useState(false);
  const [modelUsed, setModelUsed] = useState<string | null>(null);
  const lastSignatureRef = useRef<string>('');
  const abortRef = useRef<AbortController | null>(null);
  const requestSeqRef = useRef(0);

  const clearSuggestions = () => {
    abortRef.current?.abort();
    abortRef.current = null;
    requestSeqRef.current += 1;
    lastSignatureRef.current = '';
    setSuggestions([]);
    setIsGenerating(false);
    setModelUsed(null);
  };

  useEffect(() => {
    if (!enabled) {
      clearSuggestions();
      return;
    }

    // Clear old suggestions as soon as the user sends a new turn and generation begins
    if (isLoading) {
      abortRef.current?.abort();
      abortRef.current = null;
      requestSeqRef.current += 1;
      setSuggestions([]);
      setIsGenerating(false);
      return;
    }

    const nonEvent = messages.filter(
      (m) => m.type !== 'event' && m.role !== 'system' && typeof m.content === 'string' && m.content.trim()
    );
    const hasUserMessage = nonEvent.some((m) => m.role === 'user');
    const lastMessage = nonEvent[nonEvent.length - 1];

    if (!hasUserMessage || !lastMessage || lastMessage.role !== 'assistant') {
      lastSignatureRef.current = '';
      clearSuggestions();
      return;
    }

    const replyText = lastMessage.content.trim();
    if (replyText.length < 18) return;
    // Skip failed error notices
    if (/^(?:⚠️|عذراً، تعذر|تعذر الاتصال)/.test(replyText)) return;

    const signature = `${assistant}|${chatKey || 'default'}|${nonEvent.length}|${replyText.slice(0, 80)}|${replyText.slice(-40)}`;
    if (lastSignatureRef.current === signature) return;
    lastSignatureRef.current = signature;

    abortRef.current?.abort();
    const controller = new AbortController();
    abortRef.current = controller;
    const seq = ++requestSeqRef.current;

    setIsGenerating(true);
    setSuggestions([]);

    const apiKey = (safeLocalStorageGet('gemini_api_key') || '').trim() || undefined;
    const disableAutoFallback = safeLocalStorageGet('midad_disable_auto_fallback') === 'true';

    (async () => {
      try {
        const res = await fetch('/api/suggestions/followup', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          signal: controller.signal,
          body: JSON.stringify({
            apiKey,
            assistant,
            model: SMART_FOLLOW_UP_MODEL,
            messages: nonEvent.slice(-6).map((m) => ({
              role: m.role,
              content: m.content,
            })),
            surah,
            ayah,
            ayahText,
            globalContext,
            disableAutoFallback,
          }),
        });

        if (!res.ok) {
          throw new Error(`HTTP ${res.status}`);
        }
        const data = await res.json();
        if (seq !== requestSeqRef.current || controller.signal.aborted) return;

        const nextList = Array.isArray(data?.suggestions) && data.suggestions.length > 0
          ? data.suggestions
          : parseFollowUpSuggestions(String(data?.raw || ''));

        if (nextList.length > 0) {
          setSuggestions(nextList.slice(0, 4));
          setModelUsed(typeof data?.model === 'string' ? data.model : SMART_FOLLOW_UP_MODEL);
        }
      } catch (err: any) {
        if (err?.name === 'AbortError' || seq !== requestSeqRef.current) return;
        // Silently hide on transient background failure so chat UX stays clean
        setSuggestions([]);
      } finally {
        if (seq === requestSeqRef.current && !controller.signal.aborted) {
          setIsGenerating(false);
        }
      }
    })();

    return () => {
      controller.abort();
    };
  }, [assistant, chatKey, enabled, isLoading, messages, surah, ayah, ayahText, globalContext]);

  return { suggestions, isGenerating, modelUsed, clearSuggestions };
}

interface FollowUpSuggestionsBarProps {
  suggestions: SmartFollowUpSuggestion[];
  isGenerating: boolean;
  onSelect: (prompt: string) => void;
  disabled?: boolean;
  variant?: 'midad' | 'noor';
}

function renderKindIcon(kind: SmartFollowUpSuggestion['kind']) {
  switch (kind) {
    case 'world':
      return <Globe size={12} className="shrink-0 text-[#0c7f57] dark:text-[#2bd496]" />;
    case 'practical':
      return <Lightbulb size={12} className="shrink-0 text-[#b68a38] dark:text-[#e6c687]" />;
    case 'question':
      return <MessageSquare size={12} className="shrink-0 text-[#0c7f57] dark:text-[#2bd496]" />;
    case 'deep':
    default:
      return <Sparkles size={12} className="shrink-0 text-[#b68a38] dark:text-[#e6c687]" />;
  }
}

export const FollowUpSuggestionsBar: React.FC<FollowUpSuggestionsBarProps> = ({
  suggestions,
  isGenerating,
  onSelect,
  disabled = false,
  variant = 'midad',
}) => {
  if (!isGenerating && suggestions.length === 0) return null;

  const chipRadius = variant === 'noor' ? 'rounded-full' : 'rounded-xl';

  return (
    <div
      className="flex items-center gap-1.5 overflow-x-auto pb-1.5 hide-scrollbar scroll-smooth"
      aria-label="مقترحات المتابعة الذكية"
    >
      {isGenerating && suggestions.length === 0 && (
        <div
          className={`shrink-0 flex items-center gap-1.5 px-3 py-1 ${chipRadius} bg-[#0d8a60]/[0.08] dark:bg-[#2bd496]/[0.09] border border-[#0d8a60]/20 dark:border-[#2bd496]/25 text-[11px] font-medium text-[#0c7f57] dark:text-[#2bd496]`}
        >
          <Loader2 size={12} className="animate-spin shrink-0" />
          <span>جارٍ اقتراح متابعات ذكية...</span>
        </div>
      )}

      {suggestions.map((item, idx) => (
        <button
          key={`${item.kind}-${idx}-${item.label}`}
          type="button"
          disabled={disabled}
          title={item.prompt}
          onClick={() => onSelect(item.prompt)}
          className={`shrink-0 flex items-center gap-1.5 px-3 py-1.5 ${chipRadius} bg-gradient-to-l from-[#0d8a60]/[0.08] to-[#c9a45c]/[0.09] hover:from-[#0d8a60]/[0.16] hover:to-[#c9a45c]/[0.16] dark:from-[#2bd496]/[0.10] dark:to-[#e6c687]/[0.10] dark:hover:from-[#2bd496]/[0.18] dark:hover:to-[#e6c687]/[0.18] border border-[#0d8a60]/25 dark:border-[#2bd496]/25 hover:border-[#b68a38]/50 text-[#11221d] dark:text-[#f3efe6] text-[11.5px] font-semibold whitespace-nowrap transition-all disabled:opacity-50 max-w-[260px]`}
        >
          {renderKindIcon(item.kind)}
          <span className="truncate">{item.label}</span>
        </button>
      ))}
    </div>
  );
};
