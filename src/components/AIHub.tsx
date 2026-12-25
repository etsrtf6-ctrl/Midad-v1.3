import React, { useState, useEffect, useRef, useImperativeHandle, useMemo, useCallback, lazy, Suspense } from 'react';
import { motion, AnimatePresence } from 'motion/react';
import { useModalBehavior } from '../hooks/useModalBehavior';
import { Send, Trash2, History, Sparkles, X, ChevronLeft, ChevronDown, MessageSquare, Book, Lightbulb, ShieldAlert, RotateCcw, Copy, Volume2, Trash, StopCircle, RefreshCw, Share2, AudioLines, Image as ImageIcon, Palette, Cpu, ArrowDown, Heart, Users, Zap, Leaf, Mic, Brain, BookOpen, Download, Square as SquareIcon, Loader2, Terminal, Settings2, MoreVertical, Globe, ExternalLink, Dna, Bookmark, Layers, Play, Maximize2, Minimize2, Check } from 'lucide-react';
import ReactMarkdown from 'react-markdown';
import remarkGfm from 'remark-gfm';
import {
  callAIWithFailover,
  AIProviderKey,
  AI_PROVIDERS,
  AIMessage,
  WebSource,
  synthesizeMessageSpeech,
  getVoiceDescription,
  callAIStream,
  getDynamicModelsList,
  fetchAllProvidersModels,
  fetchAndUpdateModels,
  getSavedProviderModel,
  saveProviderModel,
  OpenCodeStreamPart,
  OpenCodeBackgroundTaskItem,
  getOpenCodeServerStatus,
  OpenCodeServerStatus,
  listOpenCodeTasks,
  startOpenCodeBackgroundTask,
  cancelOpenCodeTask,
  getSharedSpace,
  isGlobalAutoFallbackDisabled,
  getPreferredCompanionProviderAndModel,
} from '../services/aiService';
import {
  MEDICAL_COMPANION_UPDATED_EVENT,
  isMedicalOrGenomicProvider,
} from '../lib/medicalCompanion';
import { getAudioFromCache, saveAudioToCache } from '../lib/audioCache';
import {
  SequentialTtsEngine,
  SequentialTtsState,
  ReadableChatMessage,
  buildTtsCacheKey,
  AudioPlaybackHandle,
} from '../lib/ttsQueue';
import { ReadAloud } from './ReadAloud';
import { RichMediaPreview } from './RichMediaPreview';
import { MedicalCompanionCard } from './MedicalCompanionCard';
const ImageGenerator = lazy(() => import('./ImageGenerator').then(m => ({ default: m.ImageGenerator })));
const AlphaGenomePanel = lazy(() => import('./AlphaGenomePanel').then(m => ({ default: m.AlphaGenomePanel })));
const OpenCodeAuthCard = lazy(() => import('./OpenCodeAuthCard').then(m => ({ default: m.OpenCodeAuthCard })));
const OpenCodeConsolePanel = lazy(() => import('./OpenCodeConsolePanel').then(m => ({ default: m.OpenCodeConsolePanel })));
const OpenCodePermissionsBanner = lazy(() => import('./OpenCodePermissionsBanner').then(m => ({ default: m.OpenCodePermissionsBanner })));
const OpenCodeSharedSpacePanel = lazy(() => import('./OpenCodeSharedSpacePanel').then(m => ({ default: m.OpenCodeSharedSpacePanel })));
const PuterOpenRouterCard = lazy(() => import('./PuterOpenRouterCard').then(m => ({ default: m.PuterOpenRouterCard })));
import {
  ChatAttachmentStrip,
  ChatFileUploadButton,
  MessageAttachmentChips,
  UploadingFileProgress,
  buildDefaultAttachmentPrompt,
  useChatFileUploads,
} from './ChatFileAttachments';
import type { ChatFileAttachment } from '../services/aiService';
import { safeLocalStorageSet, getSurahDisplayName, canNativeShare, safeShare } from '../lib/utils';
import { buildExpandPrompt, buildNoorSystemInstruction } from '../lib/assistantPersonas';
import { FollowUpSuggestionsBar, useSmartFollowUps } from './FollowUpSuggestionsBar';
import { NoorAtomEmblem } from './NoorAIHubView';

interface Message {
  id: string;
  role: 'user' | 'assistant';
  content: string;
  timestamp: number;
  type?: 'chat' | 'event';
  eventIconName?: 'book' | 'history' | 'sparkles';
  model?: string;
  thinking?: string;
  sources?: WebSource[];
  searchQueries?: string[];
  parts?: OpenCodeStreamPart[];
  sessionUrl?: string;
  agent?: string;
  attachments?: ChatFileAttachment[];
}

interface AIHubProps {
  isOpen: boolean;
  onClose: () => void;
  currentContext?: {
    surah?: string;
    ayah?: number;
    text?: string;
    tafsir?: string;
    tafsirRequest?: string;
    timestamp?: number;
  };
  provider: AIProviderKey;
  isFullScreen?: boolean;
  onAction?: (action: string, data?: any) => void;
  selectedVoice: string;
  viewMode?: string;
  lastSearchedText?: string;
  selectedReciter?: string;
  selectedQiraat?: string;
  selectedTafsir?: string;
  selectedTranslation?: string;
  initialInput?: string;
  autoSendToken?: number;
}

// Global cache for AIHub audio URLs to persist across unmounts
const globalAudioUrls: Record<string, string> = {};

export interface ChatInputRef {
  append: (text: string) => void;
  clear: () => void;
  get: () => string;
  set: (text: string) => void;
}

const SUGGESTIONS = [
  { icon: <Book size={16} />, text: "اشرح لي معنى سورة الفاتحة بشكل مبسط وميسر", category: "قرآن وتفسير" },
  { icon: <History size={16} />, text: "ما هي أسباب نزول سورة الكهف وما العبرة منها؟", category: "أسباب النزول" },
  { icon: <Sparkles size={16} />, text: "كيف أربط آيات الصبر في القرآن بالسنة النبوية؟", category: "الربط بالسنة" },
  { icon: <Lightbulb size={16} />, text: "ابتكر لي خطة ذكية ومبتكرة لحفظ القرآن ومراجعته", category: "حلول ذكية" },
  { icon: <ShieldAlert size={16} />, text: "كيف أتعامل مع ضغوط الحياة المعاصرة من منظور إسلامي؟", category: "حياة المسلم" },
  { icon: <Heart size={16} />, text: "كيف أصل للخشوع التام في الصلاة وتصفية الذهن؟", category: "تطوير روحي" },
  { icon: <Users size={16} />, text: "ما هي أسس بناء أسرة مسلمة سعيدة ومستقرة؟", category: "علاقات اجتماعية" },
  { icon: <Zap size={16} />, text: "اقترح لي روتيناً يومياً يجمع بين الإنتاجية والعبادة", category: "إنتاجية وحياة" },
  { icon: <MessageSquare size={16} />, text: "كيف أرد على الشبهات المعاصرة حول الإسلام بحكمة؟", category: "فكر ودعوة" },
  { icon: <Leaf size={16} />, text: "استخرج لي إعجازاً علمياً أو لغوياً من القرآن الكريم", category: "إعجاز وتأمل" },
  { icon: <Book size={16} />, text: "ما هي آداب تلاوة القرآن الكريم؟", category: "أخلاق وسلوك" },
  { icon: <Users size={16} />, text: "كيف أربي أطفالي على حب الصلاة؟", category: "تربية" },
  { icon: <Heart size={16} />, text: "أريد نصائح للتخلص من التوتر والقلق بذكر الله", category: "صحة ونفس" },
  { icon: <History size={16} />, text: "ما هي قصة أصحاب الفيل؟", category: "تاريخ" },
  { icon: <Sparkles size={16} />, text: "كيف كان النبي صلى الله عليه وسلم يقضي يومه؟", category: "سيرة نبوية" },
  { icon: <Zap size={16} />, text: "ما هي أهمية الصدقة في دفع البلاء؟", category: "تطوير روحي" },
  { icon: <Lightbulb size={16} />, text: "كيف أتعامل مع الفشل وأبدأ من جديد بالتوكل على الله؟", category: "تحفيز" },
  { icon: <MessageSquare size={16} />, text: "ما هي شروط قبول الدعاء؟", category: "تطوير روحي" },
  { icon: <History size={16} />, text: "حدثني عن فضل صلاة الفجر في جماعة", category: "تطوير روحي" },
  { icon: <Leaf size={16} />, text: "كيف أحافظ على نظافة البيئة من منظور إسلامي؟", category: "بيئة" },
  { icon: <Book size={16} />, text: "اربط هذه الآية بالسنة النبوية الشريفة", category: "قرآن وسنة" },
  { icon: <Lightbulb size={16} />, text: "ما هي الدروس التربوية المستفادة من هذه الآية؟", category: "تربية" },
  { icon: <Zap size={16} />, text: "كيف أطبق هذه الآية في حياتي اليومية؟", category: "تطبيق عملي" },
  { icon: <Sparkles size={16} />, text: "ما هي اللطائف البلاغية في هذا الموضع؟", category: "بلاغة" },
  { icon: <History size={16} />, text: "هل هناك أحاديث قدسية تتعلق بهذا المعنى؟", category: "حديث" },
  { icon: <ShieldAlert size={16} />, text: "خطة عمل مقترحة للعمل بمقتضى هذه الآية", category: "تطبيق عملي" },
  { icon: <Brain size={16} />, text: "حلل لي هذه الآية من منظور علم النفس الحديث", category: "تحليل ذكي" },
  { icon: <Users size={16} />, text: "كيف يمكن توظيف هذه الآية في حل النزاعات الأسرية؟", category: "علاقات" },
  { icon: <Cpu size={16} />, text: "ما هي الإعجازات العلمية المكتشفة في هذه السورة؟", category: "إعجاز" },
  { icon: <History size={16} />, text: "أريد ملخصاً لأهم الدروس المستفادة من سيرة الصحابة في هذه الآية", category: "تاريخ" },
  { icon: <Heart size={16} />, text: "كيف تعزز هذه الآية الصحة النفسية والمرونة؟", category: "صحة ونفس" },
  { icon: <Zap size={16} />, text: "استخرج لي 5 فوائد عملية من هذه السورة", category: "تطبيق عملي" },
];

