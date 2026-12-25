import React, { useState, useRef, useEffect, useImperativeHandle, useCallback } from 'react';
import { motion, AnimatePresence } from 'motion/react';
import { useModalBehavior } from '../hooks/useModalBehavior';
import { 
  Send, Sparkles, X, Volume2, StopCircle, Copy, Share2, 
  RefreshCw, Settings, History, Trash2, Check,
  Cpu, Zap, Brain, ShieldCheck, MessageSquare, Search, Download, Upload, Mic, MicOff,
  Sliders, Image as ImageIcon, HelpCircle, ArrowDown,
  Heart, Users, Leaf, Lightbulb, ShieldAlert, BookOpen, Pin, Edit2, Calendar, Loader2, Globe,
  Minimize2, Maximize2, ExternalLink, ChevronDown, Dna, KeyRound, MoreVertical, Terminal, Bookmark, Layers, Play
} from 'lucide-react';
import ReactMarkdown from 'react-markdown';
import remarkGfm from 'remark-gfm';
import {
  AIMessage,
  AI_PROVIDERS,
  AIProviderKey,
  callAIWithFailover,
  callAIStream,
  synthesizeMessageSpeech,
  getVoiceDescription,
  getDynamicModelsList,
  fetchAllProvidersModels,
  fetchAndUpdateModels,
  getSavedProviderModel,
  saveProviderModel,
  getPreferredGeminiModel,
  getPreferredCompanionProviderAndModel,
  resetMedicalCompanion,
  OpenCodeStreamPart,
  OpenCodeBackgroundTaskItem,
  listOpenCodeTasks,
  startOpenCodeBackgroundTask,
  cancelOpenCodeTask,
  getSharedSpace,
  isGlobalAutoFallbackDisabled,
  WebSource,
} from '../services/aiService';
import {
  MEDICAL_COMPANION_UPDATED_EVENT,
  formatPairedModelLabel,
  isMedicalOrGenomicProvider,
} from '../lib/medicalCompanion';
import { safeLocalStorageSet, safeLocalStorageGet, safeShare, canNativeShare } from '../lib/utils';
import { saveAudioToCache, getAudioFromCache } from '../lib/audioCache';
import { AdvancedReadAloud } from './AdvancedReadAloud';
import { AlphaGenomePanel } from './AlphaGenomePanel';
import { MedicalCompanionCard } from './MedicalCompanionCard';
import { OpenCodeAuthCard } from './OpenCodeAuthCard';
import { OpenCodePermissionsBanner } from './OpenCodePermissionsBanner';
import { OpenCodeSharedSpacePanel } from './OpenCodeSharedSpacePanel';
import { PuterOpenRouterCard } from './PuterOpenRouterCard';
import { RichMediaPreview } from './RichMediaPreview';
import {
  ChatAttachmentStrip,
  ChatFileUploadButton,
  MessageAttachmentChips,
  UploadingFileProgress,
  buildDefaultAttachmentPrompt,
  useChatFileUploads,
} from './ChatFileAttachments';
import type { ChatFileAttachment } from '../services/aiService';
import { buildExpandPrompt, buildMidadSystemInstruction } from '../lib/assistantPersonas';
import { FollowUpSuggestionsBar, useSmartFollowUps } from './FollowUpSuggestionsBar';

import {
  AudioPlaybackHandle,
  buildTtsCacheKey,
  ReadableChatMessage,
  SequentialTtsEngine,
  SequentialTtsState,
} from '../lib/ttsQueue';
import {
  buildMidadInstructionPrompt,
  filterAndSortChats,
  hasUserConversation,
  MidadChatHistoryItem,
  replaceAssistantPlaceholderWithError,
  stripMalformedThoughtTags,
  upsertChatInHistory,
} from '../lib/midadChat';

type ChatHistory = MidadChatHistoryItem;

export const BASE_MIDAD_WELCOME_PREFIX = 'بسم الله الرحمن الرحيم. أنا «مداد الرحمن» – لسان الآية الكريمة ﴿لَوْ كَانَ الْبَحْرُ مِدَادًا لِكَلِمَاتِ رَبِّي لَنَفِدَ الْبَحْرُ قَبْلَ أَنْ تَنْفَدَ كَلِمَاتُ رَبِّي﴾. كيف يمكنني أن أساعدك في الغوص في كلمات الله التي لا تنفد،';
export const DEFAULT_MIDAD_WELCOME = `${BASE_MIDAD_WELCOME_PREFIX} والتدبر في أنوار آياته وهداياتها لقلبك ويومك؟`;
export const MIDAD_BACKGROUND_GREETING_MODEL = 'gemini-3.1-flash-lite';

const globalAudioUrls: Record<string, string> = {};

const MessageItem = React.memo(({ 
  m, 
  index,
  handleAIRecitation, 
  stopRecitation,
  ttsStatus,
  isPreparingNext,
  isReadyNext,
  sendMessage, 
  copyToClipboard, 
  shareMessage,
  copyFeedback,
  audioUrl,
  downloadAudioFile,
  selectedVoice,
  onRegenerate,
  onEdit
}: {
  m: AIMessage,
  index: number,
  handleAIRecitation: (id: string, text: string) => void,
  stopRecitation: () => void,
  ttsStatus: string,
  isPreparingNext: boolean,
  isReadyNext: boolean,
  sendMessage: (text: string) => void,
  copyToClipboard: (text: string, id: string) => void,
  shareMessage: (text: string) => void,
  copyFeedback: string | null,
  audioUrl?: string,
  downloadAudioFile: (id: string) => void,
  selectedVoice: string,
  onRegenerate: (index: number) => void,
  onEdit: (index: number) => void,
}) => {
  const isErrorMsg = m.role === 'assistant' && typeof m.content === 'string' && m.content.trim().startsWith('⚠️');
  const isCurrentActive = ttsStatus !== 'idle' && (window as any).__midad_active_msg_id === m.id;
  const isCurrentLoading = isCurrentActive && ttsStatus === 'loading';
  const isCurrentPlaying = isCurrentActive && ttsStatus === 'playing';

  return (
    <motion.div
      initial={{ opacity: 0, y: 12 }}
      animate={{ opacity: 1, y: 0 }}
      className={`flex flex-col ${m.role === 'user' ? 'items-start' : 'items-end'}`}
    >
      {m.role === 'user' ? (
        <div className="px-4 py-3 rounded-2xl rounded-tr-sm max-w-[85%] sm:max-w-[78%] bg-gradient-to-br from-[#0d8a60] to-[#0a6d4c] dark:from-[#123f31] dark:to-[#0c2c22] text-white shadow-sm">
          <div className="prose prose-sm max-w-none font-vazir text-[14px] leading-relaxed text-white prose-invert [&_p]:mb-1.5">
            <ReactMarkdown remarkPlugins={[remarkGfm]}>{typeof m.content === 'string' ? m.content : JSON.stringify(m.content)}</ReactMarkdown>
          </div>
          <MessageAttachmentChips attachments={m.attachments} />
          <div className="flex items-center justify-between gap-3 mt-2 pt-1.5 border-t border-white/15 text-[10px] text-white/80">
            <span className="tabular-nums">{new Date(m.timestamp || Date.now()).toLocaleTimeString('ar-EG', { hour: '2-digit', minute: '2-digit' })}</span>
            <div className="flex items-center gap-1">
              <button type="button" onClick={() => copyToClipboard(m.content, m.id || index.toString())} className="p-1 rounded hover:bg-white/15 transition-colors" title="نسخ">
                <Copy size={12} />
              </button>
            </div>
          </div>
        </div>
      ) : (
        <div className={`px-4 py-3 sm:px-6 sm:py-4 rounded-2xl rounded-tl-sm shadow-sm relative group transition-all w-full max-w-[96%] sm:max-w-[92%] ${
          isErrorMsg
            ? 'bg-rose-50 dark:bg-rose-950/35 text-rose-900 dark:text-rose-100 border border-rose-200 dark:border-rose-500/30'
            : 'bg-white/95 dark:bg-[#101a18]/95 backdrop-blur-xl text-[#111c19] dark:text-[#f3efe6] border border-emerald-900/12 dark:border-white/[0.08]'
        }`}>
          {m.thinking && (
            <details className="mb-3 rounded-xl bg-[#c9a45c]/10 dark:bg-[#e6c687]/[0.06] border border-[#b68a38]/25 dark:border-[#e6c687]/20 overflow-hidden group/think" dir="rtl">
              <summary className="flex items-center justify-between px-3 py-1.5 cursor-pointer select-none text-[11px] font-bold text-[#7d5a1e] dark:text-[#f0d69c] hover:bg-[#c9a45c]/15 transition-colors">
                <span className="flex items-center gap-1.5">
                  <Lightbulb size={12} className="text-[#8a6523] dark:text-[#e6c687]" />
                  سير التدبر والتفكير
                </span>
                <ChevronDown size={12} className="transition-transform group-open/think:rotate-180" />
              </summary>
              <div className="px-3 py-2 text-xs leading-relaxed text-[#526860] dark:text-[#9fb1ab] border-t border-[#b68a38]/25 dark:border-[#e6c687]/15 whitespace-pre-wrap max-h-56 overflow-y-auto">
                {m.thinking}
              </div>
            </details>
          )}

          <div className="prose prose-sm max-w-none font-vazir text-[14.5px] sm:text-[15px] leading-[1.9] text-[#111c19] dark:text-[#f3efe6] dark:prose-invert [&_p]:mb-3 [&_p:last-child]:mb-0 [&_ul]:my-2.5 [&_ol]:my-2.5 [&_li]:my-1.5 [&_h1,h2,h3]:mt-3.5 [&_h1,h2,h3]:mb-2 [&_blockquote]:my-3 [&_blockquote]:border-r-3 [&_blockquote]:border-[#0d8a60] dark:[&_blockquote]:border-[#2bd496] [&_blockquote]:bg-emerald-500/[0.07] dark:[&_blockquote]:bg-[#2bd496]/[0.08] [&_blockquote]:p-3 [&_blockquote]:rounded-r-xl">
            <ReactMarkdown remarkPlugins={[remarkGfm]}>
              {typeof m.content === 'string' ? m.content : JSON.stringify(m.content)}
            </ReactMarkdown>
          </div>

          <RichMediaPreview content={typeof m.content === 'string' ? m.content : JSON.stringify(m.content)} variant="midad" />
          <MessageAttachmentChips attachments={m.attachments} />

          {m.sources && m.sources.length > 0 && (
            <div className="mt-3 pt-2.5 border-t border-emerald-900/10 dark:border-white/[0.08]" dir="rtl">
              <div className="flex items-center gap-1.5 text-[11px] font-bold text-[#0c7f57] dark:text-[#2bd496] mb-1.5">
                <Globe size={12} />
                <span>المصادر ({m.sources.length})</span>
              </div>
              <div className="grid grid-cols-1 gap-1.5">
                {m.sources.map((source, sIdx) => (
                  <a
                    key={`${source.url}-${sIdx}`}
                    href={source.url}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="flex items-start justify-between gap-2 p-2 rounded-xl bg-[#0d9968]/8 dark:bg-[#2bd496]/[0.06] border border-[#0d9968]/20 dark:border-[#2bd496]/20 hover:border-[#0d9968]/50 dark:hover:border-[#2bd496]/50 transition-all text-right group/src"
                  >
                    <div className="min-w-0 flex-1">
                      <div className="text-xs font-bold text-[#0c7f57] dark:text-[#2bd496] truncate group-hover/src:underline">{source.title}</div>
                      {source.snippet && <p className="text-[10px] text-[#526860] dark:text-[#9fb1ab] line-clamp-1 mt-0.5">{source.snippet}</p>}
                    </div>
                    <ExternalLink size={11} className="text-[#0c7f57] dark:text-[#2bd496] shrink-0 mt-0.5" />
                  </a>
                ))}
              </div>
            </div>
          )}

          <div className="flex flex-wrap items-center justify-between gap-2 mt-3.5 pt-2.5 border-t border-emerald-900/10 dark:border-white/[0.08]">
            <div className="flex flex-wrap items-center gap-1">
              {audioUrl && (
                <button 
                  type="button"
                  onClick={() => downloadAudioFile(m.id || index.toString())}
                  className="p-1.5 rounded-lg hover:bg-emerald-900/10 dark:hover:bg-white/[0.08] text-[#0c7f57] dark:text-[#2bd496] transition-colors flex items-center"
                  title="تنزيل التلاوة"
                  aria-label="تنزيل التلاوة"
                >
                  <Download size={14} />
                </button>
              )}
              <button 
                type="button"
                onClick={() => sendMessage(`واصل المدد في هذه النقطة بالتحديد: ${m.content.substring(0, 400)}...`)}
                className="p-1.5 rounded-lg hover:bg-emerald-900/10 dark:hover:bg-white/[0.08] text-[#8a6523] dark:text-[#e6c687] transition-colors"
                title="واصل المدد"
                aria-label="واصل المدد"
              >
                <Sparkles size={14} />
              </button>
              <button 
                type="button"
                onClick={() => sendMessage(`لخص لي هذه المعاني بأسلوب تدبري ميسر: ${m.content.substring(0, 400)}...`)}
                className="p-1.5 rounded-lg hover:bg-emerald-900/10 dark:hover:bg-white/[0.08] text-[#0c7f57] dark:text-[#2bd496] transition-colors"
                title="تبسيط المعنى"
                aria-label="تبسيط المعنى"
              >
                <Zap size={14} />
              </button>
              <button 
                type="button"
                onClick={() => window.dispatchEvent(new CustomEvent('open_spiritual_vision', { detail: { text: m.content } }))}
                className="p-1.5 rounded-lg hover:bg-emerald-900/10 dark:hover:bg-white/[0.08] text-[#8a6523] dark:text-[#e6c687] transition-colors"
                title="رؤية بصرية"
                aria-label="رؤية بصرية"
              >
                <ImageIcon size={14} />
              </button>
              <button 
                type="button"
                onClick={() => copyToClipboard(m.content, m.id || index.toString())}
                className="p-1.5 rounded-lg hover:bg-emerald-900/10 dark:hover:bg-white/[0.08] text-[#526860] dark:text-[#9fb1ab] hover:text-[#0c7f57] dark:text-[#2bd496] transition-colors"
                title="نسخ"
                aria-label="نسخ"
              >
                {copyFeedback === (m.id || index.toString()) ? <Check size={14} className="text-[#0c7f57] dark:text-[#2bd496]" /> : <Copy size={14} />}
              </button>
              {canNativeShare() && (
                <button 
                  type="button"
                  onClick={() => shareMessage(m.content)}
                  className="p-1.5 rounded-lg hover:bg-emerald-900/10 dark:hover:bg-white/[0.08] text-[#0c7f57] dark:text-[#2bd496] transition-colors"
                  title="مشاركة"
                  aria-label="مشاركة"
                >
                  <Share2 size={14} />
                </button>
              )}
              <button 
                type="button"
                onClick={() => onRegenerate(index)}
                className="p-1.5 rounded-lg hover:bg-emerald-900/10 dark:hover:bg-white/[0.08] text-[#526860] dark:text-[#9fb1ab] hover:text-[#0c7f57] dark:text-[#2bd496] transition-colors"
                title="إعادة توليد"
                aria-label="إعادة توليد"
              >
                <RefreshCw size={14} />
              </button>

              <div className="flex items-center gap-0.5">
                <AdvancedReadAloud 
                  text={m.content} 
                  voiceName={selectedVoice}
                  iconSize={14}
                  className="gap-0.5"
                  buttonClassName={`p-1.5 rounded-lg transition-colors ${isCurrentActive ? 'bg-[#0d8a60] text-white dark:bg-[#2bd496] dark:text-[#052016]' : 'text-[#0c7f57] dark:text-[#2bd496] hover:bg-emerald-900/10 dark:hover:bg-white/[0.08]'}`}
                  onCustomToggle={() => (isCurrentActive ? stopRecitation() : handleAIRecitation(m.id || index.toString(), m.content))}
                  externalIsSpeaking={isCurrentPlaying}
                  externalIsLoading={isCurrentLoading}
                />
                {(isPreparingNext || isReadyNext) && (
                  <span className={`px-1.5 py-0.5 rounded-md text-[9.5px] font-bold ${isReadyNext ? 'bg-[#0d8a60]/12 text-[#0c7f57] dark:bg-[#2bd496]/15 dark:text-[#34f5a8]' : 'bg-[#c9a45c]/15 text-[#8a6523] dark:bg-[#e6c687]/12 dark:text-[#e6c687]'}`}>
                    {isReadyNext ? 'التالي جاهز' : 'جاري التهيئة...'}
                  </span>
                )}
              </div>
            </div>

            <div className="flex items-center gap-2 text-[10px] text-[#526860] dark:text-[#8ea09b]">
              {m.model && (
                <span
                  className={`flex items-center gap-1 font-mono tracking-tight ${
                    m.model.includes('•') ? 'font-bold text-[#0c7f57] dark:text-[#2bd496]' : ''
                  }`}
                  dir="ltr"
                >
                  <Cpu size={10} />
                  {m.model}
                </span>
              )}
              <span className="tabular-nums">{new Date(m.timestamp || Date.now()).toLocaleTimeString('ar-EG', { hour: '2-digit', minute: '2-digit' })}</span>
            </div>
          </div>
        </div>
      )}
    </motion.div>
  );
});

