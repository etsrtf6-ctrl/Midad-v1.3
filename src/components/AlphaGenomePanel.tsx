import React, { useState, useMemo, useEffect } from 'react';
import ReactMarkdown from 'react-markdown';
import remarkGfm from 'remark-gfm';
import {
  Dna,
  Play,
  Copy,
  Check,
  ExternalLink,
  Terminal,
  Code2,
  Loader2,
  AlertCircle,
  Stethoscope,
  Atom,
  FlaskConical,
  Download,
  Globe,
  Lightbulb,
  ChevronDown,
  ChevronUp,
  History,
  Trash2,
  KeyRound,
  Sparkles,
  Brain,
  FileDown,
  ShieldAlert,
  ArrowUpLeft,
} from 'lucide-react';
import {
  predictAlphaGenomeVariant,
  predictAlphaFoldStructure,
  predictAlphaMissenseVariant,
  callAI,
  AlphaFoldPredictionResponse,
  AlphaMissenseResponse,
  ChatFileAttachment,
  WebSource,
  getSavedProviderModel,
  saveProviderModel,
  getDynamicModelsList,
  fetchAllProvidersModels,
  fetchAndUpdateModels,
  getPreferredCompanionProviderAndModel,
  AIProviderKey,
} from '../services/aiService';
import {
  MEDICAL_COMPANION_UPDATED_EVENT,
  formatPairedModelLabel,
} from '../lib/medicalCompanion';
import { safeLocalStorageGet, safeLocalStorageSet, safeCopyToClipboard } from '../lib/utils';
import {
  useChatFileUploads,
  ChatFileUploadButton,
  ChatAttachmentStrip,
  MessageAttachmentChips,
  buildDefaultAttachmentPrompt,
} from './ChatFileAttachments';
import { MedicalCompanionCard } from './MedicalCompanionCard';
import { RichMediaPreview } from './RichMediaPreview';
import { ReadAloud } from './ReadAloud';

export type LabTab = 'medical' | 'alphagenome' | 'alphafold' | 'alphamissense';

interface AlphaGenomePanelProps {
  embedded?: boolean;
}

interface MedicalHistoryItem {
  id: string;
  prompt: string;
  answer: string;
  model: string;
  thinking?: string;
  sources?: WebSource[];
  attachments?: ChatFileAttachment[];
  timestamp: number;
}

const MEDICAL_HISTORY_KEY = 'midad_medical_lab_history_v1';

const TISSUE_PRESETS = [
  { id: 'UBERON:0001157', label: 'القولون المستعرض (UBERON:0001157)' },
  { id: 'UBERON:0000955', label: 'الدماغ (UBERON:0000955)' },
  { id: 'UBERON:0002107', label: 'الكبد (UBERON:0002107)' },
  { id: 'UBERON:0000178', label: 'الدم / الخلايا الدموية (UBERON:0000178)' },
  { id: 'CL:0001054', label: 'خلايا الدم وحيدة النواة CD14+ (CL:0001054)' },
];

const ALPHAGENOME_VARIANT_PRESETS = [
  { label: 'COL6A3 (chr2:219243701 C>T)', chr: 'chr2', pos: '219243701', ref: 'C', alt: 'T' },
  { label: 'BRAF V600E (chr7:140753336 A>T)', chr: 'chr7', pos: '140753336', ref: 'A', alt: 'T' },
  { label: 'TP53 R248Q (chr17:7674220 C>T)', chr: 'chr17', pos: '7674220', ref: 'C', alt: 'T' },
  { label: 'LDLR (chr19:11105588 G>A)', chr: 'chr19', pos: '11105588', ref: 'G', alt: 'A' },
];

const OUTPUT_OPTIONS = ['RNA_SEQ', 'ATAC_SEQ', 'DNase', 'CHIP_HISTONE', 'CAGE'];

const ALPHAFOLD_PRESETS = [
  { id: 'P00520', label: 'P00520 (ABL1)' },
  { id: 'P04637', label: 'P04637 (TP53)' },
  { id: 'P38398', label: 'P38398 (BRCA1)' },
  { id: 'P01308', label: 'P01308 (الأنسولين INS)' },
  { id: 'P15056', label: 'P15056 (BRAF)' },
];

const ALPHAMISSENSE_PRESETS = [
  { id: 'chr7:140753336:A>T', label: 'BRAF V600E (chr7:140753336:A>T)' },
  { id: 'rs113488022', label: 'dbSNP rs113488022 (BRAF)' },
  { id: 'rs11571833', label: 'dbSNP rs11571833 (BRCA2)' },
  { id: 'chr17:7674220:C>T', label: 'TP53 R248Q (chr17:7674220:C>T)' },
];

const MEDICAL_MODELS = [
  { id: 'alphafold-db', name: 'AlphaFold DB (توقع بنية البروتين - UniProt / اسم الجين)', route: 'مجاني · مباشر + مرافق' },
  { id: 'alphamissense-vep', name: 'AlphaMissense VEP (تحليل ضراوة الطفرات النقطية)', route: 'مجاني · مباشر + مرافق' },
  { id: 'google/medgemma-4b-it', name: 'MedGemma 4B (متعدد الوسائط - نصوص وصور طبية)', route: 'Hugging Face / Vertex AI' },
  { id: 'google/medgemma-1.5-4b-it', name: 'MedGemma 1.5 4B (الإصدار المحدّث)', route: 'Hugging Face / Vertex AI' },
  { id: 'google/medgemma-27b-text-it', name: 'MedGemma 27B Text (للفهم السريري العميق)', route: 'Hugging Face / Vertex AI' },
  { id: 'google/txgemma-9b-chat', name: 'TxGemma 9B Chat (اكتشاف الأدوية والعلاجات)', route: 'Hugging Face' },
  { id: 'google/txgemma-27b-chat', name: 'TxGemma 27B Chat (العلاجات المتقدمة)', route: 'Hugging Face' },
  { id: 'medlm-medium', name: 'MedLM Medium / Med-PaLM 2', route: 'Google Cloud Vertex AI' },
  { id: 'medlm-large', name: 'MedLM Large', route: 'Google Cloud Vertex AI' },
];

const MEDICAL_QUICK_PROMPTS = [
  {
    label: 'تحليل فحص دم شامل',
    prompt: 'قمت بإرفاق أو إدخال نتائج تحليل الدم (CBC ووظائف الكبد والكلى). فضلاً حلّل القيم المرجعية وحدد أي مؤشرات تستدعي المتابعة مع الطبيب.',
  },
  {
    label: 'التفاعلات الدوائية',
    prompt: 'ما التفاعلات الدوائية المحتملة والتحذيرات السريرية عند الجمع بين الميتفورمين (Metformin) ومضادات الالتهاب غير الستيرويدية؟',
  },
  {
    label: 'تقرير أشعة / صورة طبية',
    prompt: 'اشرح المصطلحات الواردة في تقرير الأشعة المرفق بأسلوب عربي مبسط ودقيق، وما الأسئلة التي ينبغي طرحها على الطبيب المختص؟',
  },
  {
    label: 'تفسير طفرة جينية',
    prompt: 'ما الدلالة السريرية لطفرة BRAF V600E وكيف يُستفاد منها في الطب الدقيق والعلاجات الموجّهة؟',
  },
];

const HAI_DEF_CATALOG = [
  {
    name: 'MedSigLIP',
    id: 'google/medsiglip-448',
    scope: 'ترميز الصور الطبية والنصوص (الأشعة، الجلدية، الأمراض، العيون)',
    samplePrompt: 'حلل الصورة الطبية المرفقة باستخدام معايير التصوير التشخيصي (أشعة / جلدية / شبكية) مع تلخيص الملاحظات السريرية المحتملة.',
  },
  {
    name: 'HeAR',
    id: 'google/hear',
    scope: 'تحليل الأصوات الصحية والتنفسية (السعال والتنفس)',
    samplePrompt: 'ما المعايير السريرية التي يقيّم بها الطبيب الأصوات التنفسية والسعال المزمن لتفريق الربو عن التهاب الشعب الهوائية؟',
  },
  {
    name: 'CXR Foundation',
    id: 'google/cxr-foundation',
    scope: 'تضمينات صور أشعة الصدر التشخيصية',
    samplePrompt: 'أرفقت صورة أو وصفاً لأشعة الصدر (CXR): ما الخطوات المنهجية لقراءة الحقول الرئوية والقلب والحجاب الحاجز؟',
  },
  {
    name: 'Derm Foundation',
    id: 'google/derm-foundation',
    scope: 'تحليل الصور الجلدية وتصنيف الآفات',
    samplePrompt: 'ما معايير الفحص السريري للآفات الجلدية (قاعدة ABCDE) ومتى يستلزم الأمر فحصاً جلدياً متخصصاً بالمنظار؟',
  },
  {
    name: 'Path Foundation',
    id: 'google/path-foundation',
    scope: 'علم الأمراض الرقمي وشرائح الأنسجة المرضية',
    samplePrompt: 'ساعدني على فهم مصطلحات تقرير خزعة الأنسجة المرضية (Histopathology) المرفق وما تعنيه الدرجات والتصنيفات فيه.',
  },
  {
    name: 'MedASR',
    id: 'google/medasr',
    scope: 'التعرف الصوتي على الإملاء الطبي',
    samplePrompt: 'رتّب الملاحظات السريرية التالية في صيغة تقرير SOAP طبي منظم (الشكوى، الفحص، التقييم، الخطة).',
  },
];

type AlphaGenomeVersion = 'alphagenome-2' | 'alphagenome-1' | 'alphagenome-atlas';

const isAlphaGenomeVersion = (val?: string | null): val is AlphaGenomeVersion => {
  return val === 'alphagenome-2' || val === 'alphagenome-1' || val === 'alphagenome-atlas';
};

function getPlddtBadge(score: number) {
  if (score >= 90) return { label: 'ثقة عالية جداً', bar: 'bg-sky-600', text: 'text-sky-700 dark:text-sky-300' };
  if (score >= 70) return { label: 'ثقة عالية', bar: 'bg-emerald-600', text: 'text-emerald-700 dark:text-emerald-300' };
  if (score >= 50) return { label: 'ثقة متوسطة', bar: 'bg-amber-500', text: 'text-amber-700 dark:text-amber-300' };
  return { label: 'ثقة منخفضة', bar: 'bg-rose-500', text: 'text-rose-700 dark:text-rose-300' };
}

function getAlphaMissenseBadge(score?: number | null, cls?: string | null) {
  const s = typeof score === 'number' ? score : null;
  const c = (cls || '').toLowerCase();
  if (c.includes('pathogenic') || (s !== null && s >= 0.564)) {
    return { label: 'ممرِض محتمل (Pathogenic)', bar: 'bg-rose-600', text: 'text-rose-700 dark:text-rose-300', box: 'border-rose-200 dark:border-rose-800/50 bg-rose-50/60 dark:bg-rose-950/20' };
  }
  if (c.includes('ambiguous') || (s !== null && s >= 0.34)) {
    return { label: 'غير حاسم (Ambiguous)', bar: 'bg-amber-500', text: 'text-amber-700 dark:text-amber-300', box: 'border-amber-200 dark:border-amber-800/50 bg-amber-50/60 dark:bg-amber-950/20' };
  }
  return { label: 'حميد غالباً (Benign)', bar: 'bg-emerald-600', text: 'text-emerald-700 dark:text-emerald-300', box: 'border-emerald-200 dark:border-emerald-800/50 bg-emerald-50/60 dark:bg-emerald-950/20' };
}