const ChatInput = React.memo(React.forwardRef<ChatInputRef, { 
  onSendMessage: (text: string) => void, 
  isLoading: boolean,
  focusMode?: boolean,
  enableWebSearch: boolean,
  onToggleWebSearch: () => void,
  enableDeepThinking: boolean,
  onToggleDeepThinking: () => void,
  attachments: ChatFileAttachment[],
  uploading: UploadingFileProgress[],
  isUploadingFiles: boolean,
  defaultFileMode: 'read' | 'edit',
  onChangeDefaultFileMode: (mode: 'read' | 'edit') => void,
  onFilesSelected: (files: FileList | File[] | null) => void,
  onToggleAttachmentMode: (id: string) => void,
  onRemoveAttachment: (id: string) => void,
  uploadError?: string | null,
  onClearUploadError?: () => void,
}>(({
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
}, ref) => {
  const textareaRef = useRef<HTMLTextAreaElement>(null);
  const [localInput, setLocalInput] = useState('');
  const [isListening, setIsListening] = useState(false);
  const [isDragOver, setIsDragOver] = useState(false);
  const recognitionRef = useRef<any>(null);

  useEffect(() => {
    if (typeof window !== 'undefined' && ('SpeechRecognition' in window || 'webkitSpeechRecognition' in window)) {
      const SpeechRecognition = (window as any).SpeechRecognition || (window as any).webkitSpeechRecognition;
      recognitionRef.current = new SpeechRecognition();
      recognitionRef.current.continuous = false;
      recognitionRef.current.interimResults = false;
      recognitionRef.current.lang = 'ar-SA';

      recognitionRef.current.onresult = (event: any) => {
        const transcript = event.results[0][0].transcript;
        setLocalInput(prev => prev + (prev ? ' ' : '') + transcript);
        setIsListening(false);
      };

      recognitionRef.current.onerror = () => {
        setIsListening(false);
      };

      recognitionRef.current.onend = () => {
        setIsListening(false);
      };
    }
  }, []);

  const toggleListening = () => {
    if (!recognitionRef.current) return;
    if (isListening) {
      recognitionRef.current.stop();
    } else {
      try {
        recognitionRef.current.start();
        setIsListening(true);
      } catch {
        setIsListening(false);
      }
    }
  };

  useImperativeHandle(ref, () => ({
    append: (text: string) => {
      setLocalInput(prev => prev + (prev ? ' ' : '') + text);
    },
    clear: () => {
      setLocalInput('');
      if (textareaRef.current) {
        textareaRef.current.style.height = '34px';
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
        textareaRef.current.style.height = '34px';
      }
    }
  };

  if (focusMode) {
    return (
      <div className="relative flex items-center gap-1.5 bg-white/95 dark:bg-[#101a18]/95 backdrop-blur-xl rounded-full px-2 py-1 border border-emerald-900/15 dark:border-white/[0.1] shadow-sm focus-within:border-[#0d9968]/60 dark:focus-within:border-[#2bd496]/55">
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
          placeholder="اكتب رسالتك هنا..."
          className="flex-1 bg-transparent border-none px-2.5 py-1 min-h-[30px] max-h-[76px] text-xs sm:text-sm focus:ring-0 outline-none resize-none text-[#11221d] dark:text-[#f3efe6] leading-snug placeholder:text-[#526860]/70 dark:placeholder:text-[#8ea09b] font-medium"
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
              ? 'noor-mic-glow text-white dark:text-[#052016]'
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
          ? 'border-[#0d9968] dark:border-[#2bd496] ring-2 ring-[#0d9968]/25 dark:ring-[#2bd496]/30'
          : 'border-emerald-900/15 dark:border-white/[0.1] focus-within:shadow-md focus-within:border-[#0d9968]/60 dark:focus-within:border-[#2bd496]/55'
      }`}>
        {localInput.startsWith('/') && (
          <motion.div 
            initial={{ opacity: 0, y: 8, scale: 0.95 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            className="absolute -top-8 right-3 bg-[#0d8a60] dark:bg-[#2bd496] text-white dark:text-[#052016] px-2.5 py-1 rounded-lg text-[11px] font-bold flex items-center gap-1.5 shadow-md"
          >
            <Terminal size={12} />
            وضع الأوامر نشط
          </motion.div>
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
          placeholder={attachments.length > 0 ? 'اكتب تعليماتك حول الملفات المرفقة...' : 'تحدث مع مساعد "نور"... (أو / للأوامر، أو أرفق ملفاً)'}
          className="w-full bg-transparent border-none px-3.5 py-2 min-h-[38px] max-h-[110px] text-sm focus:ring-0 outline-none resize-none text-[#11221d] dark:text-[#f3efe6] leading-snug placeholder:text-[#526860]/75 dark:placeholder:text-[#8ea09b] font-medium"
          rows={1}
          dir="rtl"
          lang="ar"
        />
        
        {/* Compact Toolkit Area inside the input */}
        <div className="flex items-center justify-between gap-1 px-2 pb-1.5 pt-1 border-t border-emerald-900/10 dark:border-white/[0.06]">
          <div className="flex items-center gap-1 flex-wrap">
            <ChatFileUploadButton
              onFilesSelected={onFilesSelected}
              disabled={isLoading}
              isUploading={isUploadingFiles}
              label="ملفات"
            />
            <button
              type="button"
              onClick={onToggleDeepThinking}
              className={`h-7 px-2 rounded-lg text-[11px] font-bold whitespace-nowrap transition-all flex items-center gap-1 border ${
                enableDeepThinking
                  ? 'bg-[#b68a38] text-white border-[#a1782c] dark:bg-[#e6c687]/20 dark:text-[#f0d69c] dark:border-[#e6c687]/40 shadow-xs'
                  : 'bg-[#f4f1e8] dark:bg-white/[0.05] text-[#526860] dark:text-[#9fb1ab] border-emerald-900/10 dark:border-white/[0.08] hover:text-[#8a6523] dark:hover:text-[#e6c687]'
              }`}
              title="تفعيل أو تعطيل التفكير العميق"
            >
              <Lightbulb size={12} />
              <span className="hidden sm:inline">تفكير</span>
            </button>
            <button
              type="button"
              onClick={onToggleWebSearch}
              className={`h-7 px-2 rounded-lg text-[11px] font-bold whitespace-nowrap transition-all flex items-center gap-1 border ${
                enableWebSearch
                  ? 'bg-[#0d8a60] text-white border-[#0b7853] dark:bg-[#2bd496]/20 dark:text-[#34f5a8] dark:border-[#2bd496]/40 shadow-xs'
                  : 'bg-[#f4f1e8] dark:bg-white/[0.05] text-[#526860] dark:text-[#9fb1ab] border-emerald-900/10 dark:border-white/[0.08] hover:text-[#0c7f57] dark:hover:text-[#34f5a8]'
              }`}
              title="تفعيل أو تعطيل البحث في الويب"
            >
              <Globe size={12} />
              <span className="hidden sm:inline">ويب</span>
            </button>
          </div>
          
          <div className="flex items-center gap-1.5">
            <button
              type="button"
              onClick={() => {
                if (!localInput.startsWith('/')) {
                  setLocalInput('/' + localInput);
                  textareaRef.current?.focus();
                }
              }}
              className={`w-7 h-7 rounded-lg transition-all flex items-center justify-center border ${
                localInput.startsWith('/')
                  ? 'bg-[#0d8a60] text-white border-[#0b7853] dark:bg-[#2bd496] dark:text-[#052016] dark:border-[#2bd496]'
                  : 'bg-[#f4f1e8] dark:bg-white/[0.05] text-[#0c7f57] dark:text-[#34f5a8] border-emerald-900/10 dark:border-white/[0.08] hover:bg-emerald-50 dark:hover:bg-[#2bd496]/15'
              }`}
              title="وضع الأوامر (/)"
            >
              <Terminal size={13} />
            </button>
            <button
              type="button"
              onClick={toggleListening}
              className={`w-7 h-7 rounded-lg transition-all flex items-center justify-center border ${
                isListening
                  ? 'bg-rose-500 text-white border-rose-500 animate-pulse'
                  : 'bg-[#f4f1e8] dark:bg-white/[0.05] text-[#0c7f57] dark:text-[#34f5a8] border-emerald-900/10 dark:border-white/[0.08] hover:bg-emerald-50 dark:hover:bg-[#2bd496]/15'
              }`}
              title={isListening ? "إيقاف الاستماع" : "تحدث الآن"}
            >
              {isListening ? <StopCircle size={13} /> : <Mic size={13} />}
            </button>
            <button
              type="button"
              onClick={handleSend}
              disabled={!canSend}
              className={`h-8 px-3 rounded-full text-[11px] font-bold whitespace-nowrap disabled:opacity-40 disabled:cursor-not-allowed transition-all active:scale-95 flex items-center justify-center gap-1 ${
                canSend
                  ? 'noor-mic-glow text-white dark:text-[#052016]'
                  : 'bg-emerald-900/15 text-emerald-950/50 dark:bg-white/10 dark:text-white/40'
              }`}
              aria-label="إرسال"
            >
              {isLoading ? <Loader2 size={13} className="animate-spin" /> : <Send size={13} className="rtl:-scale-x-100" />}
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}));

export const AIHub: React.FC<AIHubProps> = ({ 
  isOpen, onClose, currentContext, provider, isFullScreen = false, 
  onAction, selectedVoice, viewMode, lastSearchedText,
  selectedReciter, selectedQiraat, selectedTafsir, selectedTranslation,
  initialInput = '',
  autoSendToken = 0
}) => {
  useModalBehavior(isOpen && !isFullScreen, onClose);
  const [activeTab, setActiveTab] = useState<'chat' | 'opencode' | 'shared' | 'image' | 'alphagenome'>(() => {
    try {
      const pending = sessionStorage.getItem('pending_aihub_tab');
      if (pending === 'opencode' || pending === 'shared') {
        sessionStorage.removeItem('pending_aihub_tab');
        return pending;
      }
    } catch {
      // Ignore storage error
    }
    return 'chat';
  });
  const [openCodeLiveStatus, setOpenCodeLiveStatus] = useState<OpenCodeServerStatus | null>(null);
  const [sharedCount, setSharedCount] = useState(0);
  const [bgTasks, setBgTasks] = useState<OpenCodeBackgroundTaskItem[]>([]);
  const streamAbortRef = useRef<AbortController | null>(null);
  const streamDetachedRef = useRef(false);
  const activeTaskIdRef = useRef<string | null>(null);
  const pendingBgTaskMsgsRef = useRef<Record<string, string>>((() => {
    try {
      const raw = localStorage.getItem('aihub_pending_bg_tasks');
      return raw ? JSON.parse(raw) : {};
    } catch {
      return {};
    }
  })());
  const [isZenMode, setIsZenMode] = useState(false);
  const [messages, setMessages] = useState<Message[]>(() => {
    try {
      const saved = localStorage.getItem('ai_chat_history');
      return saved ? JSON.parse(saved) : [];
    } catch (e) {
      console.error("Failed to parse chat history:", e);
      return [];
    }
  });
  const chatInputRef = useRef<ChatInputRef>(null);
  const [isLoading, setIsLoading] = useState(false);

  const {
    suggestions: followUpSuggestions,
    isGenerating: isGeneratingFollowUps,
  } = useSmartFollowUps({
    assistant: 'noor',
    messages,
    isLoading,
    enabled: isOpen && !isZenMode && activeTab === 'chat',
    chatKey: 'noor-main',
    surah: currentContext?.surah,
    ayah: currentContext?.ayah,
    ayahText: currentContext?.text,
  });

  const lastAutoSendTokenRef = useRef(0);

  useEffect(() => {
    if (!isOpen) return;
    try {
      const pending = sessionStorage.getItem('pending_aihub_tab');
      if (pending === 'opencode' || pending === 'shared' || pending === 'chat' || pending === 'image' || pending === 'alphagenome') {
        sessionStorage.removeItem('pending_aihub_tab');
        setActiveTab(pending);
      }
    } catch {
      // Ignore storage error
    }
    if (initialInput) {
      setActiveTab('chat');
      if (autoSendToken > 0 && autoSendToken !== lastAutoSendTokenRef.current) {
        lastAutoSendTokenRef.current = autoSendToken;
        setTimeout(() => {
          handleSend(initialInput);
        }, 140);
      } else {
        setTimeout(() => {
          chatInputRef.current?.set(initialInput);
        }, 100);
      }
    }
  }, [isOpen, initialInput, autoSendToken]);
  const [showHistory, setShowHistory] = useState(false);
  const [showMenu, setShowMenu] = useState(false);
  const [localProvider, setLocalProvider] = useState<AIProviderKey>(() => {
    const saved = localStorage.getItem('ai_provider') as AIProviderKey;
    return (saved && saved !== 'pollinations' && AI_PROVIDERS[saved]) ? saved : 'gemini';
  });
  const [selectedModel, setSelectedModel] = useState<string>(() => {
    const savedProvider = (localStorage.getItem('ai_provider') as AIProviderKey) || 'gemini';
    const safeProvider = (savedProvider !== 'pollinations' && AI_PROVIDERS[savedProvider]) ? savedProvider : 'gemini';
    const model = getSavedProviderModel(safeProvider, 'ai');
    return `${safeProvider}|${model}`;
  });
  const [localApiKey, setLocalApiKey] = useState(() => {
    const savedProvider = (localStorage.getItem('ai_provider') as AIProviderKey) || provider;
    const safeProvider = (savedProvider !== 'pollinations' && AI_PROVIDERS[savedProvider]) ? savedProvider : 'gemini';
    const keyName = AI_PROVIDERS[safeProvider]?.keyName;
    if (!keyName) return '';
    return localStorage.getItem(keyName) || '';
  });
  const [enableWebSearch, setEnableWebSearch] = useState<boolean>(() => {
    return localStorage.getItem('aihub_web_search') === 'true';
  });
  const [enableDeepThinking, setEnableDeepThinking] = useState<boolean>(() => {
    return localStorage.getItem('aihub_deep_thinking') === 'true';
  });
  const [audioUrls, setAudioUrls] = useState<Record<string, string>>(globalAudioUrls);
  const [copiedMsgId, setCopiedMsgId] = useState<string | null>(null);
  const [useAIRecitation, setUseAIRecitation] = useState<boolean>(() => {
    return localStorage.getItem('use_ai_recitation') === 'true';
  });
  const ttsEngineRef = useRef<SequentialTtsEngine | null>(null);
  const selectedVoiceRef = useRef(selectedVoice);
  selectedVoiceRef.current = selectedVoice;
  const [ttsState, setTtsState] = useState<SequentialTtsState>({
    activeKey: null,
    status: 'idle',
    preparingNextKey: null,
    readyNextKey: null,
    activeContextCategory: null,
    currentIndex: null,
    totalReadableCount: 0,
    currentReadableOrdinal: 0,
  });
  const [quotaError, setQuotaError] = useState<string | null>(null);
  const [showScrollButton, setShowScrollButton] = useState(false);
  const [isUpdatingModels, setIsUpdatingModels] = useState(false);
  const [modelsUpdatedMessage, setModelsUpdatedMessage] = useState<string | null>(null);
  const [modelsVersion, setModelsVersion] = useState(0);

  useEffect(() => {
    const onModelsUpdated = () => setModelsVersion(prev => prev + 1);
    const onProviderModelUpdated = (e: Event) => {
      const detail = (e as CustomEvent)?.detail as { provider?: AIProviderKey; model?: string } | undefined;
      if (!detail?.provider || !detail?.model) return;
      setSelectedModel(prev => {
        const [curProv] = prev.split('|');
        if (curProv === detail.provider) {
          return `${detail.provider}|${detail.model}`;
        }
        return prev;
      });
    };
    window.addEventListener('models_updated', onModelsUpdated);
    window.addEventListener('provider_model_updated', onProviderModelUpdated);
    return () => {
      window.removeEventListener('models_updated', onModelsUpdated);
      window.removeEventListener('provider_model_updated', onProviderModelUpdated);
    };
  }, []);

  const [medicalCompanion, setMedicalCompanion] = useState<{ provider: AIProviderKey; model: string }>(
    () => getPreferredCompanionProviderAndModel()
  );

  useEffect(() => {
    const syncCompanion = () => setMedicalCompanion(getPreferredCompanionProviderAndModel());
    window.addEventListener(MEDICAL_COMPANION_UPDATED_EVENT, syncCompanion);
    return () => window.removeEventListener(MEDICAL_COMPANION_UPDATED_EVENT, syncCompanion);
  }, []);

  useEffect(() => {
    safeLocalStorageSet('aihub_web_search', enableWebSearch ? 'true' : 'false');
  }, [enableWebSearch]);

  useEffect(() => {
    safeLocalStorageSet('aihub_deep_thinking', enableDeepThinking ? 'true' : 'false');
  }, [enableDeepThinking]);

  const shuffledSuggestions = useMemo(() => {
    return [...SUGGESTIONS].sort(() => 0.5 - Math.random());
  }, []);

  const messagesEndRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (messagesEndRef.current) {
      messagesEndRef.current.scrollIntoView({ behavior: 'smooth' });
    }
  }, [messages]);
  const [scrollProgress, setScrollProgress] = useState(0);
  const isAtBottom = useRef(true);
  const scrollRef = useRef<HTMLDivElement>(null);
  const audioRef = useRef<HTMLAudioElement | null>(null);

  const handleScroll = () => {
    if (!scrollRef.current) return;
    const { scrollTop, scrollHeight, clientHeight } = scrollRef.current;
    // If we're within 100px of the bottom, we consider it "at the bottom"
    const atBottom = scrollHeight - scrollTop - clientHeight < 100;
    isAtBottom.current = atBottom;
    setShowScrollButton(!atBottom && scrollHeight > clientHeight);
    
    // Calculate scroll progress
    const winScroll = scrollTop;
    const height = scrollHeight - clientHeight;
    const scrolled = height > 0 ? (winScroll / height) * 100 : 0;
    setScrollProgress(scrolled);
  };

  const scrollToBottom = (behavior: ScrollBehavior = 'smooth') => {
    if (scrollRef.current) {
      requestAnimationFrame(() => {
        if (scrollRef.current) {
          scrollRef.current.scrollTo({
            top: scrollRef.current.scrollHeight,
            behavior
          });
        }
      });
    }
  };

  useEffect(() => {
    safeLocalStorageSet('ai_recitation_voice', selectedVoice);
  }, [selectedVoice]);

  useEffect(() => {
    const handleRefresh = () => {
      try {
        const updated = localStorage.getItem('ai_chat_history');
        if (updated) {
          setMessages(JSON.parse(updated));
        }
      } catch (e) {
        console.error("Failed to refresh ai history:", e);
      }
    };
    window.addEventListener('refresh_ai_history', handleRefresh);
    
    const handleTrigger = () => {
      setActiveTab('image');
    };
    window.addEventListener('trigger_image_gen', handleTrigger);

    const handleOpenOpenCodeTab = () => {
      try {
        sessionStorage.removeItem('pending_aihub_tab');
      } catch {
        // Ignore
      }
      setActiveTab('opencode');
    };
    window.addEventListener('open_opencode_console', handleOpenOpenCodeTab);

    return () => {
      window.removeEventListener('refresh_ai_history', handleRefresh);
      window.removeEventListener('trigger_image_gen', handleTrigger);
      window.removeEventListener('open_opencode_console', handleOpenOpenCodeTab);
    };
  }, []);

  const applyCompletedBgTaskToMessages = useCallback((task: OpenCodeBackgroundTaskItem) => {
    const targetMsgId = pendingBgTaskMsgsRef.current[task.id];
    if (!targetMsgId || task.status === 'running') return;
    delete pendingBgTaskMsgsRef.current[task.id];
    safeLocalStorageSet('aihub_pending_bg_tasks', JSON.stringify(pendingBgTaskMsgsRef.current));
    const finalText =
      task.status === 'completed'
        ? task.content || 'تم إكمال المهمة في الخلفية.'
        : task.status === 'cancelled'
          ? '⏹️ تم إيقاف المهمة.'
          : `⚠️ ${task.error || 'تعذر إكمال المهمة'}`;
    setMessages((prev) =>
      prev.map((m) =>
        m.id === targetMsgId
          ? {
              ...m,
              content: finalText,
              thinking: task.thinking || m.thinking,
              sources: task.sources || m.sources,
              searchQueries: task.searchQueries || m.searchQueries,
              parts: task.parts?.length ? task.parts : m.parts,
            }
          : m
      )
    );
  }, []);

  useEffect(() => {
    if (!isOpen) return;
    let es: EventSource | null = null;
    let cancelled = false;
    const delayMs = activeTab === 'opencode' || activeTab === 'shared' ? 50 : 1200;

    const timer = window.setTimeout(() => {
      if (cancelled) return;
      getSharedSpace().then((res) => { if (!cancelled) setSharedCount(res.messages?.length || 0); }).catch(() => {});
      listOpenCodeTasks()
        .then((tasks) => {
          if (cancelled) return;
          setBgTasks(tasks);
          tasks.forEach((t) => {
            if (t.status !== 'running') applyCompletedBgTaskToMessages(t);
          });
        })
        .catch(() => {});

      try {
        es = new EventSource('/api/opencode/events', { withCredentials: true });
        es.onmessage = (ev) => {
          try {
            const parsed = JSON.parse(ev.data);
            if (
              parsed.type === 'shared.message.created' ||
              parsed.type === 'shared.message.updated' ||
              parsed.type === 'shared.message.deleted'
            ) {
              getSharedSpace().then((res) => setSharedCount(res.messages?.length || 0)).catch(() => {});
            }
            if (
              parsed.type === 'task.started' ||
              parsed.type === 'task.backgrounded' ||
              parsed.type === 'task.completed' ||
              parsed.type === 'task.error' ||
              parsed.type === 'task.cancelled'
            ) {
              const task = parsed.properties?.task as OpenCodeBackgroundTaskItem | undefined;
              if (task?.id) {
                setBgTasks((prev) => {
                  const idx = prev.findIndex((t) => t.id === task.id);
                  if (idx >= 0) return prev.map((t, i) => (i === idx ? task : t));
                  return [task, ...prev];
                });
                if (task.status !== 'running') {
                  applyCompletedBgTaskToMessages(task);
                }
              }
            }
          } catch {
            // ignore
          }
        };
      } catch {
        // ignore
      }
    }, delayMs);

    return () => {
      cancelled = true;
      window.clearTimeout(timer);
      if (es) es.close();
    };
  }, [isOpen, activeTab, applyCompletedBgTaskToMessages]);

  useEffect(() => {
    if (!isOpen || !bgTasks.some((t) => t.status === 'running')) return;
    const timer = window.setInterval(() => {
      listOpenCodeTasks()
        .then((tasks) => {
          setBgTasks(tasks);
          tasks.forEach((t) => {
            if (t.status !== 'running') applyCompletedBgTaskToMessages(t);
          });
        })
        .catch(() => {});
    }, 3500);
    return () => window.clearInterval(timer);
  }, [isOpen, bgTasks, applyCompletedBgTaskToMessages]);

  useEffect(() => {
    if (!isOpen || localProvider !== 'opencode') return;
    let cancelled = false;
    getOpenCodeServerStatus()
      .then((st) => {
        if (!cancelled) setOpenCodeLiveStatus(st);
      })
      .catch(() => {});
    return () => {
      cancelled = true;
    };
  }, [isOpen, localProvider, activeTab]);

  useEffect(() => {
    if (isOpen) {
      // Use a small delay to ensure the content is rendered before scrolling
      const timer = setTimeout(() => {
        scrollToBottom('smooth');
      }, 100);
      return () => clearTimeout(timer);
    }
  }, [isOpen]);

  useEffect(() => {
    if (isAtBottom.current) {
      scrollToBottom(isLoading ? 'auto' : 'smooth');
    }
  }, [messages, isLoading]);

  useEffect(() => {
    if (currentContext?.tafsirRequest && currentContext.timestamp) {
      // Check if this is a new request (within last 2 seconds)
      const now = Date.now();
      if (now - currentContext.timestamp < 2000) {
        if (currentContext.tafsirRequest === 'ai.explanation') {
          // Trigger AI explanation
          const prompt = `اشرح لي الآية رقم ${currentContext.ayah} من ${getSurahDisplayName(currentContext.surah)} شرحاً ميسراً ومختصراً. الآية هي: ${currentContext.text}`;
          handleSend(prompt, false, undefined, true);
        } else if (currentContext.tafsir) {
          // Add the fetched tafsir as a message
          const tafsirName = currentContext.tafsirRequest === 'ar.jalalayn' ? 'الجلالين' : 
                            currentContext.tafsirRequest === 'ar.muyassar' ? 'الميسر' : 
                            currentContext.tafsirRequest === 'ar.ibnkathir' ? 'ابن كثير' : 
                            currentContext.tafsirRequest === 'ar.qurtubi' ? 'القرطبي' : 
                            currentContext.tafsirRequest === 'ar.tabari' ? 'الطبري' : 
                            currentContext.tafsirRequest === 'ar.saadi' ? 'السعدي' : 
                            currentContext.tafsirRequest === 'ar.baghawi' ? 'البغوي' : 'المختار';
          
          const eventMessage: Message = {
            id: `tafsir-${Date.now()}`,
            role: 'assistant',
            content: `### تفسير الآية ${currentContext.ayah} من ${getSurahDisplayName(currentContext.surah)} (${tafsirName})\n\n**الآية:** ${currentContext.text}\n\n**التفسير:**\n${currentContext.tafsir}`,
            timestamp: Date.now(),
            type: 'event',
            eventIconName: 'book'
          };
          
          setMessages(prev => {
            const newHistory = [...prev, eventMessage];
            // Trigger AI to provide additional value immediately
            const prompt = `لقد قرأت للتو تفسير ${tafsirName} للآية ${currentContext.ayah} من ${getSurahDisplayName(currentContext.surah)}. هل يمكنك تزويدي بلمحة ذكية (Smart Insight) أو تطبيق عملي لهذه الآية بناءً على هذا التفسير؟`;
            
            setTimeout(() => {
              handleSend(prompt, false, newHistory, true);
            }, 500);
            
            return newHistory;
          });
        }
      }
    }
  }, [currentContext?.timestamp, currentContext?.tafsir]);

  useEffect(() => {
    const timer = setTimeout(() => {
      safeLocalStorageSet('ai_chat_history', JSON.stringify(messages.slice(-50)));
    }, 1000);
    
    return () => clearTimeout(timer);
  }, [messages]);

  const stopRecitation = useCallback(() => {
    ttsEngineRef.current?.stop();
    if (audioRef.current) {
      audioRef.current.pause();
      audioRef.current = null;
    }
  }, []);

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
        try {
          const rawSettings = localStorage.getItem('ai_recitation_settings');
          if (rawSettings) {
            const parsed = JSON.parse(rawSettings);
            if (typeof parsed?.rate === 'number' && parsed.rate > 0) {
              audio.playbackRate = Math.min(2.5, Math.max(0.5, parsed.rate));
            }
          }
        } catch {
          // ignore settings parse errors
        }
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
      },
      onError: (err) => {
        const msg = err?.message || 'تعذر توليد الصوت من نماذج Gemini.';
        console.warn('Gemini TTS error:', msg);
        setQuotaError(msg);
        setTimeout(() => setQuotaError(null), 5000);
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
    engine.updateConfig(selectedVoice, getVoiceDescription(selectedVoice), 'noor');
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
        key: m.id,
        role: m.role,
        content: m.type === 'event' ? '' : (m.content || ''),
        previousUserContent: prevUser,
        isStreaming: isLoading && m.role === 'assistant' && idx === messages.length - 1,
      };
    });
    engine.updatePlaylist(playlist);
  }, [messages, isLoading]);

  const handleAIRecitation = async (messageId: string, _text?: string) => {
    await ttsEngineRef.current?.playFromKey(messageId);
  };

  const handleReadAllRecitation = async () => {
    await ttsEngineRef.current?.playAll();
  };

  const downloadAudioFile = async (messageId: string) => {
    const url = audioUrls[messageId];
    if (!url) return;
    
    try {
      const response = await fetch(url);
      if (!response.ok) throw new Error(`HTTP ${response.status}`);
      const blob = await response.blob();
      const mimeType = typeof blob.type === 'string' ? blob.type.toLowerCase() : '';
      const extension = mimeType.includes('mpeg') || mimeType.includes('mp3') ? 'mp3' : 'wav';
      
      const a = document.createElement('a');
      a.href = url;
      a.download = `noor_recitation_${messageId}.${extension}`;
      document.body.appendChild(a);
      a.click();
      document.body.removeChild(a);
    } catch (e) {
      console.error("Download failed", e);
      const a = document.createElement('a');
      a.href = url;
      a.download = `noor_recitation_${messageId}.wav`;
      document.body.appendChild(a);
      a.click();
      document.body.removeChild(a);
    }
  };

  useEffect(() => {
    const handleOpenChat = () => setActiveTab('chat');
    window.addEventListener('open_ai_chat', handleOpenChat);
    return () => {
      window.removeEventListener('open_ai_chat', handleOpenChat);
    };
  }, []);

  const fileUploads = useChatFileUploads('edit');

  const handleSend = async (text?: string, isRegenerate: boolean = false, customHistory?: Message[], force: boolean = false) => {
    const rawText = (text ?? chatInputRef.current?.get() ?? '').trim();
    const activeAttachments = isRegenerate ? [] : fileUploads.attachments;
    const messageText = rawText || (activeAttachments.length > 0 ? buildDefaultAttachmentPrompt(activeAttachments) : '');
    if (!messageText || (isLoading && !force)) return;

    const currentMessages = customHistory || messages;

    const isCommand = messageText.startsWith('/');

    if (!isRegenerate) {
      const userMessage: Message = {
        id: Date.now().toString(),
        role: 'user',
        content: messageText,
        timestamp: Date.now(),
        ...(activeAttachments.length > 0 ? { attachments: activeAttachments } : {}),
      };

      setMessages([...currentMessages, userMessage]);
      if (activeAttachments.length > 0) {
        fileUploads.clearAttachments();
      }
    } else if (customHistory) {
      setMessages(customHistory);
    }
    
    chatInputRef.current?.clear();
    setIsLoading(true);

    try {
      const commandText = isCommand ? `
أنت تمتلك قدرة كاملة على التحكم في التطبيق من خلال "الأوامر الذكية" (Smart Actions).
تنبيه: المستخدم يستخدم "وضع الأوامر". كن دقيقاً جداً في تنفيذ الطلب باستخدام [ACTION:...] المناسب فوراً.

Smart Actions (Chat-to-Action) - يجب أن تكون دقيقاً جداً في استخدامها:
يمكنك تفعيل وظائف في التطبيق بإضافة هذه الوسوم في نهاية ردك (ستكون مخفية عن المستخدم):
- لتصفح سورة: [ACTION:BROWSE_SURAH:surah_number_or_name]
- للبحث عن موضوع: [ACTION:SEARCH:query]
- لعرض شاشة معينة: [ACTION:VIEW:bookmarks|qibla|tasbih|calendar|duas|image_generator|settings|midad]
- لفتح "مداد الرحمن" (منصة التأمل والتدبر العميق): [ACTION:VIEW:midad]
- لتشغيل تلاوة: [ACTION:PLAY:surah_number:ayah_number] أو [ACTION:PLAY:surah_number]
- لإيقاف التلاوة: [ACTION:STOP:now]
- لتغيير القارئ: [ACTION:SET_RECITER:reciter_id] (مثال: ar.alafasy, ar.husary)
- لتغيير الرواية: [ACTION:SET_QIRAAT:hafs|warsh|qulun]
- لتبديل التجويد الملون: [ACTION:TOGGLE_TAJWEED:toggle]
- لتغيير حجم الخط: [ACTION:SET_FONT_SIZE:number]
- لتوليد صورة مباشرة: [ACTION:GENERATE_IMAGE:english_prompt]

إذا طلب المستخدم فتح "مداد الرحمن" أو منصة التدبر العميق، استخدم [ACTION:VIEW:midad].
إذا طلب المستخدم توليد أو إنشاء صورة (مثل: "صمم صورة" أو "أنشئ صورة لبعوضة فما فوقها")، فقم باستنباط وصف إنجليزي دقيق وتفصيلي جداً للصورة المطلوبة ثم أضف الوسم [ACTION:GENERATE_IMAGE:english_prompt] في نهاية ردك لتوليدها فوراً في المولد الذكي.
إذا طلب المستخدم أمراً واضحاً (مثل: "افتح سورة البقرة" أو "شغل المنشاوي")، قم بتنفيذ الأمر فوراً بإضافة الوسم المناسب وأخبر المستخدم أنك قمت بذلك.` : `
مهم جداً: لا تقم أبداً بالتحكم في التطبيق أو إضافة أي وسوم مثل [ACTION:...] لأن المستخدم لم يقم بتفعيل وضع الأوامر. فقط أجب نصياً ولا تقترح القيام بأي أفعال في التطبيق.`;

      const systemContent = buildNoorSystemInstruction({ commandText });

      // Prepare history for AI
      const history: AIMessage[] = [
        {
          role: 'system',
          content: systemContent
        }
      ];

      // Add Quranic context if available
      if (currentContext?.surah) {
        let contextMsg = `سياق الآية الحالية التي يقرأها المستخدم: ${getSurahDisplayName(currentContext.surah)}، آية ${currentContext.ayah}. نص الآية: "${currentContext.text}".`;
        if (currentContext.tafsir) {
          contextMsg += ` التفسير الذي اطلع عليه المستخدم: ${currentContext.tafsir}`;
        }
        history.push({
          role: 'system',
          content: contextMsg
        });
      }

      // Add persistent memory context if it exists and is different from current
      const savedContext = localStorage.getItem('ai_context_memory');
      if (savedContext) {
        try {
          const mem = JSON.parse(savedContext);
          if (mem.surah && mem.surah !== currentContext?.surah) {
            history.push({
              role: 'system',
              content: `ذاكرة التصفح الأخيرة للمستخدم: ${getSurahDisplayName(mem.surah)}، آية ${mem.ayah}. نص الآية: "${mem.text}".`
            });
          }
        } catch (e) {
          console.error("Failed to parse context memory:", e);
        }
      }

      // Add viewMode and last search context
      if (viewMode || lastSearchedText || selectedReciter || selectedQiraat || selectedTafsir || selectedTranslation) {
        history.push({
          role: 'system',
          content: `حالة التطبيق الحالية:
- القسم الحالي: "${viewMode || 'غير محدد'}"
- آخر بحث: "${lastSearchedText || 'لا يوجد'}"
- القارئ المفضل: "${selectedReciter || 'غير محدد'}"
- الرواية المفضلة: "${selectedQiraat || 'غير محدد'}"
- التفسير المفضل: "${selectedTafsir || 'غير محدد'}"
- الترجمة المفضلة: "${selectedTranslation || 'غير محدد'}"`
        });
      }

      // Add recent events from timeline for deeper context
      const events = currentMessages.filter(m => m.type === 'event').slice(-5).map(e => e.content);
      if (events.length > 0) {
        history.push({
          role: 'system',
          content: `سجل النشاط الأخير للمستخدم: ${events.join(' -> ')}`
        });
      }

      // Pass full conversation history without artificial truncation, preserving prior model names
      const recentHistory = currentMessages
        .filter(m => m.type !== 'event' && (m.content?.trim() || (m.attachments && m.attachments.length > 0)))
        .map(m => ({
          role: m.role,
          content: m.content,
          ...(m.model ? { model: m.model } : {}),
          ...(m.attachments && m.attachments.length > 0 ? { attachments: m.attachments } : {}),
        }));
      history.push(...recentHistory);
      
      // Add current message
      history.push({
        role: 'user',
        content: messageText,
        ...(activeAttachments.length > 0 ? { attachments: activeAttachments } : {}),
      });

      const [provider, model] = selectedModel.split('|');

      const assistantMessageId = (Date.now() + 1).toString();
      const assistantMessage: Message = {
        id: assistantMessageId,
        role: 'assistant',
        content: '',
        timestamp: Date.now(),
        model: model,
      };

      if (isRegenerate && customHistory) {
        setMessages([...customHistory, assistantMessage]);
      } else {
        setMessages(prev => [...prev, assistantMessage]);
      }

      let fullContent = '';
      let streamThinking = '';
      let streamSources = assistantMessage.sources;
      let streamQueries = assistantMessage.searchQueries;
      let streamModel = model;
      let streamParts: OpenCodeStreamPart[] = [];
      let streamSessionUrl: string | undefined;
      let streamAgent: string | undefined;
      let lastUpdateTime = 0;
      const UPDATE_INTERVAL = 25;
      let streamingSuccessful = false;

      const upsertPart = (incoming: OpenCodeStreamPart) => {
        const idx = streamParts.findIndex((p) => p.id === incoming.id);
        if (idx >= 0) {
          streamParts = streamParts.map((p, i) => (i === idx ? { ...p, ...incoming } : p));
        } else {
          streamParts = [...streamParts, incoming];
        }
      };

      const flushStreamState = (force = false) => {
        const now = Date.now();
        if (!force && now - lastUpdateTime < UPDATE_INTERVAL) return;
        lastUpdateTime = now;
        const snapshotParts = streamParts.length > 0 ? [...streamParts] : undefined;
        setMessages(prev => prev.map(m => m.id === assistantMessageId ? {
          ...m,
          content: fullContent,
          thinking: streamThinking || m.thinking,
          sources: streamSources || m.sources,
          searchQueries: streamQueries || m.searchQueries,
          model: streamModel,
          parts: snapshotParts || m.parts,
          sessionUrl: streamSessionUrl || m.sessionUrl,
          agent: streamAgent || m.agent,
        } : m));
      };

      streamDetachedRef.current = false;
      activeTaskIdRef.current = null;
      const controller = new AbortController();
      streamAbortRef.current = controller;

      try {
        const streamResult = await callAIStream(
          provider as AIProviderKey,
          history,
          model,
          {
            enableWebSearch,
            enableDeepThinking,
            enableDeviceAccess: true,
            disableAutoFallback: isGlobalAutoFallbackDisabled(),
            companionProvider: medicalCompanion.provider,
            companionModel: medicalCompanion.model,
            signal: controller.signal,
          },
          (chunk) => {
            fullContent += chunk;
            flushStreamState(false);
          },
          (meta) => {
            if (meta.taskId) activeTaskIdRef.current = meta.taskId;
            if (meta.thinking !== undefined) streamThinking = meta.thinking;
            if (meta.sources) streamSources = meta.sources;
            if (meta.searchQueries) streamQueries = meta.searchQueries;
            if (meta.model) streamModel = meta.model;
            if (meta.sessionUrl) streamSessionUrl = meta.sessionUrl;
            if (meta.agent) streamAgent = meta.agent;
            if (meta.part) upsertPart(meta.part);
            flushStreamState(Boolean(meta.part || meta.sessionUrl));
          }
        );

        fullContent = streamResult.content || fullContent;
        streamThinking = streamResult.thinking || streamThinking;
        streamSources = streamResult.sources || streamSources;
        streamQueries = streamResult.searchQueries || streamQueries;
        streamModel = streamResult.model || streamModel;
        if (streamResult.parts?.length) streamParts = streamResult.parts;
        if (streamResult.sessionUrl) streamSessionUrl = streamResult.sessionUrl;
        if (streamResult.agent) streamAgent = streamResult.agent;
        streamingSuccessful = true;
      } catch (streamError: any) {
        if (streamDetachedRef.current && streamError?.name === 'AbortError') {
          if (activeTaskIdRef.current) {
            pendingBgTaskMsgsRef.current[activeTaskIdRef.current] = assistantMessageId;
            safeLocalStorageSet('aihub_pending_bg_tasks', JSON.stringify(pendingBgTaskMsgsRef.current));
          }
          setMessages(prev =>
            prev.map(m =>
              m.id === assistantMessageId
                ? {
                    ...m,
                    content: fullContent
                      ? `${fullContent}\n\n---\n⏳ **تعمل المهمة الآن في الخلفية** — سيصلك الرد النهائي هنا تلقائياً.`
                      : '⏳ **تم نقل المهمة للعمل في الخلفية** — سيصلك الرد هنا تلقائياً فور انتهائها.',
                  }
                : m
            )
          );
          return;
        }
        if (controller.signal.aborted && !streamDetachedRef.current) {
          setMessages(prev =>
            prev.map(m =>
              m.id === assistantMessageId
                ? { ...m, content: fullContent || '⏹️ تم إيقاف المهمة بطلبك.' }
                : m
            )
          );
          return;
        }
        if (provider === 'opencode' && (activeTaskIdRef.current || fullContent || streamParts.length > 0)) {
          const msgErr = streamError?.message || 'انقطع البث المباشر قبل اكتمال الرد.';
          setMessages(prev =>
            prev.map(m =>
              m.id === assistantMessageId
                ? { ...m, content: fullContent ? `${fullContent}\n\n⚠️ ${msgErr}` : `⚠️ ${msgErr}` }
                : m
            )
          );
          return;
        }
        if (isGlobalAutoFallbackDisabled()) {
          if (!fullContent.trim()) {
            setMessages(prev => prev.filter(m => m.id !== assistantMessageId));
          }
          throw streamError || new Error("فشل البث المباشر للنموذج المختار والوضع الصارم (التزام تام) مفعّل.");
        }
        console.warn('Streaming failed, falling back to multi-provider failover:', streamError);
        setMessages(prev => prev.map(m => m.id === assistantMessageId ? { ...m, content: 'جاري الاتصال بقناة احتياطية...' } : m));
      }

      if (!streamingSuccessful) {
        if (isGlobalAutoFallbackDisabled()) {
          setMessages(prev => prev.filter(m => m.id !== assistantMessageId));
          throw new Error("فشل الاتصال بالنموذج المختار والوضع الصارم (التزام تام) مفعّل.");
        }
        try {
          const response = await callAIWithFailover(provider as AIProviderKey, history, model, {
            enableWebSearch,
            enableDeepThinking,
            enableDeviceAccess: true,
            disableAutoFallback: isGlobalAutoFallbackDisabled(),
            allowProviderFallback: provider !== 'opencode' && !isGlobalAutoFallbackDisabled(),
            companionProvider: medicalCompanion.provider,
            companionModel: medicalCompanion.model,
          });
          fullContent = response.content || "عذراً، لم أتمكن من معالجة طلبك.";
          streamThinking = response.thinking || '';
          streamSources = response.sources;
          streamQueries = response.searchQueries;
          streamModel = response.model;
          if (response.parts) streamParts = response.parts;
          if (response.sessionUrl) streamSessionUrl = response.sessionUrl;
          if (response.agent) streamAgent = response.agent;
        } catch (failoverError) {
          setMessages(prev => prev.filter(m => m.id !== assistantMessageId));
          throw failoverError;
        }
      }

      // Handle Smart Actions
      const actionRegex = /\[ACTION:([^:]+):([^\]]+)\]/g;
      let match;
      while ((match = actionRegex.exec(fullContent)) !== null) {
        if (onAction) {
          onAction(match[1], match[2]);
        }
      }

      const cleanedContent = fullContent.replace(/\[ACTION:[^\]]+\]/g, '').trim();
      setMessages(prev => prev.map(m => m.id === assistantMessageId ? {
        ...m,
        content: cleanedContent,
        thinking: streamThinking || undefined,
        sources: streamSources,
        searchQueries: streamQueries,
        model: streamModel,
        parts: streamParts.length > 0 ? streamParts : m.parts,
        sessionUrl: streamSessionUrl || m.sessionUrl,
        agent: streamAgent || m.agent,
      } : m));
    } catch (error: any) {
      const errMsg = error?.message || 'حدث خطأ غير متوقع';
      const isOpenCodeErr = errMsg.toLowerCase().includes('opencode') || selectedModel.startsWith('opencode|');
      const friendlyContent = isOpenCodeErr
        ? `⚠️ ${errMsg}`
        : (errMsg.includes('GEMINI_API_KEY') || errMsg.includes('API key') || errMsg.includes('مفتاح'))
          ? '⚠️ يرجى التأكد من تفعيل مفتاح المزود في الإعدادات (أو Settings > Secrets لنماذج Gemini)، أو تجربة مزود مجاني مثل Pollinations Text.'
          : `⚠️ خطأ: ${errMsg}`;
      const errorMessage: Message = {
        id: (Date.now() + 1).toString(),
        role: 'assistant',
        content: friendlyContent,
        timestamp: Date.now(),
      };
      setMessages(prev => {
        if (isRegenerate && customHistory) {
          return [...customHistory, errorMessage];
        }
        return [...prev, errorMessage];
      });
    } finally {
      streamAbortRef.current = null;
      activeTaskIdRef.current = null;
      setIsLoading(false);
    }
  };

  const handleDetachToBackground = () => {
    streamDetachedRef.current = true;
    streamAbortRef.current?.abort();
    setIsLoading(false);
    listOpenCodeTasks().then(setBgTasks).catch(() => {});
  };

  const handleStopOpenCodeStream = () => {
    const tid = activeTaskIdRef.current;
    streamDetachedRef.current = false;
    streamAbortRef.current?.abort();
    if (tid) {
      void cancelOpenCodeTask(tid).then(() => listOpenCodeTasks().then(setBgTasks)).catch(() => {});
    }
    setIsLoading(false);
  };

  const handleSendToBackground = async () => {
    const rawInput = chatInputRef.current?.get()?.trim() || '';
    const activeAttachments = fileUploads.attachments;
    const text = rawInput || (activeAttachments.length > 0 ? buildDefaultAttachmentPrompt(activeAttachments) : '');
    if (!text) return;
    chatInputRef.current?.clear();
    if (activeAttachments.length > 0) {
      fileUploads.clearAttachments();
    }
    const [, model] = selectedModel.split('|');
    const userMsg: Message = {
      id: Date.now().toString(),
      role: 'user',
      content: text,
      timestamp: Date.now(),
      ...(activeAttachments.length > 0 ? { attachments: activeAttachments } : {}),
    };
    const assistantMsgId = (Date.now() + 1).toString();
    const placeholder: Message = {
      id: assistantMsgId,
      role: 'assistant',
      content: '⏳ **تم إرسال الطلب للعمل في الخلفية** — سيصل الرد هنا فور انتهائه.',
      timestamp: Date.now(),
      model: `opencode/${model}`,
    };
    setMessages(prev => [...prev, userMsg, placeholder]);
    try {
      const task = await startOpenCodeBackgroundTask({
        model: model || 'big-pickle',
        messages: [
          ...messages
            .filter(m => m.type !== 'event')
            .map(m => ({
              role: m.role,
              content: m.content,
              ...(m.attachments && m.attachments.length > 0 ? { attachments: m.attachments } : {}),
            })),
          {
            role: 'user',
            content: text,
            ...(activeAttachments.length > 0 ? { attachments: activeAttachments } : {}),
          },
        ],
        enableWebSearch,
        enableDeepThinking,
        enableTools: true,
      });
      pendingBgTaskMsgsRef.current[task.id] = assistantMsgId;
      setBgTasks(prev => [task, ...prev.filter(t => t.id !== task.id)]);
    } catch (err: any) {
      setMessages(prev => prev.map(m => m.id === assistantMsgId ? { ...m, content: `⚠️ ${err?.message || 'فشل الإرسال للخلفية'}` } : m));
    }
  };

  const copyToClipboard = (text: string, msgId?: string) => {
    if (navigator.clipboard && navigator.clipboard.writeText) {
      navigator.clipboard.writeText(text).catch(console.error);
    }
    if (msgId) {
      setCopiedMsgId(msgId);
      setTimeout(() => setCopiedMsgId((cur) => (cur === msgId ? null : cur)), 1800);
    }
  };

  const deleteMessage = (id: string) => {
    if (ttsState.activeKey === id) {
      stopRecitation();
    }
    setMessages(prev => prev.filter(m => m.id !== id));
  };

  const shareMessage = (text: string) => {
    safeShare({
      title: 'رسالة من نور - مساعدك الإسلامي',
      text: text
    });
  };

  const handleProviderChange = (newProvider: AIProviderKey) => {
    setLocalProvider(newProvider);
    safeLocalStorageSet('ai_provider', newProvider);
    const keyName = AI_PROVIDERS[newProvider]?.keyName;
    const key = keyName ? (localStorage.getItem(keyName) || '') : '';
    setLocalApiKey(key);
    const model = getSavedProviderModel(newProvider, 'ai');
    setSelectedModel(`${newProvider}|${model}`);
  };

  const handleModelChange = (prov: string, model: string) => {
    const safeProv = prov as AIProviderKey;
    setLocalProvider(safeProv);
    safeLocalStorageSet('ai_provider', safeProv);
    const keyName = AI_PROVIDERS[safeProv]?.keyName;
    const key = keyName ? (localStorage.getItem(keyName) || '') : '';
    setLocalApiKey(key);
    setSelectedModel(`${safeProv}|${model}`);
    saveProviderModel(safeProv, model, 'ai');
  };

  const handleApiKeyChange = (key: string) => {
    const keyName = AI_PROVIDERS[localProvider]?.keyName;
    if (!keyName) return;
    const clean = key.trim();
    setLocalApiKey(key);
    if (clean) {
      safeLocalStorageSet(keyName, clean);
    } else {
      try { localStorage.removeItem(keyName); } catch {}
    }
    if (!clean || clean.length >= 8) {
      fetchAndUpdateModels(localProvider, clean).catch(() => {});
    }
  };

  const handleRefreshModels = async () => {
    setIsUpdatingModels(true);
    setModelsUpdatedMessage(null);
    try {
      const allResults = await fetchAllProvidersModels(true);
      setIsUpdatingModels(false);
      setModelsVersion(prev => prev + 1);
      const totalUpdated = Object.values(allResults).reduce((acc, list) => acc + list.length, 0);
      setModelsUpdatedMessage(`تم تحديث ${totalUpdated} نموذج من جميع المزودين بنجاح.`);
      const [currentProvider, currentModel] = selectedModel.split('|');
      const updatedModels = Array.from(new Set([
        ...(allResults[currentProvider as AIProviderKey] || []),
        ...getDynamicModelsList(currentProvider as AIProviderKey),
      ]));
      if (updatedModels.length > 0 && !updatedModels.includes(currentModel)) {
        const defaultModel = AI_PROVIDERS[currentProvider as AIProviderKey]?.defaultModel;
        const newModel = defaultModel && updatedModels.includes(defaultModel) ? defaultModel : updatedModels[0];
        if (newModel) handleModelChange(currentProvider, newModel);
      }
      setTimeout(() => setModelsUpdatedMessage(null), 4000);
    } catch (err: any) {
      setIsUpdatingModels(false);
      setModelsUpdatedMessage(`فشل التحديث: ${err.message || 'خطأ غير معروف'}`);
      setTimeout(() => setModelsUpdatedMessage(null), 5000);
    }
  };

  const clearHistory = () => {
    stopRecitation();
    setMessages([]);
    localStorage.removeItem('ai_chat_history');
  };

  const regenerateMessage = async (index: number) => {
    if (isLoading) return;
    
    // Get all messages up to the user message that prompted this response
    const previousMessages = messages.slice(0, index);
    const userMessage = [...previousMessages].reverse().find(m => m.role === 'user');
    
    if (!userMessage) return;

    // Resend the user message with the custom history
    await handleSend(userMessage.content, true, previousMessages);
  };

  const suggestions = [
    { icon: <Book size={16} />, text: "اشرح لي هذه الآية", prompt: "اشرح لي هذه الآية الكريمة بأسلوب مبسط ووضح لي الدروس المستفادة منها." },
    { icon: <Lightbulb size={16} />, text: "ما هي أسباب النزول؟", prompt: "ما هي أسباب نزول هذه السورة أو هذه الآية؟" },
    { icon: <ShieldAlert size={16} />, text: "أحكام تجويد", prompt: "ما هي أهم أحكام التجويد الموجودة في هذه الآية؟" },
    { icon: <Sparkles size={16} />, text: "قصة السورة", prompt: "احكِ لي قصة هذه السورة وما هي العبرة الأساسية منها." },
  ];

  return (
    <AnimatePresence>
      {isOpen && (
        <motion.div
          initial={{ x: '100%' }}
          animate={{ x: 0 }}
          exit={{ x: '100%' }}
          transition={{ type: 'spring', damping: 25, stiffness: 200 }}
          className={isFullScreen 
            ? "relative w-full h-full bg-[#f7f4ec] dark:bg-[#08100f] flex flex-col border-emerald-900/10 dark:border-white/[0.08] shadow-2xl"
            : "fixed inset-y-0 right-0 w-full md:w-[460px] bg-[#f7f4ec] dark:bg-[#08100f] shadow-2xl z-[60] flex flex-col border-l border-emerald-900/12 dark:border-white/[0.08]"
          }
        >
          {/* Subtle Static Emerald & Gold Ambient Background */}
          <div className="absolute inset-0 pointer-events-none overflow-hidden">
            <div className="absolute -top-24 -right-24 w-72 h-72 rounded-full bg-[#0d9968]/[0.06] dark:bg-[#2bd496]/[0.06] blur-3xl" />
            <div className="absolute -bottom-24 -left-24 w-72 h-72 rounded-full bg-[#c9a45c]/[0.07] dark:bg-[#e6c687]/[0.06] blur-3xl" />
          </div>

          {/* Sidebar for History and Settings */}
          <AnimatePresence>
            {showHistory && (
              <motion.div
                initial={{ x: '100%', opacity: 0 }}
                animate={{ x: 0, opacity: 1 }}
                exit={{ x: '100%', opacity: 0 }}
                transition={{ type: 'spring', damping: 30, stiffness: 300 }}
                className="absolute inset-0 bg-[#f7f4ec]/98 dark:bg-[#08100f]/98 backdrop-blur-3xl z-30 flex flex-col border-l border-emerald-900/10 dark:border-white/[0.08]"
              >
                <div className="px-4 py-3 border-b border-emerald-900/10 dark:border-white/[0.08] flex justify-between items-center bg-[#fbfaf6]/95 dark:bg-[#0b1412]/95">
                  <h3 className="font-bold text-sm text-[#11221d] dark:text-[#f3efe6] flex items-center gap-2">
                    <History size={17} className="text-[#0d9968] dark:text-[#2bd496]" />
                    إعدادات نور والسجل
                  </h3>
                  <button onClick={() => setShowHistory(false)} className="p-1.5 hover:bg-emerald-900/[0.06] dark:hover:bg-white/[0.08] rounded-lg text-[#526860] dark:text-[#9fb1ab]">
                    <ChevronLeft size={18} />
                  </button>
                </div>

                <div className="flex-1 overflow-y-auto p-3.5 space-y-4 custom-scrollbar">
                  <div className="p-3.5 bg-white/95 dark:bg-[#101a18] rounded-2xl border border-emerald-900/10 dark:border-white/[0.08] space-y-3 shadow-xs">
                    <h4 className="font-bold text-xs text-[#11221d] dark:text-[#f3efe6] flex items-center gap-2">
                      <span className="w-1 h-3.5 rounded-full bg-[#0d9968] dark:bg-[#2bd496]" />
                      خيارات الذكاء والتلاوة
                    </h4>
                    <label className="flex items-center justify-between cursor-pointer gap-2">
                      <span className="text-xs font-medium text-[#1e352e] dark:text-[#e8e4da]">تفعيل التلاوة الذكية (AI)</span>
                      <div className="relative shrink-0" dir="ltr">
                        <input
                          type="checkbox"
                          className="sr-only"
                          checked={useAIRecitation}
                          onChange={(e) => {
                            setUseAIRecitation(e.target.checked);
                            safeLocalStorageSet('use_ai_recitation', JSON.stringify(e.target.checked));
                          }}
                        />
                        <div className={`block w-9 h-5 rounded-full transition-colors ${useAIRecitation ? 'bg-[#0d8a60] dark:bg-[#2bd496]' : 'bg-emerald-900/15 dark:bg-white/15'}`}></div>
                        <div className={`absolute left-0.5 top-0.5 bg-white w-4 h-4 rounded-full shadow-xs transition-transform ${useAIRecitation ? 'translate-x-4' : 'translate-x-0'}`}></div>
                      </div>
                    </label>
                    <label className="flex items-center justify-between cursor-pointer gap-2">
                      <span className="text-xs font-medium text-[#1e352e] dark:text-[#e8e4da]">تفعيل التفكير العميق</span>
                      <div className="relative shrink-0" dir="ltr">
                        <input
                          type="checkbox"
                          className="sr-only"
                          checked={enableDeepThinking}
                          onChange={(e) => setEnableDeepThinking(e.target.checked)}
                        />
                        <div className={`block w-9 h-5 rounded-full transition-colors ${enableDeepThinking ? 'bg-[#b68a38] dark:bg-[#e6c687]' : 'bg-emerald-900/15 dark:bg-white/15'}`}></div>
                        <div className={`absolute left-0.5 top-0.5 bg-white w-4 h-4 rounded-full shadow-xs transition-transform ${enableDeepThinking ? 'translate-x-4' : 'translate-x-0'}`}></div>
                      </div>
                    </label>
                    <label className="flex items-center justify-between cursor-pointer gap-2">
                      <span className="text-xs font-medium text-[#1e352e] dark:text-[#e8e4da]">تفعيل بحث الويب الحقيقي</span>
                      <div className="relative shrink-0" dir="ltr">
                        <input
                          type="checkbox"
                          className="sr-only"
                          checked={enableWebSearch}
                          onChange={(e) => setEnableWebSearch(e.target.checked)}
                        />
                        <div className={`block w-9 h-5 rounded-full transition-colors ${enableWebSearch ? 'bg-[#0d8a60] dark:bg-[#2bd496]' : 'bg-emerald-900/15 dark:bg-white/15'}`}></div>
                        <div className={`absolute left-0.5 top-0.5 bg-white w-4 h-4 rounded-full shadow-xs transition-transform ${enableWebSearch ? 'translate-x-4' : 'translate-x-0'}`}></div>
                      </div>
                    </label>
                  </div>

                  {/* Provider Settings */}
                  <div className="p-3.5 bg-white/95 dark:bg-[#101a18] rounded-2xl border border-emerald-900/10 dark:border-white/[0.08] space-y-3 shadow-xs">
                    <h4 className="text-xs font-bold text-[#11221d] dark:text-[#f3efe6] flex items-center gap-2">
                      <span className="w-1 h-3.5 rounded-full bg-[#b68a38] dark:bg-[#e6c687]" />
                      إعدادات المزود والنموذج
                    </h4>
                    <div className="space-y-2.5">
                      <div>
                        <label className="text-[11px] font-bold text-[#526860] dark:text-[#9fb1ab] block mb-1">المزود المفضل</label>
                        <select 
                          value={localProvider}
                          onChange={(e) => handleProviderChange(e.target.value as AIProviderKey)}
                          className="w-full p-2.5 rounded-xl border border-emerald-900/12 dark:border-white/[0.1] bg-[#f8f6f0] dark:bg-[#0b1412] text-[#11221d] dark:text-[#f3efe6] text-xs font-semibold outline-none focus:border-[#0d9968] dark:focus:border-[#2bd496]"
                        >
                          {Object.entries(AI_PROVIDERS)
                            .filter(([key]) => key !== 'pollinations')
                            .map(([key, p]) => (
                            <option key={key} value={key as AIProviderKey}>{p.name}</option>
                          ))}
                        </select>
                      </div>
                      <div>
                        <label className="text-[11px] font-bold text-[#526860] dark:text-[#9fb1ab] flex items-center justify-between mb-1">
                          <span>النموذج (Model)</span>
                          <button
                            onClick={handleRefreshModels}
                            disabled={isUpdatingModels}
                            className="text-[11px] text-[#0c7f57] hover:text-[#096444] dark:text-[#34f5a8] flex items-center gap-1 hover:underline disabled:opacity-55"
                            title="تحديث النماذج تلقائياً من الخوادم الرسمية"
                          >
                            {isUpdatingModels ? (
                              <>
                                <Loader2 size={10} className="animate-spin" />
                                جاري التحديث...
                              </>
                            ) : (
                              <>
                                <RefreshCw size={10} />
                                تحديث من المصدر
                              </>
                            )}
                          </button>
                        </label>
                        <select 
                          value={selectedModel}
                          onChange={(e) => {
                            const [prov, mod] = e.target.value.split('|');
                            handleModelChange(prov, mod);
                          }}
                          className="w-full p-2.5 rounded-xl border border-emerald-900/12 dark:border-white/[0.1] bg-[#f8f6f0] dark:bg-[#0b1412] text-[#11221d] dark:text-[#f3efe6] text-xs font-mono outline-none focus:border-[#0d9968] dark:focus:border-[#2bd496]"
                          dir="ltr"
                        >
                          {(() => {
                            void modelsVersion;
                            return Object.entries(AI_PROVIDERS)
                              .filter(([providerKey]) => providerKey !== 'pollinations')
                              .map(([providerKey, prov]) => {
                                const list = getDynamicModelsList(providerKey as AIProviderKey);
                                return (
                                  <optgroup key={providerKey} label={`${prov.name} (${list.length})`}>
                                    {list.map((m: string) => (
                                      <option key={`${providerKey}|${m}`} value={`${providerKey}|${m}`}>{m}</option>
                                    ))}
                                  </optgroup>
                                );
                              });
                          })()}
                        </select>
                        {modelsUpdatedMessage && (
                          <p className="text-[11px] text-[#0c7f57] dark:text-[#34f5a8] mt-1">
                            {modelsUpdatedMessage}
                          </p>
                        )}
                      </div>
                      {localProvider === 'opencode' ? (
                        <Suspense fallback={null}>
                          <OpenCodeAuthCard compact onAuthSuccess={() => { fetchAllProvidersModels(true).catch(() => {}); }} />
                        </Suspense>
                      ) : AI_PROVIDERS[localProvider]?.keyName ? (
                        <div>
                          <div className="flex items-center justify-between gap-2 mb-1">
                            <label className="text-[11px] font-bold text-[#526860] dark:text-[#9fb1ab]">مفتاح API لـ {AI_PROVIDERS[localProvider].name}</label>
                            {localProvider === 'gemini' && (
                              <a href="https://aistudio.google.com/app/apikey" target="_blank" rel="noopener noreferrer" className="text-[10px] font-bold text-[#0c7f57] dark:text-[#34f5a8] underline">
                                الحصول على مفتاح
                              </a>
                            )}
                          </div>
                          <input 
                            type="password"
                            value={localApiKey}
                            onChange={(e) => handleApiKeyChange(e.target.value)}
                            placeholder={
                              localProvider === 'kilogateway' || localProvider === 'openrouter'
                                ? 'اختياري — اتركه فارغاً للطبقة المجانية المجهولة'
                                : 'اختياري — اتركه فارغاً لاستخدام المفتاح الافتراضي'
                            }
                            className="w-full p-2.5 rounded-xl border border-emerald-900/12 dark:border-white/[0.1] bg-[#f8f6f0] dark:bg-[#0b1412] text-[#11221d] dark:text-[#f3efe6] text-xs font-mono outline-none focus:border-[#0d9968] dark:focus:border-[#2bd496]"
                            dir={localApiKey ? 'ltr' : 'rtl'}
                          />
                          <p className="text-[10px] text-[#526860] dark:text-[#8ea09b] mt-1">
                            {localApiKey.trim()
                              ? 'يتم استخدام مفتاحك المدخل بأولوية كاملة.'
                              : localProvider === 'kilogateway' || localProvider === 'openrouter'
                                ? 'يعمل تلقائياً بالبوابة المجهولة للنماذج المجانية دون الحاجة لمفتاح.'
                                : 'يعمل تلقائياً بمفتاح البيئة أو الوضع العام دون الحاجة لمفتاح.'}
                          </p>
                          {localProvider === 'openrouter' && (
                            <div className="mt-2">
                              <Suspense fallback={null}>
                                <PuterOpenRouterCard compact />
                              </Suspense>
                            </div>
                          )}
                        </div>
                      ) : null}
                    </div>
                  </div>

                  {/* Companion LLM for Medical & Genomic Models */}
                  <MedicalCompanionCard
                    compact
                    medicalModel={
                      isMedicalOrGenomicProvider(localProvider)
                        ? (selectedModel.split('|')[1] || 'alphafold-db')
                        : (getSavedProviderModel('deepmind_med', 'midad') || 'alphafold-db')
                    }
                    onChange={(prov, mod) => setMedicalCompanion({ provider: prov, model: mod })}
                  />

                  {/* Persistent Memory */}
                  {localStorage.getItem('ai_context_memory') && (
                    <div className="space-y-2.5">
                      <h4 className="text-xs font-bold text-[#8a6523] dark:text-[#e6c687] flex items-center gap-2">
                        <Book size={15} />
                        آخر ما تصفحته (الذاكرة)
                      </h4>
                      <div className="p-3.5 bg-white/95 dark:bg-[#101a18] rounded-2xl border border-[#b68a38]/25 dark:border-[#e6c687]/20 text-xs space-y-2.5 shadow-xs">
                        {(() => {
                          try {
                            const mem = JSON.parse(localStorage.getItem('ai_context_memory') || '{}');
                            return (
                              <>
                                <div className="flex justify-between text-[#11221d] dark:text-[#f3efe6] font-bold text-sm">
                                  <span className="font-amiri">{getSurahDisplayName(mem.surah)}</span>
                                  {mem.ayah && <span className="text-[#8a6523] dark:text-[#e6c687] text-xs">آية {mem.ayah}</span>}
                                </div>
                                {mem.text && <p className="text-[#526860] dark:text-[#9fb1ab] line-clamp-2 italic leading-relaxed">"{mem.text}"</p>}
                                {mem.tafsir && (
                                  <div className="pt-2 border-t border-emerald-900/10 dark:border-white/[0.08]">
                                    <span className="font-bold block mb-1 text-[#0c7f57] dark:text-[#34f5a8]">آخر تفسير اطلعت عليه:</span>
                                    <p className="line-clamp-3 opacity-80 leading-relaxed text-[#1e352e] dark:text-[#e8e4da]">{mem.tafsir}</p>
                                  </div>
                                )}
                                <button 
                                  onClick={() => {
                                    let prompt = `حدثني عن ${getSurahDisplayName(mem.surah)}`;
                                    if (mem.ayah) prompt += ` آية ${mem.ayah}`;
                                    prompt += ` التي كنت أقرأها مؤخراً.`;
                                    handleSend(prompt);
                                    setShowHistory(false);
                                  }}
                                  className="w-full mt-2 py-2 bg-[#0d8a60] hover:bg-[#0a734f] dark:bg-[#2bd496] dark:text-[#052016] text-white rounded-xl transition-all shadow-xs font-bold"
                                >
                                  اسأل نور عن هذا السياق
                                </button>
                              </>
                            );
                          } catch (e) {
                            console.error("Failed to render context memory:", e);
                            return null;
                          }
                        })()}
                      </div>
                    </div>
                  )}

                  {/* History List */}
                  <div className="space-y-2.5">
                    <div className="flex justify-between items-center">
                      <div className="flex items-center gap-2">
                        <h4 className="text-xs font-bold text-[#11221d] dark:text-[#f3efe6]">المحادثات السابقة</h4>
                        <span className="text-[11px] font-mono tabular-nums text-[#526860] dark:text-[#8ea09b]">
                          ({messages.filter(m => m.role === 'user').length})
                        </span>
                      </div>
                      {messages.length > 0 && (
                        <button
                          onClick={clearHistory}
                          className="px-2 py-1 rounded-lg text-[11px] font-bold text-rose-600 dark:text-rose-400 hover:bg-rose-50 dark:hover:bg-rose-950/30 flex items-center gap-1 transition-colors"
                          title="مسح السجل"
                        >
                          <Trash2 size={13} />
                          <span>مسح</span>
                        </button>
                      )}
                    </div>

                    {messages.filter(m => m.role === 'user').length === 0 ? (
                      <div className="text-center py-8 px-3 rounded-2xl border border-dashed border-emerald-900/15 dark:border-white/[0.12] text-[#526860] dark:text-[#8ea09b] text-xs">
                        لا يوجد سجل محادثات محفوظة بعد
                      </div>
                    ) : (
                      <div className="space-y-1.5">
                        {messages.filter(m => m.role === 'user').map((m, i) => (
                          <button
                            key={m.id || i}
                            onClick={() => {
                              chatInputRef.current?.set(typeof m.content === 'string' ? m.content : JSON.stringify(m.content));
                              setShowHistory(false);
                            }}
                            className="w-full text-right p-2.5 rounded-xl bg-white/90 dark:bg-[#101a18] hover:bg-emerald-50 dark:hover:bg-[#152521] transition-colors border border-emerald-900/10 dark:border-white/[0.08] flex items-center justify-between gap-2"
                          >
                            <span className="text-xs font-medium text-[#11221d] dark:text-[#f3efe6] line-clamp-1 flex-1">
                              {typeof m.content === 'string' ? m.content : JSON.stringify(m.content)}
                            </span>
                            {m.timestamp && (
                              <span className="text-[10px] font-mono tabular-nums text-[#526860] dark:text-[#8ea09b] shrink-0">
                                {new Date(m.timestamp).toLocaleTimeString('ar-EG', { hour: '2-digit', minute: '2-digit' })}
                              </span>
                            )}
                          </button>
                        ))}
                      </div>
                    )}
                    {messages.length > 0 && (
                      <div className="pt-2">
                        <button
                          onClick={clearHistory}
                          className="w-full flex items-center justify-center gap-1.5 py-2.5 px-4 rounded-xl bg-rose-50 dark:bg-rose-950/30 text-rose-700 dark:text-rose-300 border border-rose-200/70 dark:border-rose-800/40 hover:bg-rose-100 dark:hover:bg-rose-900/40 transition-colors text-xs font-bold"
                        >
                          <Trash size={14} />
                          <span>مسح سجل المحادثات</span>
                        </button>
                      </div>
                    )}
                  </div>
                </div>
              </motion.div>
            )}
          </AnimatePresence>

          {/* Floating Focus Exit Pill (Simple & Unobtrusive) */}
          {isZenMode && (
            <button
              type="button"
              onClick={() => setIsZenMode(false)}
              className="absolute top-2.5 left-2.5 z-40 px-2.5 py-1 rounded-full bg-[#fbfaf6]/90 dark:bg-[#0d1715]/90 backdrop-blur-md border border-emerald-900/15 dark:border-white/[0.12] text-[#0c7f57] dark:text-[#34f5a8] shadow-sm hover:shadow transition-all flex items-center gap-1 text-[11px] font-bold"
              title="إلغاء وضع التركيز"
              aria-label="خروج من وضع التركيز"
            >
              <Minimize2 size={12} />
              <span>تركيز</span>
            </button>
          )}

          {/* Unified Noor Header & Tabs */}
          {!isZenMode && (
            <div className="border-b border-emerald-900/10 dark:border-white/[0.08] bg-[#fbfaf6] dark:bg-[#0b1412] relative z-20 shrink-0">
              <div className="px-3 sm:px-4 py-2.5 flex items-center justify-between gap-2">
                <div className="flex items-center gap-2.5 min-w-0">
                  <NoorAtomEmblem className="w-9 h-9 sm:w-10 sm:h-10 shrink-0" />
                  <div className="min-w-0">
                    <h2 className="font-bold text-[14px] sm:text-[15px] text-[#11221d] dark:text-[#f3efe6] leading-tight font-vazir truncate">
                      نور - مساعدك الإسلامي
                    </h2>
                    <p className="text-[11px] text-[#526860] dark:text-[#8ea09b] leading-snug mt-0.5 flex items-center gap-1.5 truncate">
                      <span className="inline-block w-1.5 h-1.5 rounded-full bg-[#0d9968] dark:bg-[#2bd496] shrink-0" />
                      <span className="truncate">جاهز لمساعدتك · {AI_PROVIDERS[localProvider]?.name || localProvider}</span>
                    </p>
                  </div>
                </div>

                <div className="flex items-center gap-1 shrink-0">
                  <button
                    type="button"
                    onClick={() => setIsZenMode(true)}
                    className="px-2 py-1.5 rounded-lg transition-all flex items-center gap-1 text-[11px] font-bold whitespace-nowrap hover:bg-emerald-900/[0.06] dark:hover:bg-white/[0.06] text-[#0c7f57] dark:text-[#34f5a8]"
                    title="وضع التركيز — إخفاء الأشرطة وتوسيع مساحة القراءة"
                    aria-label="وضع التركيز"
                  >
                    <Maximize2 size={14} />
                    <span>تركيز</span>
                  </button>

                  <button 
                    onClick={() => setShowHistory(!showHistory)}
                    className={`px-2 py-1.5 rounded-lg transition-all flex items-center gap-1 text-[11px] font-bold whitespace-nowrap ${
                      showHistory
                        ? 'bg-[#0d9968]/15 dark:bg-[#2bd496]/20 text-[#0c7f57] dark:text-[#34f5a8]'
                        : 'hover:bg-emerald-900/[0.06] dark:hover:bg-white/[0.06] text-[#526860] dark:text-[#9fb1ab] hover:text-[#11221d] dark:hover:text-[#f3efe6]'
                    }`}
                    title="السجل والإعدادات"
                  >
                    <Settings2 size={15} />
                    <span className="hidden sm:inline">الإعدادات</span>
                  </button>

                  {/* Action Menu (Dropdown) */}
                  <div className="relative">
                    <button
                      onClick={() => setShowMenu(prev => !prev)}
                      className="p-1.5 hover:bg-emerald-900/[0.06] dark:hover:bg-white/[0.06] rounded-lg transition-colors text-[#526860] dark:text-[#9fb1ab] hover:text-[#11221d] dark:hover:text-[#f3efe6]"
                      aria-label="خيارات المحادثة"
                    >
                      <MoreVertical size={16} />
                    </button>
                    {showMenu && (
                      <div className="absolute top-full left-0 mt-1.5 w-48 bg-[#fbfaf6] dark:bg-[#101c19] border border-[#b68a38]/25 dark:border-[#e6c687]/20 shadow-xl rounded-2xl overflow-hidden py-1.5 z-50">
                        <button 
                          onClick={() => { 
                            stopRecitation();
                            setMessages([]); 
                            localStorage.removeItem('ai_chat_history'); 
                            setShowMenu(false);
                          }}
                          className="w-full text-right px-3.5 py-2 text-xs hover:bg-emerald-900/[0.05] dark:hover:bg-white/[0.06] text-[#0c7f57] dark:text-[#34f5a8] flex items-center gap-2 font-bold"
                        >
                          <MessageSquare size={13} /> محادثة جديدة
                        </button>
                        {messages.some(m => m.role === 'assistant' && m.type !== 'event') && (
                          <button
                            onClick={() => {
                              handleReadAllRecitation();
                              setShowMenu(false);
                            }}
                            className="w-full text-right px-3.5 py-2 text-xs hover:bg-emerald-900/[0.05] dark:hover:bg-white/[0.06] text-[#0c7f57] dark:text-[#34f5a8] flex items-center gap-2 font-bold"
                          >
                            {ttsState.status !== 'idle' ? <StopCircle size={13} className="text-rose-500" /> : <Volume2 size={13} />}
                            {ttsState.status !== 'idle' ? 'إيقاف القراءة التلقائية' : 'قراءة الكل بالتتابع'}
                          </button>
                        )}
                        <button 
                          onClick={() => { 
                            setIsZenMode(!isZenMode);
                            setShowMenu(false);
                          }}
                          className="w-full text-right px-3.5 py-2 text-xs hover:bg-emerald-900/[0.05] dark:hover:bg-white/[0.06] text-[#8a6523] dark:text-[#e6c687] flex items-center gap-2 font-bold"
                        >
                          <Maximize2 size={13} /> وضع التركيز
                        </button>
                        {!isFullScreen && (
                          <button 
                            onClick={() => { 
                              stopRecitation();
                              setMessages([]); 
                              setShowMenu(false);
                            }}
                            className="w-full text-right px-3.5 py-2 text-xs hover:bg-emerald-900/[0.05] dark:hover:bg-white/[0.06] text-rose-600 dark:text-rose-400 flex items-center gap-2 font-bold"
                          >
                            <RotateCcw size={13} /> تفريغ المحادثة
                          </button>
                        )}
                      </div>
                    )}
                  </div>

                  {!isFullScreen && (
                    <button 
                      onClick={onClose}
                      className="p-1.5 hover:bg-rose-500/12 rounded-lg transition-colors text-[#526860] hover:text-rose-600 dark:text-[#9fb1ab] dark:hover:text-rose-400 bg-emerald-900/[0.04] dark:bg-white/[0.05]"
                      title="إغلاق"
                      aria-label="إغلاق المساعد"
                    >
                      <X size={16} />
                    </button>
                  )}
                </div>
              </div>

              <div className="px-2.5 sm:px-3.5 pb-2">
                <div className="p-1 rounded-xl bg-emerald-900/[0.05] dark:bg-white/[0.04] border border-emerald-900/8 dark:border-white/[0.06] grid grid-cols-5 gap-1">
                  <button 
                    onClick={() => setActiveTab('chat')}
                    className={`py-1.5 px-1 rounded-lg transition-all flex items-center justify-center gap-1 text-[10px] sm:text-[11px] font-bold whitespace-nowrap ${
                      activeTab === 'chat'
                        ? 'bg-[#0d8a60] text-white dark:bg-[#2bd496]/20 dark:text-[#34f5a8] dark:border dark:border-[#2bd496]/35 shadow-xs'
                        : 'text-[#526860] dark:text-[#8ea09b] hover:text-[#11221d] dark:hover:text-[#f3efe6] hover:bg-white/70 dark:hover:bg-white/[0.05]'
                    }`}
                  >
                    <MessageSquare size={12} />
                    <span>المحادثة</span>
                  </button>
                  <button 
                    onClick={() => setActiveTab('opencode')}
                    className={`py-1.5 px-1 rounded-lg transition-all flex items-center justify-center gap-1 text-[10px] sm:text-[11px] font-bold whitespace-nowrap ${
                      activeTab === 'opencode'
                        ? 'bg-[#0d8a60] text-white dark:bg-[#2bd496]/20 dark:text-[#34f5a8] dark:border dark:border-[#2bd496]/35 shadow-xs'
                        : 'text-[#526860] dark:text-[#8ea09b] hover:text-[#11221d] dark:hover:text-[#f3efe6] hover:bg-white/70 dark:hover:bg-white/[0.05]'
                    }`}
                  >
                    <Terminal size={12} />
                    <span>OpenCode</span>
                  </button>
                  <button 
                    onClick={() => setActiveTab('shared')}
                    className={`py-1.5 px-1 rounded-lg transition-all flex items-center justify-center gap-1 text-[10px] sm:text-[11px] font-bold whitespace-nowrap ${
                      activeTab === 'shared'
                        ? 'bg-[#0d8a60] text-white dark:bg-[#2bd496]/20 dark:text-[#34f5a8] dark:border dark:border-[#2bd496]/35 shadow-xs'
                        : 'text-[#526860] dark:text-[#8ea09b] hover:text-[#11221d] dark:hover:text-[#f3efe6] hover:bg-white/70 dark:hover:bg-white/[0.05]'
                    }`}
                  >
                    <Bookmark size={12} />
                    <span>المساحة{sharedCount > 0 ? ` (${sharedCount})` : ''}</span>
                  </button>
                  <button 
                    onClick={() => setActiveTab('image')}
                    className={`py-1.5 px-1 rounded-lg transition-all flex items-center justify-center gap-1 text-[10px] sm:text-[11px] font-bold whitespace-nowrap ${
                      activeTab === 'image'
                        ? 'bg-[#b68a38] text-white dark:bg-[#e6c687]/20 dark:text-[#f0d69c] dark:border dark:border-[#e6c687]/35 shadow-xs'
                        : 'text-[#526860] dark:text-[#8ea09b] hover:text-[#11221d] dark:hover:text-[#f3efe6] hover:bg-white/70 dark:hover:bg-white/[0.05]'
                    }`}
                  >
                    <Palette size={12} />
                    <span>الصور</span>
                  </button>
                  <button 
                    onClick={() => setActiveTab('alphagenome')}
                    className={`py-1.5 px-1 rounded-lg transition-all flex items-center justify-center gap-1 text-[10px] sm:text-[11px] font-bold whitespace-nowrap ${
                      activeTab === 'alphagenome'
                        ? 'bg-[#0d8a60] text-white dark:bg-[#2bd496]/20 dark:text-[#34f5a8] dark:border dark:border-[#2bd496]/35 shadow-xs'
                        : 'text-[#526860] dark:text-[#8ea09b] hover:text-[#11221d] dark:hover:text-[#f3efe6] hover:bg-white/70 dark:hover:bg-white/[0.05]'
                    }`}
                  >
                    <Dna size={12} />
                    <span>الطبي</span>
                  </button>
                </div>
              </div>
            </div>
          )}

          {/* Chat Area */}
          {quotaError && (
            <div className="absolute top-16 left-4 right-4 bg-[#b68a38] dark:bg-[#e6c687] text-white dark:text-[#1d1607] p-3.5 rounded-2xl shadow-lg z-50 text-center text-xs font-bold">
              {quotaError}
            </div>
          )}

          {/* Global AIHub Permissions & Device Access Bar across ALL tabs (hidden in Focus mode) */}
          {!isZenMode && (
            <div className="px-2 sm:px-3 pt-1.5 z-20 shrink-0 empty:hidden">
              <Suspense fallback={null}>
                <OpenCodePermissionsBanner compact showDeviceStrip />
              </Suspense>
            </div>
          )}

          {activeTab === 'chat' ? (
            <div className="flex-1 overflow-hidden flex flex-col relative">
              {/* Scroll Progress Bar */}
              <div className="absolute top-0 left-0 right-0 h-0.5 bg-emerald-900/5 dark:bg-white/[0.05] z-20">
                <motion.div 
                  className="h-full bg-[#0d9968] dark:bg-[#2bd496] shadow-[0_0_8px_rgba(43,212,150,0.45)]"
                  style={{ width: `${scrollProgress}%` }}
                  transition={{ type: 'spring', damping: 20, stiffness: 100 }}
                />
              </div>
              
              {/* Live OpenCode Concurrent Session Bar inside Chat when OpenCode is selected */}
              {!isZenMode && localProvider === 'opencode' && openCodeLiveStatus && (
                <div className="px-3 py-1.5 bg-[#0d9968]/8 dark:bg-[#2bd496]/[0.08] border-b border-emerald-900/10 dark:border-[#2bd496]/20 flex flex-wrap items-center justify-between gap-2 text-[10px]">
                  <div className="flex items-center gap-1.5 min-w-0">
                    <span className="w-2 h-2 rounded-full bg-[#0d9968] dark:bg-[#2bd496] shrink-0" />
                    <span className="font-bold text-[#0c7f57] dark:text-[#34f5a8] shrink-0">
                      OpenCode ({openCodeLiveStatus.mode === 'embedded-runtime' ? 'مدمج' : openCodeLiveStatus.apiVersion}):
                    </span>
                    <a
                      href={openCodeLiveStatus.sessionUrl}
                      target="_blank"
                      rel="noopener noreferrer"
                      dir="ltr"
                      className="font-mono text-[#0c7f57] dark:text-[#34f5a8] underline truncate max-w-[200px] sm:max-w-xs"
                      title={openCodeLiveStatus.sessionUrl}
                    >
                      {openCodeLiveStatus.sessionUrl}
                    </a>
                  </div>
                  <button
                    type="button"
                    onClick={() => setActiveTab('opencode')}
                    className="px-2 py-0.5 rounded-lg bg-[#0d8a60] hover:bg-[#0a734f] dark:bg-[#2bd496] dark:text-[#052016] text-white font-bold flex items-center gap-1 shrink-0"
                  >
                    <Terminal size={10} />
                    الكونسول الكامل
                  </button>
                </div>
              )}

              {/* Sequential Lookahead TTS Active Player Strip */}
              {ttsState.status !== 'idle' && (
                <div className="px-3 py-1.5 bg-[#f4f1e8]/95 dark:bg-[#0d1715]/95 border-b border-emerald-900/12 dark:border-[#2bd496]/25 flex flex-wrap items-center justify-between gap-2 text-[11px] z-20 shrink-0" dir="rtl">
                  <div className="flex items-center gap-2 min-w-0">
                    <span className="flex items-center gap-1.5 font-bold text-[#0c7f57] dark:text-[#34f5a8] shrink-0">
                      {ttsState.status === 'loading' ? <Loader2 size={13} className="animate-spin" /> : <Volume2 size={13} className="animate-pulse" />}
                      <span>
                        {ttsState.status === 'loading' ? 'جاري تحضير الصوت' : `قراءة ${ttsState.currentReadableOrdinal} من ${ttsState.totalReadableCount}`}
                      </span>
                    </span>
                    {ttsState.activeContextCategory && (
                      <span className="px-2 py-0.5 rounded-full bg-[#c9a45c]/16 dark:bg-[#e6c687]/12 text-[#8a6523] dark:text-[#e6c687] text-[10px] font-bold">
                        {ttsState.activeContextCategory}
                      </span>
                    )}
                    {ttsState.preparingNextKey && (
                      <span className="text-[10px] text-[#526860] dark:text-[#8ea09b] truncate">
                        · جاري تهيئة الرسالة التالية...
                      </span>
                    )}
                    {ttsState.readyNextKey && (
                      <span className="text-[10px] text-[#0c7f57] dark:text-[#34f5a8] font-medium truncate">
                        · الرسالة التالية جاهزة
                      </span>
                    )}
                  </div>
                  <button
                    type="button"
                    onClick={stopRecitation}
                    className="px-2.5 py-0.5 rounded-lg bg-rose-600/12 hover:bg-rose-600/20 text-rose-700 dark:text-rose-300 font-bold text-[10px] flex items-center gap-1 shrink-0"
                  >
                    <StopCircle size={12} />
                    <span>إيقاف</span>
                  </button>
                </div>
              )}

              {/* Messages */}
              <div 
                ref={scrollRef} 
                onScroll={handleScroll}
                className={`flex-1 overflow-y-auto custom-scrollbar relative ${isZenMode ? 'px-3 pt-10 pb-3 sm:px-6 space-y-4' : 'p-3 sm:p-4 space-y-4'}`}
              >
                {messages.length === 0 && (
                  <div className="min-h-full flex flex-col items-center justify-center text-center space-y-4 p-2 sm:p-4">
                    <motion.div 
                      initial={{ scale: 0.94, opacity: 0 }}
                      animate={{ scale: 1, opacity: 1 }}
                      className="space-y-2.5"
                    >
                      <NoorAtomEmblem className="w-16 h-16 mx-auto" />
                      <div>
                        <h3 className="font-extrabold text-xl bg-gradient-to-l from-[#115e46] via-[#8a6523] to-[#b68a38] dark:from-[#f3dfb0] dark:via-[#e6c687] dark:to-[#caa258] bg-clip-text text-transparent font-vazir">
                          نور - مساعدك الإسلامي
                        </h3>
                        <p className="text-xs text-[#526860] dark:text-[#8ea09b] max-w-xs mx-auto mt-1">
                          مساعدك الإسلامي في التفسير والفقه والعلوم والتلاوة
                        </p>
                      </div>
                    </motion.div>

                    <div className="w-full max-w-2xl grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                      {(() => {
                        const contextSuggestions = [];
                        if (currentContext?.surah && !currentContext.ayah) {
                          contextSuggestions.push(
                            { category: 'تدبر', text: `لخص لي سورة ${currentContext.surah}`, icon: <BookOpen size={15} /> },
                            { category: 'تفسير', text: `مقاصد سورة ${currentContext.surah}`, icon: <Lightbulb size={15} /> }
                          );
                        } else if (currentContext?.surah && currentContext.ayah) {
                          contextSuggestions.push(
                            { category: 'تفسير', text: `اشرح لي الآية ${currentContext.ayah} من سورة ${currentContext.surah}`, icon: <BookOpen size={15} /> },
                            { category: 'تدبر', text: `الدروس المستفادة من هذه الآية`, icon: <Lightbulb size={15} /> }
                          );
                        }
                        
                        const displaySuggestions = [...contextSuggestions, ...shuffledSuggestions].slice(0, 4);

                        return displaySuggestions.map((suggestion, idx) => {
                          const isGold = idx % 2 === 1;
                          return (
                            <motion.button
                              key={idx}
                              initial={{ opacity: 0, y: 8 }}
                              animate={{ opacity: 1, y: 0 }}
                              transition={{ delay: idx * 0.04 }}
                              onClick={() => handleSend(suggestion.text)}
                              className={`flex items-center gap-2.5 px-3 py-3 rounded-2xl transition-all text-right text-xs font-semibold cursor-pointer active:scale-[0.98] ${
                                isGold ? 'noor-card-gold' : 'noor-card-emerald'
                              }`}
                            >
                              <span className={`w-8 h-8 rounded-xl flex items-center justify-center shrink-0 border ${
                                isGold
                                  ? 'bg-[#c9a45c]/16 dark:bg-[#e6c687]/10 border-[#b68a38]/30 dark:border-[#e6c687]/25 text-[#8a6523] dark:text-[#f0d69c]'
                                  : 'bg-[#0d9968]/12 dark:bg-[#2bd496]/10 border-[#0d9968]/25 dark:border-[#2bd496]/25 text-[#0c7f57] dark:text-[#34f5a8]'
                              }`}>
                                {suggestion.icon}
                              </span>
                              <span className="line-clamp-2 leading-snug text-[#11221d] dark:text-[#f3efe6]">{suggestion.text}</span>
                            </motion.button>
                          );
                        });
                      })()}
                    </div>

                    <div className="px-3.5 py-2.5 rounded-2xl bg-white/90 dark:bg-[#101a18]/90 border border-[#b68a38]/25 dark:border-[#e6c687]/20 max-w-xl w-full flex items-center gap-2.5 text-right shadow-xs">
                      <Lightbulb size={15} className="text-[#8a6523] dark:text-[#e6c687] shrink-0" />
                      <p className="text-xs text-[#1e352e] dark:text-[#e8e4da] leading-relaxed">
                        <span className="font-bold text-[#8a6523] dark:text-[#e6c687]">حكمة اليوم: </span>
                        «العلم صيد والكتابة قيده، قيد صيودك بالحبال الواثقة.»
                      </p>
                    </div>
                  </div>
                )}

                {messages.map((m) => {
                  const isErrorMsg = m.role === 'assistant' && typeof m.content === 'string' && m.content.trim().startsWith('⚠️');
                  const isCurrentActive = m.role === 'assistant' && ttsState.activeKey === m.id && ttsState.status !== 'idle';
                  const isCurrentLoading = isCurrentActive && ttsState.status === 'loading';
                  const isCurrentPlaying = isCurrentActive && ttsState.status === 'playing';
                  const isPreparingNext = m.role === 'assistant' && ttsState.preparingNextKey === m.id;
                  const isReadyNext = m.role === 'assistant' && ttsState.readyNextKey === m.id;

                  return (
                    <motion.div
                      key={m.id}
                      initial={{ opacity: 0, y: 10 }}
                      animate={{ opacity: 1, y: 0 }}
                      className={`flex flex-col ${m.role === 'user' ? 'items-start' : 'items-end'}`}
                    >
                      {m.type === 'event' ? (
                        <div className="w-full flex justify-center my-2">
                          <div className="flex items-center gap-2 px-4 py-1.5 bg-white/90 dark:bg-[#101a18]/90 backdrop-blur-md border border-[#b68a38]/25 dark:border-[#e6c687]/25 rounded-full text-xs text-[#7d5a1e] dark:text-[#e6c687] font-medium shadow-xs">
                            {m.eventIconName === 'book' ? <Book size={12} className="text-[#0d9968] dark:text-[#2bd496]" /> : 
                             m.eventIconName === 'sparkles' ? <Sparkles size={12} className="text-[#8a6523] dark:text-[#e6c687]" /> : 
                             <History size={12} />}
                            <span className="line-clamp-2">{typeof m.content === 'string' ? m.content : JSON.stringify(m.content)}</span>
                          </div>
                        </div>
                      ) : m.role === 'user' ? (
                        <div className="px-3.5 py-2.5 rounded-2xl rounded-tr-sm max-w-[85%] sm:max-w-[78%] bg-gradient-to-br from-[#0d8a60] to-[#0a6d4c] dark:from-[#123f31] dark:to-[#0c2c22] text-white dark:text-[#f3efe6] border border-[#0b7853]/30 dark:border-[#2bd496]/35 shadow-xs">
                          <div className="prose prose-sm max-w-none font-vazir text-[13.5px] leading-relaxed text-white prose-invert [&_p]:mb-1.5 [&_p:last-child]:mb-0">
                            <ReactMarkdown remarkPlugins={[remarkGfm]}>{typeof m.content === 'string' ? m.content : JSON.stringify(m.content)}</ReactMarkdown>
                          </div>
                          <MessageAttachmentChips attachments={m.attachments} />
                          <div className="flex items-center justify-between gap-3 mt-1.5 pt-1 border-t border-white/15 text-[10px] text-white/80">
                            <span className="tabular-nums">{new Date(m.timestamp).toLocaleTimeString('ar-EG', { hour: '2-digit', minute: '2-digit' })}</span>
                            <div className="flex items-center gap-0.5">
                              <button type="button" onClick={() => copyToClipboard(m.content, m.id)} className="p-1 rounded-md hover:bg-white/15 transition-colors" title="نسخ" aria-label="نسخ الرسالة">
                                {copiedMsgId === m.id ? <Check size={12} /> : <Copy size={12} />}
                              </button>
                              <button type="button" onClick={() => deleteMessage(m.id)} className="p-1 rounded-md hover:bg-rose-500/35 transition-colors" title="حذف" aria-label="حذف الرسالة">
                                <Trash size={12} />
                              </button>
                            </div>
                          </div>
                        </div>
                      ) : (
                        <div className={`px-3.5 py-3 sm:px-5 sm:py-4 rounded-2xl rounded-tl-sm shadow-sm relative group transition-all max-w-[97%] sm:max-w-[92%] ${
                          isErrorMsg
                            ? 'bg-rose-50/90 dark:bg-rose-950/35 text-rose-900 dark:text-rose-100 border border-rose-200/80 dark:border-rose-500/30'
                            : isCurrentActive
                              ? 'bg-white dark:bg-[#101a18] text-[#11221d] dark:text-[#f3efe6] border border-[#0d9968]/50 dark:border-[#2bd496]/50 ring-1 ring-[#0d9968]/25 dark:ring-[#2bd496]/25'
                              : 'bg-white/95 dark:bg-[#101a18]/95 backdrop-blur-xl text-[#11221d] dark:text-[#f3efe6] border border-emerald-900/12 dark:border-white/[0.08]'
                        }`}>
                          {m.thinking && (
                            <details className="mb-3 rounded-xl bg-[#c9a45c]/10 dark:bg-[#e6c687]/[0.06] border border-[#b68a38]/25 dark:border-[#e6c687]/20 overflow-hidden group/think" dir="rtl">
                              <summary className="flex items-center justify-between px-3 py-1.5 cursor-pointer select-none text-[11px] font-bold text-[#7d5a1e] dark:text-[#f0d69c] hover:bg-[#c9a45c]/15 transition-colors">
                                <span className="flex items-center gap-1.5">
                                  <Lightbulb size={12} className="text-[#8a6523] dark:text-[#e6c687]" />
                                  سير التفكير العميق
                                </span>
                                <ChevronDown size={12} className="transition-transform group-open/think:rotate-180" />
                              </summary>
                              <div className="px-3 py-2 text-xs leading-relaxed text-[#526860] dark:text-[#9fb1ab] border-t border-[#b68a38]/20 dark:border-[#e6c687]/15 whitespace-pre-wrap max-h-56 overflow-y-auto custom-scrollbar">
                                {m.thinking}
                              </div>
                            </details>
                          )}

                          {m.parts && m.parts.filter(p => p.type === 'tool').length > 0 && (
                            <div className="mb-3 space-y-1.5" dir="rtl">
                              {m.parts.filter(p => p.type === 'tool').map((tp) => (
                                <details
                                  key={tp.id}
                                  className="rounded-xl bg-[#0d9968]/8 dark:bg-[#2bd496]/[0.07] border border-[#0d9968]/25 dark:border-[#2bd496]/25 text-xs overflow-hidden"
                                >
                                  <summary className="px-3 py-1.5 cursor-pointer select-none flex items-center justify-between gap-2 font-bold text-[#0c7f57] dark:text-[#34f5a8]">
                                    <span className="flex items-center gap-1.5 min-w-0">
                                      <Terminal size={12} className="text-[#0d9968] dark:text-[#2bd496] shrink-0" />
                                      <span dir="ltr" className="font-mono">{tp.tool || 'tool'}</span>
                                      {tp.state?.title && <span className="opacity-75 font-normal truncate">— {tp.state.title}</span>}
                                    </span>
                                    <span className="text-[10px] font-mono px-1.5 py-0.5 rounded bg-[#0d9968]/15 dark:bg-[#2bd496]/15 shrink-0">
                                      {tp.state?.status || 'completed'}
                                    </span>
                                  </summary>
                                  {(tp.state?.output || tp.state?.error) && (
                                    <pre dir="ltr" className="px-3 py-2 text-[10px] font-mono bg-black/5 dark:bg-black/30 overflow-x-auto max-h-40 whitespace-pre-wrap">
                                      {tp.state?.error || tp.state?.output}
                                    </pre>
                                  )}
                                </details>
                              ))}
                            </div>
                          )}

                          <div className="prose prose-sm max-w-none font-vazir text-[14px] leading-[1.85] text-[#11221d] dark:text-[#f3efe6] dark:prose-invert message-bubble [&_p]:mb-2.5 [&_p:last-child]:mb-0 [&_ul]:my-2 [&_ol]:my-2 [&_li]:my-1 [&_h1,h2,h3]:mt-3 [&_h1,h2,h3]:mb-1.5 [&_blockquote]:my-2.5 [&_blockquote]:border-r-2 [&_blockquote]:border-[#0d9968]/50 [&_blockquote]:pr-3">
                            <ReactMarkdown remarkPlugins={[remarkGfm]}>{typeof m.content === 'string' ? m.content : JSON.stringify(m.content)}</ReactMarkdown>
                          </div>

                          <RichMediaPreview content={typeof m.content === 'string' ? m.content : JSON.stringify(m.content)} variant="midad" />
                          <MessageAttachmentChips attachments={m.attachments} />

                          {m.sources && m.sources.length > 0 && (
                            <div className="mt-3 pt-2.5 border-t border-emerald-900/10 dark:border-white/[0.08]" dir="rtl">
                              <div className="flex items-center gap-1.5 text-[11px] font-bold text-[#0c7f57] dark:text-[#34f5a8] mb-1.5">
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
                                      <div className="text-xs font-bold text-[#0c7f57] dark:text-[#34f5a8] truncate group-hover/src:underline">{source.title}</div>
                                      {source.snippet && <p className="text-[10px] text-[#526860] dark:text-[#9fb1ab] line-clamp-1 mt-0.5">{source.snippet}</p>}
                                    </div>
                                    <ExternalLink size={11} className="text-[#0c7f57] dark:text-[#34f5a8] shrink-0 mt-0.5" />
                                  </a>
                                ))}
                              </div>
                            </div>
                          )}
                          
                          <div className={`flex flex-wrap items-center justify-between gap-2 mt-3 pt-2 border-t ${isErrorMsg ? 'border-rose-200/70 dark:border-rose-500/20' : 'border-emerald-900/10 dark:border-white/[0.08]'}`}>
                            <div className="flex flex-wrap items-center gap-0.5">
                              {audioUrls[m.id] && (
                                <button
                                  type="button"
                                  onClick={() => downloadAudioFile(m.id)}
                                  className="p-1.5 rounded-lg transition-colors bg-[#0d8a60]/12 text-[#0c7f57] dark:bg-[#2bd496]/15 dark:text-[#34f5a8] hover:bg-[#0d8a60]/20"
                                  title="تنزيل التلاوة"
                                  aria-label="تنزيل التلاوة الصوتية"
                                >
                                  <Download size={13} />
                                </button>
                              )}
                              <button type="button" onClick={() => copyToClipboard(m.content, m.id)} className="p-1.5 rounded-lg hover:bg-emerald-900/[0.06] dark:hover:bg-white/[0.08] text-[#526860] dark:text-[#9fb1ab] hover:text-[#0c7f57] dark:hover:text-[#34f5a8] transition-colors" title="نسخ" aria-label="نسخ الرد">
                                {copiedMsgId === m.id ? <Check size={13} className="text-[#0c7f57] dark:text-[#34f5a8]" /> : <Copy size={13} />}
                              </button>
                              {canNativeShare() && (
                                <button
                                  type="button"
                                  onClick={() => shareMessage(m.content)}
                                  className="p-1.5 rounded-lg hover:bg-emerald-900/[0.06] dark:hover:bg-white/[0.08] text-[#526860] dark:text-[#9fb1ab] hover:text-[#0c7f57] dark:hover:text-[#34f5a8] transition-colors"
                                  title="مشاركة"
                                  aria-label="مشاركة الرد"
                                >
                                  <Share2 size={13} />
                                </button>
                              )}
                              <button type="button" onClick={() => regenerateMessage(messages.indexOf(m))} className="p-1.5 rounded-lg hover:bg-emerald-900/[0.06] dark:hover:bg-white/[0.08] text-[#526860] dark:text-[#9fb1ab] hover:text-[#0c7f57] dark:hover:text-[#34f5a8] transition-colors" title="إعادة توليد" aria-label="إعادة توليد الرد">
                                <RefreshCw size={13} />
                              </button>
                              <button
                                type="button"
                                onClick={() => window.dispatchEvent(new CustomEvent('open_spiritual_vision', { detail: { text: m.content } }))}
                                className="p-1.5 rounded-lg hover:bg-emerald-900/[0.06] dark:hover:bg-white/[0.08] text-[#526860] dark:text-[#9fb1ab] hover:text-[#8a6523] dark:hover:text-[#e6c687] transition-colors"
                                title="رؤية بصرية"
                                aria-label="إنشاء رؤية بصرية"
                              >
                                <ImageIcon size={13} />
                              </button>
                              <button
                                type="button"
                                onClick={() => window.dispatchEvent(new CustomEvent('open_typecast', { detail: { text: m.content } }))}
                                className="p-1.5 rounded-lg hover:bg-emerald-900/[0.06] dark:hover:bg-white/[0.08] text-[#526860] dark:text-[#9fb1ab] hover:text-[#8a6523] dark:hover:text-[#e6c687] transition-colors"
                                title="Typecast توليد صوت"
                                aria-label="توليد صوت عبر Typecast"
                              >
                                <AudioLines size={13} />
                              </button>
                              <button type="button" onClick={() => deleteMessage(m.id)} className="p-1.5 rounded-lg hover:bg-rose-500/12 text-[#526860] dark:text-[#9fb1ab] hover:text-rose-600 dark:hover:text-rose-400 transition-colors" title="حذف" aria-label="حذف الرسالة">
                                <Trash size={13} />
                              </button>
                              <div className="flex items-center gap-0.5">
                                <ReadAloud
                                  text={m.content}
                                  voiceName={selectedVoice}
                                  hideDownload
                                  className="gap-0.5"
                                  iconSize={13}
                                  buttonClassName={`p-1.5 rounded-lg transition-colors ${isCurrentActive ? 'bg-[#0d8a60] text-white dark:bg-[#2bd496] dark:text-[#052016]' : 'hover:bg-emerald-900/[0.06] dark:hover:bg-white/[0.08] text-[#526860] dark:text-[#9fb1ab] hover:text-[#0c7f57] dark:hover:text-[#34f5a8]'}`}
                                  onCustomToggle={() => (isCurrentActive ? stopRecitation() : handleAIRecitation(m.id, m.content))}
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
                            
                            <div className="flex flex-wrap items-center gap-2 text-[10px] text-[#526860] dark:text-[#8ea09b] px-1">
                              {m.model && (
                                <span
                                  className={`flex items-center gap-1 font-mono tracking-tight break-all ${
                                    m.model.includes('•') ? 'font-bold text-[#0c7f57] dark:text-[#2bd496]' : 'truncate max-w-[200px]'
                                  }`}
                                  dir="ltr"
                                >
                                  <Cpu size={10} className="shrink-0" />
                                  {m.model}
                                </span>
                              )}
                              <span className="tabular-nums">{new Date(m.timestamp).toLocaleTimeString('ar-EG', { hour: '2-digit', minute: '2-digit' })}</span>
                            </div>
                          </div>
                        </div>
                      )}
                    </motion.div>
                  );
                })}
                
                {isLoading && (
                  <div className="flex justify-end">
                    <div className="bg-white/95 dark:bg-[#101a18] border border-emerald-900/12 dark:border-white/[0.08] px-4 py-3 rounded-2xl rounded-tl-sm shadow-sm">
                      <div className="flex gap-1.5">
                        <motion.div animate={{ scale: [1, 1.25, 1] }} transition={{ repeat: Infinity, duration: 1 }} className="w-2 h-2 bg-[#0d9968] dark:bg-[#2bd496] rounded-full" />
                        <motion.div animate={{ scale: [1, 1.25, 1] }} transition={{ repeat: Infinity, duration: 1, delay: 0.2 }} className="w-2 h-2 bg-[#c9a45c] dark:bg-[#e6c687] rounded-full" />
                        <motion.div animate={{ scale: [1, 1.25, 1] }} transition={{ repeat: Infinity, duration: 1, delay: 0.4 }} className="w-2 h-2 bg-[#0d9968] dark:bg-[#34f5a8] rounded-full" />
                      </div>
                    </div>
                  </div>
                )}
                <div ref={messagesEndRef} />

                {/* Scroll to Bottom Button */}
                <AnimatePresence>
                  {showScrollButton && (
                    <motion.button
                      initial={{ opacity: 0, y: 10, scale: 0.8 }}
                      animate={{ opacity: 1, y: 0, scale: 1 }}
                      exit={{ opacity: 0, y: 10, scale: 0.8 }}
                      onClick={() => scrollToBottom('smooth')}
                      className="sticky bottom-2 left-1/2 -translate-x-1/2 px-3 py-1.5 rounded-full noor-mic-glow text-white dark:text-[#052016] transition-all z-50 flex items-center gap-1 font-bold text-[11px]"
                    >
                      <ArrowDown size={13} />
                      <span>رسائل جديدة</span>
                    </motion.button>
                  )}
                </AnimatePresence>
              </div>
            </div>
          ) : activeTab === 'opencode' ? (
            <Suspense fallback={null}>
              <OpenCodeConsolePanel
                isFocusMode={isZenMode}
                onToggleFocus={() => setIsZenMode(prev => !prev)}
              />
            </Suspense>
          ) : activeTab === 'shared' ? (
            <Suspense fallback={null}>
              <OpenCodeSharedSpacePanel
                activeModel={localProvider === 'opencode' ? (selectedModel.split('|')[1] || 'big-pickle') : 'big-pickle'}
                onMessageCountChange={setSharedCount}
              />
            </Suspense>
          ) : activeTab === 'image' ? (
            <div className="flex-1 p-3 sm:p-4 overflow-y-auto">
              <Suspense fallback={null}>
                <ImageGenerator />
              </Suspense>
            </div>
          ) : (
            <Suspense fallback={null}>
              <AlphaGenomePanel />
            </Suspense>
          )}

          {activeTab === 'chat' && (
            /* Noor Input Area — Razor-thin 1-line bar in Focus Mode */
            <div className={`${isZenMode ? 'px-2 py-1.5 bg-[#fbfaf6]/90 dark:bg-[#0b1412]/90 border-t border-emerald-900/10 dark:border-white/[0.06]' : 'p-2.5 sm:p-3 border-t border-emerald-900/10 dark:border-white/[0.08] bg-[#fbfaf6]/95 dark:bg-[#0b1412]/95'} backdrop-blur-md relative z-10 ${isFullScreen ? 'max-w-4xl mx-auto w-full' : ''}`}>
              {/* Automatic Companion Picker for Medical/Genomic Models */}
              {isMedicalOrGenomicProvider(localProvider) && (
                <MedicalCompanionCard
                  inline
                  instanceId="aihub-inline"
                  medicalModel={selectedModel.split('|')[1] || 'alphafold-db'}
                  onChange={(prov, mod) => setMedicalCompanion({ provider: prov, model: mod })}
                />
              )}

              {/* Context Badge */}
              {!isZenMode && currentContext?.surah && (
                <div className="mb-1.5 flex items-center gap-1.5 text-[10.5px] font-semibold bg-[#c9a45c]/15 dark:bg-[#e6c687]/10 px-2.5 py-1 rounded-lg text-[#7d5a1e] dark:text-[#f0d69c] border border-[#b68a38]/25 dark:border-[#e6c687]/20">
                  <Book size={11} />
                  <span className="font-amiri text-[12px]">سياق البحث: {getSurahDisplayName(currentContext.surah)}، آية {currentContext.ayah}</span>
                </div>
              )}

              {/* Background OpenCode Controls */}
              {!isZenMode && ((isLoading && localProvider === 'opencode') || bgTasks.some(t => t.status === 'running')) && (
                <div className="mb-1.5 flex flex-wrap items-center justify-between gap-1.5 px-2.5 py-1 rounded-lg bg-[#0d9968]/10 dark:bg-[#2bd496]/10 border border-[#0d9968]/25 dark:border-[#2bd496]/25 text-[10px]">
                  <span className="font-bold text-[#0c7f57] dark:text-[#34f5a8] flex items-center gap-1.5">
                    <Loader2 size={11} className="animate-spin" />
                    مهام الخلفية ({bgTasks.filter(t => t.status === 'running').length})
                  </span>
                  <div className="flex items-center gap-1">
                    {isLoading && localProvider === 'opencode' && (
                      <>
                        <button
                          type="button"
                          onClick={handleDetachToBackground}
                          className="px-2 py-0.5 rounded bg-[#0d8a60] dark:bg-[#2bd496] text-white dark:text-[#052016] font-bold flex items-center gap-1"
                        >
                          <Layers size={10} /> متابعة في الخلفية
                        </button>
                        <button
                          type="button"
                          onClick={handleStopOpenCodeStream}
                          className="px-2 py-0.5 rounded bg-rose-600 text-white font-bold"
                        >
                          إيقاف
                        </button>
                      </>
                    )}
                    {!isLoading && bgTasks.filter(t => t.status === 'running').slice(0, 1).map(t => (
                      <button
                        key={t.id}
                        type="button"
                        onClick={() => void cancelOpenCodeTask(t.id).then(() => listOpenCodeTasks().then(setBgTasks)).catch(() => {})}
                        className="px-2 py-0.5 rounded bg-rose-600 text-white font-bold"
                      >
                        إيقاف
                      </button>
                    ))}
                  </div>
                </div>
              )}

              {/* Suggestions */}
              {!isZenMode && (
                <>
                  <FollowUpSuggestionsBar
                    suggestions={followUpSuggestions}
                    isGenerating={isGeneratingFollowUps}
                    disabled={isLoading}
                    variant="noor"
                    onSelect={(prompt) => handleSend(prompt)}
                  />
                  <div className="flex gap-1.5 overflow-x-auto pb-1.5 hide-scrollbar scroll-smooth">
                  {localProvider === 'opencode' && !isLoading && (
                    <button
                      type="button"
                      onClick={() => void handleSendToBackground()}
                      className="shrink-0 flex items-center gap-1 px-2.5 py-1 bg-[#0d8a60] hover:bg-[#0a734f] dark:bg-[#2bd496] dark:text-[#052016] text-white rounded-full text-[11px] font-bold whitespace-nowrap"
                    >
                      <Play size={11} /> تشغيل في الخلفية
                    </button>
                  )}
                  {messages.some(m => m.role === 'assistant' && m.type !== 'event' && m.content?.trim()) && (
                    <button
                      type="button"
                      disabled={isLoading}
                      onClick={() =>
                        handleSend(
                          buildExpandPrompt({
                            assistant: 'noor',
                            messages,
                            surah: currentContext?.surah,
                            ayah: currentContext?.ayah,
                          })
                        )
                      }
                      className="shrink-0 flex items-center gap-1.5 px-3 py-1 rounded-full bg-gradient-to-l from-[#c9a45c] to-[#b68a38] text-white text-[11px] font-bold whitespace-nowrap shadow-xs hover:opacity-95 disabled:opacity-60 transition-opacity"
                    >
                      <Sparkles size={12} />
                      <span>أكثر</span>
                    </button>
                  )}
                  {suggestions.map((s, i) => (
                    <button
                      key={i}
                      onClick={() => handleSend(s.prompt)}
                      className="shrink-0 flex items-center gap-1.5 px-3 py-1 bg-white/90 hover:bg-emerald-50 border border-emerald-900/12 hover:border-[#0d9968]/45 rounded-full text-[11px] font-medium whitespace-nowrap transition-all text-[#1e352e] hover:text-[#0c7f57] dark:bg-[#111b19]/90 dark:hover:bg-[#172824] dark:border-white/[0.11] dark:hover:border-[#2bd496]/45 dark:text-[#e8e4da] dark:hover:text-white"
                    >
                      <span className="text-[#0c7f57] dark:text-[#2bd496]">{s.icon}</span>
                      {s.text}
                    </button>
                  ))}
                </div>
                </>
              )}

              <ChatInput 
                ref={chatInputRef}
                onSendMessage={handleSend}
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
                onFilesSelected={(files) => void fileUploads.handleFilesSelected(files)}
                onToggleAttachmentMode={fileUploads.toggleAttachmentMode}
                onRemoveAttachment={fileUploads.removeAttachment}
                uploadError={fileUploads.uploadError}
                onClearUploadError={() => fileUploads.setUploadError(null)}
              />
            </div>
          )}
        </motion.div>
      )}
    </AnimatePresence>
  );
};