interface ChatInputRef {
  append: (text: string) => void;
  clear: () => void;
  get: () => string;
  set: (text: string) => void;
}

interface ChatInputProps {
  onSendMessage: (text: string) => void;
  isLoading: boolean;
  focusMode?: boolean;
  enableWebSearch: boolean;
  onToggleWebSearch: () => void;
  enableDeepThinking: boolean;
  onToggleDeepThinking: () => void;
  attachments: ChatFileAttachment[];
  uploading: UploadingFileProgress[];
  isUploadingFiles: boolean;
  defaultFileMode: 'read' | 'edit';
  onChangeDefaultFileMode: (mode: 'read' | 'edit') => void;
  onFilesSelected: (files: FileList | File[] | null) => void;
  onToggleAttachmentMode: (id: string) => void;
  onRemoveAttachment: (id: string) => void;
  uploadError?: string | null;
  onClearUploadError?: () => void;
}

const ChatInputBase = ({ 
  onSendMessage, 
  isLoading, 
  focusMode = false,
  enableWebSearch,
  onToggleWebSearch,
  enableDeepThinking,
  onToggleDeepThinking,
  attachments,
  uploading,
  isUploadingFiles,
  defaultFileMode,
  onChangeDefaultFileMode,
  onFilesSelected,
  onToggleAttachmentMode,
  onRemoveAttachment,
  uploadError,
  onClearUploadError,
}: ChatInputProps, ref: React.Ref<ChatInputRef>) => {
  const textareaRef = useRef<HTMLTextAreaElement>(null);
  const [localInput, setLocalInput] = useState('');
  const [isListening, setIsListening] = useState(false);
  const [voiceWarning, setVoiceWarning] = useState<string | null>(null);
  const [isDragOver, setIsDragOver] = useState(false);

  useImperativeHandle(ref, () => ({
    append: (text: string) => {
      setLocalInput(prev => prev + (prev ? ' ' : '') + text);
    },
    clear: () => {
      setLocalInput('');
      if (textareaRef.current) {
        textareaRef.current.style.height = '38px';
      }
    },
    get: () => localInput,
    set: (text: string) => {
      setLocalInput(text);
    }
  }));

  const canSend = (Boolean(localInput.trim()) || attachments.length > 0) && !isLoading && !isUploadingFiles;

  const handleSend = () => {
    if (canSend) {
      onSendMessage(localInput);
      setLocalInput('');
      if (textareaRef.current) {
        textareaRef.current.style.height = '38px';
      }
    }
  };

  if (focusMode) {
    return (
      <div className="relative flex items-center gap-1.5 bg-white/95 dark:bg-[#101a18]/95 backdrop-blur-xl rounded-full px-3 py-1.5 border border-emerald-900/15 dark:border-white/[0.1] shadow-sm">
        <textarea
          ref={textareaRef}
          value={localInput}
          onChange={(e) => {
            setLocalInput(e.target.value);
            e.target.style.height = 'auto';
            e.target.style.height = `${Math.min(e.target.scrollHeight, 76)}px`;
          }}
          onKeyDown={(e) => {
            if (e.key === 'Enter' && !e.shiftKey) {
              e.preventDefault();
              handleSend();
            }
          }}
          placeholder="اكتب رسالتك لمداد الرحمن..."
          className="flex-1 bg-transparent border-none px-2.5 py-1 min-h-[32px] max-h-[76px] text-xs sm:text-sm focus:ring-0 outline-none resize-none text-[#111c19] dark:text-[#f3efe6] leading-snug placeholder:text-[#526860]/70 font-medium"
          rows={1}
          dir="rtl"
          lang="ar"
        />
        <button
          type="button"
          onClick={handleSend}
          disabled={!canSend}
          className={`w-7 h-7 rounded-full shrink-0 disabled:opacity-40 disabled:cursor-not-allowed transition-all active:scale-95 flex items-center justify-center ${
            canSend
              ? 'bg-[#0d8a60] text-white dark:bg-[#2bd496] dark:text-[#052016]'
              : 'bg-emerald-900/15 text-emerald-950/50 dark:bg-white/10 dark:text-white/40'
          }`}
          aria-label="إرسال"
          title="إرسال"
        >
          {isLoading ? <Loader2 size={12} className="animate-spin" /> : <Send size={12} className="rtl:-scale-x-100" />}
        </button>
      </div>
    );
  }

  return (
    <div
      className="relative group"
      onDragOver={(e) => {
        if (e.dataTransfer?.types?.includes('Files')) {
          e.preventDefault();
          setIsDragOver(true);
        }
      }}
      onDragLeave={() => setIsDragOver(false)}
      onDrop={(e) => {
        if (e.dataTransfer?.files?.length) {
          e.preventDefault();
          setIsDragOver(false);
          onFilesSelected(e.dataTransfer.files);
        }
      }}
    >
      <div className={`relative bg-white/95 dark:bg-[#101a18]/95 backdrop-blur-xl rounded-2xl shadow-sm border transition-all flex flex-col ${
        isDragOver
          ? 'border-[#0d8a60] dark:border-[#2bd496] ring-2 ring-[#0d8a60]/25'
          : 'border-emerald-900/15 dark:border-white/[0.1] focus-within:shadow-md focus-within:border-[#0d8a60]/60'
      }`}>
        {localInput.startsWith('/') && (
          <div className="absolute -top-8 right-3 bg-[#0d8a60] dark:bg-[#2bd496] text-white dark:text-[#052016] px-2.5 py-1 rounded-lg text-[11px] font-bold flex items-center gap-1.5 shadow-md">
            <Terminal size={12} />
            وضع الأوامر نشط
          </div>
        )}

        <ChatAttachmentStrip
          attachments={attachments}
          uploading={uploading}
          defaultMode={defaultFileMode}
          onChangeDefaultMode={onChangeDefaultFileMode}
          onToggleAttachmentMode={onToggleAttachmentMode}
          onRemoveAttachment={onRemoveAttachment}
          uploadError={uploadError}
          onClearError={onClearUploadError}
        />

        <textarea
          ref={textareaRef}
          value={localInput}
          onChange={(e) => {
            setLocalInput(e.target.value);
            e.target.style.height = 'auto';
            e.target.style.height = `${Math.min(e.target.scrollHeight, 110)}px`;
          }}
          onPaste={(e) => {
            const files = e.clipboardData?.files;
            if (files && files.length > 0) {
              onFilesSelected(files);
            }
          }}
          onKeyDown={(e) => {
            if (e.key === 'Enter' && !e.shiftKey) {
              e.preventDefault();
              handleSend();
            }
          }}
          placeholder={attachments.length > 0 ? 'اكتب تعليماتك حول الملفات المرفقة...' : 'اكتب سؤالك أو تدبرك... (أو اسحب أي ملف هنا)'}
          className="w-full bg-transparent border-none px-3.5 py-2.5 min-h-[44px] max-h-[110px] text-sm focus:ring-0 outline-none resize-none text-[#111c19] dark:text-[#f3efe6] leading-snug placeholder:text-[#526860]/75 dark:placeholder:text-[#8ea09b]/70 font-medium"
          rows={1}
          dir="rtl"
          lang="ar"
        />

        <div className="flex items-center justify-between gap-2 px-2.5 pb-2.5 pt-1">
          <div className="flex items-center gap-1.5">
            <ChatFileUploadButton
              onFilesSelected={onFilesSelected}
              disabled={isLoading}
              isUploading={isUploadingFiles}
              compact
              className="w-9 h-9 rounded-xl flex items-center justify-center transition-all bg-[#f4f1e8] dark:bg-[#141c20] text-[#526860] dark:text-[#9fb1ab] border border-emerald-900/12 dark:border-white/[0.1] hover:text-[#0c7f57] dark:hover:text-[#2bd496] hover:border-[#0d8a60]/40 disabled:opacity-45"
            />
            <button
              type="button"
              onClick={() => {
                const SpeechRecognition = (window as any).SpeechRecognition || (window as any).webkitSpeechRecognition;
                if (!SpeechRecognition) {
                  setVoiceWarning('متصفحك لا يدعم التعرف الصوتي المباشر.');
                  setTimeout(() => setVoiceWarning(null), 3500);
                  return;
                }
                setVoiceWarning(null);
                if (isListening) {
                  setIsListening(false);
                  return;
                }
                const recognition = new SpeechRecognition();
                recognition.lang = 'ar-SA';
                recognition.continuous = false;
                recognition.interimResults = true;
                recognition.onstart = () => setIsListening(true);
                recognition.onresult = (event: any) => {
                  const transcript = event.results[0][0].transcript;
                  setLocalInput(transcript);
                };
                recognition.onerror = () => setIsListening(false);
                recognition.onend = () => setIsListening(false);
                recognition.start();
              }}
              className={`w-9 h-9 rounded-xl flex items-center justify-center transition-all border ${
                isListening
                  ? 'bg-rose-600 text-white border-rose-500 animate-pulse'
                  : 'bg-[#f4f1e8] dark:bg-[#141c20] text-[#526860] dark:text-[#9fb1ab] border-emerald-900/12 dark:border-white/[0.1] hover:text-[#0c7f57] dark:hover:text-[#2bd496]'
              }`}
              title="الإملاء الصوتي"
              aria-label="الإملاء الصوتي"
            >
              {isListening ? <MicOff size={16} /> : <Mic size={16} />}
            </button>
            {voiceWarning && (
              <span className="text-[11px] font-bold text-rose-600 dark:text-rose-400 px-1.5">
                {voiceWarning}
              </span>
            )}
            <button
              type="button"
              onClick={onToggleDeepThinking}
              className={`w-9 h-9 rounded-xl flex items-center justify-center transition-all border ${
                enableDeepThinking
                  ? 'bg-[#f4d78c] text-[#453108] border-[#e6c687] shadow-xs'
                  : 'bg-[#f4f1e8] dark:bg-[#141c20] text-[#526860] dark:text-[#9fb1ab] border-emerald-900/12 dark:border-white/[0.1] hover:text-[#8a6523] dark:hover:text-[#e6c687]'
              }`}
              title="التفكير العميق والتدبر"
              aria-label="تدبر عميق"
            >
              <Lightbulb size={16} />
            </button>
            <button
              type="button"
              onClick={onToggleWebSearch}
              className={`w-9 h-9 rounded-xl flex items-center justify-center transition-all border ${
                enableWebSearch
                  ? 'bg-[#0d9968] text-white border-[#0d9968] dark:bg-[#19b378] dark:text-[#052016] dark:border-[#2bd496] shadow-xs'
                  : 'bg-[#f4f1e8] dark:bg-[#141c20] text-[#526860] dark:text-[#9fb1ab] border-emerald-900/12 dark:border-white/[0.1] hover:text-[#0c7f57] dark:hover:text-[#2bd496]'
              }`}
              title="البحث المعرفي والويب"
              aria-label="بحث قرآني"
            >
              <Globe size={16} />
            </button>
          </div>

          <button
            type="button"
            onClick={handleSend}
            disabled={!canSend}
            className={`px-4 py-2 rounded-xl font-bold text-xs flex items-center gap-1.5 transition-all shadow-xs ${
              canSend
                ? 'bg-[#0d8a60] hover:bg-[#0a6d4c] text-white dark:bg-[#19b378] dark:hover:bg-[#2bd496] dark:text-[#052016]'
                : 'bg-[#0d8a60]/45 text-white/80 dark:bg-[#0d6b49]/55 dark:text-[#052016]/75 cursor-not-allowed'
            }`}
          >
            <span>إرسال</span>
            <Send size={13} className="rtl:-scale-x-100" />
          </button>
        </div>
      </div>
    </div>
  );
};

const ChatInput = React.memo(React.forwardRef(ChatInputBase));