export const AlphaGenomePanel: React.FC<AlphaGenomePanelProps> = ({ embedded = false }) => {
  const [activeTab, setActiveTab] = useState<LabTab>(() => {
    const saved = safeLocalStorageGet('alphagenome_lab_tab') as LabTab | null;
    if (saved === 'alphagenome' || saved === 'alphafold' || saved === 'alphamissense' || saved === 'medical') {
      return saved;
    }
    return 'medical';
  });

  // AlphaGenome State
  const [apiKey, setApiKey] = useState(() => safeLocalStorageGet('alphagenome_api_key') || '');
  const [showAgKeyPanel, setShowAgKeyPanel] = useState(false);
  const [chromosome, setChromosome] = useState('chr2');
  const [position, setPosition] = useState('219243701');
  const [refBase, setRefBase] = useState('C');
  const [altBase, setAltBase] = useState('T');
  const [customInterval, setCustomInterval] = useState('');
  const [tissue, setTissue] = useState('UBERON:0001157');
  const [selectedOutputs, setSelectedOutputs] = useState<string[]>(['RNA_SEQ']);
  const [modelVersion, setModelVersion] = useState<AlphaGenomeVersion>(() => {
    const savedAg = getSavedProviderModel('alphagenome', 'midad');
    if (isAlphaGenomeVersion(savedAg)) return savedAg;
    const savedMed = getSavedProviderModel('deepmind_med', 'midad');
    if (isAlphaGenomeVersion(savedMed)) return savedMed;
    return 'alphagenome-2';
  });
  const [codeTab, setCodeTab] = useState<'python' | 'rest'>('python');
  const [copiedCode, setCopiedCode] = useState(false);
  const [copiedResult, setCopiedResult] = useState(false);
  const copiedCodeTimerRef = React.useRef<ReturnType<typeof setTimeout> | null>(null);
  const copiedResultTimerRef = React.useRef<ReturnType<typeof setTimeout> | null>(null);

  React.useEffect(() => {
    return () => {
      if (copiedCodeTimerRef.current) clearTimeout(copiedCodeTimerRef.current);
      if (copiedResultTimerRef.current) clearTimeout(copiedResultTimerRef.current);
    };
  }, []);

  const [isLoading, setIsLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [result, setResult] = useState<{ endpointUsed: string; prediction: any; payload: any } | null>(null);

  // AlphaFold DB State
  const [uniprotInput, setUniprotInput] = useState(() => safeLocalStorageGet('alphafold_uniprot_id') || 'P00520');
  const [afLoading, setAfLoading] = useState(false);
  const [afError, setAfError] = useState<string | null>(null);
  const [afResult, setAfResult] = useState<AlphaFoldPredictionResponse | null>(null);

  // AlphaMissense VEP State
  const [amVariant, setAmVariant] = useState(() => safeLocalStorageGet('alphamissense_variant') || 'chr7:140753336:A>T');
  const [amLoading, setAmLoading] = useState(false);
  const [amError, setAmError] = useState<string | null>(null);
  const [amResult, setAmResult] = useState<AlphaMissenseResponse | null>(null);

  // Medical / Vertex / HF State
  const [medModel, setMedModel] = useState(() => {
    return getSavedProviderModel('deepmind_med', 'midad') || 'google/medgemma-4b-it';
  });
  const [medicalCompanion, setMedicalCompanion] = useState<{ provider: AIProviderKey; model: string }>(
    () => getPreferredCompanionProviderAndModel()
  );
  useEffect(() => {
    const syncCompanion = () => setMedicalCompanion(getPreferredCompanionProviderAndModel());
    window.addEventListener(MEDICAL_COMPANION_UPDATED_EVENT, syncCompanion);
    return () => window.removeEventListener(MEDICAL_COMPANION_UPDATED_EVENT, syncCompanion);
  }, []);
  const [medPrompt, setMedPrompt] = useState(
    'ما هي الأعراض الشائعة لالتهاب الرئة وما المؤشرات السريرية التي تستدعي التقييم الطبي العاجل؟'
  );
  const [hfKey, setHfKey] = useState(() => safeLocalStorageGet('hf_api_key') || '');
  const [vertexProject, setVertexProject] = useState(() => safeLocalStorageGet('vertex_project_id') || '');
  const [vertexLocation, setVertexLocation] = useState(() => safeLocalStorageGet('vertex_location') || 'us-central1');
  const [vertexToken, setVertexToken] = useState(() => safeLocalStorageGet('vertex_access_token') || '');
  const [showCloudCreds, setShowCloudCreds] = useState(false);
  const [enableWebSearch, setEnableWebSearch] = useState(false);
  const [enableDeepThinking, setEnableDeepThinking] = useState(false);
  const [disableAutoFallback, setDisableAutoFallback] = useState(() => {
    return safeLocalStorageGet('midad_disable_auto_fallback') === 'true';
  });
  const handleToggleAutoFallback = (val: boolean) => {
    setDisableAutoFallback(val);
    safeLocalStorageSet('midad_disable_auto_fallback', String(val));
    window.dispatchEvent(new CustomEvent('midad_fallback_changed', { detail: val }));
  };
  useEffect(() => {
    const onFallbackChanged = (ev: Event) => {
      const detail = (ev as CustomEvent<boolean>).detail;
      if (typeof detail === 'boolean') {
        setDisableAutoFallback(detail);
      } else {
        setDisableAutoFallback(safeLocalStorageGet('midad_disable_auto_fallback') === 'true');
      }
    };
    window.addEventListener('midad_fallback_changed', onFallbackChanged);
    return () => window.removeEventListener('midad_fallback_changed', onFallbackChanged);
  }, []);
  const [medLoading, setMedLoading] = useState(false);
  const [medError, setMedError] = useState<string | null>(null);
  const [medAnswer, setMedAnswer] = useState<MedicalHistoryItem | null>(null);
  const [showMedHistory, setShowMedHistory] = useState(false);
  const [isDraggingFiles, setIsDraggingFiles] = useState(false);
  const [medHistory, setMedHistory] = useState<MedicalHistoryItem[]>(() => {
    try {
      const raw = safeLocalStorageGet(MEDICAL_HISTORY_KEY);
      if (raw) {
        const parsed = JSON.parse(raw);
        return Array.isArray(parsed) ? parsed : [];
      }
    } catch {
      // ignore invalid JSON
    }
    return [];
  });

  const {
    attachments,
    uploading,
    isUploading,
    defaultMode,
    setDefaultMode,
    uploadError,
    setUploadError,
    handleFilesSelected,
    toggleAttachmentMode,
    removeAttachment,
    clearAttachments,
  } = useChatFileUploads('read');

  useEffect(() => {
    safeLocalStorageSet('alphagenome_lab_tab', activeTab);
  }, [activeTab]);

  useEffect(() => {
    try {
      safeLocalStorageSet(MEDICAL_HISTORY_KEY, JSON.stringify(medHistory.slice(0, 15)));
    } catch {
      // ignore quota errors
    }
  }, [medHistory]);

  const [modelsVersion, setModelsVersion] = useState(0);

  useEffect(() => {
    const onModelsUpdated = () => setModelsVersion((v) => v + 1);
    const onProviderModelUpdated = (e: Event) => {
      const detail = (e as CustomEvent)?.detail as { provider?: AIProviderKey; model?: string } | undefined;
      if (!detail?.provider || !detail?.model) return;
      if (detail.provider === 'alphagenome') {
        setModelVersion(detail.model as AlphaGenomeVersion);
      } else if (detail.provider === 'deepmind_med') {
        if (isAlphaGenomeVersion(detail.model)) {
          setModelVersion(detail.model);
        }
        setMedModel(detail.model);
      }
    };
    window.addEventListener('models_updated', onModelsUpdated);
    window.addEventListener('provider_model_updated', onProviderModelUpdated);
    return () => {
      window.removeEventListener('models_updated', onModelsUpdated);
      window.removeEventListener('provider_model_updated', onProviderModelUpdated);
    };
  }, []);

  const dynamicAlphaGenomeModels = useMemo(() => {
    void modelsVersion;
    return getDynamicModelsList('alphagenome');
  }, [modelsVersion]);

  const dynamicMedicalModels = useMemo(() => {
    void modelsVersion;
    const medMetaMap = new Map(MEDICAL_MODELS.map((m) => [m.id, m]));
    const liveIds = getDynamicModelsList('deepmind_med');
    const mergedIds = Array.from(
      new Set(['alphafold-db', 'alphamissense-vep', ...liveIds, ...MEDICAL_MODELS.map((m) => m.id)])
    );
    return mergedIds.map((id) => {
      const existing = medMetaMap.get(id);
      return existing || { id, name: id, route: 'Live Official API' };
    });
  }, [modelsVersion]);

  const computedInterval = useMemo(() => {
    if (customInterval.trim()) return customInterval.trim();
    const posNum = Math.max(1, parseInt(position, 10) || 219243701);
    const halfMb = 524288;
    const start = Math.max(0, posNum - halfMb);
    const end = start + 1048576;
    return `${chromosome || 'chr2'}:${start}-${end}`;
  }, [chromosome, position, customInterval]);

  const variantString = `${chromosome || 'chr2'}:${position || '219243701'}:${refBase || 'C'}>${altBase || 'T'}`;

  const toggleOutput = (opt: string) => {
    setSelectedOutputs((prev) =>
      prev.includes(opt)
        ? prev.length > 1
          ? prev.filter((item) => item !== opt)
          : prev
        : [...prev, opt]
    );
  };

  const handleApiKeyChange = (val: string) => {
    setApiKey(val);
    safeLocalStorageSet('alphagenome_api_key', val.trim());
  };

  const handleRunPrediction = async () => {
    if (isLoading) return;
    setIsLoading(true);
    setError(null);
    setResult(null);
    try {
      const response = await predictAlphaGenomeVariant({
        apiKey: apiKey.trim() || undefined,
        interval: computedInterval,
        variant: variantString,
        tissues: [tissue.trim() || 'UBERON:0001157'],
        outputs: selectedOutputs,
        model: modelVersion,
      });
      setResult(response);
    } catch (err: any) {
      setError(err?.message || 'فشل الاتصال بواجهة AlphaGenome API');
    } finally {
      setIsLoading(false);
    }
  };

  const handleRunAlphaFold = async (targetId?: string) => {
    const query = (targetId || uniprotInput).trim();
    if (!query || afLoading) return;
    setUniprotInput(query);
    safeLocalStorageSet('alphafold_uniprot_id', query);
    setAfLoading(true);
    setAfError(null);
    setAfResult(null);
    try {
      const res = await predictAlphaFoldStructure(query);
      setAfResult(res);
    } catch (err: any) {
      setAfError(err?.message || 'تعذر جلب بنية البروتين من AlphaFold DB');
    } finally {
      setAfLoading(false);
    }
  };

  const handleRunAlphaMissense = async (targetVar?: string) => {
    const query = (targetVar || amVariant).trim();
    if (!query || amLoading) return;
    setAmVariant(query);
    safeLocalStorageSet('alphamissense_variant', query);
    setAmLoading(true);
    setAmError(null);
    setAmResult(null);
    try {
      const res = await predictAlphaMissenseVariant(query);
      setAmResult(res);
    } catch (err: any) {
      setAmError(err?.message || 'تعذر الاستعلام من Ensembl VEP + AlphaMissense');
    } finally {
      setAmLoading(false);
    }
  };

  const handleRunMedicalModel = async (overridePrompt?: string) => {
    const effectivePrompt = (overridePrompt ?? medPrompt).trim() || (attachments.length > 0 ? buildDefaultAttachmentPrompt(attachments) : '');
    if (!effectivePrompt || medLoading || isUploading) return;
    if (overridePrompt) setMedPrompt(overridePrompt);
    const currentAttachments = [...attachments];
    setMedLoading(true);
    setMedError(null);
    setMedAnswer(null);
    try {
      const res = await callAI(
        'deepmind_med',
        [
          {
            role: 'user',
            content: effectivePrompt,
            attachments: currentAttachments.length > 0 ? currentAttachments : undefined,
          },
        ],
        medModel,
        {
          enableWebSearch,
          enableDeepThinking,
          disableAutoFallback,
          companionProvider: medicalCompanion.provider,
          companionModel: medicalCompanion.model,
        }
      );
      const item: MedicalHistoryItem = {
        id: `med-${Date.now()}`,
        prompt: effectivePrompt,
        answer: res.content,
        model: res.model,
        thinking: res.thinking,
        sources: res.sources,
        attachments: currentAttachments.length > 0 ? currentAttachments : undefined,
        timestamp: Date.now(),
      };
      setMedAnswer(item);
      setMedHistory((prev) => [item, ...prev].slice(0, 15));
      if (currentAttachments.length > 0) {
        clearAttachments();
      }
    } catch (err: any) {
      setMedError(err?.message || 'تعذر تنفيذ الاستعلام الطبي');
    } finally {
      setMedLoading(false);
    }
  };

  const pythonSnippet = useMemo(() => {
    if (activeTab === 'alphafold') {
      return `import requests

uniprot_id = "${uniprotInput.trim() || 'P00520'}"
api_url = f"https://alphafold.ebi.ac.uk/api/prediction/{uniprot_id}"
response = requests.get(api_url, headers={"Accept": "application/json"})
prediction_data = response.json()
print("Model:", prediction_data[0]["entryId"], "pLDDT:", prediction_data[0]["globalMetricValue"])`;
    }
    if (activeTab === 'alphamissense') {
      return `import requests

variant = "${amVariant.trim() || 'rs113488022'}"
# استخدام Ensembl VEP REST API مع معامل AlphaMissense=1
url = "https://rest.ensembl.org/vep/human/region/7:140753336-140753336:1/T?AlphaMissense=1"
r = requests.get(url, headers={"Content-Type": "application/json", "Accept": "application/json"})
data = r.json()
print(data[0]["transcript_consequences"][0].get("alphamissense"))`;
    }
    if (activeTab === 'medical') {
      if (medModel.startsWith('medlm')) {
        return `# Google Cloud Vertex AI — MedLM / Med-PaLM 2
# Endpoint: POST https://${vertexLocation}-aiplatform.googleapis.com/v1/projects/${vertexProject || 'YOUR_PROJECT_ID'}/locations/${vertexLocation}/publishers/google/models/${medModel}:predict
import vertexai
from vertexai.language_models import TextGenerationModel

vertexai.init(project="${vertexProject || 'YOUR_PROJECT_ID'}", location="${vertexLocation}")
model = TextGenerationModel.from_pretrained("${medModel}")
response = model.predict("""${medPrompt.slice(0, 80)}""")
print(response.text)`;
      }
      return `# Google MedGemma / TxGemma عبر Hugging Face (transformers >= 4.50.0)
from transformers import AutoTokenizer, AutoModelForCausalLM

model_id = "${medModel}"
tokenizer = AutoTokenizer.from_pretrained(model_id)
model = AutoModelForCausalLM.from_pretrained(model_id, device_map="auto")

# أو عبر Vertex AI SDK:
# from vertexai.generative_models import GenerativeModel
# model = GenerativeModel("medgemma")`;
    }
    return `import os
from alphagenome.data import genome
${modelVersion === 'alphagenome-2' ? 'from alphagenome.models.v2 import dna_client' : 'from alphagenome.models import dna_client'}

api_key = os.environ.get("ALPHAGENOME_API_KEY")
dna_model = dna_client.create(api_key)

variant = genome.Variant(
    chromosome='${chromosome}',
    position=${parseInt(position, 10) || 219243701},
    reference_bases='${refBase}',
    alternate_bases='${altBase}',
)
interval = variant.reference_interval.resize(dna_client.SEQUENCE_LENGTH_1MB)

output = dna_model.predict_variant(
    interval=interval,
    variant=variant,
    requested_outputs=[${selectedOutputs.map((o) => `dna_client.OutputType.${o.toUpperCase() === 'EXPRESSION' ? 'RNA_SEQ' : o.toUpperCase()}`).join(', ')}],
    condition='${tissue}',
)
print(output)`;
  }, [activeTab, uniprotInput, amVariant, medModel, medPrompt, vertexLocation, vertexProject, modelVersion, chromosome, position, refBase, altBase, selectedOutputs, tissue]);

  const restSnippet = useMemo(() => {
    if (activeTab === 'alphafold') {
      return `curl -s "https://alphafold.ebi.ac.uk/api/prediction/${uniprotInput.trim() || 'P00520'}" \\
  -H "Accept: application/json" | jq '.[0] | {entryId, globalMetricValue, pdbUrl}'`;
    }
    if (activeTab === 'alphamissense') {
      return `curl -s "https://rest.ensembl.org/vep/human/region/7:140753336-140753336:1/T?AlphaMissense=1" \\
  -H "Accept: application/json" | jq '.[0].transcript_consequences[0].alphamissense'`;
    }
    if (activeTab === 'medical') {
      return `curl -X POST \\
  "https://${vertexLocation}-aiplatform.googleapis.com/v1/projects/${vertexProject || '{PROJECT_ID}'}/locations/${vertexLocation}/publishers/google/models/${medModel.replace(/^google\//, '')}:${medModel.startsWith('medlm') ? 'predict' : 'generateContent'}" \\
  -H "Authorization: Bearer $(gcloud auth print-access-token)" \\
  -H "Content-Type: application/json" \\
  -d '{"instances": [{"prompt": "${medPrompt.slice(0, 60)}"}]}'`;
    }
    const apiOrigin = typeof window !== 'undefined' ? window.location.origin : 'https://ais-pre-dku4ddxeorkn5fkujnbkqg-488364825518.europe-west2.run.app';
    return `# عنوان خادم AlphaGenome gRPC الرسمي: dns:///gdmscience.googleapis.com:443
curl -X POST ${apiOrigin}/api/alphagenome/predict_variant \\
  -H "Content-Type: application/json" \\
  -d '${JSON.stringify(
    {
      apiKey: '${ALPHAGENOME_API_KEY}',
      interval: computedInterval,
      variant: variantString,
      tissues: [tissue],
      outputs: selectedOutputs,
      model: modelVersion,
    },
    null,
    2
  )}'`;
  }, [activeTab, uniprotInput, medModel, medPrompt, vertexLocation, vertexProject, computedInterval, variantString, tissue, selectedOutputs, modelVersion]);

  const copySnippet = () => {
    void safeCopyToClipboard(codeTab === 'python' ? pythonSnippet : restSnippet);
    setCopiedCode(true);
    if (copiedCodeTimerRef.current) clearTimeout(copiedCodeTimerRef.current);
    copiedCodeTimerRef.current = setTimeout(() => setCopiedCode(false), 2000);
  };

  const copyTextPayload = (text: string) => {
    void safeCopyToClipboard(text);
    setCopiedResult(true);
    if (copiedResultTimerRef.current) clearTimeout(copiedResultTimerRef.current);
    copiedResultTimerRef.current = setTimeout(() => setCopiedResult(false), 2000);
  };

  const downloadJsonReport = (filename: string, data: unknown) => {
    const blob = new Blob([JSON.stringify(data, null, 2)], { type: 'application/json;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = filename;
    document.body.appendChild(a);
    a.click();
    a.remove();
    URL.revokeObjectURL(url);
  };

  const downloadMarkdownReport = (filename: string, text: string) => {
    const blob = new Blob([text], { type: 'text/markdown;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = filename;
    document.body.appendChild(a);
    a.click();
    a.remove();
    URL.revokeObjectURL(url);
  };

  const jumpToMedicalConsult = (promptText: string) => {
    setActiveTab('medical');
    setMedPrompt(promptText);
    handleRunMedicalModel(promptText);
  };

  const tabItems: { id: LabTab; label: string; icon: React.ComponentType<{ size?: number }> }[] = [
    { id: 'medical', label: 'الاستشارة الطبية', icon: Stethoscope },
    { id: 'alphagenome', label: 'AlphaGenome', icon: Dna },
    { id: 'alphafold', label: 'AlphaFold DB', icon: Atom },
    { id: 'alphamissense', label: 'AlphaMissense', icon: FlaskConical },
  ];

  return (
    <div
      className={`flex-1 overflow-y-auto custom-scrollbar bg-[#f7f4ec] dark:bg-[#08100f] text-[#111c19] dark:text-[#f3efe6] ${
        embedded ? 'p-2.5 sm:p-4' : 'p-3 sm:p-5'
      }`}
      dir="rtl"
    >
      <div className="max-w-6xl mx-auto space-y-4">
        {/* Platform-Harmonized Header & Segmented Navigation */}
        <div className="relative overflow-hidden rounded-2xl border border-emerald-900/12 dark:border-[#e6c687]/25 bg-gradient-to-l from-[#f4f1e8] via-[#fbfaf6] to-[#f2faf6] dark:from-[#0b1412] dark:via-[#0d1715] dark:to-[#101a18] p-3.5 sm:p-4 shadow-xs">
          <div className="islamic-pattern absolute inset-0 opacity-45 pointer-events-none" />
          <div className="relative flex flex-col lg:flex-row lg:items-center justify-between gap-3">
            <div className="flex items-center gap-3 min-w-0">
              <div className="relative w-10 h-10 rounded-xl bg-gradient-to-br from-[#0d8a60] to-[#0a6d4c] dark:from-[#2bd496] dark:to-[#0d8a60] flex items-center justify-center text-white dark:text-[#052016] shadow-sm shrink-0">
                <Stethoscope size={19} className="relative z-10" />
                <svg viewBox="0 0 40 40" className="absolute inset-0 w-full h-full opacity-25 pointer-events-none" fill="none" stroke="currentColor" strokeWidth="1.2">
                  <rect x="8" y="8" width="24" height="24" rx="2" />
                  <rect x="8" y="8" width="24" height="24" rx="2" transform="rotate(45 20 20)" />
                </svg>
              </div>
              <div className="min-w-0">
                <div className="flex items-center gap-2 flex-wrap">
                  <h2 className="text-sm sm:text-base font-bold font-kufi text-[#111c19] dark:text-[#f3efe6] truncate">
                    المختبر الطبي والجيني المتكامل
                  </h2>
                  <span className="text-[11px] font-semibold text-[#0c7f57] dark:text-[#2bd496]">
                    منظومة مداد الرحمن للعلوم الحيوية
                  </span>
                </div>
                <p className="text-[11px] text-[#526860] dark:text-[#8ea09b] truncate mt-0.5">
                  MedGemma · TxGemma · MedLM · AlphaGenome gRPC · AlphaFold DB · AlphaMissense VEP
                </p>
              </div>
            </div>

            {/* Segmented Lab Tabs */}
            <div className="flex items-center gap-1 p-1 bg-[#f4f1e8] dark:bg-[#08100f]/75 rounded-xl border border-emerald-900/12 dark:border-white/[0.08] overflow-x-auto hide-scrollbar shrink-0">
              {tabItems.map((t) => {
                const Icon = t.icon;
                const active = activeTab === t.id;
                return (
                  <button
                    key={t.id}
                    type="button"
                    onClick={() => setActiveTab(t.id)}
                    className={`px-2.5 sm:px-3 py-1.5 rounded-lg text-xs font-bold flex items-center gap-1.5 whitespace-nowrap shrink-0 transition-all ${
                      active
                        ? 'bg-[#0d8a60] text-white dark:bg-[#2bd496] dark:text-[#052016] shadow-xs'
                        : 'text-[#111c19]/80 dark:text-[#9fb1ab] hover:bg-[#fbfaf6] dark:hover:bg-white/[0.06] hover:text-[#111c19] dark:hover:text-[#f3efe6]'
                    }`}
                  >
                    <Icon size={14} />
                    {t.label}
                  </button>
                );
              })}
            </div>
          </div>
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-12 gap-4 items-start">
          {/* Primary Clinical / Genomic Workspace */}
          <div className="lg:col-span-6 space-y-3.5 bg-[#fbfaf6] dark:bg-[#0d1715] p-4 sm:p-5 rounded-2xl border border-emerald-900/12 dark:border-white/[0.08] shadow-xs">
            {/* TAB 1: MEDICAL CONSULTATION */}
            {activeTab === 'medical' && (
              <>
                <div className="flex items-center justify-between gap-2 flex-wrap">
                  <h3 className="text-sm font-bold font-kufi text-[#111c19] dark:text-[#f3efe6] flex items-center gap-2">
                    <Stethoscope size={16} className="text-[#0c7f57] dark:text-[#2bd496]" />
                    الاستشارة الطبية وتحليل الملفات السريرية
                  </h3>
                  <div className="flex items-center gap-1.5">
                    <button
                      type="button"
                      onClick={() => setShowMedHistory((v) => !v)}
                      className={`px-2.5 py-1 rounded-lg text-[11px] font-bold flex items-center gap-1 border transition-colors ${
                        showMedHistory
                          ? 'bg-[#8a6523] text-white border-[#8a6523] dark:bg-[#e6c687] dark:text-[#052016] dark:border-[#e6c687]'
                          : 'bg-[#f4f1e8] dark:bg-[#101a18] text-[#111c19] dark:text-[#f3efe6] border-emerald-900/12 dark:border-white/[0.08] hover:border-[#b68a38]/50'
                      }`}
                    >
                      <History size={12} />
                      <span>السجل ({medHistory.length})</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => setShowCloudCreds((v) => !v)}
                      className={`px-2.5 py-1 rounded-lg text-[11px] font-bold flex items-center gap-1 border transition-colors ${
                        showCloudCreds
                          ? 'bg-[#0d8a60] text-white border-[#0d8a60] dark:bg-[#2bd496] dark:text-[#052016] dark:border-[#2bd496]'
                          : 'bg-[#f4f1e8] dark:bg-[#101a18] text-[#111c19] dark:text-[#f3efe6] border-emerald-900/12 dark:border-white/[0.08] hover:border-[#0d8a60]/50'
                      }`}
                      title="إعدادات مفاتيح Hugging Face و Vertex AI الاختيارية"
                    >
                      <KeyRound size={12} />
                      <span className="hidden sm:inline">الربط السحابي</span>
                      {showCloudCreds ? <ChevronUp size={12} /> : <ChevronDown size={12} />}
                    </button>
                  </div>
                </div>

                {/* History Drawer */}
                {showMedHistory && (
                  <div className="p-3 rounded-xl bg-[#f4f1e8] dark:bg-[#101a18] border border-emerald-900/12 dark:border-white/[0.08] space-y-2">
                    <div className="flex items-center justify-between text-xs font-bold text-[#111c19] dark:text-[#f3efe6]">
                      <span>الاستشارات الطبية السابقة</span>
                      {medHistory.length > 0 && (
                        <button
                          type="button"
                          onClick={() => setMedHistory([])}
                          className="text-[11px] text-rose-600 dark:text-rose-400 hover:underline flex items-center gap-1"
                        >
                          <Trash2 size={12} />
                          مسح السجل
                        </button>
                      )}
                    </div>
                    {medHistory.length === 0 ? (
                      <div className="text-[11px] text-[#526860] dark:text-[#8ea09b] py-2 text-center">
                        لا توجد استشارات محفوظة بعد
                      </div>
                    ) : (
                      <div className="space-y-1.5 max-h-44 overflow-y-auto custom-scrollbar">
                        {medHistory.map((item) => (
                          <button
                            key={item.id}
                            type="button"
                            onClick={() => {
                              setMedPrompt(item.prompt);
                              setMedAnswer(item);
                              setShowMedHistory(false);
                            }}
                            className="w-full text-right p-2 rounded-lg bg-[#fbfaf6] dark:bg-[#0b1412] border border-emerald-900/12 dark:border-white/[0.08] hover:border-[#0d8a60]/50 dark:hover:border-[#2bd496]/40 transition-colors flex items-center justify-between gap-2"
                          >
                            <span className="text-xs font-medium text-[#111c19] dark:text-[#f3efe6] line-clamp-1 flex-1">
                              {item.prompt}
                            </span>
                            <span className="text-[10px] font-mono tabular-nums text-[#526860] dark:text-[#8ea09b] shrink-0">
                              {new Date(item.timestamp).toLocaleTimeString('ar-EG', { hour: '2-digit', minute: '2-digit' })}
                            </span>
                          </button>
                        ))}
                      </div>
                    )}
                  </div>
                )}

                {/* Model Selector */}
                <div>
                  <div className="flex items-center justify-between mb-1">
                    <label className="text-[11px] font-bold text-[#526860] dark:text-[#9fb1ab] block">
                      النموذج الطبي المتخصص ({dynamicMedicalModels.length})
                    </label>
                    <button
                      type="button"
                      onClick={() => { fetchAllProvidersModels(true).catch(() => {}); }}
                      className="text-[10px] font-bold text-[#0c7f57] dark:text-[#2bd496] hover:underline"
                    >
                      تحديث النماذج
                    </button>
                  </div>
                  <select
                    value={medModel}
                    onChange={(e) => {
                      const nextMed = e.target.value;
                      setMedModel(nextMed);
                      saveProviderModel('deepmind_med', nextMed, 'midad');
                    }}
                    className="w-full p-2.5 rounded-xl bg-[#f8f6f0] dark:bg-[#0b1412] border border-emerald-900/15 dark:border-white/[0.1] text-xs font-medium text-[#111c19] dark:text-[#f3efe6] outline-none focus:ring-2 focus:ring-[#2bd496]/30 focus:border-[#0d8a60]"
                  >
                    {dynamicMedicalModels.map((m) => (
                      <option key={m.id} value={m.id} className="bg-[#fbfaf6] dark:bg-[#0d1715]">
                        {m.name} ({m.route})
                      </option>
                    ))}
                  </select>
                </div>

                {/* Companion LLM for Medical Models */}
                <MedicalCompanionCard
                  compact
                  medicalModel={medModel}
                  onChange={(prov, mod) => setMedicalCompanion({ provider: prov, model: mod })}
                />

                {/* Collapsible Cloud Credentials */}
                {showCloudCreds && (
                  <div className="p-3 rounded-xl bg-[#f4f1e8] dark:bg-[#101a18] border border-emerald-900/12 dark:border-white/[0.08] space-y-2.5">
                    <div className="text-[11px] text-[#526860] dark:text-[#9fb1ab]">
                      مفاتيح اختيارية للاتصال المباشر بنماذج السحابة؛ بدونها يُوجَّه الاستعلام تلقائياً عبر خادم المنصة الآمن.
                    </div>
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                      <div>
                        <label className="text-[11px] font-semibold text-[#111c19] dark:text-[#f3efe6] block mb-1">
                          Hugging Face Token (لـ MedGemma/TxGemma)
                        </label>
                        <input
                          type="password"
                          value={hfKey}
                          onChange={(e) => {
                            const val = e.target.value;
                            setHfKey(val);
                            const clean = val.trim();
                            safeLocalStorageSet('hf_api_key', clean);
                            if (!clean || clean.length >= 12) {
                              fetchAndUpdateModels('huggingface', clean).catch(() => {});
                            }
                          }}
                          placeholder="hf_..."
                          className="w-full p-2 rounded-lg bg-[#fbfaf6] dark:bg-[#0b1412] border border-emerald-900/15 dark:border-white/[0.1] text-xs font-mono text-[#111c19] dark:text-[#f3efe6] outline-none"
                          dir={hfKey ? 'ltr' : 'rtl'}
                        />
                      </div>
                      <div>
                        <label className="text-[11px] font-semibold text-[#111c19] dark:text-[#f3efe6] block mb-1">
                          Vertex AI Project ID (لـ MedLM)
                        </label>
                        <input
                          type="text"
                          value={vertexProject}
                          onChange={(e) => {
                            setVertexProject(e.target.value);
                            safeLocalStorageSet('vertex_project_id', e.target.value.trim());
                          }}
                          placeholder="my-gcp-project"
                          className="w-full p-2 rounded-lg bg-[#fbfaf6] dark:bg-[#0b1412] border border-emerald-900/15 dark:border-white/[0.1] text-xs font-mono text-[#111c19] dark:text-[#f3efe6] outline-none"
                          dir={vertexProject ? 'ltr' : 'rtl'}
                        />
                      </div>
                    </div>
                    <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
                      <div className="sm:col-span-2">
                        <label className="text-[11px] font-semibold text-[#111c19] dark:text-[#f3efe6] block mb-1">
                          Vertex OAuth2 Access Token
                        </label>
                        <input
                          type="password"
                          value={vertexToken}
                          onChange={(e) => {
                            setVertexToken(e.target.value);
                            safeLocalStorageSet('vertex_access_token', e.target.value.trim());
                          }}
                          placeholder="ya29...."
                          className="w-full p-2 rounded-lg bg-[#fbfaf6] dark:bg-[#0b1412] border border-emerald-900/15 dark:border-white/[0.1] text-xs font-mono text-[#111c19] dark:text-[#f3efe6] outline-none"
                          dir={vertexToken ? 'ltr' : 'rtl'}
                        />
                      </div>
                      <div>
                        <label className="text-[11px] font-semibold text-[#111c19] dark:text-[#f3efe6] block mb-1">
                          المنطقة
                        </label>
                        <input
                          type="text"
                          value={vertexLocation}
                          onChange={(e) => {
                            setVertexLocation(e.target.value);
                            safeLocalStorageSet('vertex_location', e.target.value.trim());
                          }}
                          className="w-full p-2 rounded-lg bg-[#fbfaf6] dark:bg-[#0b1412] border border-emerald-900/15 dark:border-white/[0.1] text-xs font-mono text-[#111c19] dark:text-[#f3efe6] outline-none"
                          dir={vertexLocation ? 'ltr' : 'rtl'}
                        />
                      </div>
                    </div>
                  </div>
                )}

                {/* Quick Clinical Prompt Controls */}
                <div className="flex flex-wrap gap-1.5">
                  {MEDICAL_QUICK_PROMPTS.map((qp) => (
                    <button
                      key={qp.label}
                      type="button"
                      onClick={() => setMedPrompt(qp.prompt)}
                      className="px-2.5 py-1 rounded-lg text-[11px] font-bold bg-[#f4f1e8] dark:bg-[#101a18] hover:bg-[#e6c687]/25 dark:hover:bg-[#e6c687]/15 text-[#111c19] dark:text-[#f3efe6] border border-emerald-900/12 dark:border-white/[0.08] transition-colors flex items-center gap-1"
                    >
                      <Sparkles size={11} className="text-[#8a6523] dark:text-[#e6c687]" />
                      {qp.label}
                    </button>
                  ))}
                </div>

                {/* Clinical Prompt Composer with Unlimited File Upload & Read/Edit */}
                <div
                  onDragOver={(e) => {
                    e.preventDefault();
                    setIsDraggingFiles(true);
                  }}
                  onDragLeave={() => setIsDraggingFiles(false)}
                  onDrop={(e) => {
                    e.preventDefault();
                    setIsDraggingFiles(false);
                    if (e.dataTransfer?.files?.length) {
                      handleFilesSelected(e.dataTransfer.files);
                    }
                  }}
                  className={`rounded-2xl border transition-all bg-[#f8f6f0] dark:bg-[#0b1412] overflow-hidden ${
                    isDraggingFiles
                      ? 'border-[#0d8a60] ring-2 ring-[#2bd496]/30 bg-emerald-50/40 dark:bg-emerald-950/30'
                      : 'border-emerald-900/15 dark:border-white/[0.1] focus-within:border-[#0d8a60] focus-within:ring-2 focus-within:ring-[#2bd496]/20'
                  }`}
                >
                  <ChatAttachmentStrip
                    attachments={attachments}
                    uploading={uploading}
                    defaultMode={defaultMode}
                    onChangeDefaultMode={setDefaultMode}
                    onToggleAttachmentMode={toggleAttachmentMode}
                    onRemoveAttachment={removeAttachment}
                    uploadError={uploadError}
                    onClearError={() => setUploadError(null)}
                  />

                  <textarea
                    rows={3}
                    value={medPrompt}
                    onChange={(e) => setMedPrompt(e.target.value)}
                    placeholder="اكتب استشارتك الطبية أو الدوائية، أو اسحب أي ملف (تحاليل PDF، أشعة، تقارير، CSV، FASTA) هنا..."
                    className="w-full p-3 bg-transparent text-xs sm:text-[13px] text-[#111c19] dark:text-[#f3efe6] placeholder:text-[#526860]/70 dark:placeholder:text-[#8ea09b]/70 outline-none resize-none leading-relaxed"
                  />

                  {/* Bottom Composer Controls Bar */}
                  <div className="px-2.5 py-2 border-t border-emerald-900/10 dark:border-white/[0.08] bg-[#f4f1e8] dark:bg-[#101a18] flex items-center justify-between gap-2 flex-wrap">
                    <div className="flex items-center gap-1.5 flex-wrap">
                      <ChatFileUploadButton
                        onFilesSelected={(files) => handleFilesSelected(files)}
                        isUploading={isUploading}
                        disabled={medLoading}
                        label="إرفاق ملف"
                      />
                      <button
                        type="button"
                        onClick={() => setEnableWebSearch((v) => !v)}
                        className={`h-7 px-2 rounded-lg text-[11px] font-bold flex items-center gap-1 border transition-colors ${
                          enableWebSearch
                            ? 'bg-[#0d8a60]/15 text-[#0c7f57] dark:bg-[#2bd496]/15 dark:text-[#34f5a8] border-[#0d8a60]/35 dark:border-[#2bd496]/40'
                            : 'bg-[#fbfaf6] dark:bg-[#0b1412] text-[#526860] dark:text-[#8ea09b] border-emerald-900/12 dark:border-white/[0.08]'
                        }`}
                        title="بحث الويب العلمي المباشر"
                      >
                        <Globe size={12} />
                        <span>بحث علمي</span>
                      </button>
                      <button
                        type="button"
                        onClick={() => setEnableDeepThinking((v) => !v)}
                        className={`h-7 px-2 rounded-lg text-[11px] font-bold flex items-center gap-1 border transition-colors ${
                          enableDeepThinking
                            ? 'bg-[#b68a38]/18 text-[#8a6523] dark:bg-[#e6c687]/18 dark:text-[#f0d69c] border-[#b68a38]/40 dark:border-[#e6c687]/40'
                            : 'bg-[#fbfaf6] dark:bg-[#0b1412] text-[#526860] dark:text-[#8ea09b] border-emerald-900/12 dark:border-white/[0.08]'
                        }`}
                        title="التفكير السريري العميق"
                      >
                        <Lightbulb size={12} />
                        <span>تفكير عميق</span>
                      </button>
                      <button
                        type="button"
                        onClick={() => handleToggleAutoFallback(!disableAutoFallback)}
                        className={`h-7 px-2.5 rounded-lg text-[11px] font-bold flex items-center gap-1 border transition-colors ${
                          disableAutoFallback
                            ? 'bg-[#0d8a60] text-white border-[#0d8a60] dark:bg-[#2bd496] dark:text-[#052016] dark:border-[#2bd496] shadow-2xs'
                            : 'bg-[#fbfaf6] dark:bg-[#0b1412] text-[#526860] dark:text-[#8ea09b] border-emerald-900/12 dark:border-white/[0.08]'
                        }`}
                        title="إيقاف التراجع والتوليف التلقائي: التزام صارم بالنموذج المختار دون تراجع أو توليف"
                      >
                        <ShieldAlert size={12} />
                        <span>{disableAutoFallback ? 'الالتزام التام بالنموذج (بدون تراجع)' : 'توليف وتراجع تلقائي'}</span>
                      </button>
                    </div>

                    <button
                      type="button"
                      onClick={() => handleRunMedicalModel()}
                      disabled={medLoading || isUploading}
                      className="px-4 py-1.5 rounded-xl bg-[#0d8a60] hover:bg-[#0a6d4c] text-white dark:bg-[#2bd496] dark:hover:bg-[#34f5a8] dark:text-[#052016] font-bold text-xs flex items-center gap-1.5 shadow-xs transition-all disabled:opacity-60"
                    >
                      {medLoading ? <Loader2 size={14} className="animate-spin" /> : <Play size={14} />}
                      <span>{medLoading ? 'جاري التحليل الطبي...' : 'تشغيل الاستشارة'}</span>
                    </button>
                  </div>
                </div>

                {medError && (
                  <div className="p-3 rounded-xl bg-rose-50 dark:bg-rose-950/30 border border-rose-200 dark:border-rose-900/50 text-xs text-rose-700 dark:text-rose-300 flex items-start gap-2">
                    <AlertCircle size={16} className="shrink-0 mt-0.5" />
                    <span>{medError}</span>
                  </div>
                )}

                {medAnswer && (
                  <div className="p-4 rounded-2xl bg-[#f4f1e8] dark:bg-[#0b1412] border border-emerald-900/15 dark:border-[#e6c687]/25 space-y-3">
                    <div className="flex items-center justify-between gap-2 border-b border-emerald-900/10 dark:border-white/[0.08] pb-2 flex-wrap">
                      <span className="text-[11px] font-mono font-bold text-[#0c7f57] dark:text-[#2bd496]" dir="ltr">
                        {medAnswer.model}
                      </span>
                      <div className="flex items-center gap-1">
                        <ReadAloud
                          text={medAnswer.answer}
                          iconSize={13}
                          buttonClassName="p-1.5 rounded-lg hover:bg-emerald-900/10 dark:hover:bg-white/[0.08] text-[#111c19] dark:text-[#f3efe6] transition-colors"
                        />
                        <button
                          type="button"
                          onClick={() => copyTextPayload(medAnswer.answer)}
                          className="p-1.5 rounded-lg hover:bg-emerald-900/10 dark:hover:bg-white/[0.08] text-[#111c19] dark:text-[#f3efe6] transition-colors"
                          title="نسخ التقرير الطبي"
                          aria-label="نسخ التقرير الطبي"
                        >
                          {copiedResult ? <Check size={13} className="text-[#0c7f57] dark:text-[#2bd496]" /> : <Copy size={13} />}
                        </button>
                        <button
                          type="button"
                          onClick={() => downloadMarkdownReport(`midad-medical-${Date.now()}.md`, medAnswer.answer)}
                          className="p-1.5 rounded-lg hover:bg-emerald-900/10 dark:hover:bg-white/[0.08] text-[#111c19] dark:text-[#f3efe6] transition-colors"
                          title="حفظ التقرير كملف Markdown"
                          aria-label="حفظ التقرير كملف Markdown"
                        >
                          <FileDown size={13} />
                        </button>
                      </div>
                    </div>

                    {medAnswer.attachments && medAnswer.attachments.length > 0 && (
                      <MessageAttachmentChips attachments={medAnswer.attachments} />
                    )}

                    {medAnswer.thinking && (
                      <details className="rounded-xl bg-[#fbfaf6] dark:bg-[#101a18] border border-emerald-900/12 dark:border-white/[0.08] p-2.5 text-[11px]">
                        <summary className="cursor-pointer font-bold text-[#8a6523] dark:text-[#e6c687] flex items-center gap-1.5">
                          <Brain size={13} className="text-[#8a6523] dark:text-[#e6c687]" />
                          <span>مسار الاستدلال السريري العميق</span>
                        </summary>
                        <div className="mt-2 pt-2 border-t border-emerald-900/10 dark:border-white/[0.08] text-[#111c19]/85 dark:text-[#f3efe6]/85 whitespace-pre-wrap leading-relaxed max-h-40 overflow-y-auto custom-scrollbar">
                          {medAnswer.thinking}
                        </div>
                      </details>
                    )}

                    <div className="prose prose-sm dark:prose-invert max-w-none text-xs sm:text-[13px] text-[#111c19] dark:text-[#f3efe6] leading-relaxed max-h-96 overflow-y-auto custom-scrollbar">
                      <ReactMarkdown remarkPlugins={[remarkGfm]}>{medAnswer.answer}</ReactMarkdown>
                    </div>

                    <RichMediaPreview content={medAnswer.answer} variant="midad" />

                    {medAnswer.sources && medAnswer.sources.length > 0 && (
                      <div className="pt-2 border-t border-emerald-900/10 dark:border-white/[0.08] space-y-1">
                        <div className="text-[11px] font-bold text-[#111c19] dark:text-[#f3efe6]">المراجع العلمية المرتبطة:</div>
                        <div className="flex flex-wrap gap-1.5">
                          {medAnswer.sources.slice(0, 5).map((src, idx) => (
                            <a
                              key={idx}
                              href={src.url}
                              target="_blank"
                              rel="noopener noreferrer"
                              className="inline-flex items-center gap-1 px-2 py-1 rounded-lg bg-[#fbfaf6] dark:bg-[#101a18] border border-emerald-900/12 dark:border-white/[0.08] text-[11px] text-[#0c7f57] dark:text-[#2bd496] hover:border-[#0d8a60] transition-colors max-w-[240px]"
                            >
                              <ExternalLink size={11} className="shrink-0" />
                              <span className="truncate">{src.title || src.url}</span>
                            </a>
                          ))}
                        </div>
                      </div>
                    )}

                    <div className="flex items-start gap-2 pt-2 border-t border-emerald-900/10 dark:border-white/[0.08] text-[11px] text-[#526860] dark:text-[#8ea09b]">
                      <ShieldAlert size={14} className="shrink-0 text-[#8a6523] dark:text-[#e6c687] mt-0.5" />
                      <span>تنبيه علمي: هذه المعلومات للاستنارة البحثية ولا تغني عن الفحص والتشخيص الطبي المباشر لدى الطبيب المختص.</span>
                    </div>
                  </div>
                )}
              </>
            )}

            {/* TAB 2: ALPHAGENOME */}
            {activeTab === 'alphagenome' && (
              <>
                <div className="flex items-center justify-between gap-2 flex-wrap">
                  <h3 className="text-sm font-bold font-kufi text-[#111c19] dark:text-[#f3efe6] flex items-center gap-2">
                    <Terminal size={16} className="text-[#0c7f57] dark:text-[#2bd496]" />
                    توقع التعبير الجيني (AlphaGenome gRPC)
                  </h3>
                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      onClick={() => setShowAgKeyPanel((v) => !v)}
                      className="px-2 py-1 rounded-lg text-[11px] font-bold bg-[#f4f1e8] dark:bg-[#101a18] border border-emerald-900/12 dark:border-white/[0.08] text-[#111c19] dark:text-[#f3efe6] flex items-center gap-1"
                    >
                      <KeyRound size={11} />
                      <span>مفتاح API</span>
                    </button>
                    <a
                      href="https://deepmind.google.com/science/alphagenome"
                      target="_blank"
                      rel="noopener noreferrer"
                      className="text-xs font-bold text-[#0c7f57] dark:text-[#2bd496] hover:underline flex items-center gap-1 whitespace-nowrap"
                    >
                      <ExternalLink size={12} />
                      <span>الوثائق</span>
                    </a>
                  </div>
                </div>

                {showAgKeyPanel && (
                  <div className="p-3 rounded-xl bg-[#f4f1e8] dark:bg-[#101a18] border border-emerald-900/12 dark:border-white/[0.08]">
                    <label className="text-[11px] font-bold text-[#111c19] dark:text-[#f3efe6] block mb-1">
                      مفتاح AlphaGenome API (ALPHAGENOME_API_KEY)
                    </label>
                    <input
                      type="password"
                      value={apiKey}
                      onChange={(e) => handleApiKeyChange(e.target.value)}
                      placeholder="مضبوط على الخادم — أو أدخل مفتاحاً خاصاً هنا..."
                      className="w-full p-2 rounded-lg bg-[#fbfaf6] dark:bg-[#0b1412] border border-emerald-900/15 dark:border-white/[0.1] text-xs font-mono text-[#111c19] dark:text-[#f3efe6] outline-none focus:ring-2 focus:ring-[#2bd496]/25"
                      dir={apiKey ? 'ltr' : 'rtl'}
                    />
                  </div>
                )}

                {/* Quick Genomic Variant Presets */}
                <div className="flex flex-wrap gap-1.5">
                  {ALPHAGENOME_VARIANT_PRESETS.map((preset) => (
                    <button
                      key={preset.label}
                      type="button"
                      onClick={() => {
                        setChromosome(preset.chr);
                        setPosition(preset.pos);
                        setRefBase(preset.ref);
                        setAltBase(preset.alt);
                        setCustomInterval('');
                      }}
                      className="px-2.5 py-1 rounded-lg text-[11px] font-mono bg-[#f4f1e8] dark:bg-[#101a18] hover:bg-[#0d8a60]/12 dark:hover:bg-[#2bd496]/15 text-[#111c19] dark:text-[#f3efe6] border border-emerald-900/12 dark:border-white/[0.08] transition-colors"
                      dir="ltr"
                    >
                      {preset.label}
                    </button>
                  ))}
                </div>

                <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5">
                  <div>
                    <label className="text-[11px] font-bold text-[#526860] dark:text-[#9fb1ab] block mb-1">الكروموسوم</label>
                    <input
                      type="text"
                      value={chromosome}
                      onChange={(e) => setChromosome(e.target.value)}
                      className="w-full p-2 rounded-lg bg-[#f8f6f0] dark:bg-[#0b1412] border border-emerald-900/15 dark:border-white/[0.1] text-xs font-mono text-[#111c19] dark:text-[#f3efe6] outline-none focus:border-[#0d8a60]"
                      dir="ltr"
                    />
                  </div>
                  <div className="sm:col-span-2">
                    <label className="text-[11px] font-bold text-[#526860] dark:text-[#9fb1ab] block mb-1">الموضع (1-based)</label>
                    <input
                      type="number"
                      value={position}
                      onChange={(e) => setPosition(e.target.value)}
                      className="w-full p-2 rounded-lg bg-[#f8f6f0] dark:bg-[#0b1412] border border-emerald-900/15 dark:border-white/[0.1] text-xs font-mono tabular-nums text-[#111c19] dark:text-[#f3efe6] outline-none focus:border-[#0d8a60]"
                      dir="ltr"
                    />
                  </div>
                  <div className="grid grid-cols-2 gap-1.5">
                    <div>
                      <label className="text-[11px] font-bold text-[#526860] dark:text-[#9fb1ab] block mb-1">Ref</label>
                      <input
                        type="text"
                        value={refBase}
                        onChange={(e) => setRefBase(e.target.value.toUpperCase())}
                        className="w-full p-2 rounded-lg bg-[#f8f6f0] dark:bg-[#0b1412] border border-emerald-900/15 dark:border-white/[0.1] text-xs font-mono text-center text-[#111c19] dark:text-[#f3efe6] outline-none focus:border-[#0d8a60]"
                        dir="ltr"
                      />
                    </div>
                    <div>
                      <label className="text-[11px] font-bold text-[#526860] dark:text-[#9fb1ab] block mb-1">Alt</label>
                      <input
                        type="text"
                        value={altBase}
                        onChange={(e) => setAltBase(e.target.value.toUpperCase())}
                        className="w-full p-2 rounded-lg bg-[#f8f6f0] dark:bg-[#0b1412] border border-emerald-900/15 dark:border-white/[0.1] text-xs font-mono text-center text-[#111c19] dark:text-[#f3efe6] outline-none focus:border-[#0d8a60]"
                        dir="ltr"
                      />
                    </div>
                  </div>
                </div>

                <div>
                  <label className="text-[11px] font-bold text-[#526860] dark:text-[#9fb1ab] block mb-1">
                    النطاق الجينومي (1MB قياسي)
                  </label>
                  <input
                    type="text"
                    value={customInterval}
                    onChange={(e) => setCustomInterval(e.target.value)}
                    placeholder={computedInterval}
                    className="w-full p-2 rounded-lg bg-[#f8f6f0] dark:bg-[#0b1412] border border-emerald-900/15 dark:border-white/[0.1] text-xs font-mono text-[#111c19] dark:text-[#f3efe6] outline-none focus:border-[#0d8a60]"
                    dir="ltr"
                  />
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                  <div>
                    <label className="text-[11px] font-bold text-[#526860] dark:text-[#9fb1ab] block mb-1">النسيج / الخلية</label>
                    <select
                      value={tissue}
                      onChange={(e) => setTissue(e.target.value)}
                      className="w-full p-2 rounded-lg bg-[#f8f6f0] dark:bg-[#0b1412] border border-emerald-900/15 dark:border-white/[0.1] text-xs text-[#111c19] dark:text-[#f3efe6] outline-none focus:border-[#0d8a60]"
                    >
                      {TISSUE_PRESETS.map((t) => (
                        <option key={t.id} value={t.id} className="bg-[#fbfaf6] dark:bg-[#0d1715]">
                          {t.label}
                        </option>
                      ))}
                    </select>
                  </div>
                  <div>
                    <label className="text-[11px] font-bold text-[#526860] dark:text-[#9fb1ab] block mb-1">إصدار النموذج</label>
                    <select
                      value={modelVersion}
                      onChange={(e) => {
                        const nextVal = e.target.value as AlphaGenomeVersion;
                        setModelVersion(nextVal);
                        saveProviderModel('alphagenome', nextVal, 'midad');
                      }}
                      className="w-full p-2 rounded-lg bg-[#f8f6f0] dark:bg-[#0b1412] border border-emerald-900/15 dark:border-white/[0.1] text-xs font-mono text-[#111c19] dark:text-[#f3efe6] outline-none focus:border-[#0d8a60]"
                      dir="ltr"
                    >
                      {dynamicAlphaGenomeModels.map((m) => (
                        <option key={m} value={m} className="bg-[#fbfaf6] dark:bg-[#0d1715]">{m}</option>
                      ))}
                    </select>
                  </div>
                </div>

                {/* Companion LLM for AlphaGenome analysis */}
                <MedicalCompanionCard
                  compact
                  instanceId="lab-ag"
                  medicalModel={modelVersion}
                  onChange={(prov, mod) => setMedicalCompanion({ provider: prov, model: mod })}
                />

                <div>
                  <label className="text-[11px] font-bold text-[#526860] dark:text-[#9fb1ab] block mb-1.5">المسارات الجينية المطلوبة</label>
                  <div className="flex flex-wrap gap-1.5">
                    {OUTPUT_OPTIONS.map((opt) => (
                      <button
                        key={opt}
                        type="button"
                        onClick={() => toggleOutput(opt)}
                        className={`px-2.5 py-1 rounded-lg text-xs font-mono border transition-colors ${
                          selectedOutputs.includes(opt)
                            ? 'bg-[#0d8a60] text-white border-[#0d8a60] dark:bg-[#2bd496] dark:text-[#052016] dark:border-[#2bd496] shadow-2xs'
                            : 'bg-[#f4f1e8] dark:bg-[#101a18] text-[#111c19] dark:text-[#f3efe6] border-emerald-900/12 dark:border-white/[0.08] hover:border-[#0d8a60]/50'
                        }`}
                      >
                        {opt}
                      </button>
                    ))}
                  </div>
                </div>

                <button
                  type="button"
                  onClick={handleRunPrediction}
                  disabled={isLoading}
                  className="w-full py-2.5 px-4 rounded-xl bg-[#0d8a60] hover:bg-[#0a6d4c] text-white dark:bg-[#2bd496] dark:hover:bg-[#34f5a8] dark:text-[#052016] font-bold text-xs sm:text-sm flex items-center justify-center gap-2 transition-all shadow-xs disabled:opacity-60"
                >
                  {isLoading ? <Loader2 size={16} className="animate-spin" /> : <Play size={16} />}
                  {isLoading ? 'جاري التنفيذ عبر gRPC...' : 'تشغيل توقع AlphaGenome'}
                </button>

                {error && (
                  <div className="p-3 rounded-xl bg-rose-50 dark:bg-rose-950/30 border border-rose-200 dark:border-rose-900/50 text-xs text-rose-700 dark:text-rose-300 flex items-start gap-2">
                    <AlertCircle size={16} className="shrink-0 mt-0.5" />
                    <span>{error}</span>
                  </div>
                )}

                {result && (
                  <div className="p-3.5 rounded-xl bg-[#f4f1e8] dark:bg-[#0b1412] border border-[#0d8a60]/30 dark:border-[#2bd496]/30 space-y-2.5">
                    <div className="flex items-center justify-between gap-2">
                      <div className="text-[11px] font-mono text-[#0c7f57] dark:text-[#2bd496] truncate" dir="ltr">
                        {result.endpointUsed}
                      </div>
                      <div className="flex items-center gap-1 shrink-0">
                        <button
                          type="button"
                          onClick={() => copyTextPayload(JSON.stringify(result.prediction, null, 2))}
                          className="p-1.5 rounded-lg hover:bg-emerald-900/10 dark:hover:bg-white/[0.08] text-[#111c19] dark:text-[#f3efe6]"
                          title="نسخ JSON"
                          aria-label="نسخ JSON"
                        >
                          {copiedResult ? <Check size={13} className="text-[#0c7f57] dark:text-[#2bd496]" /> : <Copy size={13} />}
                        </button>
                        <button
                          type="button"
                          onClick={() => downloadJsonReport(`alphagenome-${variantString.replace(/[:>]/g, '_')}.json`, result)}
                          className="p-1.5 rounded-lg hover:bg-emerald-900/10 dark:hover:bg-white/[0.08] text-[#111c19] dark:text-[#f3efe6]"
                          title="تنزيل تقرير JSON"
                          aria-label="تنزيل تقرير JSON"
                        >
                          <Download size={13} />
                        </button>
                      </div>
                    </div>
                    <pre dir="ltr" className="text-[11px] font-mono bg-[#08100f] text-[#34f5a8] p-3 rounded-xl overflow-x-auto max-h-60 border border-white/[0.1]">
                      {JSON.stringify(result.prediction, null, 2)}
                    </pre>
                    <button
                      type="button"
                      onClick={() =>
                        jumpToMedicalConsult(
                          `فسّر لي النتائج الجينية للمتغير ${variantString} ضمن النطاق ${computedInterval} في النسيج ${tissue}:\n${JSON.stringify(result.prediction).slice(0, 1800)}`
                        )
                      }
                      className="w-full py-2 px-3 rounded-xl bg-[#b68a38]/15 hover:bg-[#b68a38]/25 border border-[#b68a38]/40 dark:border-[#e6c687]/35 text-[#8a6523] dark:text-[#e6c687] text-xs font-bold flex items-center justify-center gap-1.5 transition-colors"
                    >
                      <Stethoscope size={14} />
                      <span>تفسير النتيجة سريرياً عبر MedGemma</span>
                      <ArrowUpLeft size={13} />
                    </button>
                  </div>
                )}
              </>
            )}

            {/* TAB 3: ALPHAFOLD DB */}
            {activeTab === 'alphafold' && (
              <>
                <div className="flex items-center justify-between gap-2 flex-wrap">
                  <h3 className="text-sm font-bold font-kufi text-[#111c19] dark:text-[#f3efe6] flex items-center gap-2">
                    <Atom size={16} className="text-[#8a6523] dark:text-[#e6c687]" />
                    AlphaFold DB — بنية البروتين ثلاثية الأبعاد
                  </h3>
                  <span className="text-xs text-[#0c7f57] dark:text-[#2bd496] font-bold">مجاني · وصول مباشر</span>
                </div>

                <p className="text-xs text-[#526860] dark:text-[#9fb1ab] leading-relaxed">
                  يستعلم مباشرة من قاعدة بيانات EMBL-EBI AlphaFold DB باستخدام معرف UniProt (مثل <code dir="ltr" className="font-mono font-bold">P00520</code>) أو رمز الجين البشري (مثل <code dir="ltr" className="font-mono font-bold">TP53</code>).
                </p>

                <div className="flex gap-2">
                  <input
                    type="text"
                    value={uniprotInput}
                    onChange={(e) => {
                      setUniprotInput(e.target.value);
                      safeLocalStorageSet('alphafold_uniprot_id', e.target.value);
                    }}
                    placeholder="أدخل معرف UniProt أو اسم الجين (P00520, TP53)..."
                    className="flex-1 p-2.5 rounded-xl bg-[#f8f6f0] dark:bg-[#0b1412] border border-emerald-900/15 dark:border-white/[0.1] text-xs font-mono text-[#111c19] dark:text-[#f3efe6] outline-none focus:border-[#0d8a60]"
                    dir={uniprotInput ? 'ltr' : 'rtl'}
                  />
                  <button
                    type="button"
                    onClick={() => handleRunAlphaFold()}
                    disabled={afLoading}
                    className="px-4 py-2 rounded-xl bg-[#0d8a60] hover:bg-[#0a6d4c] text-white dark:bg-[#2bd496] dark:hover:bg-[#34f5a8] dark:text-[#052016] text-xs font-bold flex items-center gap-1.5 whitespace-nowrap shrink-0 disabled:opacity-60 shadow-xs"
                  >
                    {afLoading ? <Loader2 size={14} className="animate-spin" /> : <Play size={14} />}
                    جلب البنية
                  </button>
                </div>

                <div className="flex flex-wrap gap-1.5">
                  {ALPHAFOLD_PRESETS.map((p) => (
                    <button
                      key={p.id}
                      type="button"
                      onClick={() => handleRunAlphaFold(p.id)}
                      className="px-2.5 py-1 rounded-lg text-[11px] font-mono bg-[#f4f1e8] dark:bg-[#101a18] hover:bg-[#e6c687]/25 dark:hover:bg-[#e6c687]/15 text-[#111c19] dark:text-[#f3efe6] border border-emerald-900/12 dark:border-white/[0.08] transition-colors"
                      dir="ltr"
                    >
                      {p.label}
                    </button>
                  ))}
                </div>

                {afError && (
                  <div className="p-3 rounded-xl bg-rose-50 dark:bg-rose-950/30 border border-rose-200 dark:border-rose-900/50 text-xs text-rose-700 dark:text-rose-300 flex items-start gap-2">
                    <AlertCircle size={16} className="shrink-0 mt-0.5" />
                    <span>{afError}</span>
                  </div>
                )}

                {afResult && (
                  <div className="space-y-3.5 p-4 rounded-xl bg-[#f4f1e8] dark:bg-[#0b1412] border border-emerald-900/15 dark:border-[#e6c687]/25">
                    <div className="grid grid-cols-3 gap-3 border-b border-emerald-900/10 dark:border-white/[0.08] pb-3">
                      <div>
                        <div className="text-[11px] text-[#526860] dark:text-[#8ea09b]">معرف البنية</div>
                        <div className="text-sm font-mono font-bold text-[#111c19] dark:text-[#f3efe6] tabular-nums" dir="ltr">
                          {afResult.entryId}
                        </div>
                      </div>
                      <div>
                        <div className="text-[11px] text-[#526860] dark:text-[#8ea09b]">متوسط الثقة pLDDT</div>
                        <div className={`text-lg font-mono font-bold tabular-nums ${getPlddtBadge(Number(afResult.meanPlddt) || 0).text}`} dir="ltr">
                          {afResult.meanPlddt} <span className="text-[11px] font-normal text-[#526860] dark:text-[#8ea09b]">/ 100</span>
                        </div>
                      </div>
                      <div>
                        <div className="text-[11px] text-[#526860] dark:text-[#8ea09b]">الجين / الطول</div>
                        <div className="text-sm font-mono font-bold text-[#111c19] dark:text-[#f3efe6] tabular-nums" dir="ltr">
                          {afResult.gene} · {afResult.sequenceLength || '—'} aa
                        </div>
                      </div>
                    </div>

                    {/* Visual pLDDT Confidence Bar */}
                    {(() => {
                      const score = Math.min(100, Math.max(0, Number(afResult.meanPlddt) || 0));
                      const badge = getPlddtBadge(score);
                      return (
                        <div className="space-y-1">
                          <div className="flex items-center justify-between text-[11px]">
                            <span className="font-bold text-[#111c19] dark:text-[#f3efe6]">مؤشر جودة الطيّ الهيكلي</span>
                            <span className={`font-bold ${badge.text}`}>{badge.label}</span>
                          </div>
                          <div className="h-2 rounded-full bg-emerald-900/12 dark:bg-white/10 overflow-hidden">
                            <div className={`h-full rounded-full transition-all ${badge.bar}`} style={{ width: `${score}%` }} />
                          </div>
                        </div>
                      );
                    })()}

                    <div className="text-xs text-[#111c19] dark:text-[#f3efe6] space-y-1 leading-relaxed">
                      <div><strong>البروتين:</strong> {afResult.proteinName}</div>
                      <div><strong>الكائن:</strong> {afResult.organism}</div>
                    </div>

                    <div className="flex flex-wrap gap-2 pt-1">
                      <a
                        href={`https://alphafold.ebi.ac.uk/entry/${afResult.entryId}`}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="px-3 py-1.5 rounded-lg bg-[#8a6523] hover:bg-[#70501b] text-white dark:bg-[#e6c687] dark:hover:bg-[#f0d69c] dark:text-[#052016] text-xs font-bold flex items-center gap-1.5 transition-colors"
                      >
                        <ExternalLink size={12} /> العارض ثلاثي الأبعاد (3D)
                      </a>
                      {afResult.files.pdbUrl && (
                        <a href={afResult.files.pdbUrl} target="_blank" rel="noopener noreferrer" className="px-3 py-1.5 rounded-lg bg-[#fbfaf6] dark:bg-[#101a18] border border-emerald-900/15 dark:border-white/[0.1] text-xs font-mono text-[#111c19] dark:text-[#f3efe6] flex items-center gap-1.5 hover:border-[#0d8a60]">
                          <Download size={12} /> PDB
                        </a>
                      )}
                      {afResult.files.cifUrl && (
                        <a href={afResult.files.cifUrl} target="_blank" rel="noopener noreferrer" className="px-3 py-1.5 rounded-lg bg-[#fbfaf6] dark:bg-[#101a18] border border-emerald-900/15 dark:border-white/[0.1] text-xs font-mono text-[#111c19] dark:text-[#f3efe6] flex items-center gap-1.5 hover:border-[#0d8a60]">
                          <Download size={12} /> mmCIF
                        </a>
                      )}
                      {afResult.files.paeDocUrl && (
                        <a href={afResult.files.paeDocUrl} target="_blank" rel="noopener noreferrer" className="px-3 py-1.5 rounded-lg bg-[#fbfaf6] dark:bg-[#101a18] border border-emerald-900/15 dark:border-white/[0.1] text-xs font-mono text-[#111c19] dark:text-[#f3efe6] flex items-center gap-1.5 hover:border-[#0d8a60]">
                          <Download size={12} /> PAE JSON
                        </a>
                      )}
                    </div>

                    <button
                      type="button"
                      onClick={() =>
                        jumpToMedicalConsult(
                          `اشرح لي الدور الحيوي والسريري لبروتين ${afResult.proteinName} (${afResult.gene} / ${afResult.entryId}) في جسم الإنسان وأهميته في الأمراض والعلاجات، علماً أن طول سلسلته ${afResult.sequenceLength || 'غير محدد'} حمضاً أمينياً ومتوسط ثقة AlphaFold لديه ${afResult.meanPlddt}.`
                        )
                      }
                      className="w-full py-2 px-3 rounded-xl bg-[#0d8a60]/12 hover:bg-[#0d8a60]/20 border border-[#0d8a60]/35 dark:border-[#2bd496]/35 text-[#0c7f57] dark:text-[#2bd496] text-xs font-bold flex items-center justify-center gap-1.5 transition-colors"
                    >
                      <Stethoscope size={14} />
                      <span className="truncate">
                        اشرح وظيفة البروتين بـ <span className="font-mono" dir="ltr">{formatPairedModelLabel(medModel, medicalCompanion.model)}</span>
                      </span>
                      <ArrowUpLeft size={13} className="shrink-0" />
                    </button>
                  </div>
                )}
              </>
            )}

            {/* TAB 4: ALPHAMISSENSE VEP */}
            {activeTab === 'alphamissense' && (
              <>
                <div className="flex items-center justify-between gap-2 flex-wrap">
                  <h3 className="text-sm font-bold font-kufi text-[#111c19] dark:text-[#f3efe6] flex items-center gap-2">
                    <FlaskConical size={16} className="text-[#8a6523] dark:text-[#e6c687]" />
                    AlphaMissense عبر Ensembl VEP
                  </h3>
                  <span className="text-xs text-[#0c7f57] dark:text-[#2bd496] font-bold">مجاني · وصول مباشر</span>
                </div>

                <p className="text-xs text-[#526860] dark:text-[#9fb1ab] leading-relaxed">
                  يتنبأ بضراوة الطفرات النقطية (<code dir="ltr" className="font-mono font-bold">AlphaMissense=1</code>) من خادم Ensembl REST API باستخدام إحداثي جيني أو معرف dbSNP أو صيغة HGVS.
                </p>

                <div className="flex gap-2">
                  <input
                    type="text"
                    value={amVariant}
                    onChange={(e) => {
                      setAmVariant(e.target.value);
                      safeLocalStorageSet('alphamissense_variant', e.target.value);
                    }}
                    placeholder="chr7:140753336:A>T أو rs113488022 أو ENST..."
                    className="flex-1 p-2.5 rounded-xl bg-[#f8f6f0] dark:bg-[#0b1412] border border-emerald-900/15 dark:border-white/[0.1] text-xs font-mono text-[#111c19] dark:text-[#f3efe6] outline-none focus:border-[#0d8a60]"
                    dir={amVariant ? 'ltr' : 'rtl'}
                  />
                  <button
                    type="button"
                    onClick={() => handleRunAlphaMissense()}
                    disabled={amLoading}
                    className="px-4 py-2 rounded-xl bg-[#0d8a60] hover:bg-[#0a6d4c] text-white dark:bg-[#2bd496] dark:hover:bg-[#34f5a8] dark:text-[#052016] text-xs font-bold flex items-center gap-1.5 whitespace-nowrap shrink-0 disabled:opacity-60 shadow-xs"
                  >
                    {amLoading ? <Loader2 size={14} className="animate-spin" /> : <Play size={14} />}
                    تحليل الضراوة
                  </button>
                </div>

                <div className="flex flex-wrap gap-1.5">
                  {ALPHAMISSENSE_PRESETS.map((p) => (
                    <button
                      key={p.id}
                      type="button"
                      onClick={() => handleRunAlphaMissense(p.id)}
                      className="px-2.5 py-1 rounded-lg text-[11px] font-mono bg-[#f4f1e8] dark:bg-[#101a18] hover:bg-[#e6c687]/25 dark:hover:bg-[#e6c687]/15 text-[#111c19] dark:text-[#f3efe6] border border-emerald-900/12 dark:border-white/[0.08] transition-colors"
                      dir="ltr"
                    >
                      {p.label}
                    </button>
                  ))}
                </div>

                {amError && (
                  <div className="p-3 rounded-xl bg-rose-50 dark:bg-rose-950/30 border border-rose-200 dark:border-rose-900/50 text-xs text-rose-700 dark:text-rose-300 flex items-start gap-2">
                    <AlertCircle size={16} className="shrink-0 mt-0.5" />
                    <span>{amError}</span>
                  </div>
                )}

                {amResult && (
                  <div className="space-y-3 p-4 rounded-xl bg-[#f4f1e8] dark:bg-[#0b1412] border border-emerald-900/15 dark:border-[#e6c687]/25">
                    <div className="flex items-center justify-between gap-2 text-xs border-b border-emerald-900/10 dark:border-white/[0.08] pb-2 flex-wrap">
                      <span>
                        التأثير الأشد: <strong className="font-mono text-[#111c19] dark:text-[#f3efe6]" dir="ltr">{amResult.mostSevereConsequence}</strong>
                      </span>
                      <div className="flex items-center gap-2">
                        <span className="font-mono tabular-nums text-[#526860] dark:text-[#8ea09b]" dir="ltr">
                          {amResult.assembly} · {amResult.chromosome}:{amResult.position}
                        </span>
                        <button
                          type="button"
                          onClick={() => downloadJsonReport(`alphamissense-${Date.now()}.json`, amResult)}
                          className="p-1 rounded-lg hover:bg-emerald-900/10 dark:hover:bg-white/[0.08] text-[#111c19] dark:text-[#f3efe6]"
                          title="تنزيل تقرير JSON"
                          aria-label="تنزيل تقرير JSON"
                        >
                          <Download size={13} />
                        </button>
                      </div>
                    </div>

                    {amResult.predictions.length === 0 ? (
                      <div className="text-xs text-[#526860] dark:text-[#8ea09b]">
                        لم تُسجّل درجات AlphaMissense لهذه النسخة (تأكد أن الطفرة missense ضمن منطقة مشفرة).
                      </div>
                    ) : (
                      <div className="space-y-2.5 max-h-64 overflow-y-auto custom-scrollbar">
                        {amResult.predictions.slice(0, 6).map((hit, idx) => {
                          const score = hit.amPathogenicity ?? 0;
                          const badge = getAlphaMissenseBadge(hit.amPathogenicity, hit.amClass);
                          return (
                            <div key={idx} className={`p-3 rounded-xl border space-y-2 text-xs ${badge.box}`}>
                              <div className="flex items-center justify-between gap-3">
                                <div className="min-w-0">
                                  <div className="font-mono font-bold text-[#111c19] dark:text-[#f3efe6] truncate" dir="ltr">
                                    {hit.geneSymbol} · {hit.aminoAcids}@{hit.proteinPosition} ({hit.transcriptId})
                                  </div>
                                  <div className="text-[11px] text-[#526860] dark:text-[#9fb1ab] font-mono" dir="ltr">
                                    SIFT: {hit.siftPrediction || '—'} · PolyPhen: {hit.polyphenPrediction || '—'}
                                  </div>
                                </div>
                                <div className="text-left shrink-0" dir="ltr">
                                  <div className={`font-mono font-bold tabular-nums text-base ${badge.text}`}>
                                    {hit.amPathogenicity?.toFixed(4)}
                                  </div>
                                </div>
                              </div>
                              <div className="space-y-1">
                                <div className="flex items-center justify-between text-[11px]">
                                  <span className={`font-bold ${badge.text}`}>{badge.label}</span>
                                  <span className="font-mono text-[10px] text-[#526860] dark:text-[#9fb1ab]" dir="ltr">
                                    {hit.amClass}
                                  </span>
                                </div>
                                <div className="h-1.5 rounded-full bg-emerald-900/12 dark:bg-white/10 overflow-hidden">
                                  <div className={`h-full rounded-full ${badge.bar}`} style={{ width: `${Math.min(100, Math.max(4, score * 100))}%` }} />
                                </div>
                              </div>
                            </div>
                          );
                        })}
                      </div>
                    )}

                    {amResult.predictions.length > 0 && (
                      <button
                        type="button"
                        onClick={() =>
                          jumpToMedicalConsult(
                            `فسّر لي الأهمية السريرية والطبية لنتيجة AlphaMissense للطفرة (${amVariant}): التصنيف الأشد ${amResult.mostSevereConsequence} وأبرز النتائج: ${JSON.stringify(amResult.predictions.slice(0, 3))}`
                          )
                        }
                        className="w-full py-2 px-3 rounded-xl bg-[#0d8a60]/12 hover:bg-[#0d8a60]/20 border border-[#0d8a60]/35 dark:border-[#2bd496]/35 text-[#0c7f57] dark:text-[#2bd496] text-xs font-bold flex items-center justify-center gap-1.5 transition-colors"
                      >
                        <Stethoscope size={14} />
                        <span className="truncate">
                          تحليل سريري للطفرة بـ <span className="font-mono" dir="ltr">{formatPairedModelLabel(medModel, medicalCompanion.model)}</span>
                        </span>
                        <ArrowUpLeft size={13} className="shrink-0" />
                      </button>
                    )}
                  </div>
                )}
              </>
            )}
          </div>

          {/* Right Panel: Interactive Code Reference & HAI-DEF Matrix */}
          <div className="lg:col-span-6 space-y-4 bg-[#fbfaf6] dark:bg-[#0d1715] p-4 sm:p-5 rounded-2xl border border-emerald-900/12 dark:border-white/[0.08] shadow-xs flex flex-col">
            <div className="flex items-center justify-between gap-2 flex-wrap">
              <h3 className="text-sm font-bold font-kufi text-[#111c19] dark:text-[#f3efe6] flex items-center gap-2">
                <Code2 size={16} className="text-[#8a6523] dark:text-[#e6c687]" />
                الاستدعاء البرمجي والوثائق الحية
              </h3>
              <div className="flex items-center gap-1 bg-[#f4f1e8] dark:bg-[#08100f]/75 p-1 rounded-lg border border-emerald-900/12 dark:border-white/[0.08]">
                <button
                  type="button"
                  onClick={() => setCodeTab('python')}
                  className={`px-2.5 py-1 rounded-md text-xs font-bold transition-colors ${
                    codeTab === 'python'
                      ? 'bg-[#0d8a60] text-white dark:bg-[#2bd496] dark:text-[#052016] shadow-2xs'
                      : 'text-[#526860] dark:text-[#9fb1ab] hover:text-[#111c19] dark:hover:text-[#f3efe6]'
                  }`}
                >
                  Python SDK
                </button>
                <button
                  type="button"
                  onClick={() => setCodeTab('rest')}
                  className={`px-2.5 py-1 rounded-md text-xs font-bold transition-colors ${
                    codeTab === 'rest'
                      ? 'bg-[#0d8a60] text-white dark:bg-[#2bd496] dark:text-[#052016] shadow-2xs'
                      : 'text-[#526860] dark:text-[#9fb1ab] hover:text-[#111c19] dark:hover:text-[#f3efe6]'
                  }`}
                >
                  REST API
                </button>
              </div>
            </div>

            <div className="relative">
              <button
                type="button"
                onClick={copySnippet}
                className="absolute top-2.5 left-2.5 z-10 px-2.5 py-1 rounded-lg bg-[#2bd496]/20 hover:bg-[#2bd496]/35 text-[#f3efe6] border border-[#2bd496]/35 text-[11px] font-bold flex items-center gap-1 transition-colors"
              >
                {copiedCode ? <Check size={12} className="text-[#34f5a8]" /> : <Copy size={12} />}
                {copiedCode ? 'تم النسخ' : 'نسخ'}
              </button>
              <pre
                dir="ltr"
                className="p-4 rounded-xl bg-[#08100f] text-[#f3efe6] text-xs font-mono overflow-x-auto leading-relaxed border border-white/[0.1] min-h-[210px] custom-scrollbar"
              >
                {codeTab === 'python' ? pythonSnippet : restSnippet}
              </pre>
            </div>

            {/* Interactive HAI-DEF Matrix Reference */}
            <div className="space-y-2.5 pt-1">
              <div className="flex items-center justify-between gap-2">
                <div className="text-xs font-bold font-kufi text-[#111c19] dark:text-[#f3efe6]">
                  دليل النماذج الطبية المتخصصة (HAI-DEF)
                </div>
                <span className="text-[11px] text-[#526860] dark:text-[#8ea09b]">انقر للتطبيق السريع</span>
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                {HAI_DEF_CATALOG.map((item) => (
                  <button
                    key={item.id}
                    type="button"
                    onClick={() => {
                      setActiveTab('medical');
                      setMedPrompt(item.samplePrompt);
                    }}
                    className="text-right p-2.5 rounded-xl bg-[#f4f1e8] dark:bg-[#101a18] hover:bg-[#e6c687]/18 dark:hover:bg-[#e6c687]/10 border border-emerald-900/12 dark:border-white/[0.08] hover:border-[#b68a38]/50 transition-all text-[11px]"
                  >
                    <div className="flex items-center justify-between gap-2 font-mono font-bold text-[#111c19] dark:text-[#f3efe6]" dir="ltr">
                      <span>{item.name}</span>
                      <span className="text-[10px] text-[#0c7f57] dark:text-[#2bd496] truncate">{item.id}</span>
                    </div>
                    <p className="text-[#526860] dark:text-[#9fb1ab] mt-1 leading-relaxed">{item.scope}</p>
                  </button>
                ))}
              </div>
              <div className="p-3 rounded-xl bg-[#f4f1e8] dark:bg-[#101a18] border border-[#b68a38]/30 dark:border-[#e6c687]/25 text-[11px] text-[#111c19]/85 dark:text-[#f3efe6]/85 leading-relaxed">
                <strong>تنبيه بحثي حول Med-Gemini:</strong> نموذج <strong>Med-Gemini</strong> هو نموذج بحثي داخلي غير متاح للاستخدام العام، وتُغني عنه نماذج <strong>MedGemma</strong> و<strong>TxGemma</strong> و<strong>MedLM</strong> المتوفرة رسمياً في المختبر هنا.
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};