export const MidadAlRahman = React.memo(({ 
  onClose, 
  selectedVoice,
  currentContext
}: { 
  onClose: () => void, 
  selectedVoice: string,
  currentContext?: {
    surah?: string;
    ayah?: number;
    text?: string;
    tafsir?: string;
    tafsirRequest?: string;
    timestamp?: number;
  }
}) => {
  const [currentChatId, setCurrentChatId] = useState<string>(() => {
    return safeLocalStorageGet('midad_current_chat_id') || Date.now().toString();
  });

  useModalBehavior(true, onClose);

  const [allChats, setAllChats] = useState<ChatHistory[]>(() => {
    try {
      const saved = safeLocalStorageGet('midad_all_chats');
      return saved ? JSON.parse(saved) : [];
    } catch (e) {
      console.error("Failed to parse midad chats:", e);
      return [];
    }
  });

  const [editingChatId, setEditingChatId] = useState<string | null>(null);
  const [editTitleValue, setEditTitleValue] = useState('');

  const [messages, setMessages] = useState<AIMessage[]>(() => {
    try {
      const saved = safeLocalStorageGet('midad_alrahman_history');
      if (saved) {
        const parsed = JSON.parse(saved);
        if (Array.isArray(parsed) && parsed.length > 0) {
          if (parsed[0]?.role === 'assistant' && typeof parsed[0]?.content === 'string') {
            if (
              parsed[0].content.includes('في هذا البحر الذي لا ينفد') ||
              !parsed[0].content.includes('في كلمات الله التي لا تنفد')
            ) {
              parsed[0].content = DEFAULT_MIDAD_WELCOME;
              safeLocalStorageSet('midad_alrahman_history', JSON.stringify(parsed));
            }
          }
          return parsed;
        }
      }
      return [{
        role: 'assistant',
        content: DEFAULT_MIDAD_WELCOME
      }];
    } catch (e) {
      console.error("Failed to parse midad history:", e);
      return [{
        role: 'assistant',
        content: DEFAULT_MIDAD_WELCOME
      }];
    }
  });

  const [audioUrls, setAudioUrls] = useState<Record<string, string>>(globalAudioUrls);

  const [selectedProvider, setSelectedProvider] = useState<AIProviderKey>(() => {
    const saved = localStorage.getItem('midad_provider') as AIProviderKey;
    return (saved && saved !== 'pollinations' && AI_PROVIDERS[saved]) ? saved : 'gemini';
  });

  const [providerModels, setProviderModels] = useState<Record<string, string>>(() => {
    const map: Record<string, string> = {};
    (Object.keys(AI_PROVIDERS) as AIProviderKey[])
      .filter(key => key !== 'pollinations')
      .forEach(key => {
        map[key] = getSavedProviderModel(key, 'midad');
      });
    return map;
  });

  const [selectedModel, setSelectedModel] = useState<string>(() => {
    const savedProvider = (localStorage.getItem('midad_provider') as AIProviderKey) || 'gemini';
    const safeProvider = (savedProvider !== 'pollinations' && AI_PROVIDERS[savedProvider]) ? savedProvider : 'gemini';
    const restoredModel = getSavedProviderModel(safeProvider, 'midad');
    return `${safeProvider}|${restoredModel}`;
  });

  const [medicalCompanion, setMedicalCompanion] = useState<{ provider: AIProviderKey; model: string }>(
    () => getPreferredCompanionProviderAndModel()
  );

  useEffect(() => {
    const syncCompanion = () => setMedicalCompanion(getPreferredCompanionProviderAndModel());
    window.addEventListener(MEDICAL_COMPANION_UPDATED_EVENT, syncCompanion);
    return () => window.removeEventListener(MEDICAL_COMPANION_UPDATED_EVENT, syncCompanion);
  }, []);

  const [temperature, setTemperature] = useState<number>(() => {
    return Number(localStorage.getItem('midad_temperature')) || 0.8;
  });

  const [maxTokens, setMaxTokens] = useState<number>(() => {
    return Number(localStorage.getItem('midad_max_tokens')) || 32768;
  });

  const [unlimitedTokens, setUnlimitedTokens] = useState<boolean>(() => {
    return safeLocalStorageGet('midad_unlimited_tokens') === 'true';
  });

  const [customInstructions, setCustomInstructions] = useState<string>(() => {
    return localStorage.getItem('midad_custom_instructions') || '';
  });

  const [enableWebSearch, setEnableWebSearch] = useState<boolean>(() => {
    return localStorage.getItem('midad_web_search') === 'true';
  });

  const [enableDeepThinking, setEnableDeepThinking] = useState<boolean>(() => {
    return localStorage.getItem('midad_deep_thinking') === 'true';
  });

  const [isZenMode, setIsZenMode] = useState<boolean>(() => {
    return localStorage.getItem('midad_zen_mode') === 'true';
  });

  useEffect(() => {
    safeLocalStorageSet('midad_zen_mode', isZenMode.toString());
  }, [isZenMode]);

  useEffect(() => {
    safeLocalStorageSet('midad_web_search', enableWebSearch.toString());
  }, [enableWebSearch]);

  useEffect(() => {
    safeLocalStorageSet('midad_deep_thinking', enableDeepThinking.toString());
  }, [enableDeepThinking]);

  useEffect(() => {
    safeLocalStorageSet('midad_temperature', temperature.toString());
  }, [temperature]);

  useEffect(() => {
    safeLocalStorageSet('midad_max_tokens', maxTokens.toString());
  }, [maxTokens]);

  useEffect(() => {
    safeLocalStorageSet('midad_unlimited_tokens', unlimitedTokens.toString());
  }, [unlimitedTokens]);

  useEffect(() => {
    safeLocalStorageSet('midad_custom_instructions', customInstructions);
  }, [customInstructions]);

  useEffect(() => {
    safeLocalStorageSet('midad_current_chat_id', currentChatId);
  }, [currentChatId]);

  useEffect(() => {
    safeLocalStorageSet('midad_alrahman_history', JSON.stringify(messages));
    if (hasUserConversation(messages)) {
      setAllChats(prev => upsertChatInHistory(prev, currentChatId, messages));
    }
  }, [messages, currentChatId]);

  useEffect(() => {
    safeLocalStorageSet('midad_all_chats', JSON.stringify(allChats));
  }, [allChats]);

  const [modelsVersion, setModelsVersion] = useState(0);
  const [isRefreshingModels, setIsRefreshingModels] = useState(false);

  useEffect(() => {
    const onModelsUpdated = () => setModelsVersion(v => v + 1);
    window.addEventListener('models_updated', onModelsUpdated);
    window.addEventListener('provider_model_updated', onModelsUpdated);
    return () => {
      window.removeEventListener('models_updated', onModelsUpdated);
      window.removeEventListener('provider_model_updated', onModelsUpdated);
    };
  }, []);

  useEffect(() => {
    let active = true;
    getSharedSpace()
      .then((space) => {
        if (active && Array.isArray(space?.messages)) {
          setSharedMessagesCount(space.messages.length);
        }
      })
      .catch(() => {});
    return () => {
      active = false;
    };
  }, []);

  const [showSettings, setShowSettings] = useState(false);
  const [showHistory, setShowHistory] = useState(false);
  const [historyFilter, setHistoryFilter] = useState<'all' | 'pinned'>('all');
  const [showHelp, setShowHelp] = useState(false);
  const [showClearConfirm, setShowClearConfirm] = useState(false);
  const [showClearAllConfirm, setShowClearAllConfirm] = useState(false);
  const [showFactoryResetConfirm, setShowFactoryResetConfirm] = useState(false);
  const [showAlphaGenomeModal, setShowAlphaGenomeModal] = useState(false);
  const [showSharedSpace, setShowSharedSpace] = useState(false);
  const [sharedMessagesCount, setSharedMessagesCount] = useState(0);
  const [showMoreActions, setShowMoreActions] = useState(false);

  const streamAbortRef = useRef<AbortController | null>(null);
  const chatInputRef = useRef<ChatInputRef>(null);
  const scrollContainerRef = useRef<HTMLDivElement>(null);
  const messagesEndRef = useRef<HTMLDivElement>(null);

  const [isLoading, setIsLoading] = useState(false);
  const [copyFeedback, setCopyFeedback] = useState<string | null>(null);
  const [isGeneratingInstructions, setIsGeneratingInstructions] = useState(false);
  const [customInstructionsStatus, setCustomInstructionsStatus] = useState<{
    type: 'success' | 'error';
    text: string;
  } | null>(null);

  const handleGenerateCustomInstructions = async () => {
    if (isGeneratingInstructions) return;
    setIsGeneratingInstructions(true);
    setCustomInstructionsStatus(null);
    try {
      const { systemPrompt, userPrompt, summaryMeta } = buildMidadInstructionPrompt({
        now: new Date(),
        surah: currentContext?.surah,
        ayah: currentContext?.ayah,
        ayahText: currentContext?.text,
        savedSurahId: safeLocalStorageGet('quran_selectedSurahId'),
        globalContext,
        recentMessages: messages,
        existingInstructions: customInstructions,
      });

      const response = await callAIWithFailover(
        'gemini' as AIProviderKey,
        [
          { role: 'system', content: systemPrompt },
          { role: 'user', content: userPrompt },
        ],
        MIDAD_BACKGROUND_GREETING_MODEL,
        {
          temperature: 0.7,
          maxOutputTokens: 65536,
          enableWebSearch: true,
          enableDeepThinking: true,
          allowProviderFallback: true,
        }
      );

      let generated = (response.content || '').trim();
      generated = generated
        .replace(/^```(?:markdown|text|txt)?\s*/i, '')
        .replace(/\s*```$/i, '')
        .replace(/^["'«\s]+/, '')
        .replace(/["'»\s]+$/, '')
        .trim();

      if (!generated) {
        throw new Error('لم يُعد النموذج نصاً للتعليمات المخصصة.');
      }

      setCustomInstructions(generated);
      const srcCount = Array.isArray(response.sources) ? response.sources.length : 0;
      const dateStr = summaryMeta.hijriDate || summaryMeta.gregorianDate;
      setCustomInstructionsStatus({
        type: 'success',
        text: `تم ابتكار التعليمات عبر flash-lite (${summaryMeta.dayName} · ${dateStr}${srcCount > 0 ? ` · ${srcCount} مصادر ويب حية` : ' · مسح الويب الحي'})`,
      });
    } catch (err: any) {
      setCustomInstructionsStatus({
        type: 'error',
        text: err?.message || 'تعذر توليد التعليمات المخصصة عبر مسح الويب حالياً.',
      });
    } finally {
      setIsGeneratingInstructions(false);
    }
  };

  const isAtBottom = useRef(true);

  const handleScroll = () => {
    if (scrollContainerRef.current) {
      const { scrollTop, scrollHeight, clientHeight } = scrollContainerRef.current;
      isAtBottom.current = scrollHeight - scrollTop - clientHeight < 80;
    }
  };

  const scrollToBottom = (behavior: ScrollBehavior = 'smooth') => {
    requestAnimationFrame(() => {
      if (scrollContainerRef.current) {
        scrollContainerRef.current.scrollTo({
          top: scrollContainerRef.current.scrollHeight,
          behavior
        });
      } else if (messagesEndRef.current) {
        messagesEndRef.current.scrollIntoView({ behavior });
      }
    });
  };

  useEffect(() => {
    const timer = setTimeout(() => {
      scrollToBottom('smooth');
    }, 100);
    return () => clearTimeout(timer);
  }, []);

  useEffect(() => {
    if (isAtBottom.current) {
      scrollToBottom(isLoading ? 'auto' : 'smooth');
    }
  }, [messages, isLoading]);

  const startNewChat = () => {
    const newId = Date.now().toString();
    setCurrentChatId(newId);
    setMessages([{
      role: 'assistant',
      content: DEFAULT_MIDAD_WELCOME
    }]);
    setShowHistory(false);
  };

  const loadChat = (chat: ChatHistory) => {
    setCurrentChatId(chat.id);
    setMessages(chat.messages);
    setShowHistory(false);
  };

  const deleteChat = (id: string, e: React.MouseEvent) => {
    e.stopPropagation();
    setAllChats(prev => prev.filter(c => c.id !== id));
    if (id === currentChatId) {
      startNewChat();
    }
  };

  const togglePinChat = (id: string, e: React.MouseEvent) => {
    e.stopPropagation();
    setAllChats(prev => prev.map(chat => 
      chat.id === id ? { ...chat, pinned: !chat.pinned } : chat
    ));
  };

  const startEditTitle = (chat: ChatHistory, e: React.MouseEvent) => {
    e.stopPropagation();
    setEditingChatId(chat.id);
    setEditTitleValue(chat.title);
  };

  const saveEditTitle = (id: string, e?: React.MouseEvent | React.KeyboardEvent) => {
    e?.stopPropagation();
    if (editTitleValue.trim()) {
      setAllChats(prev => prev.map(chat => 
        chat.id === id ? { ...chat, title: editTitleValue.trim() } : chat
      ));
    }
    setEditingChatId(null);
  };

  const [globalContext, setGlobalContext] = useState<string>(() => {
    return localStorage.getItem('midad_global_context') || '';
  });

  const {
    suggestions: followUpSuggestions,
    isGenerating: isGeneratingFollowUps,
  } = useSmartFollowUps({
    assistant: 'midad',
    messages,
    isLoading,
    enabled: !isZenMode,
    chatKey: currentChatId,
    surah: currentContext?.surah,
    ayah: currentContext?.ayah,
    ayahText: currentContext?.text,
    globalContext,
  });

  useEffect(() => {
    if (messages.length > 5) {
      const lastMessages = messages.slice(-4).map(m => m.content).join(' ');
      if (lastMessages.length > 200) {
        const newContext = `المستخدم مهتم بـ: ${lastMessages.substring(0, 300)}...`;
        setGlobalContext(newContext);
        safeLocalStorageSet('midad_global_context', newContext);
      }
    }
  }, [messages]);

  // Client-side immediate migration of old cached welcome greeting
  useEffect(() => {
    setMessages(prev => {
      if (prev.length > 0 && prev[0].role === 'assistant') {
        const text = prev[0].content;
        if (typeof text === 'string' && (text.includes('في هذا البحر الذي لا ينفد') || !text.includes('في كلمات الله التي لا تنفد'))) {
          const updated = [...prev];
          updated[0] = { ...updated[0], content: DEFAULT_MIDAD_WELCOME };
          safeLocalStorageSet('midad_alrahman_history', JSON.stringify(updated));
          return updated;
        }
      }
      return prev;
    });
  }, []);

  // Instant zero-quota contextual welcome enrichment (avoids unsolicited background API calls on mount)
  const greetingGeneratedForChatRef = useRef<Record<string, boolean>>({});

  useEffect(() => {
    if (messages.length === 1 && messages[0].role === 'assistant') {
      const currentGreeting = messages[0].content;
      const needsLocalEnrichment =
        currentGreeting.includes('في هذا البحر الذي لا ينفد') ||
        (currentGreeting === DEFAULT_MIDAD_WELCOME && !greetingGeneratedForChatRef.current[currentChatId]);

      if (needsLocalEnrichment) {
        greetingGeneratedForChatRef.current[currentChatId] = true;
        const now = new Date();
        const dayNames = ['الأحد', 'الإثنين', 'الثلاثاء', 'الأربعاء', 'الخميس', 'الجمعة', 'السبت'];
        const currentDay = dayNames[now.getDay()];
        const surahTail = currentContext?.surah
          ? ` ومرافقتك في تدبر سورة ${currentContext.surah}${currentContext.ayah ? ` (الآية ${currentContext.ayah})` : ''} في يوم ${currentDay} المبارك؟`
          : ` والتدبر في أنوار آياته وهداياتها لقلبك في يوم ${currentDay}؟`;
        const localWelcome = `${BASE_MIDAD_WELCOME_PREFIX}${surahTail}`;
        if (localWelcome !== currentGreeting) {
          setMessages(prev => {
            if (prev.length === 1 && prev[0].role === 'assistant') {
              const updated = [{ ...prev[0], content: localWelcome }];
              safeLocalStorageSet('midad_alrahman_history', JSON.stringify(updated));
              return updated;
            }
            return prev;
          });
        }
      }
    }
  }, [currentChatId, currentContext, messages]);

  const handleEdit = (index: number) => {
    const message = messages[index];
    if (message.role === 'user') {
      chatInputRef.current?.set(message.content);
      setMessages(prev => prev.slice(0, index));
    }
  };

  const handleRegenerate = async (index: number) => {
    let lastUserMessageIndex = -1;
    for (let i = index - 1; i >= 0; i--) {
      if (messages[i].role === 'user') {
        lastUserMessageIndex = i;
        break;
      }
    }
    if (lastUserMessageIndex !== -1) {
      const userContent = messages[lastUserMessageIndex].content;
      setMessages(prev => prev.slice(0, lastUserMessageIndex));
      await sendMessage(userContent);
    }
  };

  const fileUploads = useChatFileUploads('edit');

  const sendMessage = async (text: string) => {
    const activeAttachments = fileUploads.attachments;
    const finalText = text.trim() || (activeAttachments.length > 0 ? buildDefaultAttachmentPrompt(activeAttachments) : '');
    if (!finalText || isLoading || fileUploads.isUploading) return;

    setAudioUrls(prev => { const next = {...prev}; delete next['all']; return next; });
    const nowTs = Date.now();
    const userMessage: AIMessage = {
      id: `midad_user_${nowTs}`,
      role: 'user',
      content: finalText,
      timestamp: nowTs,
      ...(activeAttachments.length > 0 ? { attachments: activeAttachments } : {}),
    };
    if (activeAttachments.length > 0) {
      fileUploads.clearAttachments();
    }

    const [rawProvider, rawModel] = selectedModel.split('|');
    const provider = (rawProvider || selectedProvider || 'gemini') as AIProviderKey;
    const model = rawModel || providerModels[provider] || getSavedProviderModel(provider, 'midad');
    const assistantMsgId = `midad_asst_${nowTs}_${Math.random().toString(36).slice(2, 7)}`;

    const cleanHistory = (unlimitedTokens ? messages : messages.slice(-40))
      .filter((m) => m.content && m.content.trim());

    const systemInstruction = buildMidadSystemInstruction({
      globalContext,
      customInstructions,
    });

    const aiMessages: AIMessage[] = [
      { role: 'system', content: systemInstruction },
      ...cleanHistory,
      userMessage
    ];

    const assistantMessage: AIMessage = {
      id: assistantMsgId,
      role: 'assistant',
      content: '',
      model,
      timestamp: Date.now()
    };

    setMessages(prev => [...prev, userMessage, assistantMessage]);
    setIsLoading(true);

    const abortController = new AbortController();
    streamAbortRef.current = abortController;

    let fullContent = '';
    let thinkingContent = '';
    let collectedSources: WebSource[] = [];
    let resolvedModel = model;

    const patchAssistantMessage = (patch: Partial<AIMessage>) => {
      setMessages(prev =>
        prev.map(m => (m.id === assistantMsgId ? { ...m, ...patch } : m))
      );
    };

    try {
      const strictMode = isGlobalAutoFallbackDisabled();
      let streamSucceeded = false;

      try {
        const streamRes = await callAIStream(
          provider,
          aiMessages,
          model,
          {
            temperature,
            maxOutputTokens: unlimitedTokens ? 65536 : maxTokens,
            enableWebSearch,
            enableDeepThinking,
            disableAutoFallback: strictMode,
            companionProvider: medicalCompanion.provider,
            companionModel: medicalCompanion.model,
            signal: abortController.signal,
          },
          (chunk) => {
            fullContent += chunk;
            const parsedChunk = stripMalformedThoughtTags(fullContent);
            patchAssistantMessage({
              content: parsedChunk.content || fullContent,
              ...(parsedChunk.thinking && !thinkingContent ? { thinking: parsedChunk.thinking } : {}),
            });
          },
          (meta) => {
            if (meta.thinking !== undefined) {
              thinkingContent = meta.thinking;
            }
            if (meta.sources && meta.sources.length > 0) {
              collectedSources = meta.sources;
            }
            if (meta.model) {
              resolvedModel = meta.model;
            }
            patchAssistantMessage({
              ...(thinkingContent ? { thinking: thinkingContent } : {}),
              ...(collectedSources.length > 0 ? { sources: collectedSources } : {}),
              model: resolvedModel,
            });
          }
        );

        const cleanedFinal = stripMalformedThoughtTags(streamRes.content || fullContent);
        fullContent = cleanedFinal.content.trim();
        thinkingContent = streamRes.thinking || thinkingContent || cleanedFinal.thinking || '';
        if (streamRes.sources && streamRes.sources.length > 0) {
          collectedSources = streamRes.sources;
        }
        resolvedModel = streamRes.model || resolvedModel;

        if (fullContent || thinkingContent) {
          patchAssistantMessage({
            content: fullContent || thinkingContent,
            ...(fullContent && thinkingContent ? { thinking: thinkingContent } : {}),
            ...(collectedSources.length > 0 ? { sources: collectedSources } : {}),
            model: resolvedModel,
          });
          streamSucceeded = true;
        }
      } catch (streamErr: any) {
        if (streamErr?.name === 'AbortError' || abortController.signal.aborted) {
          throw streamErr;
        }
        if (strictMode) {
          throw streamErr;
        }
        console.info('Midad stream switched to failover:', streamErr?.message || streamErr);
      }

      if (!streamSucceeded && !abortController.signal.aborted) {
        if (strictMode) {
          throw new Error('لم يصل رد من النموذج المختار والوضع الصارم (التزام تام) مفعّل.');
        }
        const failoverRes = await callAIWithFailover(provider, aiMessages, model, {
          temperature,
          maxOutputTokens: unlimitedTokens ? 65536 : maxTokens,
          enableWebSearch,
          enableDeepThinking,
          disableAutoFallback: false,
          allowProviderFallback: provider !== 'opencode',
          skipPreferredOnFailover: provider === 'gemini',
          companionProvider: medicalCompanion.provider,
          companionModel: medicalCompanion.model,
          signal: abortController.signal,
        });
        const cleanedFailover = stripMalformedThoughtTags(failoverRes.content || '');
        const failoverContent = (cleanedFailover.content || failoverRes.thinking || '').trim();
        if (!failoverContent) {
          throw new Error('لم يتم استلام محتوى من النموذج.');
        }
        patchAssistantMessage({
          content: failoverContent,
          ...(failoverRes.thinking || cleanedFailover.thinking
            ? { thinking: failoverRes.thinking || cleanedFailover.thinking }
            : {}),
          ...(failoverRes.sources && failoverRes.sources.length > 0 ? { sources: failoverRes.sources } : {}),
          model: failoverRes.model || resolvedModel,
        });
      }
    } catch (err: any) {
      if (err?.name === 'AbortError' || abortController.signal.aborted) {
        setMessages(prev =>
          prev.map(m =>
            m.id === assistantMsgId && !m.content.trim()
              ? { ...m, content: '⏹️ تم إيقاف التوليد بطلبك.' }
              : m
          )
        );
      } else {
        setMessages(prev =>
          replaceAssistantPlaceholderWithError(
            prev,
            assistantMsgId,
            err?.message || 'تعذر جلب الاستجابة.'
          )
        );
      }
    } finally {
      setIsLoading(false);
      streamAbortRef.current = null;
    }
  };

  const ttsEngineRef = useRef<SequentialTtsEngine | null>(null);
  const [ttsState, setTtsState] = useState<SequentialTtsState>({
    status: 'idle',
    activeKey: null,
    preparingNextKey: null,
    readyNextKey: null,
    activeContextCategory: null,
    currentIndex: null,
    totalReadableCount: 0,
    currentReadableOrdinal: 0,
  });

  const stopRecitation = useCallback(() => {
    ttsEngineRef.current?.stop();
    setTtsState({
      status: 'idle',
      activeKey: null,
      preparingNextKey: null,
      readyNextKey: null,
      activeContextCategory: null,
      currentIndex: null,
      totalReadableCount: 0,
      currentReadableOrdinal: 0,
    });
    delete (window as any).__midad_active_msg_id;
  }, []);

  const audioRef = useRef<HTMLAudioElement | null>(null);
  const selectedVoiceRef = useRef(selectedVoice);
  selectedVoiceRef.current = selectedVoice;

  useEffect(() => {
    const engine = new SequentialTtsEngine({
      prepareAudio: async (item, profile, signal) => {
        const activeVoice = selectedVoiceRef.current;
        const cacheKey = buildTtsCacheKey(
          item.key,
          activeVoice,
          profile.cleanedText,
          profile.speechStyle
        );

        const inMemUrl = globalAudioUrls[cacheKey];
        if (inMemUrl) {
          return { url: inMemUrl, cacheKey };
        }

        const cachedBlob = await getAudioFromCache(cacheKey);
        if (signal.aborted) {
          const abortErr = new Error('Aborted');
          abortErr.name = 'AbortError';
          throw abortErr;
        }
        if (cachedBlob) {
          const url = URL.createObjectURL(cachedBlob);
          globalAudioUrls[cacheKey] = url;
          globalAudioUrls[item.key] = url;
          setAudioUrls((prev) => ({ ...prev, [cacheKey]: url, [item.key]: url }));
          return { url, blob: cachedBlob, cacheKey };
        }

        const res = await synthesizeMessageSpeech({
          text: profile.cleanedText,
          voiceName: activeVoice,
          speechStyle: profile.speechStyle,
          language: profile.language,
          signal,
        });

        if (signal.aborted) {
          const abortErr = new Error('Aborted');
          abortErr.name = 'AbortError';
          throw abortErr;
        }

        const finalUrl = URL.createObjectURL(res.blob);
        globalAudioUrls[cacheKey] = finalUrl;
        globalAudioUrls[item.key] = finalUrl;
        setAudioUrls((prev) => ({ ...prev, [cacheKey]: finalUrl, [item.key]: finalUrl }));
        void saveAudioToCache(cacheKey, res.blob);
        return { url: finalUrl, blob: res.blob, cacheKey };
      },
      createAudioHandle: (url): AudioPlaybackHandle => {
        const audio = new Audio(url);
        if (audioRef.current && audioRef.current !== audio) {
          audioRef.current.pause();
        }
        audioRef.current = audio;
        return {
          play: () => audio.play(),
          pause: () => {
            audio.pause();
            if (audioRef.current === audio) audioRef.current = null;
          },
          onEnded: (cb) => {
            audio.onended = cb;
          },
          onError: (cb) => {
            audio.onerror = cb;
          },
          dispose: () => {
            audio.onended = null;
            audio.onerror = null;
            if (audioRef.current === audio) audioRef.current = null;
          },
        };
      },
      onStateChange: (nextState) => {
        setTtsState(nextState);
        if (nextState.activeKey) {
          (window as any).__midad_active_msg_id = nextState.activeKey;
        }
      },
      onError: (err) => {
        console.warn('TTS error:', err?.message);
      },
    });

    ttsEngineRef.current = engine;
    const handleGlobalStop = () => engine.stop();
    window.addEventListener('stop_all_audio', handleGlobalStop);
    return () => {
      window.removeEventListener('stop_all_audio', handleGlobalStop);
      engine.destroy();
      ttsEngineRef.current = null;
    };
  }, []);

  useEffect(() => {
    const engine = ttsEngineRef.current;
    if (!engine) return;
    engine.updateConfig(selectedVoice, getVoiceDescription(selectedVoice), 'midad');
  }, [selectedVoice]);

  useEffect(() => {
    const engine = ttsEngineRef.current;
    if (!engine) return;
    const playlist: ReadableChatMessage[] = messages.map((m, idx) => {
      let prevUser = '';
      for (let j = idx - 1; j >= 0; j--) {
        if (messages[j]?.role === 'user') {
          prevUser = messages[j].content || '';
          break;
        }
      }
      return {
        key: m.id || `${idx}`,
        role: m.role as 'user' | 'assistant',
        content: m.content || '',
        previousUserContent: prevUser,
        isStreaming: isLoading && m.role === 'assistant' && idx === messages.length - 1,
      };
    });
    engine.updatePlaylist(playlist);
  }, [messages, isLoading]);

  const handleAIRecitation = useCallback(async (msgKey: string, _text: string) => {
    await ttsEngineRef.current?.playFromKey(msgKey);
  }, []);

  const handleReadAllRecitation = useCallback(async () => {
    await ttsEngineRef.current?.playAll();
  }, []);

  const copyToClipboard = (text: string, id: string) => {
    try {
      Promise.resolve(navigator.clipboard?.writeText(text)).catch(() => {});
    } catch {
      // ignore clipboard errors in restricted contexts
    }
    setCopyFeedback(id);
    setTimeout(() => setCopyFeedback(cur => cur === id ? null : cur), 2500);
  };

  const shareMessage = (text: string) => {
    safeShare({
      title: 'رسالة من مداد الرحمن',
      text: text
    });
  };

  const downloadAudioFile = (msgKey: string) => {
    const url = audioUrls[msgKey];
    if (!url) return;
    const a = document.createElement('a');
    a.href = url;
    a.download = `midad_recitation_${msgKey}.wav`;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
  };

  const copyChatAsMarkdown = () => {
    const md = messages.map(m => `### ${m.role === 'user' ? 'المستخدم' : 'مداد الرحمن'}\n\n${m.content}\n`).join('\n---\n\n');
    copyToClipboard(md, 'all_markdown');
  };

  const SUGGESTIONS = [
    { icon: <Sparkles size={16} />, text: "ما هي أسباب نزول سورة الكهف؟", category: "قرآن وتفسير" },
    { icon: <Lightbulb size={16} />, text: "كيف أخشع في صلاتي؟", category: "تطوير روحي" },
    { icon: <History size={16} />, text: "حدثني عن العصر الذهبي للعلوم في الإسلام", category: "تاريخ وعلم" },
    { icon: <ShieldAlert size={16} />, text: "كيف أتعامل مع الغضب من منظور إسلامي؟", category: "أخلاق وسلوك" },
    { icon: <MessageSquare size={16} />, text: "اقترح عليّ خطة لحفظ جزء من القرآن في شهر", category: "تطوير روحي" },
  ];

  return (
    <div className="fixed inset-0 z-[70] flex items-center justify-center p-0 sm:p-4 bg-black/60 backdrop-blur-md" onClick={onClose} role="dialog" aria-modal="true" aria-label="مداد الرحمن">
      <motion.div 
        initial={{ opacity: 0, scale: 0.96, y: 16 }}
        animate={{ opacity: 1, scale: 1, y: 0 }}
        exit={{ opacity: 0, scale: 0.96, y: 16 }}
        onClick={(e) => e.stopPropagation()}
        className={`w-full h-[100dvh] sm:w-[98vw] sm:h-[98vh] max-w-none bg-[#fbf8f1] dark:bg-[#080e11] text-[#111c19] dark:text-[#f3efe6] flex flex-col overflow-hidden sm:rounded-3xl shadow-2xl border border-emerald-900/15 dark:border-white/[0.08] relative ${isZenMode ? 'sm:w-full sm:h-full sm:rounded-none border-none' : ''}`}
        dir="rtl"
      >
        {/* Floating Zen Mode Restore Button */}
        {isZenMode && (
          <motion.button
            initial={{ opacity: 0, scale: 0.8 }}
            animate={{ opacity: 1, scale: 1 }}
            exit={{ opacity: 0, scale: 0.8 }}
            onClick={() => setIsZenMode(false)}
            className="absolute top-4 right-4 z-50 px-3 py-1.5 rounded-full bg-[#fbfaf6]/95 dark:bg-[#0d1715]/95 backdrop-blur-md border border-emerald-900/15 dark:border-[#e6c687]/35 text-[#111c19] dark:text-[#f3efe6] shadow-lg hover:bg-[#f4f1e8] dark:hover:bg-[#101a18] transition-all flex items-center gap-2 text-xs font-bold font-kufi"
            title="إظهار الهيكل (إلغاء وضع التركيز)"
          >
            <Maximize2 size={14} className="text-[#8a6523] dark:text-[#e6c687] animate-pulse" />
            <span>إظهار الهيكل</span>
          </motion.button>
        )}

        {/* Header */}
        {!isZenMode && (
          <div className="h-14 flex items-center justify-between gap-1.5 sm:gap-2 px-2.5 sm:px-5 bg-[#fbf8f1]/95 dark:bg-[#0a1014]/95 backdrop-blur-md border-b border-[#0d8a60]/35 dark:border-[#0d8a60]/55 sticky top-0 z-40 shrink-0 shadow-xs">
            <div className="flex items-center gap-1.5 sm:gap-2 min-w-0">
              <button 
                type="button"
                onClick={() => setShowHistory(prev => !prev)}
                className={`w-8 h-8 sm:w-9 sm:h-9 rounded-xl transition-all shrink-0 flex items-center justify-center border ${
                  showHistory
                    ? 'bg-[#0d8a60] text-white border-[#0d8a60] dark:bg-[#19b378] dark:text-[#052016] dark:border-[#2bd496]'
                    : 'bg-[#f4efe3] dark:bg-[#11181c] hover:border-[#0d8a60]/45 text-[#111c19] dark:text-[#f3efe6] border-emerald-900/12 dark:border-white/[0.1]'
                }`}
                title="سجل المحادثات"
                aria-label="سجل المحادثات"
              >
                <History size={15} />
              </button>

              <div className="flex items-center gap-1.5 sm:gap-2 min-w-0">
                <div className="w-7 h-7 sm:w-8 sm:h-8 rounded-xl bg-[#0d9968] dark:bg-[#0d9968] text-white flex items-center justify-center shadow-sm shrink-0">
                  <BookOpen size={15} />
                </div>
                <h2 className="text-[13px] sm:text-[15px] font-bold text-[#111c19] dark:text-[#f3efe6] font-kufi whitespace-nowrap truncate tracking-wide">
                  مداد الرحمن
                </h2>
              </div>
            </div>

            <div className="flex items-center gap-1 sm:gap-1.5 shrink-0">
              <button
                type="button"
                onClick={() => setShowSharedSpace(true)}
                className={`px-2 py-1 sm:px-2.5 sm:py-1.5 rounded-xl transition-all shrink-0 flex items-center gap-1 sm:gap-1.5 text-xs font-bold border ${
                  showSharedSpace
                    ? 'bg-[#0d8a60] text-white border-[#0d8a60] dark:bg-[#19b378] dark:text-[#052016]'
                    : 'bg-[#0d8a60]/8 dark:bg-[#11181c] hover:bg-[#0d8a60]/15 text-[#0c7f57] dark:text-[#2bd496] border-[#0d8a60]/35 dark:border-[#0d8a60]/45'
                }`}
                title="المساحة المشتركة مع OpenCode"
                aria-label="المساحة المشتركة"
              >
                <Bookmark size={13} />
                <span className="min-w-[17px] h-[17px] px-1 rounded-full bg-[#0d9968] dark:bg-[#19b378] text-white dark:text-[#052016] text-[10px] font-bold flex items-center justify-center tabular-nums">
                  {sharedMessagesCount}
                </span>
              </button>

              <button
                type="button"
                onClick={() => setShowAlphaGenomeModal(true)}
                className={`w-8 h-8 sm:w-9 sm:h-9 rounded-xl transition-all shrink-0 flex items-center justify-center border ${
                  (selectedProvider === 'alphagenome' || selectedProvider === 'deepmind_med')
                    ? 'bg-[#0d8a60] text-white border-[#0d8a60] dark:bg-[#19b378] dark:text-[#052016]'
                    : 'bg-[#f4efe3] dark:bg-[#11181c] hover:border-[#0d8a60]/45 text-[#0c7f57] dark:text-[#2bd496] border-emerald-900/12 dark:border-white/[0.1]'
                }`}
                title="مختبر DeepMind الحيوي والطبي"
                aria-label="العلوم الطبية"
              >
                <Dna size={15} />
              </button>

              <button 
                type="button"
                onClick={() => setShowSettings(prev => !prev)}
                className={`w-8 h-8 sm:w-9 sm:h-9 rounded-xl transition-all shrink-0 flex items-center justify-center border ${
                  showSettings
                    ? 'bg-[#8a6523] text-white border-[#8a6523] dark:bg-[#e6c687] dark:text-[#052016]'
                    : 'bg-[#f4efe3] dark:bg-[#11181c] hover:border-[#b68a38]/45 text-[#111c19] dark:text-[#f3efe6] border-emerald-900/12 dark:border-white/[0.1]'
                }`}
                title="إعدادات مداد الرحمن"
                aria-label="الإعدادات"
              >
                <Settings size={15} />
              </button>

              <div className="relative">
                <button
                  type="button"
                  onClick={() => setShowMoreActions(prev => !prev)}
                  className={`p-1 sm:p-1.5 rounded-xl transition-all shrink-0 ${
                    showMoreActions
                      ? 'bg-[#0d8a60]/14 text-[#0c7f57] dark:bg-[#2bd496]/15 dark:text-[#2bd496]'
                      : 'hover:bg-emerald-900/10 dark:hover:bg-white/[0.08] text-[#111c19] dark:text-[#f3efe6]'
                  }`}
                  title="المزيد"
                  aria-label="المزيد من الخيارات"
                >
                  <MoreVertical size={15} />
                </button>
                <AnimatePresence>
                  {showMoreActions && (
                    <motion.div
                      initial={{ opacity: 0, scale: 0.95, y: 4 }}
                      animate={{ opacity: 1, scale: 1, y: 0 }}
                      exit={{ opacity: 0, scale: 0.95, y: 4 }}
                      className="absolute left-0 top-full mt-1.5 w-48 bg-[#fbfaf6] dark:bg-[#0d1715] rounded-xl shadow-xl border border-emerald-900/15 dark:border-white/[0.1] py-1.5 z-50 text-right"
                    >
                      <button
                        type="button"
                        onClick={() => { setShowSharedSpace(true); setShowMoreActions(false); }}
                        className="w-full px-3 py-2 text-xs font-bold text-[#0c7f57] dark:text-[#2bd496] hover:bg-[#0d8a60]/10 flex items-center gap-2"
                      >
                        <Bookmark size={14} /> المساحة المشتركة ({sharedMessagesCount})
                      </button>
                      <button
                        type="button"
                        onClick={() => { setShowAlphaGenomeModal(true); setShowMoreActions(false); }}
                        className="w-full px-3 py-2 text-xs font-bold text-[#0c7f57] dark:text-[#2bd496] hover:bg-[#0d8a60]/10 flex items-center gap-2"
                      >
                        <Dna size={14} /> المختبر الحيوي والطبي
                      </button>
                      <button
                        type="button"
                        onClick={() => { setIsZenMode(true); setShowMoreActions(false); }}
                        className="w-full px-3 py-2 text-xs font-bold text-[#111c19] dark:text-[#f3efe6] hover:bg-[#f4f1e8] dark:hover:bg-white/[0.06] flex items-center gap-2"
                      >
                        <Minimize2 size={14} className="text-[#8a6523] dark:text-[#e6c687]" /> وضع التركيز
                      </button>
                      <button
                        type="button"
                        onClick={() => { handleReadAllRecitation(); setShowMoreActions(false); }}
                        className="w-full px-3 py-2 text-xs font-bold text-[#0c7f57] dark:text-[#2bd496] hover:bg-[#0d8a60]/10 flex items-center gap-2"
                      >
                        <Volume2 size={14} /> قراءة المحادثة بالتتابع
                      </button>
                      <button
                        type="button"
                        onClick={() => { copyChatAsMarkdown(); setShowMoreActions(false); }}
                        className="w-full px-3 py-2 text-xs font-bold text-[#111c19] dark:text-[#f3efe6] hover:bg-[#f4f1e8] dark:hover:bg-white/[0.06] flex items-center gap-2"
                      >
                        {copyFeedback === 'all_markdown' ? <Check size={14} className="text-[#0c7f57] dark:text-[#2bd496]" /> : <Copy size={14} />}
                        {copyFeedback === 'all_markdown' ? 'تم النسخ كـ Markdown ✓' : 'نسخ المحادثة كـ Markdown'}
                      </button>
                      <button
                        type="button"
                        onClick={() => { setShowClearConfirm(true); setShowMoreActions(false); }}
                        className="w-full px-3 py-2 text-xs font-bold text-rose-600 dark:text-rose-400 hover:bg-rose-50 dark:hover:bg-rose-950/30 flex items-center gap-2"
                      >
                        <Trash2 size={14} /> مسح المحادثة
                      </button>
                      <button
                        type="button"
                        onClick={() => { setShowHelp(true); setShowMoreActions(false); }}
                        className="w-full px-3 py-2 text-xs font-bold text-[#8a6523] dark:text-[#e6c687] hover:bg-[#c9a45c]/10 flex items-center gap-2"
                      >
                        <HelpCircle size={14} /> دليل سريع
                      </button>
                    </motion.div>
                  )}
                </AnimatePresence>
              </div>

              <button 
                type="button"
                onClick={onClose}
                className="px-2.5 py-1.5 sm:px-3 sm:py-1.5 rounded-xl bg-[#f4efe3] dark:bg-[#11181c] hover:bg-rose-500/12 text-[#111c19] hover:text-rose-600 dark:text-[#f3efe6] dark:hover:text-rose-400 transition-colors border border-emerald-900/12 dark:border-white/[0.12] text-[11px] sm:text-xs font-bold shrink-0"
                title="إغلاق"
                aria-label="إغلاق"
              >
                إغلاق
              </button>
            </div>
          </div>
        )}

        {/* Sequential Lookahead TTS Active Player Strip */}
        {ttsState.status !== 'idle' && (
          <div className="px-4 py-2 bg-[#f4f1e8]/95 dark:bg-[#0d1715]/95 border-b border-emerald-900/12 dark:border-[#2bd496]/25 flex flex-wrap items-center justify-between gap-2 text-xs z-20 shrink-0" dir="rtl">
            <div className="flex items-center gap-2.5 min-w-0">
              <span className="flex items-center gap-1.5 font-bold text-[#0c7f57] dark:text-[#34f5a8] shrink-0">
                {ttsState.status === 'loading' ? <Loader2 size={14} className="animate-spin" /> : <Volume2 size={14} className="animate-pulse" />}
                <span>
                  {ttsState.status === 'loading' ? 'جاري تحضير الصوت...' : `قراءة ${ttsState.currentReadableOrdinal} من ${ttsState.totalReadableCount}`}
                </span>
              </span>
              {ttsState.preparingNextKey && (
                <span className="text-[11px] text-[#526860] dark:text-[#8ea09b] truncate">
                  · جاري تهيئة الرسالة التالية...
                </span>
              )}
              {ttsState.readyNextKey && (
                <span className="text-[11px] text-[#0c7f57] dark:text-[#34f5a8] font-medium truncate">
                  · الرسالة التالية جاهزة
                </span>
              )}
            </div>
            <button
              type="button"
              onClick={stopRecitation}
              className="px-3 py-1 rounded-lg bg-rose-600/12 hover:bg-rose-600/20 text-rose-700 dark:text-rose-300 font-bold text-xs flex items-center gap-1 shrink-0"
            >
              <StopCircle size={13} /> إيقاف التلاوة
            </button>
          </div>
        )}

        {/* Main Chat Area */}
        <div 
          ref={scrollContainerRef}
          onScroll={handleScroll}
          className={`flex-1 overflow-y-auto custom-scrollbar px-3 sm:px-5 py-4 space-y-4 relative bg-[#f7f3ea] dark:bg-[#080d10] ${isZenMode ? 'max-w-4xl mx-auto w-full pt-12' : ''}`}
        >
          {messages.map((m, index) => {
            const msgKey = m.id || `${m.timestamp}-${index}`;
            const isPreparingNext = ttsState.preparingNextKey === msgKey;
            const isReadyNext = ttsState.readyNextKey === msgKey;
            const audioUrl = audioUrls[msgKey] || audioUrls[index.toString()];

            return (
              <MessageItem
                key={msgKey}
                m={m}
                index={index}
                handleAIRecitation={handleAIRecitation}
                stopRecitation={stopRecitation}
                ttsStatus={ttsState.status}
                isPreparingNext={isPreparingNext}
                isReadyNext={isReadyNext}
                sendMessage={sendMessage}
                copyToClipboard={copyToClipboard}
                shareMessage={shareMessage}
                copyFeedback={copyFeedback}
                audioUrl={audioUrl}
                downloadAudioFile={downloadAudioFile}
                selectedVoice={selectedVoice}
                onRegenerate={handleRegenerate}
                onEdit={handleEdit}
              />
            );
          })}

          {messages.length === 1 && (
            <motion.div 
              initial={{ opacity: 0, y: 12 }}
              animate={{ opacity: 1, y: 0 }}
              className="w-full max-w-3xl mx-auto pt-1 space-y-2.5"
            >
              <div className="flex flex-col gap-2.5 w-full">
                {SUGGESTIONS.map((suggestion, idx) => (
                  <button
                    key={idx}
                    type="button"
                    onClick={() => sendMessage(suggestion.text)}
                    className="flex items-center gap-3 px-4 py-3 rounded-2xl bg-white/95 dark:bg-[#0e1417] border border-emerald-900/12 dark:border-white/[0.08] hover:border-[#0d8a60]/50 dark:hover:border-[#2bd496]/45 hover:bg-[#f4efe3] dark:hover:bg-[#121a1e] transition-all text-right group shadow-xs cursor-pointer"
                  >
                    <div className="w-9 h-9 rounded-xl bg-[#0d8a60]/12 dark:bg-[#0d8a60]/20 text-[#0c7f57] dark:text-[#2bd496] shrink-0 flex items-center justify-center group-hover:scale-105 transition-transform">
                      {suggestion.icon}
                    </div>
                    <div className="flex-1 min-w-0">
                      <div className="text-[11px] font-bold text-[#9a7128] dark:text-[#d4a84f] truncate">{suggestion.category}</div>
                      <div className="text-[13px] font-semibold text-[#111c19] dark:text-[#f3efe6] leading-snug">{suggestion.text}</div>
                    </div>
                  </button>
                ))}
              </div>

              <div className="flex items-center gap-3 px-4 py-3 rounded-2xl bg-white/95 dark:bg-[#0e1417] border border-emerald-900/12 dark:border-white/[0.08] text-right shadow-xs">
                <div className="w-8 h-8 rounded-xl bg-[#c9a45c]/14 dark:bg-[#e6c687]/12 text-[#8a6523] dark:text-[#e6c687] flex items-center justify-center shrink-0">
                  <Lightbulb size={16} />
                </div>
                <p className="text-xs sm:text-[13px] text-[#111c19] dark:text-[#f3efe6] leading-relaxed flex-1">
                  <span className="font-bold text-[#0c7f57] dark:text-[#2bd496]">حكمة اليوم: </span>
                  «العلم صيد والكتابة قيده، قيد صيودك بالحبال الواثقة.»
                </p>
              </div>
            </motion.div>
          )}

          {isLoading && (
            <motion.div 
              initial={{ opacity: 0, y: 10 }}
              animate={{ opacity: 1, y: 0 }}
              className="flex items-center gap-3 text-[#0c7f57] dark:text-[#2bd496] bg-white/90 dark:bg-[#101a18] p-3.5 rounded-2xl border border-dashed border-[#0d8a60]/35 shadow-sm w-fit"
            >
              <div className="flex gap-1.5">
                <div className="w-2 h-2 bg-current rounded-full animate-bounce" style={{ animationDelay: '0ms' }}></div>
                <div className="w-2 h-2 bg-current rounded-full animate-bounce" style={{ animationDelay: '150ms' }}></div>
                <div className="w-2 h-2 bg-current rounded-full animate-bounce" style={{ animationDelay: '300ms' }}></div>
              </div>
              <span className="text-sm font-bold italic">يستخرج من بحر الكلمات والبيان...</span>
              <button
                type="button"
                onClick={() => streamAbortRef.current?.abort()}
                className="px-2.5 py-1 rounded-lg bg-rose-600/12 hover:bg-rose-600/20 text-rose-700 dark:text-rose-300 text-xs font-bold flex items-center gap-1 transition-colors"
              >
                <StopCircle size={13} />
                <span>إيقاف</span>
              </button>
            </motion.div>
          )}

          <div ref={messagesEndRef} />
        </div>

        {/* Input Area */}
        <div className={`transition-all duration-300 ${isZenMode ? 'p-2 bg-transparent border-t-0 shadow-none z-10 w-full max-w-3xl mx-auto shrink-0' : 'px-3 pt-2 pb-2.5 sm:px-4 sm:pt-2.5 sm:pb-3 bg-[#fbf8f1]/95 dark:bg-[#090e12]/95 backdrop-blur-xl border-t border-emerald-900/12 dark:border-white/[0.08] z-10 w-full shrink-0'}`}>
          <div className="max-w-4xl mx-auto">
            {!isZenMode && (
              <>
                <FollowUpSuggestionsBar
                  suggestions={followUpSuggestions}
                  isGenerating={isGeneratingFollowUps}
                  disabled={isLoading}
                  variant="midad"
                  onSelect={(prompt) => sendMessage(prompt)}
                />
                <div className="flex items-center gap-2 overflow-x-auto pb-2 hide-scrollbar">
                {messages.length > 1 && (
                  <button
                    type="button"
                    onClick={() =>
                      sendMessage(
                        buildExpandPrompt({
                          assistant: 'midad',
                          messages,
                          surah: currentContext?.surah,
                          ayah: currentContext?.ayah,
                        })
                      )
                    }
                    className="shrink-0 flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-gradient-to-l from-[#c9a45c] to-[#b68a38] text-white text-xs font-bold shadow-xs hover:opacity-95 transition-opacity"
                  >
                    <Sparkles size={13} />
                    <span>أكثر</span>
                  </button>
                )}
                <button
                  type="button"
                  onClick={() => sendMessage('اقترح عليّ فكرة تدبرية أو علمية عميقة من القرآن الكريم')}
                  className="shrink-0 flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-white dark:bg-[#11181c] border border-emerald-900/15 dark:border-white/[0.12] hover:border-[#b68a38]/50 text-[#8a6523] dark:text-[#e6c687] text-xs font-bold transition-colors"
                >
                  <Sparkles size={13} />
                  <span>فكرة</span>
                </button>
                <button
                  type="button"
                  onClick={() => {
                    if (!enableWebSearch) setEnableWebSearch(true);
                    chatInputRef.current?.set('ابحث في القرآن عن: ');
                  }}
                  className="shrink-0 flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-white dark:bg-[#11181c] border border-emerald-900/15 dark:border-white/[0.12] hover:border-[#0d8a60]/50 text-[#111c19] dark:text-[#f3efe6] text-xs font-bold transition-colors"
                >
                  <Search size={13} className="text-[#0c7f57] dark:text-[#2bd496]" />
                  <span>بحث قرآني</span>
                </button>
                <button
                  type="button"
                  onClick={() => {
                    const lastAssistant = [...messages].reverse().find((m) => m.role === 'assistant');
                    window.dispatchEvent(new CustomEvent('open_spiritual_vision', {
                      detail: { text: typeof lastAssistant?.content === 'string' ? lastAssistant.content : '' }
                    }));
                  }}
                  className="shrink-0 flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-white dark:bg-[#11181c] border border-emerald-900/15 dark:border-white/[0.12] hover:border-[#0d8a60]/50 text-[#111c19] dark:text-[#f3efe6] text-xs font-bold transition-colors"
                >
                  <ImageIcon size={13} className="text-[#0c7f57] dark:text-[#2bd496]" />
                  <span>رؤية بصرية</span>
                </button>
              </div>
              </>
            )}

            {isMedicalOrGenomicProvider(selectedProvider) && (
              <MedicalCompanionCard
                inline
                instanceId="midad-inline"
                medicalModel={
                  selectedModel.split('|')[1] ||
                  providerModels[selectedProvider] ||
                  'alphafold-db'
                }
                onChange={(prov, mod) => setMedicalCompanion({ provider: prov, model: mod })}
              />
            )}

            <ChatInput 
              ref={chatInputRef}
              onSendMessage={sendMessage}
              isLoading={isLoading}
              focusMode={isZenMode}
              enableWebSearch={enableWebSearch}
              onToggleWebSearch={() => setEnableWebSearch(prev => !prev)}
              enableDeepThinking={enableDeepThinking}
              onToggleDeepThinking={() => setEnableDeepThinking(prev => !prev)}
              attachments={fileUploads.attachments}
              uploading={fileUploads.uploading}
              isUploadingFiles={fileUploads.isUploading}
              defaultFileMode={fileUploads.defaultMode}
              onChangeDefaultFileMode={fileUploads.setDefaultMode}
              onFilesSelected={fileUploads.handleFilesSelected}
              onToggleAttachmentMode={fileUploads.toggleAttachmentMode}
              onRemoveAttachment={fileUploads.removeAttachment}
              uploadError={fileUploads.uploadError}
              onClearUploadError={() => fileUploads.setUploadError(null)}
            />

            {!isZenMode && (() => {
              const [provKeyRaw, modIdRaw] = selectedModel.split('|');
              const activeProv = (provKeyRaw || selectedProvider || 'gemini') as AIProviderKey;
              const activeMod = modIdRaw || providerModels[activeProv] || getSavedProviderModel(activeProv, 'midad');
              const displayModel = isMedicalOrGenomicProvider(activeProv)
                ? formatPairedModelLabel(activeMod, medicalCompanion.model)
                : activeMod;
              return (
                <div className="flex items-center justify-center gap-3 pt-1.5 text-[11px] text-[#526860] dark:text-[#8ea09b]">
                  <span className="font-medium">{AI_PROVIDERS[activeProv]?.name || activeProv}</span>
                  <span
                    className={`flex items-center gap-1 font-mono opacity-90 ${
                      isMedicalOrGenomicProvider(activeProv) ? 'font-bold text-[#0c7f57] dark:text-[#2bd496]' : ''
                    }`}
                    dir="ltr"
                  >
                    <Cpu size={11} />
                    <span>{displayModel}</span>
                  </span>
                </div>
              );
            })()}
          </div>
        </div>

        {/* History Modal / Drawer */}
        <AnimatePresence>
          {showHistory && (
            <motion.div 
              initial={{ opacity: 0, x: 300 }}
              animate={{ opacity: 1, x: 0 }}
              exit={{ opacity: 0, x: 300 }}
              className="absolute inset-y-0 right-0 w-80 sm:w-96 bg-[#fbfaf6] dark:bg-[#0d1715] border-l border-emerald-900/15 dark:border-white/[0.1] shadow-2xl z-50 flex flex-col"
            >
              <div className="p-4 border-b border-emerald-900/10 dark:border-white/[0.08] flex items-center justify-between">
                <div className="flex items-center gap-2 font-bold text-sm text-[#111c19] dark:text-[#f3efe6]">
                  <History size={16} className="text-[#0d8a60] dark:text-[#2bd496]" />
                  <span>سجل محادثات مداد الرحمن</span>
                </div>
                <button
                  type="button"
                  onClick={() => setShowHistory(false)}
                  aria-label="إغلاق سجل المحادثات"
                  className="p-1.5 rounded-lg hover:bg-emerald-900/10 dark:hover:bg-white/[0.08] text-[#526860] dark:text-[#9fb1ab]"
                >
                  <X size={16} />
                </button>
              </div>

              <div className="p-3 border-b border-emerald-900/10 dark:border-white/[0.08] space-y-2.5">
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={startNewChat}
                    className="flex-1 py-2.5 px-3 rounded-xl bg-[#0d8a60] hover:bg-[#0a6d4c] text-white dark:bg-[#2bd496] dark:text-[#052016] font-bold text-xs flex items-center justify-center gap-1.5 shadow-xs transition-all"
                  >
                    <MessageSquare size={14} />
                    <span>محادثة جديدة</span>
                  </button>
                  {allChats.length > 0 && (
                    <button
                      type="button"
                      onClick={() => setShowClearAllConfirm(true)}
                      className="py-2.5 px-3 rounded-xl bg-rose-500/10 hover:bg-rose-500/20 text-rose-600 dark:text-rose-400 border border-rose-500/25 font-bold text-xs flex items-center gap-1 transition-colors shrink-0"
                      title="مسح جميع السجلات"
                      aria-label="مسح جميع السجلات"
                    >
                      <Trash2 size={14} />
                      <span>مسح الكل</span>
                    </button>
                  )}
                </div>

                <div className="grid grid-cols-2 gap-1.5 bg-[#f4f1e8] dark:bg-[#101a18] p-1 rounded-xl border border-emerald-900/10 dark:border-white/[0.06]">
                  <button
                    type="button"
                    onClick={() => setHistoryFilter('all')}
                    className={`py-1.5 rounded-lg text-xs font-bold transition-all ${
                      historyFilter === 'all'
                        ? 'bg-[#0d8a60] text-white dark:bg-[#2bd496] dark:text-[#052016] shadow-xs'
                        : 'text-[#526860] dark:text-[#9fb1ab] hover:text-[#111c19] dark:hover:text-[#f3efe6]'
                    }`}
                  >
                    الكل ({allChats.length})
                  </button>
                  <button
                    type="button"
                    onClick={() => setHistoryFilter('pinned')}
                    className={`py-1.5 rounded-lg text-xs font-bold transition-all flex items-center justify-center gap-1 ${
                      historyFilter === 'pinned'
                        ? 'bg-[#8a6523] text-white dark:bg-[#e6c687] dark:text-[#052016] shadow-xs'
                        : 'text-[#526860] dark:text-[#9fb1ab] hover:text-[#111c19] dark:hover:text-[#f3efe6]'
                    }`}
                  >
                    <Pin size={12} />
                    <span>المثبتة ({allChats.filter(c => c.pinned).length})</span>
                  </button>
                </div>
              </div>

              <div className="flex-1 overflow-y-auto p-3 space-y-2 custom-scrollbar">
                {(() => {
                  const visibleChats = filterAndSortChats(allChats, historyFilter);
                  if (visibleChats.length === 0) {
                    return (
                      <div className="text-center py-12 text-xs text-[#526860] dark:text-[#8ea09b]">
                        {historyFilter === 'pinned'
                          ? 'لا توجد محادثات مثبتة بعد. اضغط على زر التثبيت بجانب أي محادثة.'
                          : 'لا توجد محادثات محفوظة بعد. ابدأ محادثة وسيتاح حفظها وإدارتها هنا تلقائياً.'}
                      </div>
                    );
                  }
                  return visibleChats.map(chat => (
                    <div
                      key={chat.id}
                      onClick={() => {
                        if (editingChatId !== chat.id) loadChat(chat);
                      }}
                      className={`group p-3 rounded-2xl border transition-all cursor-pointer flex items-center justify-between gap-2 ${
                        chat.id === currentChatId
                          ? 'bg-[#0d8a60]/12 dark:bg-[#2bd496]/15 border-[#0d8a60]/40 dark:border-[#2bd496]/40 text-[#0c7f57] dark:text-[#34f5a8]'
                          : 'bg-white dark:bg-[#111c19] border-emerald-900/12 dark:border-white/[0.08] hover:border-[#0d8a60]/40 text-[#111c19] dark:text-[#f3efe6]'
                      }`}
                    >
                      <div className="min-w-0 flex-1">
                        {editingChatId === chat.id ? (
                          <div className="flex items-center gap-1" onClick={(e) => e.stopPropagation()}>
                            <input
                              type="text"
                              value={editTitleValue}
                              onChange={(e) => setEditTitleValue(e.target.value)}
                              onKeyDown={(e) => {
                                if (e.key === 'Enter') saveEditTitle(chat.id, e);
                                if (e.key === 'Escape') setEditingChatId(null);
                              }}
                              aria-label="تعديل عنوان المحادثة"
                              className="w-full px-2 py-1 rounded-lg text-xs font-bold bg-[#fbfaf6] dark:bg-[#08100f] text-[#111c19] dark:text-[#f3efe6] border border-[#0d8a60]/50 focus:outline-none"
                              autoFocus
                            />
                            <button
                              type="button"
                              onClick={(e) => saveEditTitle(chat.id, e)}
                              className="p-1.5 rounded-lg bg-[#0d8a60] text-white dark:bg-[#2bd496] dark:text-[#052016]"
                              title="حفظ العنوان"
                              aria-label="حفظ العنوان"
                            >
                              <Check size={13} />
                            </button>
                            <button
                              type="button"
                              onClick={(e) => {
                                e.stopPropagation();
                                setEditingChatId(null);
                              }}
                              className="p-1.5 rounded-lg bg-emerald-900/10 text-[#526860] dark:text-[#9fb1ab]"
                              title="إلغاء التعديل"
                              aria-label="إلغاء التعديل"
                            >
                              <X size={13} />
                            </button>
                          </div>
                        ) : (
                          <>
                            <div className="text-xs font-bold truncate flex items-center gap-1.5">
                              {chat.pinned && <Pin size={11} className="text-[#8a6523] dark:text-[#e6c687] shrink-0" />}
                              <span className="truncate">{chat.title}</span>
                            </div>
                            <div className="text-[10px] text-[#526860] dark:text-[#8ea09b] mt-0.5 tabular-nums flex items-center gap-2">
                              <span>{new Date(chat.timestamp).toLocaleDateString('ar-EG')}</span>
                              <span>· {chat.messages.length} رسالة</span>
                            </div>
                          </>
                        )}
                      </div>

                      {editingChatId !== chat.id && (
                        <div className="flex items-center gap-1 shrink-0">
                          <button
                            type="button"
                            onClick={(e) => togglePinChat(chat.id, e)}
                            className={`p-1.5 rounded-lg border transition-colors ${
                              chat.pinned
                                ? 'bg-[#c9a45c]/20 border-[#b68a38]/40 text-[#8a6523] dark:bg-[#e6c687]/18 dark:border-[#e6c687]/40 dark:text-[#e6c687]'
                                : 'bg-[#f4f1e8] dark:bg-[#162421] border-emerald-900/10 dark:border-white/[0.08] text-[#526860] dark:text-[#9fb1ab] hover:text-[#8a6523] dark:hover:text-[#e6c687]'
                            }`}
                            title={chat.pinned ? 'إلغاء التثبيت' : 'تثبيت المحادثة'}
                            aria-label={chat.pinned ? `إلغاء تثبيت ${chat.title}` : `تثبيت ${chat.title}`}
                          >
                            <Pin size={13} />
                          </button>
                          <button
                            type="button"
                            onClick={(e) => startEditTitle(chat, e)}
                            className="p-1.5 rounded-lg bg-[#f4f1e8] dark:bg-[#162421] border border-emerald-900/10 dark:border-white/[0.08] text-[#526860] dark:text-[#9fb1ab] hover:text-[#0c7f57] dark:hover:text-[#2bd496] transition-colors"
                            title="تعديل العنوان"
                            aria-label={`تعديل عنوان ${chat.title}`}
                          >
                            <Edit2 size={13} />
                          </button>
                          <button
                            type="button"
                            onClick={(e) => deleteChat(chat.id, e)}
                            className="p-1.5 rounded-lg bg-rose-500/10 border border-rose-500/20 text-rose-600 dark:text-rose-400 hover:bg-rose-500/20 transition-colors"
                            title="حذف المحادثة"
                            aria-label={`حذف ${chat.title}`}
                          >
                            <Trash2 size={13} />
                          </button>
                        </div>
                      )}
                    </div>
                  ));
                })()}
              </div>
            </motion.div>
          )}
        </AnimatePresence>

        {/* Settings Modal inside Midad Al-Rahman */}
        <AnimatePresence>
          {showSettings && (
            <div
              className="absolute inset-0 bg-black/55 backdrop-blur-sm z-50 flex items-center justify-center p-3 sm:p-5"
              onClick={() => setShowSettings(false)}
            >
              <motion.div
                initial={{ opacity: 0, scale: 0.95, y: 12 }}
                animate={{ opacity: 1, scale: 1, y: 0 }}
                exit={{ opacity: 0, scale: 0.95, y: 12 }}
                onClick={(e) => e.stopPropagation()}
                role="dialog"
                aria-modal="true"
                aria-label="إعدادات مداد الرحمن"
                className="bg-[#fbfaf6] dark:bg-[#0d1715] border border-emerald-900/15 dark:border-white/[0.1] rounded-3xl max-w-xl w-full max-h-[88vh] shadow-2xl flex flex-col overflow-hidden"
                dir="rtl"
              >
                <div className="px-5 py-4 border-b border-emerald-900/10 dark:border-white/[0.08] flex items-center justify-between shrink-0 bg-[#f4f1e8]/70 dark:bg-[#101a18]">
                  <div className="flex items-center gap-2.5">
                    <div className="w-8 h-8 rounded-xl bg-[#c9a45c]/18 dark:bg-[#e6c687]/15 text-[#8a6523] dark:text-[#e6c687] flex items-center justify-center">
                      <Sliders size={16} />
                    </div>
                    <div>
                      <h3 className="text-sm font-bold text-[#111c19] dark:text-[#f3efe6] font-kufi">إعدادات منصة مداد الرحمن</h3>
                      <p className="text-[11px] text-[#526860] dark:text-[#8ea09b]">تخصيص المزود والنموذج والتدبر العميق</p>
                    </div>
                  </div>
                  <button
                    type="button"
                    onClick={() => setShowSettings(false)}
                    aria-label="إغلاق إعدادات مداد الرحمن"
                    className="p-2 rounded-xl hover:bg-emerald-900/10 dark:hover:bg-white/[0.08] text-[#526860] dark:text-[#9fb1ab]"
                  >
                    <X size={17} />
                  </button>
                </div>

                <div className="flex-1 overflow-y-auto p-5 space-y-5 custom-scrollbar">
                  {/* Provider & Model */}
                  <div className="space-y-3 p-4 rounded-2xl bg-[#f4f1e8]/70 dark:bg-[#101a18] border border-emerald-900/10 dark:border-white/[0.07]">
                    <div className="flex items-center justify-between">
                      <label htmlFor="midad-provider-select" className="text-xs font-bold text-[#111c19] dark:text-[#f3efe6] flex items-center gap-1.5">
                        <Cpu size={14} className="text-[#0d8a60] dark:text-[#2bd496]" />
                        <span>مزود الذكاء الاصطناعي</span>
                      </label>
                      <button
                        type="button"
                        disabled={isRefreshingModels}
                        onClick={async () => {
                          setIsRefreshingModels(true);
                          try {
                            await fetchAndUpdateModels(selectedProvider, undefined, true);
                            setModelsVersion(v => v + 1);
                          } catch (err) {
                            console.warn('Refresh models failed:', err);
                          } finally {
                            setIsRefreshingModels(false);
                          }
                        }}
                        className="px-2.5 py-1 rounded-lg bg-[#0d8a60]/12 dark:bg-[#2bd496]/14 text-[#0c7f57] dark:text-[#2bd496] text-[11px] font-bold flex items-center gap-1 hover:bg-[#0d8a60]/20 disabled:opacity-50"
                      >
                        <RefreshCw size={12} className={isRefreshingModels ? 'animate-spin' : ''} />
                        <span>تحديث النماذج</span>
                      </button>
                    </div>

                    <select
                      id="midad-provider-select"
                      value={selectedProvider}
                      onChange={(e) => {
                        const nextProv = e.target.value as AIProviderKey;
                        const nextMod = providerModels[nextProv] || getSavedProviderModel(nextProv, 'midad');
                        setSelectedProvider(nextProv);
                        setSelectedModel(`${nextProv}|${nextMod}`);
                        saveProviderModel(nextProv, nextMod, 'midad');
                      }}
                      className="w-full px-3 py-2.5 rounded-xl bg-white dark:bg-[#08100f] border border-emerald-900/15 dark:border-white/[0.1] text-xs font-bold text-[#111c19] dark:text-[#f3efe6] focus:outline-none focus:border-[#0d8a60]"
                    >
                      {(Object.keys(AI_PROVIDERS) as AIProviderKey[])
                        .filter((k) => k !== 'pollinations')
                        .map((provKey) => (
                          <option key={provKey} value={provKey}>
                            {AI_PROVIDERS[provKey].name}
                          </option>
                        ))}
                    </select>

                    <div className="space-y-1.5">
                      <label htmlFor="midad-model-select" className="text-xs font-bold text-[#526860] dark:text-[#9fb1ab] block">
                        النموذج المختار ({modelsVersion >= 0 ? getDynamicModelsList(selectedProvider).length : 0} متاح)
                      </label>
                      {(() => {
                        const currentProvModel = selectedModel.split('|')[1] || providerModels[selectedProvider] || getSavedProviderModel(selectedProvider, 'midad');
                        const modelList = Array.from(new Set([currentProvModel, ...getDynamicModelsList(selectedProvider)].filter(Boolean)));
                        return (
                          <select
                            id="midad-model-select"
                            value={currentProvModel}
                            onChange={(e) => {
                              const nextMod = e.target.value;
                              setProviderModels((prev) => ({ ...prev, [selectedProvider]: nextMod }));
                              setSelectedModel(`${selectedProvider}|${nextMod}`);
                              saveProviderModel(selectedProvider, nextMod, 'midad');
                            }}
                            dir="ltr"
                            className="w-full px-3 py-2.5 rounded-xl bg-white dark:bg-[#08100f] border border-emerald-900/15 dark:border-white/[0.1] text-xs font-mono text-[#111c19] dark:text-[#f3efe6] focus:outline-none focus:border-[#0d8a60]"
                          >
                            {modelList.map((mId) => (
                              <option key={mId} value={mId}>
                                {mId}
                              </option>
                            ))}
                          </select>
                        );
                      })()}
                    </div>
                  </div>

                  {/* Companion LLM for Medical & Genomic Models */}
                  <MedicalCompanionCard
                    medicalModel={
                      isMedicalOrGenomicProvider(selectedProvider)
                        ? (selectedModel.split('|')[1] || providerModels[selectedProvider] || 'alphafold-db')
                        : (getSavedProviderModel('deepmind_med', 'midad') || 'alphafold-db')
                    }
                    onChange={(prov, mod) => setMedicalCompanion({ provider: prov, model: mod })}
                  />

                  {/* Reasoning & Web Search Toggles */}
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                    <button
                      type="button"
                      onClick={() => setEnableDeepThinking((prev) => !prev)}
                      className={`p-3.5 rounded-2xl border text-right transition-all flex items-center justify-between gap-2 ${
                        enableDeepThinking
                          ? 'bg-[#c9a45c]/14 dark:bg-[#e6c687]/12 border-[#b68a38]/40 dark:border-[#e6c687]/40 text-[#8a6523] dark:text-[#e6c687]'
                          : 'bg-[#f4f1e8]/60 dark:bg-[#101a18] border-emerald-900/10 dark:border-white/[0.08] text-[#526860] dark:text-[#9fb1ab]'
                      }`}
                    >
                      <div className="flex items-center gap-2">
                        <Brain size={16} />
                        <div>
                          <div className="text-xs font-bold">التدبر العميق</div>
                          <div className="text-[10px] opacity-80">إظهار خطوات التفكير</div>
                        </div>
                      </div>
                      <span className="text-[11px] font-bold">{enableDeepThinking ? 'مفعّل' : 'متوقف'}</span>
                    </button>

                    <button
                      type="button"
                      onClick={() => setEnableWebSearch((prev) => !prev)}
                      className={`p-3.5 rounded-2xl border text-right transition-all flex items-center justify-between gap-2 ${
                        enableWebSearch
                          ? 'bg-[#0d8a60]/12 dark:bg-[#2bd496]/14 border-[#0d8a60]/35 dark:border-[#2bd496]/35 text-[#0c7f57] dark:text-[#2bd496]'
                          : 'bg-[#f4f1e8]/60 dark:bg-[#101a18] border-emerald-900/10 dark:border-white/[0.08] text-[#526860] dark:text-[#9fb1ab]'
                      }`}
                    >
                      <div className="flex items-center gap-2">
                        <Search size={16} />
                        <div>
                          <div className="text-xs font-bold">البحث القرآني والويب</div>
                          <div className="text-[10px] opacity-80">توثيق المصادر الحية</div>
                        </div>
                      </div>
                      <span className="text-[11px] font-bold">{enableWebSearch ? 'مفعّل' : 'متوقف'}</span>
                    </button>
                  </div>

                  {/* Temperature & Tokens */}
                  <div className="p-4 rounded-2xl bg-[#f4f1e8]/70 dark:bg-[#101a18] border border-emerald-900/10 dark:border-white/[0.07] space-y-4">
                    <div>
                      <div className="flex items-center justify-between text-xs font-bold mb-1.5">
                        <span className="text-[#111c19] dark:text-[#f3efe6]">درجة الإبداع والبيان (Temperature)</span>
                        <span className="font-mono text-[#0c7f57] dark:text-[#2bd496]">{temperature.toFixed(1)}</span>
                      </div>
                      <input
                        type="range"
                        min={0}
                        max={1.5}
                        step={0.1}
                        value={temperature}
                        onChange={(e) => setTemperature(Number(e.target.value))}
                        className="w-full accent-[#0d8a60] dark:accent-[#2bd496]"
                      />
                    </div>

                    <div className="flex items-center justify-between gap-3 pt-2 border-t border-emerald-900/10 dark:border-white/[0.06]">
                      <div>
                        <div className="text-xs font-bold text-[#111c19] dark:text-[#f3efe6]">سياق ومخرجات غير مقيدة</div>
                        <div className="text-[10px] text-[#526860] dark:text-[#8ea09b]">السماح بإجابات مطولة وشاملة</div>
                      </div>
                      <button
                        type="button"
                        onClick={() => setUnlimitedTokens((prev) => !prev)}
                        className={`px-3 py-1.5 rounded-xl text-xs font-bold border transition-colors ${
                          unlimitedTokens
                            ? 'bg-[#0d8a60] text-white border-[#0d8a60] dark:bg-[#2bd496] dark:text-[#052016] dark:border-[#2bd496]'
                            : 'bg-white dark:bg-[#08100f] text-[#526860] dark:text-[#9fb1ab] border-emerald-900/15 dark:border-white/[0.1]'
                        }`}
                      >
                        {unlimitedTokens ? 'مفعّل' : 'مقيد'}
                      </button>
                    </div>

                    {!unlimitedTokens && (
                      <div>
                        <label htmlFor="midad-max-tokens" className="text-xs font-bold text-[#526860] dark:text-[#9fb1ab] block mb-1">
                          الحد الأقصى للرموز (Max Tokens)
                        </label>
                        <input
                          id="midad-max-tokens"
                          type="number"
                          min={512}
                          max={65536}
                          step={512}
                          value={maxTokens}
                          onChange={(e) => setMaxTokens(Math.max(512, Number(e.target.value) || 4096))}
                          className="w-full px-3 py-2 rounded-xl bg-white dark:bg-[#08100f] border border-emerald-900/15 dark:border-white/[0.1] text-xs font-mono text-[#111c19] dark:text-[#f3efe6]"
                        />
                      </div>
                    )}
                  </div>

                  {/* Custom Instructions */}
                  <div className="space-y-2">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <label htmlFor="midad-custom-instructions" className="text-xs font-bold text-[#111c19] dark:text-[#f3efe6] flex items-center gap-1.5">
                        <span>تعليمات مخصصة لمداد الرحمن</span>
                        <span className="text-[10px] font-normal text-[#0c7f57] dark:text-[#2bd496]">(غير محدودة)</span>
                      </label>
                      <div className="flex items-center gap-1.5">
                        {customInstructions.trim() && (
                          <button
                            type="button"
                            onClick={() => {
                              setCustomInstructions('');
                              setCustomInstructionsStatus(null);
                            }}
                            className="px-2.5 py-1 rounded-lg bg-rose-500/10 hover:bg-rose-500/20 text-rose-600 dark:text-rose-400 text-[11px] font-bold transition-colors"
                          >
                            مسح
                          </button>
                        )}
                        <button
                          type="button"
                          disabled={isGeneratingInstructions}
                          onClick={handleGenerateCustomInstructions}
                          className="px-3 py-1.5 rounded-xl bg-gradient-to-l from-[#0d8a60] to-[#0a6d4c] dark:from-[#19b378] dark:to-[#0d8a60] text-white dark:text-[#052016] text-[11px] font-bold flex items-center gap-1.5 shadow-xs hover:opacity-95 disabled:opacity-60 transition-all"
                          title="مسح الويب باستخدام flash-lite وتوليد تعليمات مخصصة دقيقة وحاسمة وفق سياقك الفعلي وأحداث العالم اليوم"
                        >
                          {isGeneratingInstructions ? (
                            <>
                              <Loader2 size={12} className="animate-spin" />
                              <span>جاري مسح الويب والابتكار...</span>
                            </>
                          ) : (
                            <>
                              <Sparkles size={12} />
                              <Globe size={12} />
                              <span>توليد ذكي من الويب والسياق</span>
                            </>
                          )}
                        </button>
                      </div>
                    </div>

                    {customInstructionsStatus && (
                      <div
                        className={`px-3 py-2 rounded-xl text-[11px] font-medium border ${
                          customInstructionsStatus.type === 'success'
                            ? 'bg-[#0d8a60]/10 dark:bg-[#2bd496]/12 border-[#0d8a60]/30 dark:border-[#2bd496]/30 text-[#0c7f57] dark:text-[#34f5a8]'
                            : 'bg-rose-500/10 border-rose-500/25 text-rose-600 dark:text-rose-400'
                        }`}
                      >
                        {customInstructionsStatus.text}
                      </div>
                    )}

                    <textarea
                      id="midad-custom-instructions"
                      rows={6}
                      value={customInstructions}
                      onChange={(e) => setCustomInstructions(e.target.value)}
                      placeholder="اكتب تعليماتك المفصلة بلا حد، أو اضغط «توليد ذكي من الويب والسياق» ليمسح flash-lite أخبار العالم وسياقك الآن ويبتكر تعليمات حاسمة وواضحة..."
                      className="w-full px-3.5 py-2.5 rounded-2xl bg-white dark:bg-[#08100f] border border-emerald-900/15 dark:border-white/[0.1] text-xs leading-relaxed text-[#111c19] dark:text-[#f3efe6] focus:outline-none focus:border-[#0d8a60] resize-y"
                    />
                  </div>

                  {/* Quick Maintenance Actions */}
                  <div className="flex flex-wrap items-center gap-2 pt-2 border-t border-emerald-900/10 dark:border-white/[0.08]">
                    <button
                      type="button"
                      onClick={() => { setShowSettings(false); setShowHelp(true); }}
                      className="px-3 py-2 rounded-xl bg-[#f4f1e8] dark:bg-[#101a18] border border-emerald-900/12 dark:border-white/[0.08] text-xs font-bold text-[#8a6523] dark:text-[#e6c687] flex items-center gap-1.5"
                    >
                      <HelpCircle size={14} /> دليل الاستخدام
                    </button>
                    <button
                      type="button"
                      onClick={() => { setShowSettings(false); setShowClearAllConfirm(true); }}
                      className="px-3 py-2 rounded-xl bg-rose-500/10 border border-rose-500/20 text-xs font-bold text-rose-600 dark:text-rose-400 flex items-center gap-1.5"
                    >
                      <Trash2 size={14} /> مسح جميع السجلات
                    </button>
                    <button
                      type="button"
                      onClick={() => { setShowSettings(false); setShowFactoryResetConfirm(true); }}
                      className="px-3 py-2 rounded-xl bg-rose-500/10 border border-rose-500/20 text-xs font-bold text-rose-700 dark:text-rose-300 flex items-center gap-1.5"
                    >
                      <RefreshCw size={14} /> إعادة ضبط الإعدادات
                    </button>
                  </div>
                </div>

                <div className="px-5 py-3.5 border-t border-emerald-900/10 dark:border-white/[0.08] bg-[#f4f1e8]/70 dark:bg-[#101a18] flex justify-end shrink-0">
                  <button
                    type="button"
                    onClick={() => setShowSettings(false)}
                    className="px-5 py-2 rounded-xl bg-[#0d8a60] hover:bg-[#0a6d4c] text-white dark:bg-[#2bd496] dark:text-[#052016] text-xs font-bold transition-colors"
                  >
                    حفظ وإغلاق
                  </button>
                </div>
              </motion.div>
            </div>
          )}
        </AnimatePresence>

        {/* Quick Help Modal */}
        {showHelp && (
          <div className="absolute inset-0 bg-black/50 backdrop-blur-sm z-50 flex items-center justify-center p-4" onClick={() => setShowHelp(false)}>
            <motion.div
              initial={{ opacity: 0, scale: 0.94 }}
              animate={{ opacity: 1, scale: 1 }}
              onClick={(e) => e.stopPropagation()}
              className="bg-[#fbfaf6] dark:bg-[#101a18] border border-emerald-900/20 dark:border-white/[0.1] rounded-3xl p-6 max-w-md w-full shadow-2xl space-y-4"
              dir="rtl"
            >
              <div className="flex items-center justify-between">
                <h4 className="font-bold text-sm text-[#111c19] dark:text-[#f3efe6] flex items-center gap-2">
                  <HelpCircle size={17} className="text-[#8a6523] dark:text-[#e6c687]" />
                  <span>دليل منصة مداد الرحمن</span>
                </h4>
                <button type="button" onClick={() => setShowHelp(false)} className="p-1.5 rounded-lg hover:bg-emerald-900/10 text-[#526860]">
                  <X size={16} />
                </button>
              </div>
              <ul className="space-y-2 text-xs text-[#526860] dark:text-[#9fb1ab] leading-relaxed">
                <li>• <strong className="text-[#111c19] dark:text-[#f3efe6]">التدبر العميق:</strong> يعرض خطوات الاستدلال والتحليل قبل الصياغة النهائية.</li>
                <li>• <strong className="text-[#111c19] dark:text-[#f3efe6]">البحث القرآني والويب:</strong> يوثّق الإجابات بمصادر وروابط حية.</li>
                <li>• <strong className="text-[#111c19] dark:text-[#f3efe6]">السجل والمفضلة:</strong> يحفظ محادثاتك تلقائياً مع إمكانية التثبيت وتعديل العناوين.</li>
                <li>• <strong className="text-[#111c19] dark:text-[#f3efe6]">القراءة الصوتية:</strong> استمع للردود متتابعة مع التبديل الصوتي الذكي.</li>
              </ul>
            </motion.div>
          </div>
        )}

        {/* Clear Confirmation Modal */}
        {showClearConfirm && (
          <div className="absolute inset-0 bg-black/50 backdrop-blur-sm z-50 flex items-center justify-center p-4">
            <motion.div 
              initial={{ opacity: 0, scale: 0.9 }}
              animate={{ opacity: 1, scale: 1 }}
              className="bg-[#fbfaf6] dark:bg-[#101a18] border border-emerald-900/20 dark:border-white/[0.1] rounded-3xl p-6 max-w-sm w-full shadow-2xl text-center space-y-4"
            >
              <div className="w-12 h-12 rounded-2xl bg-rose-500/15 text-rose-600 flex items-center justify-center mx-auto">
                <Trash2 size={24} />
              </div>
              <div>
                <h4 className="font-bold text-base text-[#111c19] dark:text-[#f3efe6]">تفريغ المحادثة الحالية؟</h4>
                <p className="text-xs text-[#526860] dark:text-[#8ea09b] mt-1">سيتم مسح رسائل هذه المحادثة والعودة للترحيب الأول.</p>
              </div>
              <div className="flex items-center gap-2 pt-2">
                <button 
                  type="button"
                  onClick={() => setShowClearConfirm(false)}
                  className="flex-1 py-2.5 rounded-xl bg-[#f4f1e8] dark:bg-[#101a18] text-[#111c19] dark:text-[#f3efe6] font-bold text-xs hover:bg-emerald-900/10 transition-colors"
                >
                  إلغاء
                </button>
                <button 
                  type="button"
                  onClick={() => {
                    setMessages([{
                      role: 'assistant',
                      content: DEFAULT_MIDAD_WELCOME
                    }]);
                    localStorage.removeItem('midad_alrahman_history');
                    setShowClearConfirm(false);
                  }}
                  className="flex-1 py-2.5 rounded-xl bg-rose-600 text-white font-bold text-xs hover:bg-rose-700 transition-colors shadow-md shadow-rose-600/20"
                >
                  نعم، امسح
                </button>
              </div>
            </motion.div>
          </div>
        )}

        {/* Clear All Chats Confirmation Modal */}
        {showClearAllConfirm && (
          <div className="absolute inset-0 bg-black/50 backdrop-blur-sm z-50 flex items-center justify-center p-4">
            <motion.div
              initial={{ opacity: 0, scale: 0.9 }}
              animate={{ opacity: 1, scale: 1 }}
              className="bg-[#fbfaf6] dark:bg-[#101a18] border border-emerald-900/20 dark:border-white/[0.1] rounded-3xl p-6 max-w-sm w-full shadow-2xl text-center space-y-4"
            >
              <div className="w-12 h-12 rounded-2xl bg-rose-500/15 text-rose-600 flex items-center justify-center mx-auto">
                <Trash2 size={24} />
              </div>
              <div>
                <h4 className="font-bold text-base text-[#111c19] dark:text-[#f3efe6]">مسح جميع سجلات مداد الرحمن؟</h4>
                <p className="text-xs text-[#526860] dark:text-[#8ea09b] mt-1">سيتم حذف جميع المحادثات المحفوظة في السجل نهائياً.</p>
              </div>
              <div className="flex items-center gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setShowClearAllConfirm(false)}
                  className="flex-1 py-2.5 rounded-xl bg-[#f4f1e8] dark:bg-[#101a18] text-[#111c19] dark:text-[#f3efe6] font-bold text-xs"
                >
                  إلغاء
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setAllChats([]);
                    localStorage.removeItem('midad_all_chats');
                    startNewChat();
                    setShowClearAllConfirm(false);
                  }}
                  className="flex-1 py-2.5 rounded-xl bg-rose-600 text-white font-bold text-xs hover:bg-rose-700"
                >
                  مسح الكل
                </button>
              </div>
            </motion.div>
          </div>
        )}

        {/* Factory Reset Confirmation Modal */}
        {showFactoryResetConfirm && (
          <div className="absolute inset-0 bg-black/50 backdrop-blur-sm z-50 flex items-center justify-center p-4">
            <motion.div
              initial={{ opacity: 0, scale: 0.9 }}
              animate={{ opacity: 1, scale: 1 }}
              className="bg-[#fbfaf6] dark:bg-[#101a18] border border-emerald-900/20 dark:border-white/[0.1] rounded-3xl p-6 max-w-sm w-full shadow-2xl text-center space-y-4"
            >
              <div className="w-12 h-12 rounded-2xl bg-amber-500/15 text-amber-600 flex items-center justify-center mx-auto">
                <RefreshCw size={24} />
              </div>
              <div>
                <h4 className="font-bold text-base text-[#111c19] dark:text-[#f3efe6]">إعادة ضبط إعدادات مداد؟</h4>
                <p className="text-xs text-[#526860] dark:text-[#8ea09b] mt-1">سيتم استرجاع الإعدادات الافتراضية للمزود والنموذج والتفكير العميق.</p>
              </div>
              <div className="flex items-center gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setShowFactoryResetConfirm(false)}
                  className="flex-1 py-2.5 rounded-xl bg-[#f4f1e8] dark:bg-[#101a18] text-[#111c19] dark:text-[#f3efe6] font-bold text-xs"
                >
                  إلغاء
                </button>
                <button
                  type="button"
                  onClick={() => {
                    const defaultMod = AI_PROVIDERS.gemini.defaultModel;
                    setSelectedProvider('gemini');
                    setSelectedModel(`gemini|${defaultMod}`);
                    saveProviderModel('gemini', defaultMod, 'midad');
                    setMedicalCompanion(resetMedicalCompanion());
                    setTemperature(0.8);
                    setMaxTokens(32768);
                    setUnlimitedTokens(true);
                    setCustomInstructions('');
                    setEnableWebSearch(true);
                    setEnableDeepThinking(true);
                    setIsZenMode(false);
                    setShowFactoryResetConfirm(false);
                  }}
                  className="flex-1 py-2.5 rounded-xl bg-[#0d8a60] text-white dark:bg-[#2bd496] dark:text-[#052016] font-bold text-xs"
                >
                  إعادة الضبط
                </button>
              </div>
            </motion.div>
          </div>
        )}

        {/* Shared Space Modal */}
        {showSharedSpace && (
          <OpenCodeSharedSpacePanel
            onClose={() => setShowSharedSpace(false)}
            onMessageCountChange={setSharedMessagesCount}
          />
        )}

        {/* Alpha Genome / Medical Lab Modal */}
        {showAlphaGenomeModal && (
          <div className="fixed inset-0 z-50 flex items-center justify-center p-3 sm:p-6 bg-black/60 backdrop-blur-md">
            <motion.div 
              initial={{ opacity: 0, scale: 0.95 }}
              animate={{ opacity: 1, scale: 1 }}
              className="w-full max-w-4xl h-[90vh] bg-[#fbfaf6] dark:bg-[#0b1412] rounded-3xl shadow-2xl border border-emerald-900/15 dark:border-white/[0.1] flex flex-col overflow-hidden"
            >
              <div className="px-5 py-4 border-b border-emerald-900/10 dark:border-white/[0.08] flex items-center justify-between">
                <div className="flex items-center gap-2 font-bold text-sm">
                  <Dna size={18} className="text-[#0d8a60] dark:text-[#2bd496]" />
                  <span>مختبر العلوم الحيوية والطبية (DeepMind & AlphaGenome)</span>
                </div>
                <button 
                  type="button"
                  onClick={() => setShowAlphaGenomeModal(false)}
                  className="p-1.5 rounded-lg hover:bg-emerald-900/10 text-[#526860]"
                >
                  <X size={18} />
                </button>
              </div>
              <div className="flex-1 overflow-y-auto p-4">
                <AlphaGenomePanel />
              </div>
            </motion.div>
          </div>
        )}
      </motion.div>
    </div>
  );
});
