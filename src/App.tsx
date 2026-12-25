import { useState, useEffect, useRef, useMemo, useCallback, ChangeEvent, lazy, Suspense } from 'react';
const Virtuoso = lazy(() => import('react-virtuoso').then(module => ({ default: module.Virtuoso })));
import { Mic, MicOff, RotateCcw, Square, Play, Moon, Sun, Volume2, BookOpen, Search, ChevronRight, ChevronLeft, Info, X, Settings2, Sparkles, Monitor, Copy, Share2, Navigation, Star, Image as ImageIcon, Loader2, Layout, Hash, Type, Maximize, Minimize, Terminal, PenTool, Heart, Compass, Bookmark, Calendar, Repeat, Eye, EyeOff, SlidersHorizontal, CheckCircle2, Palette } from 'lucide-react';
import { motion, AnimatePresence } from 'motion/react';
import { RECITERS, TAFASIR, TRANSLATIONS, SURAH_AYAH_COUNTS, QIRAAT, QURAN_TEXT_URLS } from './constants';
import { ViewMode, Surah, RecitationSettings, Reciter, Tafsir, Translation } from './types';
import {
  DEFAULT_QURAN_FONT_FAMILY,
  DEFAULT_QURAN_FONT_SIZE,
  DEFAULT_QURAN_TAFSIR,
  DEFAULT_QURAN_TRANSLATION,
  DEFAULT_UI_FONT_FAMILY,
  QIRAAT_TO_FONT_ID,
  basmalahIsSeparateFromFatiha,
  fetchLiveAlQuranTranslations,
  fetchLiveMp3QuranReciters,
  fetchLiveSpa5kTafsirs,
  getArabicFontCss,
  getRevelationLabelAr,
  getSurahStartPage,
  hasMushafPageImages,
  isArabicTafsir,
  matchesSurahRevelationFilter,
  normalizeQuranDataset,
  reciterMatchesQiraat,
  resolveReciterAudioUrls,
  resolveTafsirSources,
} from './lib/quranCatalog';
import { ErrorBoundary } from './components/ErrorBoundary';
import { SectionFallback } from './components/SectionFallback';
import { PwaInstallBanner } from './components/PwaInstallBanner';
import { applyTajweed, TAJWEED_RULES, getTajweedTextForAyah, loadFullTajweedQuran } from './services/tajweedService';
import { AI_PROVIDERS, AIProviderKey, callAI, callAIWithFailover, generateRecitation, transcribeAudio, fetchAllProvidersModels, fetchAndUpdateModels, initModelUpdater, sanitizeGeminiModel } from './services/aiService';
import { generateAudioId, getCachedAudio } from './services/audioCacheService';
import { useTheme } from './hooks/useTheme';
import { useModalBehavior } from './hooks/useModalBehavior';
import { safeLocalStorageSet, safeLocalStorageGet, getSurahDisplayName, canNativeShare, safeShare, safeCopyToClipboard } from './lib/utils';

import { NoorAIHubView } from './components/NoorAIHubView';
import { NoorBottomNav, NoorDesktopNav } from './components/NoorBottomNav';
const loadMushafPagesViewerModule = () => import('./components/MushafPagesViewer');
const loadPrayerTimesModule = () => import('./components/PrayerTimes');
const loadHijriClockModule = () => import('./components/HijriClock');
const loadDuaSectionModule = () => import('./components/DuaSection');
const loadQiblaSectionModule = () => import('./components/QiblaSection');
const loadTasbihSectionModule = () => import('./components/TasbihSection');
const loadReadAloudModule = () => import('./components/ReadAloud');
const loadSettingsPanelModule = () => import('./components/SettingsPanel');
const loadPlaybackControlsModule = () => import('./components/PlaybackControls');
const loadUserGuideModule = () => import('./components/UserGuide');
const loadPaymentGateModule = () => import('./components/PaymentGate');
const loadOctagramModule = () => import('./components/Octagram');
const loadAIHubModule = () => import('./components/AIHub');
const loadOpenCodePermissionsBannerModule = () => import('./components/OpenCodePermissionsBanner');
const loadNoorMoreDrawerModule = () => import('./components/NoorMoreDrawer');
const loadKhatmahProgressCardModule = () => import('./components/KhatmahProgressCard');
const loadTajweedLegendBarModule = () => import('./components/TajweedLegendBar');
const loadTajweedWordBlurModule = () => import('./components/TajweedWordBlur');
const loadMidadAlRahmanModule = () => import('./components/MidadAlRahman');
const loadIslamicCalendarModule = () => import('./components/IslamicCalendar');
const loadTypecastModalModule = () => import('./components/TypecastModal');
const loadSpiritualVisionModule = () => import('./components/SpiritualVision');
const loadImageGeneratorModule = () => import('./components/ImageGenerator');

const BACKGROUND_PRELOAD_BATCHES: Array<Array<() => Promise<unknown>>> = [
  // Batch 1: Core user navigation screens & drawers (instant tap response)
  [
    loadNoorMoreDrawerModule,
    loadSettingsPanelModule,
    loadQiblaSectionModule,
    loadPrayerTimesModule,
    loadHijriClockModule,
    loadDuaSectionModule,
    loadTasbihSectionModule,
  ],
  // Batch 2: Quran reading & supporting modals
  [
    loadMushafPagesViewerModule,
    loadKhatmahProgressCardModule,
    loadTajweedLegendBarModule,
    loadTajweedWordBlurModule,
    loadIslamicCalendarModule,
    loadUserGuideModule,
    loadOctagramModule,
    loadPlaybackControlsModule,
    loadReadAloudModule,
  ],
  // Batch 3: Heavy AI studio & secondary tools
  [
    loadAIHubModule,
    loadMidadAlRahmanModule,
    loadImageGeneratorModule,
    loadSpiritualVisionModule,
    loadTypecastModalModule,
    loadOpenCodePermissionsBannerModule,
  ],
];

const MushafPagesViewer = lazy(() => loadMushafPagesViewerModule().then(m => ({ default: m.MushafPagesViewer })));
const QiraatNotesPanel = lazy(() => loadMushafPagesViewerModule().then(m => ({ default: m.QiraatNotesPanel })));
const PrayerTimesCard = lazy(() => loadPrayerTimesModule().then(m => ({ default: m.PrayerTimesCard })));
const HijriClock = lazy(() => loadHijriClockModule().then(m => ({ default: m.HijriClock })));
const DuaSection = lazy(() => loadDuaSectionModule().then(m => ({ default: m.DuaSection })));
const QiblaSection = lazy(() => loadQiblaSectionModule().then(m => ({ default: m.QiblaSection })));
const TasbihSection = lazy(() => loadTasbihSectionModule().then(m => ({ default: m.TasbihSection })));
const ReadAloud = lazy(() => loadReadAloudModule().then(m => ({ default: m.ReadAloud })));
const SettingsPanel = lazy(() => loadSettingsPanelModule().then(m => ({ default: m.SettingsPanel })));
const PlaybackControls = lazy(() => loadPlaybackControlsModule().then(m => ({ default: m.PlaybackControls })));
const UserGuide = lazy(() => loadUserGuideModule().then(m => ({ default: m.UserGuide })));
const PaymentGate = lazy(() => loadPaymentGateModule().then(m => ({ default: m.PaymentGate })));
const Octagram = lazy(() => loadOctagramModule().then(m => ({ default: m.Octagram })));
const AIHub = lazy(() => loadAIHubModule().then(m => ({ default: m.AIHub })));
const OpenCodePermissionsBanner = lazy(() => loadOpenCodePermissionsBannerModule().then(m => ({ default: m.OpenCodePermissionsBanner })));
const NoorMoreDrawer = lazy(() => loadNoorMoreDrawerModule().then(m => ({ default: m.NoorMoreDrawer })));
const KhatmahProgressCard = lazy(() => loadKhatmahProgressCardModule().then(m => ({ default: m.KhatmahProgressCard })));
const TajweedLegendBar = lazy(() => loadTajweedLegendBarModule().then(m => ({ default: m.TajweedLegendBar })));
const TajweedWordBlur = lazy(() => loadTajweedWordBlurModule().then(m => ({ default: m.TajweedWordBlur })));
import {
  HifzWordToken,
  buildSurahWordTokens,
  getWordKey,
  matchTranscriptAgainstSurah,
} from './lib/hifzVoiceMatcher';
import {
  JUZ_LIST,
  KhatmahState,
  isSurahInJuz,
  loadKhatmahState,
  saveKhatmahState,
  recordReadingPosition,
  toggleSurahCompletion,
  updateDailyPageGoal,
} from './lib/khatmahTracker';
import { NoorNavTab, resolveActiveNavTab } from './lib/noorTheme';
import emeraldArabesqueBg from './assets/images/emerald_arabesque_bg_1797872773992.jpg';
const MidadAlRahman = lazy(() => loadMidadAlRahmanModule().then(module => ({ default: module.MidadAlRahman })));
const IslamicCalendar = lazy(() => loadIslamicCalendarModule().then(module => ({ default: module.IslamicCalendar })));
const TypecastModal = lazy(() => loadTypecastModalModule().then(module => ({ default: module.TypecastModal })));
const SpiritualVision = lazy(() => loadSpiritualVisionModule().then(module => ({ default: module.SpiritualVision })));
const ImageGenerator = lazy(() => loadImageGeneratorModule().then(module => ({ default: module.ImageGenerator })));

// --- Utility Functions ---

const getGlobalAyahNumber = (surahNum: number, ayahNum: number) => {
  let total = 0;
  for (let i = 0; i < surahNum - 1; i++) {
    total += SURAH_AYAH_COUNTS[i];
  }
  return total + ayahNum;
};

const calculateMetadata = (verses: { text: string }[]) => {
  let words = 0;
  let letters = 0;
  let harakaat = 0;
  
  // Precise Quranic Diacritics and Marks (Harakaat)
  // Includes: Fathatan, Dammatan, Kasratan, Fatha, Damma, Kasra, Shadda, Sukun (064B-0652)
  // Superscript Alif / Dagger Alif (0670)
  // Maddah, Hamza Above/Below (0653-0655)
  // Small high signs and Quranic marks (0610-061A, 06D6-06DC, 06DF-06E4, 06E7-06E8, 06EA-06ED, 0656-065F)
  const harakaatRegex = /[\u0610-\u061A\u064B-\u065F\u0670\u06D6-\u06DC\u06DF-\u06E4\u06E7-\u06E8\u06EA-\u06ED]/g;
  
  // Arabic Letters: Basic alphabet (0621-064A) + Alif Wasla (0671) + Small Ya/Waw (06E5-06E6)
  const lettersRegex = /[\u0621-\u064A\u0671\u06E5\u06E6]/g;

  verses.forEach(v => {
    const text = v.text.trim();
    if (text) {
      // Words: split by whitespace and filter empty strings
      words += text.split(/\s+/).filter(w => w.length > 0).length;
      
      // Harakaat: count all diacritic marks and Quranic signs
      const hMatches = text.match(harakaatRegex);
      if (hMatches) harakaat += hMatches.length;
      
      // Letters: count base alphabet characters and spoken small letters
      const lMatches = text.match(lettersRegex);
      if (lMatches) letters += lMatches.length;
    }
  });
  
  return { words, letters, harakaat };
};

const openIndexedDB = (): Promise<IDBDatabase> => new Promise((resolve, reject) => {
  const req = indexedDB.open('TarteelDB', 1);
  req.onupgradeneeded = (e: any) => {
    const db = e.target.result;
    if (!db.objectStoreNames.contains('quran')) {
      db.createObjectStore('quran');
    }
  };
  req.onsuccess = (e: any) => resolve(e.target.result);
  req.onerror = (e: any) => reject(e.target.error);
});

const saveToDB = async (db: IDBDatabase, key: string, value: any) => {
  const tx = db.transaction('quran', 'readwrite');
  tx.objectStore('quran').put(value, key);
};

const getFromDB = async (db: IDBDatabase, key: string): Promise<any> => {
  return new Promise((resolve) => {
    const tx = db.transaction('quran', 'readonly');
    const req = tx.objectStore('quran').get(key);
    req.onsuccess = () => resolve(req.result);
  });
};

const DailyInspiration = () => {
  const [verse, setVerse] = useState<{text: string, translation: string, surah: string, ayah: number} | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    const fetchDailyVerse = async () => {
      try {
        // Random verse selection (simplified for now, could be based on date)
        const surahNum = Math.floor(Math.random() * 114) + 1;
        const ayahCount = SURAH_AYAH_COUNTS[surahNum - 1];
        const ayahNum = Math.floor(Math.random() * ayahCount) + 1;
        
        const response = await fetch(`https://api.alquran.cloud/v1/ayah/${surahNum}:${ayahNum}/ar.alafasy`);
        const data = await response.json();
        const transResponse = await fetch(`https://api.alquran.cloud/v1/ayah/${surahNum}:${ayahNum}/en.asad`);
        const transData = await transResponse.json();
        
        setVerse({
          text: data.data.text,
          translation: transData.data.text,
          surah: data.data.surah.name,
          ayah: data.data.numberInSurah
        });
      } catch (e) {
        console.error("Failed to fetch daily verse", e);
      } finally {
        setLoading(false);
      }
    };
    fetchDailyVerse();
  }, []);

  if (loading) return null;

  return (
    <motion.div
      initial={{ opacity: 0, y: 10 }}
      animate={{ opacity: 1, y: 0 }}
      className="max-w-2xl mx-auto mt-2.5 p-4 rounded-2xl bg-gradient-to-br from-[#f6fdfa] to-[#f8f5ec] dark:from-[#101a18]/92 dark:to-[#0d1715]/92 border border-emerald-900/12 dark:border-[#e6c687]/25 shadow-sm relative overflow-hidden group"
    >
      <div className="relative z-10 text-center space-y-2">
        <div className="flex items-center justify-center gap-1.5 text-[#0d8a60] dark:text-[#e6c687] font-bold text-[11.5px]">
          <Star size={12} fill="currentColor" />
          <span>آية اليوم للتأمل</span>
          <Star size={12} fill="currentColor" />
        </div>

        {verse && (
          <>
            <p className="text-lg sm:text-xl font-quran leading-relaxed text-[#11221d] dark:text-[#f3efe6]">
              {verse.text}
            </p>
            <div className="h-px w-16 bg-gradient-to-r from-transparent via-[#c9a45c]/60 dark:via-[#e6c687]/50 to-transparent mx-auto" />
            <p dir="ltr" lang="en" className="text-xs sm:text-sm text-[#526860] dark:text-[#9fb1ab] font-sans italic leading-snug px-2">
              {verse.translation}
            </p>
            <div className="text-[13px] font-amiri font-bold text-[#8a6523] dark:text-[#34f5a8]">
              {getSurahDisplayName(verse.surah)} · آية {verse.ayah}
            </div>
          </>
        )}
      </div>
    </motion.div>
  );
};

const QuranVerse = () => (
  <span className="text-[#8a6523] dark:text-[#e6c687] font-amiri text-xl sm:text-2xl font-bold tracking-wider drop-shadow-sm">
    وَرَتِّلِ الْقُرْآنَ تَرْتِيلًا
  </span>
);

const TajweedText = ({ 
  text, 
  isTajweed, 
  surahId, 
  ayahId 
}: { 
  text: string; 
  isTajweed: boolean; 
  surahId?: number | string; 
  ayahId?: number | string; 
}) => {
  if (!isTajweed) return <span className="font-quran">{text}</span>;

  const sId = surahId !== undefined ? Number(surahId) : null;
  const aId = ayahId !== undefined ? Number(ayahId) : null;
  const canonicalTagged = (sId && aId) ? getTajweedTextForAyah(sId, aId) : null;
  const processedText = applyTajweed(canonicalTagged || text);

  return (
    <span 
      className="font-quran" 
      dangerouslySetInnerHTML={{ __html: processedText }} 
    />
  );
};

// --- Utility ---

// --- Main App Component ---

// --- Utility Components ---

const CommandActionButton = ({ 
  onClick, 
  className = "", 
  title = "أمر ذكي سريع", 
  label,
  size = 17
}: { 
  onClick: () => void; 
  className?: string; 
  title?: string;
  label?: string;
  size?: number;
}) => (
  <motion.button
    type="button"
    whileHover={{ scale: 1.03 }}
    whileTap={{ scale: 0.96 }}
    onClick={(e) => { e.stopPropagation(); onClick(); }}
    className={`min-h-[38px] min-w-[38px] px-3 py-2 inline-flex items-center justify-center gap-1.5 rounded-xl bg-[#0d8a60]/12 hover:bg-[#0d8a60]/20 dark:bg-[#101a18] dark:hover:bg-[#162723] text-[#0c7f57] dark:text-[#34f5a8] border border-[#0d8a60]/25 dark:border-[#2bd496]/35 shadow-xs transition-all text-xs font-bold cursor-pointer ${className}`}
    title={title}
    aria-label={title}
  >
    <Terminal size={size} />
    {label && <span>{label}</span>}
  </motion.button>
);

const SmartActionButton = ({ 
  onClick, 
  className = "", 
  title = "نور - مساعدك الإسلامي", 
  icon: Icon = Sparkles,
  size = 17
}: { 
  onClick: () => void; 
  className?: string; 
  title?: string;
  icon?: any;
  size?: number;
}) => (
  <motion.button
    type="button"
    whileHover={{ scale: 1.04 }}
    whileTap={{ scale: 0.96 }}
    onClick={(e) => { e.stopPropagation(); onClick(); }}
    className={`min-h-[38px] min-w-[38px] p-2 inline-flex items-center justify-center rounded-xl bg-[#c9a45c]/18 hover:bg-[#c9a45c]/28 dark:bg-[#e6c687]/18 dark:hover:bg-[#e6c687]/26 text-[#7d5a1e] dark:text-[#f0d69c] border border-[#b68a38]/35 dark:border-[#e6c687]/35 shadow-xs transition-all cursor-pointer ${className}`}
    title={title}
    aria-label={title}
  >
    <Icon size={size} />
  </motion.button>
);

function App() {
  // --- Factory Reset ---
  useEffect(() => {
    try {
      if (localStorage.getItem('midad_factory_reset_done_v13') !== 'true') {
        const hadPriorKeys = localStorage.length > 0;
        if (hadPriorKeys) {
          localStorage.clear();
        }
        localStorage.setItem('midad_factory_reset_done_v13', 'true');
        if (hadPriorKeys) {
          try {
            indexedDB.deleteDatabase('TarteelDB');
          } catch (dbErr) {
            console.error("Failed to delete IndexedDB:", dbErr);
          }
        }
      }
    } catch (e) {
      console.error("Factory reset failed or storage is blocked:", e);
    }
  }, []);

  // --- State ---
  const [viewMode, setViewMode] = useState<ViewMode>(() => {
    return (safeLocalStorageGet('quran_viewMode') as ViewMode) || 'ai-hub';
  });
  const [isUnlocked, setIsUnlocked] = useState(() => {
    const saved = safeLocalStorageGet('quran_app_unlocked_v2');
    return saved === null ? true : saved === 'true';
  });
  const [showMoreDrawer, setShowMoreDrawer] = useState(false);
  const { themeMode, isDarkMode, toggleTheme } = useTheme();
  const [recentSurahs, setRecentSurahs] = useState<number[]>(() => {
    try {
      const saved = safeLocalStorageGet('recentSurahs');
      return saved ? JSON.parse(saved) : [];
    } catch (e) {
      console.error("Failed to parse recentSurahs:", e);
      return [];
    }
  });
  const [fontSize, setFontSize] = useState<number>(() => {
    const saved = safeLocalStorageGet('quran_fontSize');
    const parsed = saved ? parseInt(saved, 10) : NaN;
    return Number.isFinite(parsed) && parsed >= 12 ? parsed : DEFAULT_QURAN_FONT_SIZE;
  });
  const [fontFamily, setFontFamily] = useState<string>(() => {
    return safeLocalStorageGet('fontFamily') || DEFAULT_QURAN_FONT_FAMILY;
  });
  const [uiFontFamily, setUiFontFamily] = useState<string>(() => {
    return safeLocalStorageGet('quran_uiFontFamily') || DEFAULT_UI_FONT_FAMILY;
  });
  const [applyFontToUI, setApplyFontToUI] = useState<boolean>(() => {
    return safeLocalStorageGet('quran_applyFontToUI') === 'true';
  });
  const [mp3QuranReciters, setMp3QuranReciters] = useState<Reciter[]>([]);
  const [allTafsirs, setAllTafsirs] = useState<Tafsir[]>(TAFASIR);
  const [allTranslations, setAllTranslations] = useState<Translation[]>(TRANSLATIONS);
  const [isLoadingCatalog, setIsLoadingCatalog] = useState<boolean>(false);
  const [catalogError, setCatalogError] = useState<string | null>(null);
  const [bookmarks, setBookmarks] = useState<{ surah: number; ayah: number; text: string; surahName: string }[]>(() => {
    try {
      const saved = safeLocalStorageGet('quran_bookmarks');
      return saved ? JSON.parse(saved) : [];
    } catch (e) {
      console.error("Failed to parse bookmarks:", e);
      return [];
    }
  });
  const [isLoading, setIsLoading] = useState(false);
  const [error, setError] = useState('');
  const [qiraatNotice, setQiraatNotice] = useState('');
  const [mushafDisplayMode, setMushafDisplayMode] = useState<'text' | 'pages'>('text');
  const [mushafPageNumber, setMushafPageNumber] = useState<number>(1);
  const [userOverrodeFont, setUserOverrodeFont] = useState<boolean>(() => {
    return safeLocalStorageGet('quran_userOverrodeFont') === 'true';
  });
  const [status, setStatus] = useState('');
  const [quranData, setQuranData] = useState<Surah[] | null>(null);
  
  // Search Mode State
  const [searchText, setSearchText] = useState('');
  const [suggestions, setSuggestions] = useState<string[]>([]);
  const [activeSuggestionIndex, setActiveSuggestionIndex] = useState(-1);
  const searchInputRef = useRef<HTMLTextAreaElement>(null);

  useEffect(() => {
    safeLocalStorageSet('quran_viewMode', viewMode);
    setIsExpanded(false); // Reset expansion when changing views
  }, [viewMode]);

  useEffect(() => {
    safeLocalStorageSet('quran_fontSize', fontSize.toString());
  }, [fontSize]);


  const allReciters = useMemo<Reciter[]>(() => {
    return [...RECITERS, ...mp3QuranReciters];
  }, [mp3QuranReciters]);

  const skipForward = () => {
    if (audioRef.current) {
      audioRef.current.currentTime += 5;
    }
  };

  const skipBackward = () => {
    if (audioRef.current) {
      audioRef.current.currentTime -= 5;
    }
  };

  const addRecentSurah = (surahId: number) => {
    setRecentSurahs(prev => {
      const updated = [surahId, ...prev.filter(id => id !== surahId)].slice(0, 5);
      return updated;
    });
  };

  const handleSurahSelect = (surah: Surah, targetAyahId = 1) => {
    addRecentSurah(surah.id);
    setSelectedSurah(surah);
    setCurrentPage(Math.max(1, Math.ceil(targetAyahId / VERSES_PER_PAGE)));
    setRevealedAyahIds([]);
    setKhatmahState((prev) =>
      recordReadingPosition(prev, {
        surahId: surah.id,
        surahName: surah.name,
        ayahId: targetAyahId,
        pageNumber: getSurahStartPage(surah.id),
      })
    );
    setAIContext({ surah: surah.name, timestamp: Date.now() });
    logAIEvent(`تصفح ${getSurahDisplayName(surah.name)}`, '📖', 'browse');
    stopRecitation();
    setViewMode('browse');
  };

  const handleResumeKhatmah = () => {
    if (!quranData || quranData.length === 0) return;
    const targetSurahId = khatmahState.lastRead?.surahId || 1;
    const targetAyahId = khatmahState.lastRead?.ayahId || 1;
    const surahObj = quranData.find((s) => s.id === targetSurahId) || quranData[0];
    handleSurahSelect(surahObj, targetAyahId);
    if (khatmahState.lastRead?.pageNumber) {
      setMushafPageNumber(khatmahState.lastRead.pageNumber);
    }
    setTimeout(() => {
      const el = document.getElementById(`ayah-${targetAyahId}`);
      if (el) el.scrollIntoView({ behavior: 'smooth', block: 'center' });
    }, 180);
  };

  const handleJumpToMushafPage = (pageNum: number) => {
    if (!quranData || quranData.length === 0) return;
    const clamped = Math.max(1, Math.min(604, Math.floor(pageNum || 1)));
    let matchedSurah = quranData[0];
    for (const s of quranData) {
      if (getSurahStartPage(s.id) <= clamped) {
        matchedSurah = s;
      } else {
        break;
      }
    }
    handleSurahSelect(matchedSurah, 1);
    setMushafPageNumber(clamped);
    setMushafDisplayMode('pages');
    setKhatmahState((prev) =>
      recordReadingPosition(prev, {
        surahId: matchedSurah.id,
        surahName: matchedSurah.name,
        ayahId: 1,
        pageNumber: clamped,
      })
    );
  };

  const handleTextChange = (e: ChangeEvent<HTMLTextAreaElement>) => {
    const value = e.target.value;
    setSearchText(value);
    setActiveSuggestionIndex(-1);

    if (value.length > 1 && quranData) {
      const filtered = quranData
        .map(s => s.name)
        .filter(name => (name && typeof name === 'string' && name.includes(value.trim())) || (value && typeof value === 'string' && value.trim().includes(name)));
      setSuggestions(filtered.slice(0, 5));
    } else {
      setSuggestions([]);
    }
  };

  const handleKeyDown = (e: React.KeyboardEvent<HTMLTextAreaElement>) => {
    if (suggestions.length > 0) {
      if (e.key === 'ArrowDown') {
        e.preventDefault();
        setActiveSuggestionIndex(prev => (prev < suggestions.length - 1 ? prev + 1 : prev));
      } else if (e.key === 'ArrowUp') {
        e.preventDefault();
        setActiveSuggestionIndex(prev => (prev > 0 ? prev - 1 : -1));
      } else if (e.key === 'Enter' && activeSuggestionIndex >= 0) {
        e.preventDefault();
        setSearchText(suggestions[activeSuggestionIndex]);
        setSuggestions([]);
        setActiveSuggestionIndex(-1);
      } else if (e.key === 'Escape') {
        setSuggestions([]);
        setActiveSuggestionIndex(-1);
      }
    } else if (e.key === 'Enter' && !e.shiftKey) {
      e.preventDefault();
      handleSearchAndCorrect();
    }
  };
  const [searchResult, setSearchResult] = useState<{ 
    type: 'surah' | 'ayah' | 'text', 
    data?: any, 
    contextVerses?: any[],
    text?: string, 
    explanation?: string,
    qiraatDifferences?: string,
    metadata?: {
      surahName?: string;
      juz?: number;
      hizb?: number;
      asbab?: string;
      words?: number;
      letters?: number;
      harakaat?: number;
      revelationType?: string;
      verseCount?: number;
      order?: number;
      translation?: string;
    }
  } | null>(null);
  const [showTajweedInfo, setShowTajweedInfo] = useState(false);
  const [isTypecastOpen, setIsTypecastOpen] = useState(false);
  const [typecastText, setTypecastText] = useState('');
  const [visionText, setVisionText] = useState<string | null>(null);
  const [lastSearchedText, setLastSearchedText] = useState('');
  const [isListening, setIsListening] = useState(false);
  const [isProcessingAudio, setIsProcessingAudio] = useState(false);
  const [isExpanded, setIsExpanded] = useState(false);
  
  const mediaRecorderRef = useRef<MediaRecorder | null>(null);
  const audioChunksRef = useRef<Blob[]>([]);
  
  // Browse Mode State
  const [selectedSurah, setSelectedSurah] = useState<Surah | null>(null);
  const [currentPage, setCurrentPage] = useState(1);
  const VERSES_PER_PAGE = 20;
  const [surahSearch, setSurahSearch] = useState('');
  const [selectedJuzFilter, setSelectedJuzFilter] = useState<number>(0);
  const [surahTypeFilter, setSurahTypeFilter] = useState<'all' | 'Meccan' | 'Medinan'>('all');
  const [quickPageJump, setQuickPageJump] = useState('');
  const [khatmahState, setKhatmahState] = useState<KhatmahState>(() => loadKhatmahState());
  const [showSurahAdvancedControls, setShowSurahAdvancedControls] = useState(false);
  const [ayahRepeatTarget, setAyahRepeatTarget] = useState<number>(1);
  const ayahRepeatProgressRef = useRef<number>(1);
  const ayahRepeatTargetRef = useRef<number>(1);
  const [hifzBlurMode, setHifzBlurMode] = useState(false);
  const [revealedAyahIds, setRevealedAyahIds] = useState<number[]>([]);
  const [revealedWordKeys, setRevealedWordKeys] = useState<Set<string>>(() => new Set());
  const [isHifzMicActive, setIsHifzMicActive] = useState(false);
  const [hifzMicStatusText, setHifzMicStatusText] = useState('');
  const [hifzHeardSnippet, setHifzHeardSnippet] = useState('');
  const hifzRecognitionRef = useRef<any>(null);
  const hifzMediaRecorderRef = useRef<MediaRecorder | null>(null);
  const hifzMicStreamRef = useRef<MediaStream | null>(null);
  const hifzChunkIntervalRef = useRef<ReturnType<typeof setInterval> | null>(null);
  const hifzMicDesiredRef = useRef(false);
  const hifzCursorRef = useRef(0);
  const hifzRevealedKeysRef = useRef<Set<string>>(new Set());
  const hifzWordTokens = useMemo<HifzWordToken[]>(
    () => (selectedSurah ? buildSurahWordTokens(selectedSurah.verses) : []),
    [selectedSurah]
  );
  const hifzWordTokensRef = useRef<HifzWordToken[]>([]);
  const selectedSurahRef = useRef<Surah | null>(null);

  const [isTajweed, setIsTajweed] = useState(() => {
    const saved = safeLocalStorageGet('quran_isTajweed');
    return saved !== null ? saved === 'true' : true;
  });
  const [, setTajweedReady] = useState(false);

  useEffect(() => {
    ayahRepeatTargetRef.current = ayahRepeatTarget;
  }, [ayahRepeatTarget]);

  useEffect(() => {
    hifzWordTokensRef.current = hifzWordTokens;
    selectedSurahRef.current = selectedSurah;
  }, [hifzWordTokens, selectedSurah]);

  const stopHifzVoiceMic = useCallback(() => {
    hifzMicDesiredRef.current = false;
    setIsHifzMicActive(false);
    setHifzMicStatusText('');
    if (hifzChunkIntervalRef.current) {
      clearInterval(hifzChunkIntervalRef.current);
      hifzChunkIntervalRef.current = null;
    }
    try {
      hifzRecognitionRef.current?.stop();
    } catch {
      // Ignore stop errors if already ended
    }
    hifzRecognitionRef.current = null;
    try {
      if (hifzMediaRecorderRef.current && hifzMediaRecorderRef.current.state !== 'inactive') {
        hifzMediaRecorderRef.current.stop();
      }
    } catch {
      // Ignore
    }
    hifzMediaRecorderRef.current = null;
    if (hifzMicStreamRef.current) {
      hifzMicStreamRef.current.getTracks().forEach((track) => track.stop());
      hifzMicStreamRef.current = null;
    }
  }, []);

  const resetHifzProgress = useCallback(() => {
    setRevealedAyahIds([]);
    hifzRevealedKeysRef.current = new Set();
    setRevealedWordKeys(new Set());
    hifzCursorRef.current = 0;
    setHifzHeardSnippet('');
  }, []);

  useEffect(() => {
    stopHifzVoiceMic();
    resetHifzProgress();
  }, [selectedSurah?.id, stopHifzVoiceMic, resetHifzProgress]);

  useEffect(() => {
    return () => {
      stopHifzVoiceMic();
    };
  }, [stopHifzVoiceMic]);

  const applyVoiceTranscriptToHifz = useCallback((transcript: string) => {
    const clean = transcript.trim();
    if (!clean) return;
    const words = clean.split(/\s+/);
    setHifzHeardSnippet(words.slice(-6).join(' '));

    const tokens = hifzWordTokensRef.current;
    if (!tokens.length) return;

    const result = matchTranscriptAgainstSurah(clean, tokens, {
      cursor: hifzCursorRef.current,
      revealedKeys: hifzRevealedKeysRef.current,
    });

    hifzCursorRef.current = result.cursor;

    if (result.newlyRevealedKeys.length > 0) {
      result.newlyRevealedKeys.forEach((key) => hifzRevealedKeysRef.current.add(key));
      setRevealedWordKeys(new Set(hifzRevealedKeysRef.current));

      // Auto-advance verse page if user recites into the next page of a long Surah
      const activeSurah = selectedSurahRef.current;
      if (activeSurah && result.cursor < tokens.length) {
        const nextTokenAyahId = tokens[result.cursor].ayahId;
        const ayahIdx = activeSurah.verses.findIndex((v) => v.id === nextTokenAyahId);
        if (ayahIdx >= 0) {
          const targetPage = Math.floor(ayahIdx / VERSES_PER_PAGE) + 1;
          setCurrentPage((prevPage) => (prevPage !== targetPage ? targetPage : prevPage));
        }
      }

      // Check Surah completion
      if (hifzRevealedKeysRef.current.size >= tokens.length && activeSurah) {
        setHifzMicStatusText(`ما شاء الله! أتممت تسميع سورة ${activeSurah.name} كاملة`);
        setKhatmahState((prev) =>
          prev.completedSurahs.includes(activeSurah.id)
            ? prev
            : toggleSurahCompletion(prev, activeSurah.id)
        );
        stopHifzVoiceMic();
      }
    }
  }, [VERSES_PER_PAGE, stopHifzVoiceMic]);

  const revealSingleHifzWord = useCallback((ayahId: number, wordIndex: number) => {
    const key = getWordKey(ayahId, wordIndex);
    hifzRevealedKeysRef.current.add(key);
    setRevealedWordKeys(new Set(hifzRevealedKeysRef.current));
    const tokens = hifzWordTokensRef.current;
    const matchIdx = tokens.findIndex((t) => t.ayahId === ayahId && t.wordIndex === wordIndex);
    if (matchIdx >= 0 && matchIdx >= hifzCursorRef.current) {
      hifzCursorRef.current = matchIdx + 1;
    }
  }, []);

  const revealAllHifzWords = useCallback(() => {
    const tokens = hifzWordTokensRef.current;
    const next = new Set<string>();
    tokens.forEach((t) => next.add(getWordKey(t.ayahId, t.wordIndex)));
    hifzRevealedKeysRef.current = next;
    setRevealedWordKeys(next);
    hifzCursorRef.current = tokens.length;
  }, []);

  const startFallbackMediaRecorderHifz = useCallback(async () => {
    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      hifzMicStreamRef.current = stream;
      setIsHifzMicActive(true);
      setHifzMicStatusText('جاري الاستماع للتلاوة عبر الذكاء الاصطناعي...');

      const startSegment = () => {
        if (!hifzMicDesiredRef.current || !hifzMicStreamRef.current) return;
        const recorder = new MediaRecorder(hifzMicStreamRef.current);
        const chunks: BlobPart[] = [];
        hifzMediaRecorderRef.current = recorder;

        recorder.ondataavailable = (ev) => {
          if (ev.data.size > 0) chunks.push(ev.data);
        };

        recorder.onstop = () => {
          if (chunks.length === 0) return;
          const blob = new Blob(chunks, { type: 'audio/webm' });
          const reader = new FileReader();
          reader.readAsDataURL(blob);
          reader.onloadend = async () => {
            const base64 = (reader.result as string)?.split(',')[1];
            if (!base64) return;
            try {
              const text = await transcribeAudio(base64, 'audio/webm');
              if (text) applyVoiceTranscriptToHifz(text);
            } catch (err) {
              console.warn('Hifz fallback transcription error:', err);
            }
          };
        };

        recorder.start();
        setTimeout(() => {
          if (recorder.state === 'recording') {
            recorder.stop();
          }
        }, 3800);
      };

      startSegment();
      hifzChunkIntervalRef.current = setInterval(startSegment, 4000);
    } catch {
      setIsHifzMicActive(false);
      hifzMicDesiredRef.current = false;
      setHifzMicStatusText('تعذر فتح الميكروفون. يرجى منح صلاحية الميكروفون من المتصفح.');
    }
  }, [applyVoiceTranscriptToHifz]);

  const toggleHifzVoiceMic = useCallback(async () => {
    if (isHifzMicActive) {
      stopHifzVoiceMic();
      return;
    }

    setHifzBlurMode(true);
    setHifzMicStatusText('جاري فتح الميكروفون... ابدأ التلاوة');
    hifzMicDesiredRef.current = true;

    const SpeechRecognition =
      (window as any).SpeechRecognition || (window as any).webkitSpeechRecognition;

    if (SpeechRecognition) {
      try {
        const recognition = new SpeechRecognition();
        recognition.lang = 'ar-SA';
        recognition.continuous = true;
        recognition.interimResults = true;
        hifzRecognitionRef.current = recognition;

        let lastInterimWordCount = 0;

        recognition.onstart = () => {
          setIsHifzMicActive(true);
          setHifzMicStatusText('الميكروفون مفتوح — اتلُ الآيات لإزالة الضباب تلقائياً');
        };

        recognition.onresult = (event: any) => {
          for (let i = event.resultIndex; i < event.results.length; i++) {
            const res = event.results[i];
            const transcript = res[0]?.transcript || '';
            if (!transcript.trim()) continue;
            if (res.isFinal) {
              applyVoiceTranscriptToHifz(transcript);
              lastInterimWordCount = 0;
            } else {
              const words = transcript.trim().split(/\s+/);
              if (words.length >= lastInterimWordCount) {
                const slice = words.slice(Math.max(0, lastInterimWordCount - 1)).join(' ');
                applyVoiceTranscriptToHifz(slice);
                lastInterimWordCount = words.length;
              } else {
                applyVoiceTranscriptToHifz(transcript);
                lastInterimWordCount = words.length;
              }
            }
          }
        };

        recognition.onerror = (event: any) => {
          if (event.error === 'not-allowed' || event.error === 'service-not-allowed') {
            hifzMicDesiredRef.current = false;
            setIsHifzMicActive(false);
            setHifzMicStatusText('تم رفض صلاحية الميكروفون. فعّلها من إعدادات المتصفح.');
          } else if (event.error === 'network') {
            // Seamlessly switch to MediaRecorder + AI transcription fallback
            recognition.onend = null;
            try { recognition.stop(); } catch {}
            startFallbackMediaRecorderHifz();
          }
        };

        recognition.onend = () => {
          if (hifzMicDesiredRef.current) {
            try {
              recognition.start();
            } catch {
              setIsHifzMicActive(false);
            }
          } else {
            setIsHifzMicActive(false);
          }
        };

        recognition.start();
        return;
      } catch {
        // Fall through to MediaRecorder
      }
    }

    await startFallbackMediaRecorderHifz();
  }, [isHifzMicActive, stopHifzVoiceMic, applyVoiceTranscriptToHifz, startFallbackMediaRecorderHifz]);

  useEffect(() => {
    saveKhatmahState(khatmahState);
  }, [khatmahState]);

  const tajweedLoadedRef = useRef(false);
  useEffect(() => {
    if (tajweedLoadedRef.current) return;
    if (viewMode !== 'browse' && viewMode !== 'search' && viewMode !== 'bookmarks') return;
    tajweedLoadedRef.current = true;
    loadFullTajweedQuran()
      .then(() => setTajweedReady(true))
      .catch((err) => console.warn('Could not preload Tajweed Quran:', err));
  }, [viewMode]);
  
  // Audio & Playback State
  const [selectedReciter, setSelectedReciter] = useState(() => {
    return safeLocalStorageGet('quran_selectedReciter') || 'ar.alafasy';
  });
  const [selectedQiraat, setSelectedQiraat] = useState(() => {
    return safeLocalStorageGet('quran_selectedQiraat') || 'hafs';
  });
  const [selectedTafsir, setSelectedTafsir] = useState(() => {
    return safeLocalStorageGet('quran_selectedTafsir') || DEFAULT_QURAN_TAFSIR;
  });
  const [selectedTranslation, setSelectedTranslation] = useState(() => {
    return safeLocalStorageGet('quran_selectedTranslation') || DEFAULT_QURAN_TRANSLATION;
  });

  const matchingQiraatReciters = useMemo<Reciter[]>(() => {
    return mp3QuranReciters.filter((r) => reciterMatchesQiraat(r, selectedQiraat));
  }, [mp3QuranReciters, selectedQiraat]);

  useEffect(() => {
    safeLocalStorageSet('quran_isTajweed', isTajweed.toString());
    safeLocalStorageSet('quran_selectedReciter', selectedReciter);
    safeLocalStorageSet('quran_selectedQiraat', selectedQiraat);
    safeLocalStorageSet('quran_selectedTafsir', selectedTafsir);
    safeLocalStorageSet('quran_selectedTranslation', selectedTranslation);
  }, [isTajweed, selectedReciter, selectedQiraat, selectedTafsir, selectedTranslation]);

  // Automatically pair authentic KFGQPC font for the selected narration so Warsh/Qaloon/Shuba/Bazzi/Qunbul/Douri/Susi dabt & glyphs render accurately
  useEffect(() => {
    const pairedFont = QIRAAT_TO_FONT_ID[selectedQiraat];
    const effectiveFontId = (!userOverrodeFont && pairedFont) ? pairedFont : fontFamily;
    const quranCss = getArabicFontCss(effectiveFontId);
    document.documentElement.style.setProperty('--font-quran-active', quranCss);
    const activeUiCss = applyFontToUI ? quranCss : getArabicFontCss(uiFontFamily);
    document.documentElement.style.setProperty('--font-ui-active', activeUiCss);
    safeLocalStorageSet('quran_uiFontFamily', uiFontFamily);
    safeLocalStorageSet('quran_applyFontToUI', applyFontToUI.toString());
    safeLocalStorageSet('quran_userOverrodeFont', userOverrodeFont.toString());
  }, [fontFamily, uiFontFamily, applyFontToUI, selectedQiraat, userOverrodeFont]);

  // Sync printed Mushaf page number whenever the selected Surah changes
  useEffect(() => {
    if (selectedSurah?.id) {
      setMushafPageNumber(getSurahStartPage(selectedSurah.id));
    }
  }, [selectedSurah?.id]);

  const [translationsData, setTranslationsData] = useState<{ [key: number]: string }>({});
  const [isPlaying, setIsPlaying] = useState(false);
  const [activeAyah, setActiveAyah] = useState<{ surah: number; ayah: number; targetAyah?: number } | null>(null);
  const [audioProgress, setAudioProgress] = useState(0);
  const [currentAudioData, setCurrentAudioData] = useState<Uint8Array | null>(null);
  const [currentMimeType, setCurrentMimeType] = useState<string>('audio/wav');
  const [isSpeaking, setIsSpeaking] = useState(false);
  const [isAnalyzingQiraat, setIsAnalyzingQiraat] = useState(false);
  const [showAIHub, setShowAIHub] = useState(false);
  const [hasOpenedAIHub, setHasOpenedAIHub] = useState(false);
  const [allowBackgroundOpenCodePoll, setAllowBackgroundOpenCodePoll] = useState(false);
  const [aiHubInitialInput, setAiHubInitialInput] = useState('');
  const [aiHubAutoSendToken, setAiHubAutoSendToken] = useState(0);

  const openAIHubWithCommand = (command: string = '/') => {
    setAiHubInitialInput(command);
    setShowAIHub(true);
  };

  const handleNoorPrompt = (prompt: string) => {
    try {
      sessionStorage.setItem('pending_aihub_tab', 'chat');
    } catch {
      // Ignore storage failure
    }
    setAiHubInitialInput(prompt);
    setAiHubAutoSendToken(prev => prev + 1);
    setShowAIHub(true);
  };

  const handleOpenAIHubTab = (tab: 'chat' | 'opencode' | 'shared' | 'image' | 'alphagenome') => {
    try {
      sessionStorage.setItem('pending_aihub_tab', tab);
    } catch {
      // Ignore storage failure
    }
    setShowSettings(false);
    setShowAIHub(true);
  };

  const handlePrimaryNavSelect = (tab: NoorNavTab) => {
    if (tab === 'more') {
      setShowMoreDrawer(true);
      return;
    }
    setShowMoreDrawer(false);
    setShowMidadAlRahman(false);
    if (tab === 'home') setViewMode('search');
    else if (tab === 'quran') setViewMode('browse');
    else if (tab === 'assistant') setViewMode('ai-hub');
    else if (tab === 'qibla') setViewMode('qibla');
  };

  const triggerRandomVision = () => {
    const randomVision = [
      'رؤية روحية: الصبر مفتاح الفرج، والتوكل على الله هو قمة الإيمان.',
      'تأمل: القرآن ربيع القلوب، ونور الصدور، وجلاء الأحزان.',
      'نصيحة: اجعل لك خبيئة من عمل صالح لا يعلمها إلا الله.',
      'إلهام: من وجد الله فماذا فقد؟ ومن فقد الله فماذا وجد؟',
      'تذكير: سبحان الله وبحمده، سبحان الله العظيم.',
    ];
    setVisionText(randomVision[Math.floor(Math.random() * randomVision.length)]);
  };

  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if ((e.ctrlKey || e.metaKey) && e.shiftKey && e.key.toLowerCase() === 'k') {
        e.preventDefault();
        openAIHubWithCommand('/');
      }
    };
    const handleOpenOpenCodeConsole = () => {
      try {
        sessionStorage.setItem('pending_aihub_tab', 'opencode');
      } catch {
        // Ignore storage failure
      }
      setShowSettings(false);
      setShowAIHub(true);
    };
    window.addEventListener('keydown', handleKeyDown);
    window.addEventListener('open_opencode_console', handleOpenOpenCodeConsole);

    try {
      const params = new URLSearchParams(window.location.search);
      const sesParam = params.get('opencodeSession');
      if (sesParam) {
        sessionStorage.setItem('pending_aihub_tab', 'opencode');
        fetch(`/api/opencode/sessions/${encodeURIComponent(sesParam)}/select`, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({}),
        }).catch(() => {});
        setShowAIHub(true);
      }
    } catch {
      // Ignore URL parse error
    }

    return () => {
      window.removeEventListener('keydown', handleKeyDown);
      window.removeEventListener('open_opencode_console', handleOpenOpenCodeConsole);
    };
  }, []);
  const [showMidadAlRahman, setShowMidadAlRahman] = useState(false);
  const [selectedVoice, setSelectedVoice] = useState<string>(() => {
    return safeLocalStorageGet('ai_recitation_voice') || 'Zephyr';
  });
  const [ttsModel, setTtsModel] = useState<string>(() => {
    return sanitizeGeminiModel(safeLocalStorageGet('ai_tts_model'), 'tts');
  });
  const [aiRecitationSettings, setAiRecitationSettings] = useState<RecitationSettings>(() => {
    try {
      const saved = safeLocalStorageGet('ai_recitation_settings');
      return saved ? JSON.parse(saved) : { pitch: 1.0, rate: 1.0 };
    } catch {
      return { pitch: 1.0, rate: 1.0 };
    }
  });
  const [humanRecitationSettings, setHumanRecitationSettings] = useState<RecitationSettings>(() => {
    try {
      const saved = safeLocalStorageGet('human_recitation_settings');
      return saved ? JSON.parse(saved) : { pitch: 1.0, rate: 1.0 };
    } catch {
      return { pitch: 1.0, rate: 1.0 };
    }
  });
  const [disableAutoFallback, setDisableAutoFallback] = useState<boolean>(() => {
    return safeLocalStorageGet('midad_disable_auto_fallback') === 'true';
  });

  const handleDisableAutoFallbackChange = useCallback((val: boolean) => {
    setDisableAutoFallback(val);
    safeLocalStorageSet('midad_disable_auto_fallback', String(val));
    window.dispatchEvent(new CustomEvent('midad_fallback_changed', { detail: val }));
  }, []);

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

  useEffect(() => {
    if (showAIHub || viewMode === 'ai-chat') {
      setHasOpenedAIHub(true);
    }
  }, [showAIHub, viewMode]);

  useEffect(() => {
    safeLocalStorageSet('ai_recitation_voice', selectedVoice);
    safeLocalStorageSet('ai_tts_model', ttsModel);
    safeLocalStorageSet('ai_recitation_settings', JSON.stringify(aiRecitationSettings));
    safeLocalStorageSet('human_recitation_settings', JSON.stringify(humanRecitationSettings));
  }, [selectedVoice, ttsModel, aiRecitationSettings, humanRecitationSettings]);

  const [ayahContextMenu, setAyahContextMenu] = useState<{ 
    x: number; 
    y: number; 
    visible: boolean; 
    surahId: number; 
    ayahId: number; 
    text: string 
  } | null>(null);

  const playAudioWithSettings = (audio: HTMLAudioElement, settings: RecitationSettings) => {
    audio.playbackRate = settings.rate;
    return audio.play();
  };
  const [aiContext, setAIContext] = useState<{ 
    surah?: string; 
    ayah?: number; 
    text?: string;
    tafsir?: string;
    tafsirRequest?: string;
    timestamp?: number;
  } | undefined>(() => {
    try {
      const saved = safeLocalStorageGet('ai_context_memory');
      return saved ? JSON.parse(saved) : undefined;
    } catch (e) {
      console.error("Failed to parse ai_context_memory:", e);
      return undefined;
    }
  });

  useEffect(() => {
    const handleLogEvent = (e: any) => {
      const { content, icon, type } = e.detail;
      logAIEvent(content, icon, type);
    };
    const handleOpenTypecast = (e: any) => {
      const { text } = e.detail;
      if (text) {
        void safeCopyToClipboard(text);
      }
      setTypecastText(text || '');
      setIsTypecastOpen(true);
    };
    const handleOpenVision = (e: any) => {
      const { text } = e.detail;
      if (text) setVisionText(text);
    };
    const handleGlobalKeyDown = (e: KeyboardEvent) => {
      if ((e.ctrlKey || e.metaKey) && e.key === 'k') {
        e.preventDefault();
        setViewMode('search');
        setTimeout(() => {
          document.getElementById('quran-search-input')?.focus();
        }, 100);
      }
    };
    window.addEventListener('log_spiritual_event', handleLogEvent);
    window.addEventListener('open_typecast', handleOpenTypecast);
    window.addEventListener('open_spiritual_vision', handleOpenVision);
    window.addEventListener('keydown', handleGlobalKeyDown);
    return () => {
      window.removeEventListener('log_spiritual_event', handleLogEvent);
      window.removeEventListener('open_typecast', handleOpenTypecast);
      window.removeEventListener('open_spiritual_vision', handleOpenVision);
      window.removeEventListener('keydown', handleGlobalKeyDown);
    };
  }, []);

  const logAIEvent = (content: string, icon?: string, type: 'search' | 'browse' | 'listen' | 'bookmark' | 'tafsir' | 'tasbih' | 'dua' | 'qibla' | 'prayer' | 'event' | 'settings' = 'event') => {
    let history: any[] = [];
    try {
      const saved = safeLocalStorageGet('ai_chat_history');
      history = saved ? JSON.parse(saved) : [];
    } catch (e) {
      console.error("Failed to parse ai_chat_history:", e);
      history = [];
    }
    const event = {
      id: `event-${Date.now()}`,
      role: 'assistant',
      content: typeof content === 'string' ? content : JSON.stringify(content),
      timestamp: Date.now(),
      type: 'event',
      eventType: type,
      eventIcon: icon
    };
    const updated = [...history, event].slice(-100); // Keep last 100 items for better memory
    safeLocalStorageSet('ai_chat_history', JSON.stringify(updated));
    window.dispatchEvent(new CustomEvent('refresh_ai_history'));
  };

  const getEnrichedAIContext = (surahObj: any, ayahObj: any) => {
    let enrichedText = ayahObj.text;
    const wordCount = enrichedText.split(/\s+/).length;
    
    // If the verse is short (less than 7 words), include previous and next verses for context
    if (wordCount < 7 && surahObj && surahObj.verses) {
      const ayahIndex = surahObj.verses.findIndex((v: any) => v.id === ayahObj.id);
      if (ayahIndex !== -1) {
        const prevAyah = surahObj.verses[ayahIndex - 1];
        const nextAyah = surahObj.verses[ayahIndex + 1];
        
        let contextText = enrichedText;
        if (prevAyah) contextText = `[الآية السابقة: ${prevAyah.text}] ` + contextText;
        if (nextAyah) contextText = contextText + ` [الآية التالية: ${nextAyah.text}]`;
        enrichedText = contextText;
      }
    }
    
    return { surah: surahObj.name, ayah: ayahObj.id, text: enrichedText, timestamp: Date.now() };
  };

  useEffect(() => {
    if (aiContext) {
      safeLocalStorageSet('ai_context_memory', JSON.stringify(aiContext));
    }
  }, [aiContext]);

  useEffect(() => {
    safeLocalStorageSet('quran_bookmarks', JSON.stringify(bookmarks));
  }, [bookmarks]);

  // AI Provider State
  const [showSettings, setShowSettings] = useState(false);
  const [showUserGuide, setShowUserGuide] = useState(false);
  const [provider, setProvider] = useState<AIProviderKey>('gemini');
  const [apiKeyInput, setApiKeyInput] = useState(() => {
    return safeLocalStorageGet('gemini_api_key') || '';
  });

  useModalBehavior(showSettings, () => setShowSettings(false));

  // Calmly preload lazy components in staggered background batches so navigation & modals never stall
  useEffect(() => {
    let cancelled = false;
    const timers: number[] = [];

    const runBatch = (batchIndex: number) => {
      if (cancelled || batchIndex >= BACKGROUND_PRELOAD_BATCHES.length) return;
      const loaders = BACKGROUND_PRELOAD_BATCHES[batchIndex];
      void Promise.allSettled(loaders.map((loader) => loader())).then(() => {
        if (cancelled) return;
        const nextTimer = window.setTimeout(() => runBatch(batchIndex + 1), 900);
        timers.push(nextTimer);
      });
    };

    const startTimer = window.setTimeout(() => runBatch(0), 1000);
    timers.push(startTimer);

    return () => {
      cancelled = true;
      timers.forEach((id) => window.clearTimeout(id));
    };
  }, []);

  // Load live reciters, translations, and tafsirs automatically in the background (with per-catalog retry)
  const catalogLoadedFlagsRef = useRef({
    reciters: false,
    tafsirs: false,
    translations: false,
  });
  const catalogLoadingInFlightRef = useRef(false);

  const loadLiveQuranCatalogs = useCallback(async (forceRefresh = false) => {
    const flags = catalogLoadedFlagsRef.current;
    if (!forceRefresh && flags.reciters && flags.tafsirs && flags.translations) {
      return;
    }
    if (catalogLoadingInFlightRef.current && !forceRefresh) return;

    catalogLoadingInFlightRef.current = true;
    setIsLoadingCatalog(true);
    setCatalogError(null);
    try {
      const [liveReciters, liveTafsirs, liveTranslations] = await Promise.all([
        forceRefresh || !flags.reciters ? fetchLiveMp3QuranReciters(forceRefresh) : Promise.resolve(null),
        forceRefresh || !flags.tafsirs ? fetchLiveSpa5kTafsirs(TAFASIR, forceRefresh) : Promise.resolve(null),
        forceRefresh || !flags.translations ? fetchLiveAlQuranTranslations(TRANSLATIONS, forceRefresh) : Promise.resolve(null),
      ]);

      let hadFailure = false;
      if (liveReciters !== null) {
        if (liveReciters.length > 0) {
          flags.reciters = true;
          setMp3QuranReciters(liveReciters);
        } else {
          hadFailure = true;
        }
      }
      if (liveTafsirs !== null) {
        if (liveTafsirs.length > TAFASIR.length) {
          flags.tafsirs = true;
          setAllTafsirs(liveTafsirs);
        } else {
          hadFailure = true;
        }
      }
      if (liveTranslations !== null) {
        if (liveTranslations.length > TRANSLATIONS.length) {
          flags.translations = true;
          setAllTranslations(liveTranslations);
        } else {
          hadFailure = true;
        }
      }

      if (hadFailure) {
        setCatalogError('تعذر تحميل بعض القوائم الإضافية مؤقتاً — اضغط «تحديث المكتبة» لإعادة المحاولة.');
      }
    } finally {
      catalogLoadingInFlightRef.current = false;
      setIsLoadingCatalog(false);
    }
  }, []);

  // Warm all 3 catalogs automatically shortly after initial mount (not gated behind opening browse/settings)
  useEffect(() => {
    const timer = window.setTimeout(() => {
      void loadLiveQuranCatalogs(false);
    }, 500);
    return () => window.clearTimeout(timer);
  }, [loadLiveQuranCatalogs]);

  // Retry any catalog that failed previously when entering Quran/search/settings screens
  useEffect(() => {
    if (
      viewMode === 'browse' ||
      viewMode === 'search' ||
      viewMode === 'bookmarks' ||
      showMidadAlRahman ||
      showSettings
    ) {
      void loadLiveQuranCatalogs(false);
    }
  }, [viewMode, showMidadAlRahman, showSettings, loadLiveQuranCatalogs]);

  // Defer background OpenCode permissions banner & model updater until needed or after initial load settles
  useEffect(() => {
    if (showAIHub || showSettings || showMidadAlRahman || viewMode === 'ai-chat') {
      setAllowBackgroundOpenCodePoll(true);
      initModelUpdater();
      return;
    }
    const timer = window.setTimeout(() => {
      setAllowBackgroundOpenCodePoll(true);
      initModelUpdater();
    }, 5500);
    return () => window.clearTimeout(timer);
  }, [showAIHub, showSettings, showMidadAlRahman, viewMode]);

  const audioRef = useRef<HTMLAudioElement>(null);
  const virtuosoRef = useRef<any>(null);
  const recognitionRef = useRef<any>(null);
  const playbackModeRef = useRef<'continuous' | 'single'>('single');
  const currentRecitationId = useRef<number>(0);

  // --- Effects ---
  
  useEffect(() => {
    if (selectedSurah) {
      safeLocalStorageSet('quran_selectedSurahId', selectedSurah.id.toString());
      setCurrentPage(1);
    }
  }, [selectedSurah]);

  const initialSurahLoaded = useRef(false);

  useEffect(() => {
    if (quranData) {
      if (!initialSurahLoaded.current) {
        const savedSurahId = safeLocalStorageGet('quran_selectedSurahId');
        if (savedSurahId) {
          const surah = quranData.find(s => s.id === parseInt(savedSurahId, 10));
          if (surah) {
            setSelectedSurah(surah);
          }
        }
        initialSurahLoaded.current = true;
      } else if (selectedSurah) {
        // Update selectedSurah if quranData changes (e.g. Qiraat change)
        const updatedSurah = quranData.find(s => s.id === selectedSurah.id);
        if (updatedSurah && updatedSurah !== selectedSurah) {
          setSelectedSurah(updatedSurah);
        }
      }
    }
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [quranData]);

  const loadedQuranQiraatRef = useRef<string | null>(null);

  useEffect(() => {
    const needsNetworkQuranFetch =
      viewMode === 'browse' ||
      viewMode === 'search' ||
      viewMode === 'bookmarks' ||
      showMidadAlRahman ||
      showSettings;

    if (loadedQuranQiraatRef.current === selectedQiraat) {
      return;
    }

    let cancelled = false;
    const loadQuran = async () => {
      const qiraatMeta = QIRAAT.find((q) => q.id === selectedQiraat);
      try {
        const db = await openIndexedDB();
        // Bump to v4 so stale cached KFGQPC data with duplicate embedded ayah numbers is cleanly refreshed
        const cacheKey = `fullQuran_v4_${selectedQiraat}`;
        const saved = await getFromDB(db, cacheKey);
        if (saved && Array.isArray(saved) && saved.length > 0) {
          if (!cancelled) {
            loadedQuranQiraatRef.current = selectedQiraat;
            setQuranData(saved);
            setQiraatNotice(qiraatMeta && qiraatMeta.hasDedicatedText === false ? (qiraatMeta.fallbackNote || '') : '');
          }
          return;
        }

        if (!needsNetworkQuranFetch) {
          return;
        }

        if (!cancelled) {
          setIsLoading(true);
          setQiraatNotice('');
        }
        const url = QURAN_TEXT_URLS[selectedQiraat] || QURAN_TEXT_URLS['hafs'];
        let data: unknown;
        let usedFallback = false;

        try {
          const res = await fetch(url);
          if (!res.ok) throw new Error(`HTTP ${res.status}`);
          const text = await res.text();
          data = JSON.parse(text);
        } catch (e) {
          console.warn('Failed to load Qiraat, falling back to Hafs:', e);
          const res = await fetch(QURAN_TEXT_URLS['hafs']);
          if (!res.ok) throw new Error(`HTTP ${res.status}`);
          const text = await res.text();
          data = JSON.parse(text);
          usedFallback = selectedQiraat !== 'hafs';
        }

        const normalized = normalizeQuranDataset(data, usedFallback ? 'hafs' : selectedQiraat);
        if (normalized.length === 0) {
          throw new Error('Empty normalized Quran dataset');
        }

        if (!cancelled) {
          loadedQuranQiraatRef.current = selectedQiraat;
          setQuranData(normalized);
          if (usedFallback) {
            setQiraatNotice('تعذر تحميل النص المخصص لهذه الرواية حالياً، تم عرض النص العثماني (حفص عن عاصم) مؤقتاً.');
          } else if (qiraatMeta && qiraatMeta.hasDedicatedText === false && qiraatMeta.fallbackNote) {
            setQiraatNotice(qiraatMeta.fallbackNote);
          } else {
            setQiraatNotice('');
          }
        }
        await saveToDB(db, cacheKey, normalized);
      } catch (e) {
        console.error('فشل تحميل القرآن', e);
        if (!cancelled) {
          setError('فشل تحميل قاعدة بيانات القرآن. يرجى التحقق من الاتصال.');
        }
      } finally {
        if (!cancelled) setIsLoading(false);
      }
    };
    loadQuran();
    return () => {
      cancelled = true;
    };
  }, [selectedQiraat, viewMode, showMidadAlRahman, showSettings]);

  useEffect(() => {
    safeLocalStorageSet('recentSurahs', JSON.stringify(recentSurahs));
    safeLocalStorageSet('fontSize', fontSize.toString());
    safeLocalStorageSet('fontFamily', fontFamily);
  }, [recentSurahs, fontSize, fontFamily]);

  useEffect(() => {
    const audio = audioRef.current;
    if (!audio) return;

    const handleTimeUpdate = () => {
      if (audio.duration) {
        setAudioProgress((audio.currentTime / audio.duration) * 100);
      }
    };

    const handleEnded = () => {
      setIsPlaying(false);
      
      if (activeAyah?.ayah === 0) {
        // Just finished Basmalah, play the target ayah (default to 1 if not specified)
        const targetAyah = activeAyah.targetAyah || 1;
        playRealRecitation(activeAyah.surah, targetAyah, false);
        return;
      }

      playNextAyah();
    };

    audio.addEventListener('timeupdate', handleTimeUpdate);
    audio.addEventListener('ended', handleEnded);
    return () => {
      audio.removeEventListener('timeupdate', handleTimeUpdate);
      audio.removeEventListener('ended', handleEnded);
    };
  }, [selectedSurah, activeAyah, viewMode, selectedReciter, selectedTafsir, searchResult]);

  useEffect(() => {
    if (audioRef.current) {
      audioRef.current.pause();
      audioRef.current.currentTime = 0;
    }
    setIsPlaying(false);
    setActiveAyah(null);
    setAudioProgress(0);
  }, [viewMode]);

  useEffect(() => {
    if (activeAyah && activeAyah.ayah > 0) {
      fetchTafsir(activeAyah.surah, activeAyah.ayah);
    }
  }, [selectedTafsir]);

  useEffect(() => {
    if (activeAyah && selectedSurah && activeAyah.surah === selectedSurah.id) {
      if (virtuosoRef.current) {
        const indexToScroll = Math.max(0, activeAyah.ayah - 1);
        virtuosoRef.current.scrollToIndex({
          index: indexToScroll,
          align: 'center',
          behavior: 'smooth'
        });
      }
    }
  }, [activeAyah, selectedSurah]);

  const translationRequestIdRef = useRef(0);

  useEffect(() => {
    if (selectedSurah) {
      fetchTranslation(selectedSurah.id);
    } else if (searchResult?.type === 'surah') {
      fetchTranslation(searchResult.data.id);
    }
  }, [selectedSurah?.id, selectedTranslation, searchResult]);

  // --- Logic Functions ---

  const fetchTafsirText = async (tafsirId: string, surahNum: number, ayahNum: number): Promise<string | null> => {
    const meta = allTafsirs.find((t) => t.id === tafsirId);
    const candidates = resolveTafsirSources(tafsirId, surahNum, ayahNum, meta?.spa5kSlug);
    for (const candidate of candidates) {
      try {
        const res = await fetch(candidate.url, { signal: AbortSignal.timeout(8000) });
        if (!res.ok) continue;
        const data = await res.json();
        if (candidate.format === 'spa5k' && typeof data?.text === 'string' && data.text.trim()) {
          return data.text.trim();
        }
        if (candidate.format === 'alquran' && data?.code === 200 && typeof data?.data?.text === 'string' && data.data.text.trim()) {
          return data.data.text.trim();
        }
      } catch {
        // Try next candidate
      }
    }
    return null;
  };

  const fetchTranslation = async (surahNum: number) => {
    const reqId = ++translationRequestIdRef.current;
    if (!selectedTranslation || selectedTranslation === 'none') {
      setTranslationsData({});
      return;
    }
    setTranslationsData({});
    try {
      const res = await fetch(`https://api.alquran.cloud/v1/surah/${surahNum}/${selectedTranslation}`, {
        signal: AbortSignal.timeout(8000),
      });
      if (!res.ok || translationRequestIdRef.current !== reqId) return;
      const data = await res.json();
      if (translationRequestIdRef.current !== reqId) return;
      if (data.code === 200 && Array.isArray(data.data?.ayahs)) {
        const transMap: { [key: number]: string } = {};
        data.data.ayahs.forEach((ayah: any) => {
          transMap[ayah.numberInSurah] = ayah.text;
        });
        setTranslationsData(transMap);
      }
    } catch (e) {
      if (translationRequestIdRef.current === reqId) {
        console.error('فشل جلب الترجمة', e);
      }
    }
  };

  const fetchAyahTranslation = async (surahNum: number, ayahNum: number) => {
    if (!selectedTranslation || selectedTranslation === 'none') return null;
    try {
      const res = await fetch(`https://api.alquran.cloud/v1/ayah/${surahNum}:${ayahNum}/${selectedTranslation}`);
      if (!res.ok) return null;
      const data = await res.json();
      if (data.code === 200) {
        return data.data.text;
      }
    } catch {
      return null;
    }
    return null;
  };

  const fetchTafsir = async (surahNum: number, ayahNum: number) => {
    if (!selectedTafsir || selectedTafsir === 'none') return;
    try {
      const surahObj = quranData?.find(s => s.id === surahNum);
      const ayahObj = surahObj?.verses.find(v => v.id === ayahNum);
      const surahName = surahObj?.name || surahNum;

      if (selectedTafsir === 'ai.explanation') {
        const prompt = `اشرح الآية رقم ${ayahNum} من ${getSurahDisplayName(surahName.toString())} شرحاً ميسراً ومختصراً باللغة العربية. الآية هي: ${ayahObj?.text}`;
        const aiTafsir = await callAI(provider, [{ role: 'user', content: prompt }]);
        setAIContext({
          surah: surahName.toString(),
          ayah: ayahNum,
          text: ayahObj?.text,
          tafsir: aiTafsir.content,
          timestamp: Date.now()
        });
        logAIEvent(`توليد تفسير ذكي للآية ${ayahNum} من ${getSurahDisplayName(surahName.toString())}`, '🤖', 'tafsir');
        return;
      }

      const tafsirText = await fetchTafsirText(selectedTafsir, surahNum, ayahNum);
      if (tafsirText) {
        setAIContext({
          surah: surahName.toString(),
          ayah: ayahNum,
          text: ayahObj?.text,
          tafsir: tafsirText,
          timestamp: Date.now()
        });
        logAIEvent(`قراءة تفسير الآية ${ayahNum} من ${getSurahDisplayName(surahName.toString())}`, '📝');
      }
    } catch (e) {
      console.error('Failed to fetch tafsir:', e);
    }
  };

  const playNextAyah = () => {
    const isSurahMode = viewMode === 'browse' || (viewMode === 'search' && searchResult?.type === 'surah');
    const currentSurahObj = viewMode === 'browse' ? selectedSurah : (searchResult?.type === 'surah' ? searchResult.data : null);

    // Repeat current ayah if Hifz repeat target > 1 (or 0 for infinite loop)
    if (
      activeAyah &&
      activeAyah.ayah > 0 &&
      !selectedReciter.startsWith('mp3quran:') &&
      (ayahRepeatTargetRef.current === 0 || ayahRepeatProgressRef.current < ayahRepeatTargetRef.current)
    ) {
      if (ayahRepeatTargetRef.current > 0) {
        ayahRepeatProgressRef.current += 1;
      }
      playRealRecitation(activeAyah.surah, activeAyah.ayah, false);
      return;
    }

    ayahRepeatProgressRef.current = 1;

    if (playbackModeRef.current === 'single') {
      stopRecitation();
      return;
    }

    // Full-surah MP3Quran tracks move cleanly to the next surah rather than replaying the same surah per ayah
    if (selectedReciter.startsWith('mp3quran:')) {
      if (viewMode === 'browse' && selectedSurah && quranData) {
        const nextSurah = quranData.find((s) => s.id === selectedSurah.id + 1);
        if (nextSurah) {
          setSelectedSurah(nextSurah);
          setCurrentPage(1);
          playRealRecitation(nextSurah.id, 1, false);
          return;
        }
      }
      stopRecitation();
      return;
    }

    if (isSurahMode && currentSurahObj && activeAyah) {
      const nextAyahId = activeAyah.ayah + 1;
      if (nextAyahId <= currentSurahObj.verses.length) {
        const targetPage = Math.ceil(nextAyahId / VERSES_PER_PAGE);
        if (viewMode === 'browse' && targetPage !== currentPage) {
          setCurrentPage(targetPage);
        }
        playRealRecitation(currentSurahObj.id, nextAyahId, false);
      } else {
        stopRecitation();
      }
    } else {
      stopRecitation();
    }
  };

  const speakText = (text: string, onEnd?: () => void) => {
    if (!text) return;
    if (typeof window === 'undefined' || !('speechSynthesis' in window) || !window.speechSynthesis) {
      setIsSpeaking(false);
      if (onEnd) onEnd();
      return;
    }
    window.speechSynthesis.cancel();
    
    const startSpeech = () => {
      const utterance = new SpeechSynthesisUtterance(text);
      
      // Try to find a high-quality Arabic voice
      const voices = window.speechSynthesis.getVoices();
      const arabicVoice = voices.find(v => v.lang && typeof v.lang === 'string' && v.lang.startsWith('ar')) || voices.find(v => v.lang && typeof v.lang === 'string' && v.lang.includes('ar'));
      if (arabicVoice) {
        utterance.voice = arabicVoice;
      }

      utterance.lang = 'ar-SA';
      utterance.rate = 0.85;
      utterance.pitch = 1.0;
      utterance.onstart = () => setIsSpeaking(true);
      utterance.onend = () => {
        setIsSpeaking(false);
        if (onEnd) onEnd();
      };
      utterance.onerror = (e) => {
        console.error("Speech synthesis error:", e);
        setIsSpeaking(false);
      };
      window.speechSynthesis.speak(utterance);
    };

    // Chrome/Safari sometimes need a small delay for voices to load
    if (window.speechSynthesis.getVoices().length === 0) {
      window.speechSynthesis.onvoiceschanged = () => {
        startSpeech();
        window.speechSynthesis.onvoiceschanged = null;
      };
    } else {
      startSpeech();
    }
  };

  const stopSpeaking = () => {
    if (typeof window !== 'undefined' && 'speechSynthesis' in window && window.speechSynthesis) {
      window.speechSynthesis.cancel();
    }
    setIsSpeaking(false);
  };

  const analyzeQiraat = async (surah: number, ayah: number, text: string) => {
    if (!text || isAnalyzingQiraat) return;
    setIsAnalyzingQiraat(true);
    try {
      const prompt = `أنت خبير في القراءات العشر. اشرح باختصار أهم الاختلافات في القراءات العشر لهذه الآية الكريمة: 
      سورة رقم ${surah}، آية رقم ${ayah}
      النص: ${text}
      
      اذكر الاختلافات الرئيسية بين القراءات المشهورة (حفص، ورش، قالون، إلخ).`;
      
      const result = await callAIWithFailover('gemini', [
        { role: 'system', content: 'أنت خبير في القراءات العشر والقرآن الكريم.' },
        { role: 'user', content: prompt }
      ]);
      
      setSearchResult({
        type: 'text',
        text: text,
        qiraatDifferences: result.content,
        metadata: {
          surahName: selectedSurah?.name || ''
        }
      });
      setViewMode('search');
    } catch (error) {
      console.error('Qiraat analysis error:', error);
    } finally {
      setIsAnalyzingQiraat(false);
    }
  };

  const playAIRecitation = async (surahNum: number, ayahNum: number, includeBasmalah = false, retryCount = 0) => {
    if (!quranData) return;
    
    const surah = quranData.find(s => s.id === surahNum);
    if (!surah) return;
    
    const ayah = surah.verses.find(v => v.id === ayahNum);
    if (!ayah) return;

    setIsLoading(true);
    setError('');
    
    // Increment and capture recitation ID
    currentRecitationId.current += 1;
    const recitationId = currentRecitationId.current;

    let textToRead = ayah.text;
    if (includeBasmalah && ayahNum === 1 && (surahNum !== 1 || basmalahIsSeparateFromFatiha(selectedQiraat)) && surahNum !== 9) {
      textToRead = "بِسْمِ اللَّهِ الرَّحْمَٰنِ الرَّحِيمِ " + textToRead;
    }

    try {
      // Use the new audio cache service
      const audioId = generateAudioId(surahNum, ayahNum, `ai-${selectedVoice}`);
      const cachedData = await getCachedAudio(audioId);
      
      let audioData: Uint8Array;
      let mimeType: string;

      if (cachedData) {
        audioData = cachedData.data;
        mimeType = cachedData.mimeType;
        setCurrentAudioData(audioData);
        setCurrentMimeType(mimeType);
      } else {
        const recitationData = await generateRecitation(textToRead, selectedVoice);
        if (currentRecitationId.current !== recitationId) return; // Abort if superseded
        
        if (!recitationData) {
          console.warn("AI Recitation generation failed, falling back to browser TTS.");
          setError("تم تجاوز حصة الذكاء الاصطناعي. جاري التبديل إلى القارئ الصوتي المدمج في المتصفح...");
          setIsPlaying(true);
          setActiveAyah({ surah: surahNum, ayah: ayahNum });
          fetchTafsir(surahNum, ayahNum);
          speakText(textToRead, playNextAyah);
          setIsLoading(false);
          return;
        }
        
        // Convert base64 to Uint8Array
        const binaryString = atob(recitationData.data);
        const len = binaryString.length;
        const bytes = new Uint8Array(len);
        for (let i = 0; i < len; i++) {
          bytes[i] = binaryString.charCodeAt(i);
        }
        audioData = bytes;
        mimeType = recitationData.mimeType;
        setCurrentAudioData(audioData);
        setCurrentMimeType(mimeType);
      }

      let blob: Blob;
      if (mimeType && typeof mimeType === 'string' && mimeType.includes('pcm')) {
        // This shouldn't happen now as generateRecitation adds the header, but for safety:
        const header = new ArrayBuffer(44);
        const view = new DataView(header);
        const sampleRate = 24000;
        
        view.setUint32(0, 0x52494646, false); // "RIFF"
        view.setUint32(4, 36 + audioData.length, true);
        view.setUint32(8, 0x57415645, false); // "WAVE"
        view.setUint32(12, 0x666d7420, false); // "fmt "
        view.setUint32(16, 16, true);
        view.setUint16(20, 1, true);
        view.setUint16(22, 1, true);
        view.setUint32(24, sampleRate, true);
        view.setUint32(28, sampleRate * 2, true);
        view.setUint16(32, 2, true);
        view.setUint16(34, 16, true);
        view.setUint32(36, 0x64617461, false); // "data"
        view.setUint32(40, audioData.length, true);
        
        blob = new Blob([header, audioData], { type: 'audio/wav' });
      } else {
        blob = new Blob([audioData], { type: mimeType });
      }
      
      const audioUrl = URL.createObjectURL(blob);

      if (currentRecitationId.current !== recitationId) return; // Abort if superseded

      if (audioRef.current) {
        audioRef.current.pause();
        if (audioRef.current.src.startsWith('blob:')) {
          URL.revokeObjectURL(audioRef.current.src);
        }
        
        audioRef.current.src = audioUrl;
        audioRef.current.load();
        
        try {
          const playPromise = playAudioWithSettings(audioRef.current, aiRecitationSettings);
          if (playPromise !== undefined) {
            await playPromise;
            setIsPlaying(true);
            setActiveAyah({ surah: surahNum, ayah: ayahNum });
            fetchTafsir(surahNum, ayahNum);

            // Pre-fetch next ayah
            const nextAyahId = ayahNum + 1;
            const nextAyah = surah.verses.find(v => v.id === nextAyahId);
            if (nextAyah) {
              const nextAudioId = generateAudioId(surahNum, nextAyahId, `ai-${selectedVoice}`);
              getCachedAudio(nextAudioId).then(cached => {
                if (!cached) {
                  generateRecitation(nextAyah.text, selectedVoice);
                }
              });
            }
          }
        } catch (playError: any) {
          if (playError.name !== 'AbortError') {
            console.error("Playback failed:", playError);
            setError("فشل تشغيل الصوت. يرجى المحاولة مرة أخرى.");
          }
        }
      }
    } catch (e: any) {
      console.error("AI Recitation error:", e);
      
      const errorMessage = e.message || JSON.stringify(e);
      const isRateLimit = errorMessage && typeof errorMessage === 'string' && (errorMessage.includes('429') || errorMessage.includes('RESOURCE_EXHAUSTED'));
      const isInternalError = errorMessage && typeof errorMessage === 'string' && (errorMessage.includes('500') || errorMessage.includes('INTERNAL'));

      // Retry logic for 500 errors or empty responses, but NOT for rate limits
      if (retryCount < 2 && !isRateLimit) {
        console.log(`Retrying AI recitation... Attempt ${retryCount + 1}`);
        setTimeout(() => {
          playAIRecitation(surahNum, ayahNum, includeBasmalah, retryCount + 1);
        }, 1000);
        return;
      }

      if (isRateLimit) {
        setError("تم تجاوز حصة الذكاء الاصطناعي. جاري التبديل إلى القارئ الصوتي المدمج في المتصفح...");
        setIsPlaying(true);
        setActiveAyah({ surah: surahNum, ayah: ayahNum });
        fetchTafsir(surahNum, ayahNum);
        speakText(textToRead, playNextAyah);
      } else if (isInternalError) {
        setError("عذراً، خادم الذكاء الاصطناعي مشغول حالياً. يرجى المحاولة بعد قليل.");
      } else {
        setError("عذراً، حدث خطأ أثناء توليد صوت الذكاء الاصطناعي.");
      }
    } finally {
      if (currentRecitationId.current === recitationId) {
        if (retryCount === 0 || error) {
          setIsLoading(false);
        }
      }
    }
  };

  const getCachedAudioUrl = async (url: string, fallbackUrl?: string, prefetchOnly: boolean = false): Promise<string> => {
    try {
      if (!('caches' in window)) return url;
      const cache = await caches.open('quran-audio-cache');
      
      // Try primary cache
      let cachedResponse = await cache.match(url);
      if (!cachedResponse && fallbackUrl) {
        // Try fallback cache
        cachedResponse = await cache.match(fallbackUrl);
      }

      if (cachedResponse) {
        if (prefetchOnly) return url;
        const blob = await cachedResponse.blob();
        return URL.createObjectURL(blob);
      }
      
      // Fetch and cache with retry
      const fetchWithRetry = async (targetUrl: string) => {
        let response;
        for (let i = 0; i < 2; i++) {
          try {
            response = await fetch(targetUrl);
            if (response.ok) return response;
          } catch (err) {
            if (i === 1) throw err;
            await new Promise(resolve => setTimeout(resolve, 500));
          }
        }
        if (response && !response.ok) {
          throw new Error(`HTTP error! status: ${response.status}`);
        }
        return response;
      };

      // If not in cache, try to fetch from multiple sources
      const sources = [url];
      if (fallbackUrl) sources.push(fallbackUrl);
      
      // Add mirrors and variations
      const additionalSources: string[] = [];
      for (const s of sources) {
        if (s.includes('everyayah.com')) {
          additionalSources.push(s.replace('everyayah.com', 'mirrors.quranicaudio.com/everyayah'));
          
          // Try MultiLanguage variations for foreign reciters
          if (s.includes('/English/') || s.includes('/French/') || s.includes('/Russian/') || 
              s.includes('/Urdu/') || s.includes('/Chinese/') || s.includes('/Persian/')) {
            if (s.includes('MultiLanguage/')) {
              additionalSources.push(s.replace('MultiLanguage/', ''));
              additionalSources.push(s.replace('everyayah.com/data/MultiLanguage/', 'mirrors.quranicaudio.com/everyayah/'));
            } else {
              additionalSources.push(s.replace('data/', 'data/MultiLanguage/'));
              additionalSources.push(s.replace('everyayah.com/data/', 'mirrors.quranicaudio.com/everyayah/MultiLanguage/'));
            }
          }
        }
      }
      sources.push(...additionalSources);

      // Add backend proxied versions for all sources as robust, CORS-safe fallbacks
      const proxiedSources = sources.map(s => `/api/proxy/audio?url=${encodeURIComponent(s)}`);
      sources.push(...proxiedSources);

      for (const source of sources) {
        try {
          const response = await fetchWithRetry(source);
          if (response && response.ok) {
            try {
              cache.put(url, response.clone());
            } catch (cacheErr) {
              console.warn("Failed to cache audio:", cacheErr);
            }
            if (prefetchOnly) return source;
            const blob = await response.blob();
            return URL.createObjectURL(blob);
          }
        } catch (err) {
          console.warn(`Fetch failed for source: ${source}`, err);
          continue;
        }
      }
    } catch (e) {
      console.warn("Audio fetch/cache system failed:", e);
    }
    // Return proxied final URL as a robust fallback to bypass CORS completely
    const finalFallback = fallbackUrl || url;
    return `/api/proxy/audio?url=${encodeURIComponent(finalFallback)}`;
  };

  const handleTripleClick = async (surah: any, ayah: any) => {
    try {
      setStatus('جاري توليد وصف لسان حال الآية...');
      
      const prompt = `أنت خبير في علوم القرآن وتدبره. قم بتوليد وصف بليغ ومختصر جداً (لسان حال الآية) يعبر عن جوهر الآية وسياقها في القرآن الكريم. اجعل الوصف مؤثراً وكأنه لسان حال الآية نفسها تخاطب القارئ. لا تزد عن جملتين.
الآية: "${ayah.text}" من ${getSurahDisplayName(surah.name)}.`;

      const response = await callAIWithFailover(provider, [
        { role: 'system', content: 'أنت مساعد ذكي متخصص في البلاغة القرآنية والتدبر العميق.' },
        { role: 'user', content: prompt }
      ]);

      if (response && response.content) {
        const description = response.content.trim();
        
        // Dispatch event to update Image Generator and switch tab
        window.dispatchEvent(new CustomEvent('trigger_image_gen', { detail: { prompt: description } }));
        
        // Open AI Hub automatically
        setShowAIHub(true);
        
        await safeCopyToClipboard(description);
        setStatus('تم نقل لسان حال الآية إلى المولد الفني!');
        logAIEvent(`توليد وصف لسان حال الآية ${ayah.id} من ${getSurahDisplayName(surah.name)}`, '✨');
        
        // Auto-clear status after 3 seconds
        setTimeout(() => setStatus(''), 3000);
      }
    } catch (err: any) {
      console.error("Triple click AI error:", err);
      setError('فشل في توليد الوصف التلقائي.');
      setStatus('');
    }
  };

  const playRealRecitation = async (surahNum: number, ayahNum: number = 1, playBasmalah = false) => {
    // Stop any other audio
    if (typeof window !== 'undefined' && 'speechSynthesis' in window && window.speechSynthesis) {
      window.speechSynthesis.cancel();
    }
    // Dispatch event to stop AI Hub audio
    window.dispatchEvent(new CustomEvent('stop_all_audio'));

    if (quranData) {
      const surahObj = quranData.find((s) => s.id === surahNum);
      if (surahObj) {
        setKhatmahState((prev) =>
          recordReadingPosition(prev, {
            surahId: surahObj.id,
            surahName: surahObj.name,
            ayahId: Math.max(1, ayahNum),
            pageNumber: getSurahStartPage(surahObj.id),
          })
        );
      }
    }

    currentRecitationId.current += 1;
    const recitationId = currentRecitationId.current;

    const isForeign = selectedReciter.startsWith('en.') || 
                      selectedReciter.startsWith('fr.') || 
                      selectedReciter.startsWith('ru.') || 
                      selectedReciter.startsWith('ur.') || 
                      selectedReciter.startsWith('zh.') || 
                      selectedReciter.startsWith('fa.');

    if (audioRef.current) {
      audioRef.current.pause();
    }

    if (selectedReciter === 'ai.reciter.free') {
      const surah = quranData?.find(s => s.id === surahNum);
      const ayah = surah?.verses.find(v => v.id === ayahNum);
      if (ayah) {
        let textToRead = ayah.text;
        if (playBasmalah && ayahNum === 1 && (surahNum !== 1 || basmalahIsSeparateFromFatiha(selectedQiraat)) && surahNum !== 9) {
          textToRead = "بِسْمِ اللَّهِ الرَّحْمَٰنِ الرَّحِيمِ " + textToRead;
        }
        setIsPlaying(true);
        setActiveAyah({ surah: surahNum, ayah: ayahNum });
        fetchTafsir(surahNum, ayahNum);
        speakText(textToRead, playNextAyah);
      }
      return;
    }

    if (selectedReciter === 'ai.reciter.pro') {
      await playAIRecitation(surahNum, ayahNum, playBasmalah);
      return;
    }

    setIsLoading(true);
    setError('');

    try {
      const globalAyah = getGlobalAyahNumber(surahNum, ayahNum);
      const needsSeparateBasmalah = playBasmalah && ayahNum === 1 && (surahNum !== 1 || basmalahIsSeparateFromFatiha(selectedQiraat)) && surahNum !== 9;

      // Handle MP3Quran v3 full-surah reciters (never play separate Basmalah since surah MP3 includes it)
      if (selectedReciter.startsWith('mp3quran:')) {
        const resolved = resolveReciterAudioUrls({
          reciterId: selectedReciter,
          surahNum,
          ayahNum,
          globalAyah,
          mp3QuranReciters,
        });
        if (!resolved) {
          setError('عذراً، هذه السورة غير متوفرة حالياً لدى القارئ المحدد.');
          setIsLoading(false);
          return;
        }
        if (audioRef.current) {
          audioRef.current.pause();
          if (audioRef.current.src.startsWith('blob:')) {
            URL.revokeObjectURL(audioRef.current.src);
          }
          audioRef.current.src = resolved.primaryUrl;
          audioRef.current.onerror = () => {
            setError('تعذر تشغيل السورة من خادم MP3Quran. يرجى المحاولة مرة أخرى.');
            setIsLoading(false);
          };
          audioRef.current.load();
          try {
            const playPromise = audioRef.current.play();
            if (playPromise !== undefined) {
              await playPromise;
              setIsPlaying(true);
              setActiveAyah({ surah: surahNum, ayah: ayahNum });
              fetchTafsir(surahNum, ayahNum);
            }
          } catch (playError: any) {
            if (playError?.name !== 'AbortError') {
              setError('تعذر تشغيل التلاوة. يرجى المحاولة مرة أخرى.');
            }
          }
        }
        return;
      }

      if (needsSeparateBasmalah) {
        const basmalahResolved = resolveReciterAudioUrls({
          reciterId: selectedReciter,
          surahNum,
          ayahNum,
          globalAyah,
          mp3QuranReciters,
          forBasmalah: true,
        });
        if (basmalahResolved && !basmalahResolved.skipBasmalah && audioRef.current) {
          const basmalahUrl = basmalahResolved.primaryUrl;
          const basmalahFallback = basmalahResolved.fallbackUrl;
          audioRef.current.pause();
          if (audioRef.current.src.startsWith('blob:')) {
            URL.revokeObjectURL(audioRef.current.src);
          }
          const finalUrl = await getCachedAudioUrl(basmalahUrl, basmalahFallback);
          if (recitationId !== currentRecitationId.current) {
            if (finalUrl.startsWith('blob:')) URL.revokeObjectURL(finalUrl);
            return;
          }
          audioRef.current.src = finalUrl;
          audioRef.current.onerror = () => {
            if (!audioRef.current) return;
            const currentSrc = audioRef.current.src;
            let nextSrc = '';
            if (currentSrc !== basmalahFallback && basmalahFallback) {
              nextSrc = basmalahFallback;
            } else if (basmalahResolved.mirrorUrl && currentSrc !== basmalahResolved.mirrorUrl) {
              nextSrc = basmalahResolved.mirrorUrl;
            }
            if (nextSrc && nextSrc !== currentSrc) {
              audioRef.current.src = nextSrc;
              audioRef.current.load();
              audioRef.current.play().catch(() => {
                playRealRecitation(surahNum, ayahNum, false);
              });
            } else {
              playRealRecitation(surahNum, ayahNum, false);
            }
          };
          audioRef.current.load();
          try {
            const playPromise = audioRef.current.play();
            if (playPromise !== undefined) {
              await playPromise;
              setIsPlaying(true);
              setActiveAyah({ surah: surahNum, ayah: 0, targetAyah: ayahNum });
            }
          } catch (playError: any) {
            if (playError?.name !== 'AbortError') {
              playRealRecitation(surahNum, ayahNum, false);
            }
          }
          return;
        }
      }

      const resolved = resolveReciterAudioUrls({
        reciterId: selectedReciter,
        surahNum,
        ayahNum,
        globalAyah,
        mp3QuranReciters,
      });

      if (!resolved?.primaryUrl) {
        setError('عذراً، لا يتوفر ملف صوتي لهذا القارئ.');
        setIsLoading(false);
        return;
      }

      const { primaryUrl: audioUrl, fallbackUrl, mirrorUrl } = resolved;

      if (audioRef.current) {
        audioRef.current.pause();
        if (audioRef.current.src.startsWith('blob:')) {
          URL.revokeObjectURL(audioRef.current.src);
        }
        const finalUrl = await getCachedAudioUrl(audioUrl, fallbackUrl);
        if (recitationId !== currentRecitationId.current) {
          if (finalUrl.startsWith('blob:')) URL.revokeObjectURL(finalUrl);
          return;
        }
        audioRef.current.src = finalUrl;

        audioRef.current.onerror = () => {
          if (!audioRef.current) return;
          const currentSrc = audioRef.current.src;
          let nextSrc = '';
          if (fallbackUrl && currentSrc !== fallbackUrl) {
            nextSrc = fallbackUrl;
          } else if (mirrorUrl && currentSrc !== mirrorUrl) {
            nextSrc = mirrorUrl;
          }
          if (nextSrc && nextSrc !== currentSrc) {
            audioRef.current.src = nextSrc;
            audioRef.current.load();
            audioRef.current.play().catch(err => {
              if (err?.name !== 'AbortError') {
                setError('تعذر تشغيل الصوت من جميع المصادر. يرجى التحقق من الاتصال.');
                setIsLoading(false);
              }
            });
          } else {
            setError('تعذر تشغيل الصوت. يرجى التأكد من اتصال الإنترنت.');
            setIsLoading(false);
          }
        };

        audioRef.current.load();
        try {
          const playPromise = audioRef.current.play();
          if (playPromise !== undefined) {
            await playPromise;
            setIsPlaying(true);
            setActiveAyah({ surah: surahNum, ayah: ayahNum });
            fetchTafsir(surahNum, ayahNum);

            // Pre-fetch next ayah for seamless gapless playback
            const surah = quranData?.find(s => s.id === surahNum);
            const nextAyahId = ayahNum + 1;
            const nextAyah = surah?.verses.find(v => v.id === nextAyahId);
            if (nextAyah) {
              const nextResolved = resolveReciterAudioUrls({
                reciterId: selectedReciter,
                surahNum,
                ayahNum: nextAyahId,
                globalAyah: getGlobalAyahNumber(surahNum, nextAyahId),
                mp3QuranReciters,
              });
              if (nextResolved?.primaryUrl) {
                getCachedAudioUrl(nextResolved.primaryUrl, nextResolved.fallbackUrl, true);
              }
            }
          }
        } catch (playError: any) {
          if (playError?.name !== 'AbortError') {
            setError('تعذر تشغيل التلاوة. يرجى المحاولة مرة أخرى.');
          }
        }
      } else {
        setError('مشغل الصوت غير متوفر حالياً.');
      }
    } catch (e) {
      console.warn('Playback error (Real Recitation):', e);
      setError('عذراً، لم نتمكن من تشغيل التلاوة.');
    } finally {
      if (currentRecitationId.current === recitationId) {
        setIsLoading(false);
      }
    }
  };

  useEffect(() => {
    const handleStopAll = () => {
      stopRecitation();
    };
    window.addEventListener('stop_all_audio', handleStopAll);
    return () => window.removeEventListener('stop_all_audio', handleStopAll);
  }, []);

  const stopRecitation = () => {
    currentRecitationId.current += 1;
    ayahRepeatProgressRef.current = 1;
    if (audioRef.current) {
      audioRef.current.pause();
      audioRef.current.currentTime = 0;
    }
    if (typeof window !== 'undefined' && 'speechSynthesis' in window && window.speechSynthesis) {
      window.speechSynthesis.cancel();
    }
    setIsSpeaking(false);
    setIsPlaying(false);
    setActiveAyah(null);
    setAudioProgress(0);
    setIsLoading(false);
  };

  const togglePlayPause = () => {
    if (isLoading) return;

    const hasSpeech = typeof window !== 'undefined' && 'speechSynthesis' in window && !!window.speechSynthesis;
    if (isSpeaking || (hasSpeech && window.speechSynthesis.speaking)) {
      if (hasSpeech && window.speechSynthesis.paused) {
        window.speechSynthesis.resume();
        setIsSpeaking(true);
        setIsPlaying(true);
      } else if (hasSpeech) {
        window.speechSynthesis.pause();
        setIsSpeaking(false);
        setIsPlaying(false);
      }
      return;
    }

    if (audioRef.current) {
      if (isPlaying) {
        audioRef.current.pause();
        setIsPlaying(false);
      } else {
        audioRef.current.play().then(() => {
          setIsPlaying(true);
        }).catch(e => {
          if (e.name !== 'AbortError') {
            console.error("Play error:", e);
            setError("تعذر تشغيل الصوت.");
          }
        });
      }
    }
  };

  const startVoiceInput = async () => {
    if (isListening) {
      if (mediaRecorderRef.current && mediaRecorderRef.current.state !== 'inactive') {
        mediaRecorderRef.current.stop();
      } else {
        recognitionRef.current?.stop();
      }
      setIsListening(false);
      return;
    }

    const SpeechRecognition = (window as any).SpeechRecognition || (window as any).webkitSpeechRecognition;
    
    // Try Web Speech API first (create fresh instance per session so transcript base is never stale)
    if (SpeechRecognition) {
      try {
        const recognition = new SpeechRecognition();
        recognition.lang = 'ar-SA';
        recognition.continuous = true;
        recognition.interimResults = true;
        recognitionRef.current = recognition;
        
        let currentFinalTranscript = searchText;
        
        recognition.onstart = () => {
          setIsListening(true);
          setError('');
        };
        
        recognition.onend = () => {
          setIsListening(false);
        };
        
        recognition.onerror = (e: any) => {
          console.warn("Speech recognition error:", e.error);
          if (e.error === 'network') {
            setError('تعذر الاتصال بخدمة التعرف على الصوت (خطأ في الشبكة). تم التبديل للبديل.');
            recognitionRef.current = null;
          } else if (e.error !== 'no-speech') {
            setError('حدث خطأ أثناء التعرف على الصوت: ' + e.error);
          }
          setIsListening(false);
        };

        recognition.onresult = (e: any) => {
          let interimTranscript = '';
          let newFinal = '';
          
          for (let i = e.resultIndex; i < e.results.length; ++i) {
            if (e.results[i].isFinal) {
              newFinal += e.results[i][0].transcript;
            } else {
              interimTranscript += e.results[i][0].transcript;
            }
          }
          
          if (newFinal) {
            currentFinalTranscript += (currentFinalTranscript ? ' ' : '') + newFinal;
          }
          
          setSearchText(currentFinalTranscript + (interimTranscript ? ' ' + interimTranscript : ''));
        };
        
        recognition.start();
        return;
      } catch (err) {
        console.warn("Failed to start speech recognition, falling back to MediaRecorder", err);
      }
    }

    // Fallback to MediaRecorder + Gemini
    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      const mediaRecorder = new MediaRecorder(stream);
      mediaRecorderRef.current = mediaRecorder;
      audioChunksRef.current = [];

      mediaRecorder.ondataavailable = (event) => {
        if (event.data.size > 0) {
          audioChunksRef.current.push(event.data);
        }
      };

      mediaRecorder.onstop = async () => {
        const audioBlob = new Blob(audioChunksRef.current, { type: 'audio/webm' });
        const reader = new FileReader();
        reader.readAsDataURL(audioBlob);
        reader.onloadend = async () => {
          const base64data = reader.result as string;
          const base64Audio = base64data.split(',')[1];
          try {
            setIsProcessingAudio(true);
            const transcript = await transcribeAudio(base64Audio, 'audio/webm');
            setSearchText(prev => prev + (prev ? ' ' : '') + transcript);
          } catch (error) {
            console.error("Transcription failed:", error);
            setError('فشل التعرف على الصوت عبر الذكاء الاصطناعي.');
          } finally {
            setIsProcessingAudio(false);
          }
        };
        stream.getTracks().forEach(track => track.stop());
      };

      mediaRecorder.start();
      setIsListening(true);
      setError('');
    } catch (error) {
      console.warn("Error accessing microphone:", error);
      setError('تعذر الوصول إلى الميكروفون. يرجى التحقق من الصلاحيات.');
    }
  };

  useEffect(() => {
    const timer = setTimeout(() => {
      if (searchText.trim() && searchText.trim() !== lastSearchedText && !isLoading && viewMode === 'search') {
        handleSearchAndCorrect();
      }
    }, 1500);
    return () => clearTimeout(timer);
  }, [searchText, lastSearchedText, isLoading, viewMode]);

  useEffect(() => {
    setIsExpanded(false);
  }, [viewMode]);

  const handleSearchAndCorrect = async (query?: string) => {
    const textToSearch = query || searchText;
    if (!textToSearch.trim() || (textToSearch.trim() === lastSearchedText && !query)) return;
    setIsLoading(true);
    setError('');
    if (!query) setLastSearchedText(textToSearch.trim());
    logAIEvent(`بحث عن: ${textToSearch.trim()}`, '🔍', 'search');

    try {
      const prompt = `أنت خبير في القرآن الكريم وعلوم اللغة العربية. 
إذا كان الإدخال اسم سورة، أعد بياناتها.
إذا كان آية أو جزء من آية، صححها وأكملها بالتشكيل الصحيح.
إذا لم يكن نصاً قرآنياً، صححه لغوياً.

يجب أن يكون الرد بتنسيق JSON فقط كالتالي:
{
  "corrected": "النص المصحح بالتشكيل",
  "isQuran": true/false,
  "surahId": رقم السورة (إن وجد كعدد),
  "ayahId": رقم الآية (إن وجد كعدد),
  "explanation": "تفسير ميسر ومختصر جداً للنص",
  "qiraatDifferences": "ذكر أهم الاختلافات في القراءات العشر لهذه الآية إن وجدت باختصار",
  "metadata": {
    "surahName": "اسم السورة",
    "juz": رقم الجزء,
    "hizb": رقم الحزب,
    "asbab": "سبب النزول باختصار",
    "words": عدد الكلمات,
    "chars": عدد الحروف,
    "revelationType": "مكية / مدنية",
    "verseCount": عدد آيات السورة,
    "order": ترتيب السورة
  },
  "error": "رسالة خطأ في حال كان الإدخال غير واضح أو ناقص (مثل ذكر كلمة سورة دون اسم)"
}

الإدخال: ${textToSearch}`;
      
      const aiResponse = await callAI(provider, [{ role: 'user', content: prompt }], undefined, { responseMimeType: 'application/json' });
      const responseText = aiResponse.content;
      let aiResult;
      try {
        const jsonMatch = responseText.match(/\{[\s\S]*\}/);
        const cleanJson = jsonMatch ? jsonMatch[0] : responseText.replace(/```json|```/g, '').trim();
        aiResult = JSON.parse(cleanJson);
        
        if (aiResult.error && !aiResult.corrected) {
          setError(aiResult.error);
          setIsLoading(false);
          return;
        }
      } catch (e) {
        console.error("Failed to parse AI JSON", responseText);
        // Fallback for non-JSON responses
        if (responseText && typeof responseText === 'string' && responseText.includes("سورة") && responseText.length < 200) {
          setError(responseText);
          setIsLoading(false);
          return;
        }
        aiResult = { corrected: responseText, isQuran: false, explanation: "", metadata: {} };
      }

      if (quranData) {
        const stripTashkeel = (str: string) => str.replace(/[\u0617-\u061A\u064B-\u0652]/g, '').replace(/[^\u0600-\u06FF]/g, '').trim();
        
        let foundSurah = aiResult.surahId ? Number(aiResult.surahId) : null;
        let foundAyah = aiResult.ayahId ? Number(aiResult.ayahId) : null;
        let isFullSurah = (aiResult.isQuran || !!foundSurah) && !foundAyah && foundSurah;

        if (!foundSurah || !foundAyah) {
          const cleanCorrected = stripTashkeel(aiResult.corrected);
          if (cleanCorrected.length > 5) {
            for (const s of quranData) {
              for (const v of s.verses) {
                const cleanVerse = stripTashkeel(v.text);
                if ((cleanCorrected && typeof cleanCorrected === 'string' && cleanCorrected.includes(cleanVerse)) || (cleanVerse && typeof cleanVerse === 'string' && cleanVerse.includes(cleanCorrected))) {
                  foundSurah = Number(s.id);
                  foundAyah = Number(v.id);
                  break;
                }
              }
              if (foundSurah) break;
            }
          }
        }

        if (isFullSurah && foundSurah) {
          const s = quranData.find(s => Number(s.id) === foundSurah);
          if (s) {
            const metadata = calculateMetadata(s.verses);
            setSearchResult({ type: 'surah', data: s, explanation: aiResult.explanation, qiraatDifferences: aiResult.qiraatDifferences, metadata: { ...aiResult.metadata, ...metadata } });
            playbackModeRef.current = 'continuous';
            playRealRecitation(foundSurah, 1, true);
          }
        } else if (foundSurah && foundAyah) {
          const s = quranData.find(s => Number(s.id) === foundSurah);
          const v = s?.verses.find(v => Number(v.id) === foundAyah);
          
          let contextVerses: any[] = [];
          if (v && s) {
            const wordCount = v.text.split(/\s+/).length;
            if (wordCount < 7) {
              const ayahIndex = s.verses.findIndex(verse => verse.id === v.id);
              if (ayahIndex !== -1) {
                if (ayahIndex > 0) contextVerses.push(s.verses[ayahIndex - 1]);
                contextVerses.push(v);
                if (ayahIndex < s.verses.length - 1) contextVerses.push(s.verses[ayahIndex + 1]);
              }
            }
          }
          
          // Fetch translation for this specific ayah
          const translation = await fetchAyahTranslation(foundSurah, foundAyah);
          const metadata = v ? calculateMetadata([v]) : { words: 0, letters: 0, harakaat: 0 };
          
          setSearchResult({ 
            type: 'ayah', 
            data: { surah: s, ayah: v }, 
            contextVerses: contextVerses.length > 0 ? contextVerses : undefined,
            explanation: aiResult.explanation, 
            qiraatDifferences: aiResult.qiraatDifferences,
            metadata: { ...aiResult.metadata, ...metadata, translation } 
          });
          playbackModeRef.current = 'single';
          playRealRecitation(foundSurah, foundAyah, false);
        } else {
          setSearchResult({ type: 'text', text: aiResult.corrected, explanation: aiResult.explanation, qiraatDifferences: aiResult.qiraatDifferences, metadata: aiResult.metadata });
        }
      }
    } catch (err: any) {
      setError(err.message || 'حدث خطأ أثناء المعالجة بالذكاء الاصطناعي.');
    } finally {
      setIsLoading(false);
    }
  };

  useEffect(() => {
    const handleClick = () => setAyahContextMenu(null);
    window.addEventListener('click', handleClick);
    return () => window.removeEventListener('click', handleClick);
  }, []);

  const handleTafsirSelect = async (tafsirId: string, surahId: number, ayahId: number) => {
    const effectiveTafsirId = !tafsirId || tafsirId === 'none' ? 'ar.muyassar' : tafsirId;
    const surah = quranData?.find(s => s.id === surahId);
    const ayah = surah?.verses.find(v => v.id === ayahId);
    const surahName = surah?.name || surahId;
    const ayahText = ayah?.text || '';

    setSelectedTafsir(effectiveTafsirId);

    setAIContext({
      surah: surahName.toString(),
      ayah: ayahId,
      text: ayahText,
      tafsirRequest: effectiveTafsirId,
      timestamp: Date.now()
    });

    setShowAIHub(true);
    setAyahContextMenu(null);

    if (effectiveTafsirId !== 'ai.explanation') {
      const tafsirText = await fetchTafsirText(effectiveTafsirId, surahId, ayahId);
      if (tafsirText) {
        setAIContext(prev => ({
          ...prev!,
          tafsir: tafsirText,
          timestamp: Date.now()
        }));
      }
    }
  };

  const toggleThemeMode = () => {
    toggleTheme();
  };

  const filteredSurahs = useMemo(() => {
    if (!quranData) return [];
    const normalizedQuery = surahSearch.trim();
    return quranData.filter((s) => {
      const matchesSearch =
        !normalizedQuery ||
        (s.name && typeof s.name === 'string' && s.name.includes(normalizedQuery)) ||
        (s.id && typeof s.id === 'number' && s.id.toString().includes(normalizedQuery));
      const matchesJuz = selectedJuzFilter === 0 || isSurahInJuz(s.id, selectedJuzFilter);
      const matchesType = matchesSurahRevelationFilter(s.type, surahTypeFilter);
      return matchesSearch && matchesJuz && matchesType;
    });
  }, [quranData, surahSearch, selectedJuzFilter, surahTypeFilter]);

  const midadContext = useMemo(() => {
    if (selectedSurah) {
      const verseObj = activeAyah && selectedSurah.verses ? selectedSurah.verses.find(v => v.id === activeAyah.ayah) : undefined;
      return {
        surah: selectedSurah.name,
        ayah: activeAyah?.ayah || 1,
        text: verseObj?.text || selectedSurah.verses?.[0]?.text,
        timestamp: Date.now(),
      };
    }
    return undefined;
  }, [selectedSurah, activeAyah]);

  // --- Render ---

  const handleAIAction = (action: string, data?: any) => {
    console.log(`AI Action Triggered: ${action}`, data);
    
    switch (action) {
      case 'BROWSE_SURAH':
        const surah = quranData?.find(s => s.id === parseInt(data) || (s.name && typeof s.name === 'string' && s.name.includes(data)));
        if (surah) {
          handleSurahSelect(surah);
          setShowAIHub(false);
        }
        break;
      case 'SEARCH':
        setSearchText(data);
        handleSearchAndCorrect(data);
        setViewMode('search');
        setShowAIHub(false);
        break;
      case 'VIEW':
        if (data && typeof data === 'string' && ['bookmarks', 'qibla', 'tasbih', 'calendar', 'duas', 'image_generator', 'midad'].includes(data)) {
          if (data === 'midad') {
            setShowMidadAlRahman(true);
            setShowAIHub(false);
          } else {
            setViewMode(data as ViewMode);
            setShowAIHub(false);
          }
        } else if (data === 'settings') {
          setShowAIHub(true);
        }
        break;
      case 'PLAY':
        if (data && typeof data === 'string' && data.includes(':')) {
          const [sNum, aNum] = data.split(':');
          playRealRecitation(parseInt(sNum), parseInt(aNum));
        } else if (data) {
          playRealRecitation(parseInt(data), 1);
        }
        break;
      case 'STOP':
        stopRecitation();
        break;
      case 'SET_RECITER':
        setSelectedReciter(data);
        logAIEvent(`تغيير القارئ إلى ${data}`, '🎙️', 'settings');
        break;
      case 'SET_QIRAAT':
        setSelectedQiraat(data);
        logAIEvent(`تغيير الرواية إلى ${data}`, '📖', 'settings');
        break;
      case 'TOGGLE_TAJWEED':
        setIsTajweed(!isTajweed);
        logAIEvent(`تبديل التجويد الملون`, '🎨', 'settings');
        break;
      case 'SET_FONT_SIZE':
        const size = parseInt(data);
        if (!isNaN(size)) setFontSize(size);
        break;
      case 'GENERATE_IMAGE':
        setViewMode('image_generator');
        setShowAIHub(false);
        setTimeout(() => {
          window.dispatchEvent(new CustomEvent('trigger_image_gen', { detail: { prompt: data } }));
        }, 500);
        break;
    }
  };

  const handleProviderChange = (newProvider: AIProviderKey) => {
    if (newProvider === 'pollinations') return;
    setProvider(newProvider);
    if (newProvider === 'gemini') {
      setApiKeyInput(safeLocalStorageGet('gemini_api_key') || '');
    } else if (!AI_PROVIDERS[newProvider].keyName) {
      setApiKeyInput('');
    } else {
      setApiKeyInput(safeLocalStorageGet(AI_PROVIDERS[newProvider].keyName) || '');
    }
  };

  const apiKeySyncTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const handleApiKeyChange = (newKey: string) => {
    const trimmedKey = newKey.trim();
    setApiKeyInput(trimmedKey);
    const keyName = provider === 'gemini' ? 'gemini_api_key' : AI_PROVIDERS[provider]?.keyName;
    if (keyName) {
      if (trimmedKey) {
        safeLocalStorageSet(keyName, trimmedKey);
      } else {
        localStorage.removeItem(keyName);
      }
      if (apiKeySyncTimerRef.current) clearTimeout(apiKeySyncTimerRef.current);
      if (!trimmedKey || trimmedKey.length >= 12) {
        const targetProv = provider;
        apiKeySyncTimerRef.current = setTimeout(() => {
          fetchAndUpdateModels(targetProv, trimmedKey).catch(() => {});
        }, 450);
      }
    }
  };

  return (
    <ErrorBoundary>
          {visionText && (
            <Suspense fallback={null}>
              <SpiritualVision 
                text={visionText} 
                onClose={() => setVisionText(null)} 
              />
            </Suspense>
          )}
          {isTypecastOpen && (
            <Suspense fallback={null}>
              <TypecastModal 
                isOpen={isTypecastOpen} 
                onClose={() => setIsTypecastOpen(false)} 
                text={typecastText} 
              />
            </Suspense>
          )}
      {!isUnlocked ? (
        <Suspense fallback={null}>
          <PaymentGate onUnlock={() => {
            setIsUnlocked(true);
            safeLocalStorageSet('quran_app_unlocked_v2', 'true');
          }} />
        </Suspense>
      ) : !quranData && isLoading && viewMode !== 'ai-hub' ? (
        <div className="min-h-screen flex flex-col items-center justify-center bg-[#f7f4ec] dark:bg-[#08100f]">
          <Loader2 className="w-10 h-10 animate-spin text-[#2bd496] mb-4" />
          <p className="text-emerald-950 dark:text-[#e6c687] font-bold text-xl animate-pulse">جاري تحميل المصحف الشريف...</p>
        </div>
      ) : (
      <div
        className={`min-h-screen-dynamic transition-colors duration-700 font-vazir relative overflow-x-hidden ${
          isDarkMode ? 'dark noor-shell-bg text-[#f3efe6]' : 'bg-[#f7f4ec] text-[#111c19] noor-mode islamic-pattern'
        }`}
        style={{ fontSize: viewMode === 'ai-hub' ? undefined : `${fontSize}px` }}
        dir="rtl"
      >
        {/* Subtle Arabesque Backdrop Image */}
        {isDarkMode && (
          <div className="fixed inset-0 pointer-events-none z-0 overflow-hidden">
            <img
              src={emeraldArabesqueBg}
              alt=""
              aria-hidden="true"
              className="w-full h-full object-cover opacity-55 mix-blend-screen select-none"
            />
            <div className="absolute inset-0 bg-gradient-to-b from-[#08100f]/40 via-[#08100f]/55 to-[#08100f]/90" />
          </div>
        )}

        {/* Ambient Emerald & Gold Glow */}
        <div className="fixed inset-0 pointer-events-none overflow-hidden z-0">
          <div className="absolute top-[-12%] left-[-10%] w-[42%] h-[42%] bg-[#2bd496]/[0.06] blur-[130px] rounded-full animate-float" />
          <div className="absolute bottom-[-12%] right-[-10%] w-[42%] h-[42%] bg-[#e6c687]/[0.06] blur-[130px] rounded-full animate-float" style={{ animationDelay: '2s' }} />
        </div>

        {/* Desktop 3-Zone Top Header Shell */}
        <NoorDesktopNav
          activeTab={resolveActiveNavTab(viewMode, showMoreDrawer)}
          onSelectTab={handlePrimaryNavSelect}
          onOpenSettings={() => setShowSettings(prev => !prev)}
          onToggleTheme={toggleThemeMode}
          themeMode={themeMode}
        />

        <div className={`relative z-10 ${
          viewMode === 'ai-hub'
            ? 'w-full'
            : viewMode === 'ai-chat'
            ? 'max-w-7xl h-[calc(100dvh-4rem)] flex flex-col p-2 sm:p-3 pb-24 md:pb-3'
            : 'max-w-5xl p-3 md:p-6 pb-28 md:pb-10'
        } mx-auto transition-all duration-300`}>

          {/* Compact Home ('search') Header with HijriClock, PrayerTimesCard & DailyInspiration */}
          {viewMode === 'search' && (
            <div className="mb-4 space-y-2.5">
              <div className="flex items-center justify-between gap-2 md:hidden px-0.5 mb-1">
                <span className="text-[17px] font-extrabold leading-normal text-emerald-900 dark:text-[#e6c687] font-vazir">
                  مداد الرحمن
                </span>
                <button
                  type="button"
                  onClick={() => setShowSettings(prev => !prev)}
                  aria-label="الإعدادات"
                  className="p-2 rounded-xl bg-white/70 dark:bg-[#101a18] border border-emerald-900/15 dark:border-white/[0.08] text-emerald-900 dark:text-[#e6c687]"
                >
                  <Settings2 size={17} />
                </button>
              </div>

              <div className="pt-1 pb-1">
                <Suspense fallback={null}>
                  <Octagram />
                </Suspense>
              </div>

              <div className="text-center">
                <motion.h1
                  initial={{ opacity: 0, y: 6 }}
                  animate={{ opacity: 1, y: 0 }}
                  className="text-2xl sm:text-3xl font-black text-[#111c19] dark:text-[#e6c687] tracking-tight"
                >
                  وَرَتِّلِ الْقُرْآنَ تَرْتِيلًا
                </motion.h1>
                <p className="text-sm text-emerald-800 dark:text-[#9fb1ab] font-quran mt-0.5">
                  بِسْمِ اللَّهِ الرَّحْمَٰنِ الرَّحِيمِ
                </p>
              </div>

              <Suspense fallback={null}>
                <HijriClock />
                <PrayerTimesCard />
              </Suspense>
              <DailyInspiration />

              <div className="flex gap-2 justify-center flex-wrap pt-1">
                <CommandActionButton onClick={() => openAIHubWithCommand('/')} size={16} label="أوامر سريعة" />
                <button
                  type="button"
                  onClick={() => setShowUserGuide(true)}
                  className="min-h-[38px] px-3.5 py-2 rounded-xl bg-emerald-100/80 dark:bg-[#101a18] border border-emerald-900/10 dark:border-white/[0.08] text-emerald-900 dark:text-[#e8e4da] hover:border-[#e6c687]/40 transition-all text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer"
                >
                  <BookOpen size={15} className="text-emerald-700 dark:text-[#e6c687]" />
                  <span>دليل المستخدم</span>
                </button>
                <button
                  type="button"
                  onClick={triggerRandomVision}
                  className="min-h-[38px] px-3.5 py-2 rounded-xl bg-emerald-100/80 dark:bg-[#101a18] border border-emerald-900/10 dark:border-white/[0.08] text-emerald-900 dark:text-[#34f5a8] hover:border-[#2bd496]/40 transition-all text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer"
                >
                  <Sparkles size={15} />
                  <span>رؤية روحية</span>
                </button>
                <button
                  type="button"
                  onClick={() => handleDisableAutoFallbackChange(!disableAutoFallback)}
                  className={`min-h-[38px] px-3.5 py-2 rounded-xl transition-all text-xs font-bold inline-flex items-center gap-1.5 border cursor-pointer ${
                    disableAutoFallback
                      ? 'bg-[#0d8a60] text-white border-[#0d8a60] dark:bg-[#2bd496] dark:text-[#052016] dark:border-[#2bd496]'
                      : 'bg-white/85 dark:bg-[#101a18] text-[#8a6523] dark:text-[#e6c687] border-[#b68a38]/30 dark:border-[#e6c687]/25'
                  }`}
                  title={disableAutoFallback ? 'الالتزام التام بالنموذج (التراجع التلقائي معطّل)' : 'التوليف والتراجع التلقائي مفعّل'}
                >
                  <span>{disableAutoFallback ? 'التزام تام' : 'تراجع تلقائي'}</span>
                </button>
              </div>
            </div>
          )}

        <main className={viewMode === 'ai-chat' ? 'flex-1 min-h-0 flex flex-col' : viewMode === 'ai-hub' ? '' : 'space-y-4'}>

          <AnimatePresence mode="wait">
            {viewMode === 'ai-hub' ? (
              <motion.div
                key="ai-hub"
                initial={{ opacity: 0 }}
                animate={{ opacity: 1 }}
                exit={{ opacity: 0 }}
                transition={{ duration: 0.25 }}
              >
                <NoorAIHubView
                  onSendPrompt={handleNoorPrompt}
                  onNavigateView={(nextView) => {
                    setShowMidadAlRahman(false);
                    setViewMode(nextView);
                  }}
                  onOpenAIHubTab={handleOpenAIHubTab}
                  onOpenMidad={() => setShowMidadAlRahman(true)}
                  onOpenSettings={() => setShowSettings(prev => !prev)}
                  onToggleTheme={toggleThemeMode}
                  themeMode={themeMode}
                />
              </motion.div>
            ) : viewMode === 'search' ? (
              <motion.div key="search" initial={{ opacity: 0, x: -20 }} animate={{ opacity: 1, x: 0 }} exit={{ opacity: 0, x: 20 }} className="space-y-5">
                {/* Recent Surahs */}
                {recentSurahs.length > 0 && (
                  <div>
                    <h3 className="text-sm font-bold text-[#8a6523] dark:text-[#e6c687] mb-2">آخر ما قرأت</h3>
                    <div className="flex gap-2 overflow-x-auto pb-1 hide-scrollbar">
                      {recentSurahs.map(surahId => {
                        const surah = quranData?.find(s => s.id === surahId);
                        return surah ? (
                          <button
                            key={surahId}
                            onClick={() => handleSurahSelect(surah)}
                            className="px-3 py-1.5 bg-[#c9a45c]/16 dark:bg-[#e6c687]/12 border border-[#b68a38]/30 dark:border-[#e6c687]/25 text-[#6d5019] dark:text-[#f0d69c] rounded-xl whitespace-nowrap shrink-0 text-xs font-bold hover:bg-[#c9a45c]/26 dark:hover:bg-[#e6c687]/20 transition-colors"
                          >
                            {surah.name}
                          </button>
                        ) : null;
                      })}
                    </div>
                  </div>
                )}

                {/* Search Input */}
                <div className="relative group" role="search">
                  <div className="relative bg-white dark:bg-[#101a18]/92 rounded-2xl shadow-lg overflow-hidden border border-emerald-900/15 dark:border-[#e6c687]/25 focus-within:border-[#2bd496]/60 transition-colors">
                    <label htmlFor="quran-search-input" className="sr-only">البحث في القرآن الكريم</label>
                    <textarea
                      ref={searchInputRef}
                      id="quran-search-input"
                      value={searchText}
                      onChange={handleTextChange}
                      onKeyDown={handleKeyDown}
                      placeholder="ابحث في آيات الذكر الحكيم... اكتب آيةً كريمة أو طرفاً منها أو اسم السورة (Ctrl+K)"
                      aria-label="خانة البحث في القرآن الكريم"
                      className="w-full h-28 sm:h-36 p-4 sm:p-5 text-xl sm:text-2xl text-right bg-transparent border-none focus:ring-0 resize-none font-quran leading-relaxed text-[#111c19] dark:text-[#f3efe6] placeholder:text-emerald-900/45 dark:placeholder:text-[#8ea09b]"
                      dir="rtl"
                      lang="ar"
                      aria-autocomplete="list"
                      aria-controls="search-suggestions"
                      aria-expanded={suggestions.length > 0}
                      aria-haspopup="listbox"
                      aria-activedescendant={activeSuggestionIndex >= 0 ? `suggestion-${activeSuggestionIndex}` : undefined}
                    />
                    
                    {suggestions.length > 0 && (
                      <ul 
                        id="search-suggestions"
                        className="absolute z-10 w-full bg-[#fbfaf6] dark:bg-[#101a18] border-t border-emerald-900/12 dark:border-white/[0.08] shadow-lg max-h-56 overflow-auto" 
                        dir="rtl" 
                        role="listbox"
                        aria-label="اقتراحات البحث"
                      >
                        {suggestions.map((sug, i) => (
                          <li
                            key={i}
                            id={`suggestion-${i}`}
                            role="option"
                            aria-selected={i === activeSuggestionIndex}
                            className={`px-4 py-2.5 text-lg sm:text-xl font-quran cursor-pointer text-[#11221d] dark:text-[#f3efe6] transition-colors ${i === activeSuggestionIndex ? 'bg-[#0d8a60]/15 dark:bg-[#2bd496]/20' : 'hover:bg-emerald-900/[0.05] dark:hover:bg-white/[0.06]'}`}
                            onClick={() => {
                              setSearchText(sug);
                              setSuggestions([]);
                              setActiveSuggestionIndex(-1);
                            }}
                          >
                            {sug}
                          </li>
                        ))}
                      </ul>
                    )}

                    <div className="flex flex-col sm:flex-row items-center justify-between gap-3 p-3.5 sm:p-4 bg-emerald-50/70 dark:bg-[#0d1715] border-t border-emerald-900/10 dark:border-white/[0.08]">
                      <div className="flex gap-2 w-full sm:w-auto justify-center sm:justify-start order-2 sm:order-1">
                        <button 
                          onClick={startVoiceInput} 
                          disabled={isProcessingAudio}
                          aria-label={isProcessingAudio ? 'جاري معالجة الصوت...' : isListening ? 'إيقاف الاستماع' : 'تحدث بالصوت'}
                          className={`p-3 rounded-xl transition-all ${isProcessingAudio ? 'bg-emerald-200 text-emerald-700 cursor-wait' : isListening ? 'bg-rose-500 text-white animate-pulse' : 'bg-emerald-100 dark:bg-[#13221e] text-emerald-900 dark:text-[#34f5a8] border border-emerald-900/10 dark:border-[#2bd496]/25 hover:bg-emerald-200 dark:hover:bg-[#1a2e28] shadow-xs'}`}
                          title={isProcessingAudio ? 'جاري معالجة الصوت...' : isListening ? 'إيقاف الاستماع' : 'تحدث بالصوت'}
                        >
                          {isProcessingAudio ? <div className="w-5 h-5 border-2 border-[#2bd496] border-t-transparent rounded-full animate-spin"></div> : <Mic size={20} />}
                        </button>
                        <button 
                          onClick={() => { setSearchText(''); setSuggestions([]); }} 
                          aria-label="مسح النص"
                          className="p-3 rounded-xl bg-emerald-100 dark:bg-[#13221e] text-emerald-900 dark:text-[#e6c687] border border-emerald-900/10 dark:border-[#e6c687]/25 hover:bg-emerald-200 dark:hover:bg-[#1a2e28] transition-all shadow-xs"
                          title="مسح النص"
                        >
                          <Square size={18} />
                        </button>
                      </div>
                      <div className="flex flex-col sm:flex-row gap-2.5 items-stretch sm:items-end w-full sm:w-auto order-1 sm:order-2">
                        <div className="flex flex-col gap-1 w-full sm:w-auto">
                          <label htmlFor="reciter-select" className="text-xs font-bold text-emerald-800 dark:text-[#e6c687] px-1">
                            القارئ ({allReciters.length}){isLoadingCatalog && mp3QuranReciters.length === 0 ? ' · جاري التحديث...' : ''}
                          </label>
                          <select 
                            id="reciter-select"
                            value={selectedReciter} 
                            onChange={(e) => setSelectedReciter(e.target.value)} 
                            className="w-full sm:w-auto max-w-[260px] bg-white dark:bg-[#101a18] border border-emerald-900/15 dark:border-white/[0.12] rounded-xl px-3 py-2 text-sm sm:text-base text-[#111c19] dark:text-[#f3efe6] font-bold focus:ring-2 focus:ring-[#2bd496]/40 outline-none shadow-xs"
                          >
                            <optgroup label={`تلاوات آية بآية (${RECITERS.length})`}>
                              {RECITERS.map(r => <option key={r.id} value={r.id}>{r.name}</option>)}
                            </optgroup>
                            {mp3QuranReciters.length > 0 && (
                              <optgroup label={`جميع القراء والروايات — MP3Quran (${mp3QuranReciters.length})`}>
                                {mp3QuranReciters.map(r => <option key={r.id} value={r.id}>{r.name}</option>)}
                              </optgroup>
                            )}
                          </select>
                        </div>
                        <button 
                          type="button"
                          onClick={() => handleSearchAndCorrect()} 
                          disabled={isLoading || !searchText.trim()} 
                          aria-label="بدء التلاوة والبحث"
                          className="min-h-[42px] w-full sm:w-auto flex items-center justify-center gap-2 px-6 py-2.5 bg-[#0d8a60] hover:bg-[#0b7450] text-white disabled:bg-emerald-900/12 disabled:text-emerald-950/45 dark:bg-[#2bd496] dark:hover:bg-[#34f5a8] dark:text-[#052016] dark:disabled:bg-white/[0.08] dark:disabled:text-[#8ea09b] rounded-xl shadow-[0_0_20px_-6px_rgba(13,138,96,0.4)] disabled:shadow-none transition-all active:scale-95 shrink-0 cursor-pointer disabled:cursor-not-allowed"
                        >
                          {isLoading ? <div className="w-5 h-5 border-2 border-current border-t-transparent rounded-full animate-spin"></div> : <><Play size={18} fill="currentColor" /><span className="text-base sm:text-lg font-bold">تلاوة</span></>}
                        </button>
                      </div>
                    </div>
                  </div>
                </div>

                {/* Corrected Result */}
                <div aria-live="polite">
                  {searchResult && (
                    <motion.div 
                      initial={{ opacity: 0, y: 20 }} 
                      animate={{ opacity: 1, y: 0 }} 
                      className={`glass-effect p-8 md:p-12 rounded-[3rem] shadow-2xl border border-emerald-900/15 dark:border-[#e6c687]/25 relative overflow-hidden custom-scrollbar ${isExpanded ? 'expanded-view' : 'max-h-[85vh] overflow-y-auto'}`}
                    >
                    <div className="absolute top-0 left-0 w-full h-1.5 bg-gradient-to-r from-[#0d8a60] via-[#c9a45c] to-[#0d8a60] dark:from-[#2bd496] dark:via-[#e6c687] dark:to-[#2bd496]"></div>
                    <div className="flex flex-wrap justify-between items-center gap-3 mb-6">
                      <h2 className="text-xl sm:text-2xl font-bold text-[#11221d] dark:text-[#e6c687] flex items-center gap-3">
                        <div className="bg-[#0d8a60]/12 dark:bg-[#2bd496]/14 border border-[#0d8a60]/20 dark:border-[#2bd496]/25 p-2 rounded-xl">
                          <BookOpen size={22} className="text-[#0d8a60] dark:text-[#34f5a8]" />
                        </div>
                        نتائج البحث
                      </h2>
                      <div className="flex flex-wrap gap-2">
                        <CommandActionButton onClick={() => openAIHubWithCommand('/')} />
                        <SmartActionButton onClick={() => setShowAIHub(true)} />
                        <button 
                          type="button"
                          onClick={() => setIsExpanded(!isExpanded)} 
                          className="bg-emerald-900/[0.06] dark:bg-white/[0.05] text-[#11221d] dark:text-[#e6c687] hover:bg-emerald-900/[0.12] dark:hover:bg-white/[0.1] p-2.5 rounded-xl transition-all active:scale-95"
                          title={isExpanded ? "تصغير" : "ملء الشاشة"}
                          aria-label={isExpanded ? "تصغير" : "ملء الشاشة"}
                        >
                          {isExpanded ? <Minimize size={20} /> : <Maximize size={20} />}
                        </button>
                        <button 
                          type="button"
                          onClick={() => {
                            if (isPlaying) {
                              stopRecitation();
                            } else if (searchResult.type === 'ayah') {
                              playbackModeRef.current = 'single';
                              playRealRecitation(searchResult.data.surah.id, searchResult.data.ayah.id);
                            } else if (searchResult.type === 'surah') {
                              playbackModeRef.current = 'continuous';
                              playRealRecitation(searchResult.data.id, 1);
                            } else {
                              speakText(searchResult.text || '');
                            }
                          }} 
                          className={`p-2.5 rounded-xl transition-all active:scale-95 ${isPlaying ? 'bg-[#0d8a60] dark:bg-[#2bd496] text-white dark:text-[#052016] shadow-md animate-pulse' : 'bg-[#0d8a60]/12 dark:bg-[#2bd496]/14 text-[#0c7f57] dark:text-[#34f5a8] border border-[#0d8a60]/20 dark:border-[#2bd496]/25 hover:bg-[#0d8a60]/20 dark:hover:bg-[#2bd496]/22'}`}
                          title="استماع"
                          aria-label="استماع"
                        >
                          <Volume2 size={20} />
                        </button>
                        <button 
                          type="button"
                          onClick={() => {
                            const textToCopy = searchResult.type === 'text' ? searchResult.text : (searchResult.type === 'surah' ? searchResult.data.verses.map((v: any) => v.text).join(' ') : searchResult.data.ayah.text);
                            safeCopyToClipboard(textToCopy || '');
                          }} 
                          className="bg-[#c9a45c]/16 dark:bg-[#e6c687]/14 text-[#8a6523] dark:text-[#e6c687] border border-[#b68a38]/25 dark:border-[#e6c687]/25 hover:bg-[#c9a45c]/26 dark:hover:bg-[#e6c687]/22 p-2.5 rounded-xl transition-all active:scale-95"
                          title="نسخ النص"
                          aria-label="نسخ النص"
                        >
                          <Copy size={20} />
                        </button>
                        <button 
                          type="button"
                          onClick={stopRecitation} 
                          className="bg-rose-500/12 dark:bg-rose-500/15 text-rose-700 dark:text-rose-300 border border-rose-500/20 hover:bg-rose-500/20 p-2.5 rounded-xl transition-all active:scale-95"
                          title="إيقاف"
                          aria-label="إيقاف"
                        >
                          <Square size={20} />
                        </button>
                      </div>
                    </div>
                    
                    {searchResult.explanation && (
                      <motion.div 
                        initial={{ opacity: 0, y: 20 }}
                        animate={{ opacity: 1, y: 0 }}
                        className="bg-gradient-to-br from-[#f3fbf7] to-[#fbfaf6] dark:from-[#101e1a] dark:to-[#0d1715] backdrop-blur-md p-5 sm:p-7 rounded-2xl sm:rounded-3xl border border-[#0d8a60]/22 dark:border-[#2bd496]/25 shadow-md relative overflow-hidden group mb-5"
                      >
                        <div className="absolute top-0 right-0 w-32 h-32 bg-[#2bd496]/10 rounded-full blur-3xl -translate-y-1/2 translate-x-1/2"></div>
                        <div className="flex items-center justify-between mb-3 relative z-10">
                          <h4 className="text-lg sm:text-xl font-bold text-[#0a6d4c] dark:text-[#34f5a8] flex items-center gap-2.5">
                            <div className="p-2 bg-[#0d8a60] dark:bg-[#2bd496] rounded-xl text-white dark:text-[#052016] shadow-sm">
                              <Sparkles size={18} />
                            </div>
                            التفسير الميسر
                          </h4>
                          <div className="flex gap-2">
                            <SmartActionButton onClick={() => setShowAIHub(true)} size={16} />
                            <button 
                              type="button"
                              onClick={() => isSpeaking ? stopSpeaking() : speakText(searchResult.explanation)}
                              className="p-2.5 rounded-xl bg-white dark:bg-[#0b1412] text-[#0c7f57] dark:text-[#34f5a8] hover:scale-105 transition-all shadow-sm border border-[#0d8a60]/20 dark:border-[#2bd496]/25 active:scale-95"
                              title={isSpeaking ? "إيقاف القراءة" : "قراءة التفسير"}
                              aria-label={isSpeaking ? "إيقاف القراءة" : "قراءة التفسير"}
                            >
                              {isSpeaking ? <Square size={18} className="text-rose-500" /> : <Volume2 size={18} />}
                            </button>
                          </div>
                        </div>
                        <div className="relative z-10">
                          <p className="text-base sm:text-lg text-[#11221d] dark:text-[#f3efe6] leading-relaxed font-sans pr-4 border-r-2 border-[#0d8a60]/45 dark:border-[#2bd496]/45">
                            {searchResult.explanation}
                          </p>
                        </div>
                      </motion.div>
                    )}

                    {searchResult.qiraatDifferences && (
                      <motion.div 
                        initial={{ opacity: 0, y: 20 }}
                        animate={{ opacity: 1, y: 0 }}
                        className="bg-gradient-to-br from-[#faf6eb] to-[#fbfaf6] dark:from-[#161a14] dark:to-[#0d1715] backdrop-blur-md p-5 sm:p-7 rounded-2xl sm:rounded-3xl border border-[#b68a38]/28 dark:border-[#e6c687]/25 shadow-md relative overflow-hidden group mb-5"
                      >
                        <div className="absolute top-0 right-0 w-32 h-32 bg-[#c9a45c]/12 rounded-full blur-3xl -translate-y-1/2 translate-x-1/2"></div>
                        <div className="flex items-center justify-between mb-3 relative z-10">
                          <h4 className="text-lg sm:text-xl font-bold text-[#8a6523] dark:text-[#e6c687] flex items-center gap-2.5">
                            <div className="p-2 bg-[#c9a45c] dark:bg-[#e6c687] rounded-xl text-white dark:text-[#111c19] shadow-sm">
                              <Layout size={18} />
                            </div>
                            اختلاف القراءات
                          </h4>
                          <div className="flex gap-2">
                            <SmartActionButton onClick={() => setShowAIHub(true)} size={16} />
                            <button 
                              type="button"
                              onClick={() => isSpeaking ? stopSpeaking() : speakText(searchResult.qiraatDifferences)}
                              className="p-2.5 rounded-xl bg-white dark:bg-[#0b1412] text-[#8a6523] dark:text-[#e6c687] hover:scale-105 transition-all shadow-sm border border-[#b68a38]/25 dark:border-[#e6c687]/25 active:scale-95"
                              title={isSpeaking ? "إيقاف القراءة" : "قراءة القراءات"}
                              aria-label={isSpeaking ? "إيقاف القراءة" : "قراءة القراءات"}
                            >
                              {isSpeaking ? <Square size={18} className="text-rose-500" /> : <Volume2 size={18} />}
                            </button>
                          </div>
                        </div>
                        <div className="relative z-10">
                          <p className="text-base sm:text-lg text-[#11221d] dark:text-[#f3efe6] leading-relaxed font-sans pr-4 border-r-2 border-[#b68a38]/45 dark:border-[#e6c687]/45">
                            {searchResult.qiraatDifferences}
                          </p>
                        </div>
                      </motion.div>
                    )}

                    {searchResult.metadata && Object.keys(searchResult.metadata).length > 0 && (
                      <div className="mb-8 grid grid-cols-2 sm:grid-cols-3 md:grid-cols-5 gap-4">
                        {[
                          { label: 'السورة', value: searchResult.metadata.surahName, icon: <BookOpen size={14} /> },
                          { label: 'الجزء', value: searchResult.metadata.juz, icon: <Layout size={14} /> },
                          { label: 'الحزب', value: searchResult.metadata.hizb, icon: <Hash size={14} /> },
                          { label: 'النزول', value: searchResult.metadata.revelationType, icon: <Sparkles size={14} /> },
                          { label: 'الكلمات', value: searchResult.metadata.words, icon: <Type size={14} /> },
                          { label: 'الحروف', value: searchResult.metadata.letters, icon: <Type size={14} /> },
                          { label: 'الحركات', value: searchResult.metadata.harakaat, icon: <Type size={14} /> },
                          { label: 'الآيات', value: searchResult.metadata.verseCount, icon: <Hash size={14} /> },
                          { label: 'الترتيب', value: searchResult.metadata.order, icon: <Hash size={14} /> },
                        ].filter(item => item.value).map((item, idx) => (
                          <motion.div 
                            key={idx}
                            initial={{ opacity: 0, scale: 0.9 }}
                            animate={{ opacity: 1, scale: 1 }}
                            transition={{ delay: idx * 0.05 }}
                            className="bg-[#fbfaf6]/90 dark:bg-[#101a18]/90 backdrop-blur-sm p-5 rounded-3xl border border-emerald-900/12 dark:border-white/[0.08] flex flex-col items-center text-center hover:border-[#0d8a60]/35 dark:hover:border-[#e6c687]/35 transition-colors shadow-sm"
                          >
                            <span className="text-[10px] font-bold text-[#8a6523] dark:text-[#e6c687] uppercase tracking-widest mb-2 flex items-center gap-1">
                              {item.icon}
                              {item.label}
                            </span>
                            <span className="font-bold text-[#11221d] dark:text-[#f3efe6] text-xl">{item.value}</span>
                          </motion.div>
                        ))}
                      </div>
                    )}

                    {searchResult.metadata?.asbab && (
                      <motion.div 
                        initial={{ opacity: 0, y: 20 }}
                        animate={{ opacity: 1, y: 0 }}
                        className="bg-gradient-to-br from-[#faf6eb] to-[#f4f1e8] dark:from-[#121e1b] dark:to-[#0d1715] backdrop-blur-md p-6 sm:p-10 rounded-[2rem] sm:rounded-[3rem] border border-[#b68a38]/28 dark:border-[#e6c687]/25 shadow-lg relative overflow-hidden group mb-8"
                      >
                        <div className="absolute top-0 right-0 w-32 h-32 bg-[#c9a45c]/12 rounded-full blur-3xl -translate-y-1/2 translate-x-1/2"></div>
                        <div className="flex items-center justify-between mb-6 relative z-10">
                          <h4 className="text-xl sm:text-2xl font-bold text-[#8a6523] dark:text-[#e6c687] flex items-center gap-3">
                            <div className="p-2 bg-[#c9a45c] dark:bg-[#e6c687] rounded-xl text-white dark:text-[#111c19] shadow-md">
                              <Info size={20} />
                            </div>
                            سبب النزول
                          </h4>
                          <div className="flex gap-2">
                            <SmartActionButton onClick={() => setShowAIHub(true)} size={18} />
                            <button 
                              type="button"
                              onClick={() => isSpeaking ? stopSpeaking() : speakText(searchResult.metadata?.asbab || '')}
                              className="p-3 sm:p-4 rounded-2xl bg-white dark:bg-[#0b1412] text-[#8a6523] dark:text-[#e6c687] hover:scale-105 transition-all shadow-md border border-[#b68a38]/25 dark:border-[#e6c687]/25 active:scale-95"
                              title={isSpeaking ? "إيقاف القراءة" : "قراءة سبب النزول"}
                              aria-label={isSpeaking ? "إيقاف القراءة" : "قراءة سبب النزول"}
                            >
                              {isSpeaking ? <Square size={20} className="text-rose-500" /> : <Volume2 size={20} />}
                            </button>
                          </div>
                        </div>
                        <div className="relative z-10">
                          <p className="text-lg sm:text-2xl text-[#11221d] dark:text-[#f3efe6] leading-relaxed font-sans pr-6 border-r-4 border-[#b68a38]/45 dark:border-[#e6c687]/45 italic">
                            {searchResult.metadata.asbab}
                          </p>
                        </div>
                      </motion.div>
                    )}

                    {searchResult.type === 'surah' && searchResult.data && (
                      <div className="space-y-6">
                        <div className="text-center mb-6 sm:mb-10">
                          <motion.div
                            initial={{ opacity: 0, y: -20 }}
                            animate={{ opacity: 1, y: 0 }}
                            className="relative inline-block"
                          >
                            <h2 className="text-4xl sm:text-6xl font-bold text-[#11221d] dark:text-[#e6c687] font-quran mb-3 relative z-10 drop-shadow-sm">
                              {searchResult.data.name}
                            </h2>
                            <div className="absolute -inset-6 bg-[#c9a45c]/15 dark:bg-[#2bd496]/10 blur-3xl rounded-full -z-0"></div>
                          </motion.div>
                          
                          <div className="flex flex-wrap justify-center items-center gap-3 mt-3 text-sm font-bold text-[#526860] dark:text-[#9fb1ab]">
                            <span>
                              {getRevelationLabelAr(searchResult.data.revelationType)} · {searchResult.data.verses.length}{' '}
                              {searchResult.data.verses.length >= 3 && searchResult.data.verses.length <= 10 ? 'آيات' : 'آية'}
                            </span>
                            {searchResult.metadata?.order && (
                              <>
                                <span className="opacity-40">•</span>
                                <span className="text-[#0c7f57] dark:text-[#34f5a8]">
                                  ترتيب النزول: {searchResult.metadata.order}
                                </span>
                              </>
                            )}
                          </div>
                        </div>

                        {/* Basmala for Surah search results (except Surah 9) */}
                        {Number(searchResult.data.id) !== 9 && (
                          <motion.div 
                            initial={{ opacity: 0, scale: 0.95 }}
                            animate={{ opacity: 1, scale: 1 }}
                            className="text-center py-6 sm:py-10 mb-6 bg-gradient-to-b from-[#f4f1e8]/80 to-transparent dark:from-[#101a18]/70 dark:to-transparent rounded-2xl sm:rounded-3xl border-t-2 border-emerald-900/10 dark:border-[#e6c687]/20 relative overflow-hidden"
                          >
                            <div className="absolute top-0 left-1/2 -translate-x-1/2 w-64 h-64 bg-[#c9a45c]/10 rounded-full blur-3xl"></div>
                            <p className="font-quran text-3xl sm:text-5xl text-[#11221d] dark:text-[#f3efe6] leading-relaxed relative z-10">
                              بِسْمِ اللَّهِ الرَّحْمَٰنِ الرَّحِيمِ
                            </p>
                          </motion.div>
                        )}
                        
                        <Suspense fallback={null}>
                          <Virtuoso
                            useWindowScroll
                            data={searchResult.data.verses}
                            itemContent={(_index, ayah: any) => (
                              <div className="pb-4 sm:pb-6">
                              <div 
                                key={ayah.id} 
                                onClick={(e) => { 
                                  if (e.detail === 3) {
                                    handleTripleClick(searchResult.data, ayah);
                                  } else {
                                    playbackModeRef.current = 'single'; 
                                    playRealRecitation(searchResult.data.id, ayah.id, ayah.id === 1); 
                                    setAIContext(getEnrichedAIContext(searchResult.data, ayah));
                                    logAIEvent(`الاستماع للآية ${ayah.id} من ${getSurahDisplayName(searchResult.data.name)}`, '🔊');
                                  }
                                }}
                                className={`p-4 sm:p-7 rounded-2xl sm:rounded-3xl cursor-pointer transition-all duration-500 group ${isPlaying && (activeAyah?.ayah === ayah.id || (activeAyah?.ayah === 0 && ayah.id === 1)) ? 'bg-[#ecf8f3] dark:bg-[#142822] border-2 border-[#0d8a60] dark:border-[#2bd496] shadow-2xl transform scale-[1.01] z-10 relative' : 'bg-[#fbfaf6] dark:bg-[#0d1715]/92 backdrop-blur-sm border border-emerald-900/12 dark:border-white/[0.08] hover:border-[#0d8a60]/45 dark:hover:border-[#e6c687]/45 hover:shadow-xl relative'}`}
                              >
                              <div className="flex flex-col gap-3">
                                <p className="text-center md:text-right font-quran text-[#11221d] dark:text-[#f3efe6]" style={{ fontSize: `${fontSize * 1.7}px`, lineHeight: '2.3' }} dir="rtl">
                                  <TajweedText text={ayah.text} isTajweed={isTajweed} surahId={searchResult.data.id} ayahId={ayah.id} />
                                  <span className="inline-flex items-center justify-center w-9 h-9 sm:w-12 sm:h-12 mx-2.5 text-base sm:text-xl border-2 border-[#b68a38]/45 dark:border-[#e6c687]/45 rounded-full text-[#8a6523] dark:text-[#e6c687] font-bold bg-[#f4f1e8] dark:bg-[#101a18] shadow-inner group-hover:border-[#0d8a60] dark:group-hover:border-[#2bd496] transition-colors">
                                    {ayah.id}
                                  </span>
                                </p>

                                {/* Action Bar */}
                                <div className="flex flex-wrap justify-end gap-2 md:absolute md:top-4 md:left-4 opacity-100 md:opacity-0 md:group-hover:opacity-100 transition-opacity duration-300 z-10">
                                  <ReadAloud text={ayah.text} buttonClassName="p-2 rounded-xl bg-emerald-900/[0.06] dark:bg-white/[0.07] text-[#0c7f57] dark:text-[#34f5a8] hover:scale-105 transition-transform shadow-xs" />
                                  <button 
                                    type="button"
                                    onClick={(e) => {
                                      e.stopPropagation();
                                      safeCopyToClipboard(ayah.text);
                                    }}
                                    className="p-2 rounded-xl bg-emerald-900/[0.06] dark:bg-white/[0.07] text-[#8a6523] dark:text-[#e6c687] hover:scale-105 transition-transform shadow-xs"
                                    title="نسخ الآية"
                                    aria-label="نسخ الآية"
                                  >
                                    <Copy size={16} />
                                  </button>
                                  {canNativeShare() && (
                                    <button 
                                      type="button"
                                      onClick={(e) => {
                                        e.stopPropagation();
                                        safeShare({
                                          title: `${getSurahDisplayName(searchResult.data.name)} - آية ${ayah.id}`,
                                          text: `${ayah.text}\n[${getSurahDisplayName(searchResult.data.name)} - آية ${ayah.id}]`,
                                        });
                                      }}
                                      className="p-2 rounded-xl bg-emerald-900/[0.06] dark:bg-white/[0.07] text-[#8a6523] dark:text-[#e6c687] hover:scale-105 transition-transform shadow-xs"
                                      title="مشاركة الآية"
                                      aria-label="مشاركة الآية"
                                    >
                                      <Share2 size={16} />
                                    </button>
                                  )}
                                  <button 
                                    type="button"
                                    onClick={(e) => {
                                      e.stopPropagation();
                                      setAIContext(getEnrichedAIContext(searchResult.data, ayah));
                                      logAIEvent(`طلب مساعدة ذكية للآية ${ayah.id} من سورة ${searchResult.data.name}`, '✨');
                                      setShowAIHub(true);
                                    }}
                                    className="p-2 rounded-xl bg-[#0d8a60]/12 dark:bg-[#2bd496]/14 text-[#0c7f57] dark:text-[#34f5a8] hover:scale-105 transition-transform shadow-xs"
                                    title="اسأل نور - مساعدك الإسلامي"
                                    aria-label="اسأل نور - مساعدك الإسلامي"
                                  >
                                    <Sparkles size={16} />
                                  </button>
                                </div>

                                {selectedTranslation !== 'none' && translationsData[ayah.id] && (
                                  <div className="text-left font-sans text-base sm:text-lg text-[#304740] dark:text-[#b7c7c2] leading-relaxed border border-emerald-900/12 dark:border-white/[0.08] px-4 py-3 bg-[#f4f1e8]/80 dark:bg-[#0b1412]/90 rounded-2xl relative group/trans flex flex-col gap-2" dir="ltr">
                                    <span>{translationsData[ayah.id]}</span>
                                    <div className="flex justify-end gap-1.5 opacity-100 md:opacity-0 md:group-hover/trans:opacity-100 transition-opacity duration-300">
                                      <button 
                                        type="button"
                                        onClick={(e) => {
                                          e.stopPropagation();
                                          isSpeaking ? stopSpeaking() : speakText(translationsData[ayah.id]);
                                        }}
                                        className="p-2 rounded-lg bg-white dark:bg-[#101a18] shadow-xs hover:scale-105 transition-transform border border-emerald-900/10 dark:border-white/[0.08]"
                                        title="قراءة الترجمة"
                                        aria-label="قراءة الترجمة"
                                      >
                                        {isSpeaking ? <Square size={15} className="text-rose-500" /> : <Volume2 size={15} className="text-[#8a6523] dark:text-[#e6c687]" />}
                                      </button>
                                      <button 
                                        type="button"
                                        onClick={(e) => {
                                          e.stopPropagation();
                                          setAIContext(getEnrichedAIContext(searchResult.data, ayah));
                                          logAIEvent(`طلب مساعدة ذكية للآية ${ayah.id} من ${getSurahDisplayName(searchResult.data.name)}`, '✨');
                                          setShowAIHub(true);
                                        }}
                                        className="p-2 rounded-lg bg-[#0d8a60]/12 dark:bg-[#2bd496]/14 shadow-xs text-[#0c7f57] dark:text-[#34f5a8] hover:scale-105 transition-transform"
                                        title="اسأل نور - مساعدك الإسلامي"
                                        aria-label="اسأل نور - مساعدك الإسلامي"
                                      >
                                        <Sparkles size={15} />
                                      </button>
                                    </div>
                                  </div>
                                )}
                              </div>
                            </div>
                          </div>
                        )}
                        />
                        </Suspense>
                      </div>
                    )}

                    {searchResult.type === 'ayah' && searchResult.data && (
                      <div className="space-y-6">
                        <div className="flex flex-col md:flex-row items-center justify-between gap-5 bg-gradient-to-r from-[#f8f6f0] to-[#f2efe6] dark:from-[#101a18] dark:to-[#0d1715] p-5 sm:p-8 rounded-2xl sm:rounded-3xl border border-emerald-900/12 dark:border-[#e6c687]/25 shadow-xl relative overflow-hidden group">
                          <div className="absolute top-0 right-0 w-48 h-48 bg-[#c9a45c]/12 rounded-full blur-3xl -translate-y-1/2 translate-x-1/2 group-hover:scale-110 transition-transform duration-700"></div>
                          <div className="flex items-center gap-4 sm:gap-6 relative z-10">
                            <div className="w-16 h-16 sm:w-20 sm:h-20 bg-gradient-to-br from-[#0d8a60] to-[#0a6d4c] dark:from-[#2bd496] dark:to-[#0d8a60] rounded-2xl flex items-center justify-center text-white dark:text-[#052016] text-2xl sm:text-3xl font-bold shadow-lg border border-white/20 shrink-0">
                              {searchResult.data.surah.id}
                            </div>
                            <div>
                              <h3 className="text-2xl sm:text-3xl font-bold text-[#11221d] dark:text-[#e6c687] font-quran tracking-tight mb-1.5">
                                {getSurahDisplayName(searchResult.data.surah.name)}
                              </h3>
                              <div className="flex flex-wrap items-center gap-2.5">
                                <span className="px-3.5 py-1 bg-[#c9a45c] dark:bg-[#e6c687] text-white dark:text-[#111c19] rounded-xl text-sm font-bold shadow-sm">
                                  آية {searchResult.data.ayah.id}
                                </span>
                                <span className="text-sm font-medium text-[#526860] dark:text-[#9fb1ab]">
                                  {getRevelationLabelAr(searchResult.data.surah.revelationType)} • {searchResult.data.surah.verses.length}{' '}
                                  {searchResult.data.surah.verses.length >= 3 && searchResult.data.surah.verses.length <= 10 ? 'آيات' : 'آية'}
                                </span>
                              </div>
                            </div>
                          </div>
                          <button 
                            type="button"
                            onClick={() => {
                              playbackModeRef.current = 'single'; 
                              playRealRecitation(searchResult.data.surah.id, searchResult.data.ayah.id, searchResult.data.ayah.id === 1); 
                              setAIContext(getEnrichedAIContext(searchResult.data.surah, searchResult.data.ayah));
                              logAIEvent(`البحث عن آية في ${getSurahDisplayName(searchResult.data.surah.name)}`, '🔍');
                            }}
                            className="flex items-center gap-3 px-6 py-3 sm:px-8 sm:py-4 bg-[#0d8a60] hover:bg-[#0b7450] text-white dark:bg-[#2bd496] dark:hover:bg-[#34f5a8] dark:text-[#052016] rounded-2xl font-bold text-base sm:text-lg transition-all shadow-lg hover:scale-105 active:scale-95 relative z-10 w-full md:w-auto justify-center"
                          >
                            <Play size={20} fill="currentColor" />
                            <span>استماع للآية</span>
                          </button>
                        </div>

                        {/* Basmala for first ayah results (except Surah 9) */}
                        {searchResult.data.ayah.id === 1 && searchResult.data.surah.id !== 9 && (
                          <motion.div 
                            initial={{ opacity: 0, scale: 0.95 }}
                            animate={{ opacity: 1, scale: 1 }}
                            className="text-center py-6 bg-[#f4f1e8]/70 dark:bg-[#0b1412]/70 rounded-2xl border border-emerald-900/10 dark:border-white/[0.06]"
                          >
                            <p className="font-quran text-2xl sm:text-4xl text-[#526860] dark:text-[#9fb1ab]">
                              بِسْمِ اللَّهِ الرَّحْمَٰنِ الرَّحِيمِ
                            </p>
                          </motion.div>
                        )}

                        <motion.div 
                          initial={{ opacity: 0, y: 20 }}
                          animate={{ opacity: 1, y: 0 }}
                          className={`group relative p-5 sm:p-8 rounded-2xl sm:rounded-3xl cursor-pointer transition-all duration-500 ${isPlaying && (activeAyah?.ayah === searchResult.data.ayah.id || (activeAyah?.ayah === 0 && searchResult.data.ayah.id === 1)) ? 'bg-[#ecf8f3] dark:bg-[#142822] border-2 border-[#0d8a60] dark:border-[#2bd496] shadow-2xl transform scale-[1.01] z-10' : 'bg-[#fbfaf6] dark:bg-[#0d1715]/95 backdrop-blur-lg border border-emerald-900/12 dark:border-white/[0.08] hover:border-[#0d8a60]/50 dark:hover:border-[#e6c687]/45 hover:shadow-xl'}`}
                        >
                          {searchResult.contextVerses ? (
                            <div className="text-center md:text-right font-quran text-[#11221d] dark:text-[#f3efe6]" style={{ fontSize: `${fontSize * 1.65}px`, lineHeight: '2.4' }} dir="rtl">
                              {searchResult.contextVerses.map((v: any) => (
                                <span key={v.id} className={v.id === searchResult.data.ayah.id ? "text-[#0c7f57] dark:text-[#e6c687] font-bold drop-shadow-sm" : "opacity-55 transition-all hover:opacity-100"}>
                                  <TajweedText text={v.text} isTajweed={isTajweed} surahId={searchResult.data.surah?.id || searchResult.data.id} ayahId={v.id} />
                                  <span className={`inline-flex items-center justify-center w-9 h-9 sm:w-12 sm:h-12 mx-2 text-base sm:text-xl border-2 rounded-full transition-all ${v.id === searchResult.data.ayah.id ? 'border-[#0d8a60] bg-[#0d8a60] dark:border-[#2bd496] dark:bg-[#2bd496] text-white dark:text-[#052016] shadow-md' : 'border-emerald-900/20 dark:border-white/[0.15]'}`}>
                                    {v.id}
                                  </span>
                                </span>
                              ))}
                            </div>
                          ) : (
                            <p className="text-center md:text-right font-quran text-[#11221d] dark:text-[#f3efe6]" style={{ fontSize: `${fontSize * 2.0}px`, lineHeight: '2.5' }} dir="rtl">
                              <TajweedText text={searchResult.data.ayah.text} isTajweed={isTajweed} surahId={searchResult.data.surah?.id} ayahId={searchResult.data.ayah.id} />
                              <span className="inline-flex items-center justify-center w-11 h-11 sm:w-16 sm:h-16 mx-3 text-lg sm:text-2xl border-2 border-[#b68a38]/50 dark:border-[#e6c687]/50 rounded-full text-[#8a6523] dark:text-[#e6c687] font-bold bg-[#f4f1e8] dark:bg-[#101a18] shadow-md">
                                {searchResult.data.ayah.id}
                              </span>
                            </p>
                          )}

                          {/* Action Bar */}
                          <div className="flex flex-wrap justify-end gap-2 mt-4 md:mt-0 md:absolute md:top-5 md:left-5 opacity-100 md:opacity-0 md:group-hover:opacity-100 transition-opacity duration-300 z-10">
                            <button 
                              type="button"
                              onClick={(e) => {
                                e.stopPropagation();
                                safeCopyToClipboard(searchResult.data.ayah.text);
                              }}
                              className="p-3 rounded-2xl bg-emerald-900/[0.06] dark:bg-white/[0.07] text-[#8a6523] dark:text-[#e6c687] hover:scale-110 transition-transform shadow-sm"
                              title="نسخ الآية"
                              aria-label="نسخ الآية"
                            >
                              <Copy size={18} />
                            </button>
                            {canNativeShare() && (
                              <button 
                                type="button"
                                onClick={(e) => {
                                  e.stopPropagation();
                                  safeShare({
                                    title: `${getSurahDisplayName(searchResult.data.surah.name)} - آية ${searchResult.data.ayah.id}`,
                                    text: `${searchResult.data.ayah.text}\n[${getSurahDisplayName(searchResult.data.surah.name)} - آية ${searchResult.data.ayah.id}]`,
                                  });
                                }}
                                className="p-3 rounded-2xl bg-emerald-900/[0.06] dark:bg-white/[0.07] text-[#8a6523] dark:text-[#e6c687] hover:scale-110 transition-transform shadow-sm"
                                title="مشاركة الآية"
                                aria-label="مشاركة الآية"
                              >
                                <Share2 size={18} />
                              </button>
                            )}
                            <button
                              type="button"
                              onClick={(e) => {
                                e.stopPropagation();
                                const isBookmarked = bookmarks.some(b => b.surah === searchResult.data.surah.id && b.ayah === searchResult.data.ayah.id);
                                if (isBookmarked) {
                                  setBookmarks(prev => prev.filter(b => !(b.surah === searchResult.data.surah.id && b.ayah === searchResult.data.ayah.id)));
                                } else {
                                  setBookmarks(prev => [...prev, {
                                    surah: searchResult.data.surah.id,
                                    ayah: searchResult.data.ayah.id,
                                    text: searchResult.data.ayah.text,
                                    surahName: searchResult.data.surah.name
                                  }]);
                                }
                              }}
                              className={`p-3 rounded-2xl hover:scale-110 transition-transform shadow-sm relative ${
                                bookmarks.some(b => b.surah === searchResult.data.surah.id && b.ayah === searchResult.data.ayah.id)
                                  ? 'bg-[#c9a45c] dark:bg-[#e6c687] text-white dark:text-[#111c19]'
                                  : 'bg-emerald-900/[0.06] dark:bg-white/[0.07] text-[#8a6523] dark:text-[#e6c687]'
                              }`}
                              title={bookmarks.some(b => b.surah === searchResult.data.surah.id && b.ayah === searchResult.data.ayah.id) ? "إزالة من المحفوظات" : "حفظ الآية"}
                              aria-label={bookmarks.some(b => b.surah === searchResult.data.surah.id && b.ayah === searchResult.data.ayah.id) ? "إزالة من المحفوظات" : "حفظ الآية"}
                            >
                              <Star size={18} className={bookmarks.some(b => b.surah === searchResult.data.surah.id && b.ayah === searchResult.data.ayah.id) ? "fill-current" : ""} />
                              {bookmarks.some(b => b.surah === searchResult.data.surah.id && b.ayah === searchResult.data.ayah.id) && (
                                <motion.div 
                                  layoutId={`glow-search-${searchResult.data.ayah.id}`}
                                  className="absolute inset-0 rounded-2xl bg-[#e6c687] blur-md -z-10"
                                  animate={{ opacity: [0.25, 0.5, 0.25], scale: [1, 1.25, 1] }}
                                  transition={{ duration: 2, repeat: Infinity }}
                                />
                              )}
                            </button>
                            <button 
                              type="button"
                              onClick={(e) => {
                                e.stopPropagation();
                                setAIContext(getEnrichedAIContext(searchResult.data.surah, searchResult.data.ayah));
                                logAIEvent(`طلب مساعدة ذكية للآية ${searchResult.data.ayah.id} من سورة ${searchResult.data.surah.name}`, '✨');
                                setShowAIHub(true);
                              }}
                              className="p-3 rounded-2xl bg-[#0d8a60]/12 dark:bg-[#2bd496]/14 text-[#0c7f57] dark:text-[#34f5a8] hover:scale-110 transition-transform shadow-sm"
                              title="اسأل نور - مساعدك الإسلامي"
                              aria-label="اسأل نور - مساعدك الإسلامي"
                            >
                              <Sparkles size={18} />
                            </button>
                          </div>
                        </motion.div>

                        {/* Translation Section */}
                        {selectedTranslation !== 'none' && searchResult.metadata?.translation && (
                          <div className="p-5 sm:p-7 rounded-2xl sm:rounded-3xl bg-[#f4f1e8]/90 dark:bg-[#0b1412]/90 backdrop-blur-sm border border-emerald-900/12 dark:border-white/[0.08] relative group overflow-hidden">
                            <div className="relative z-10">
                              <h4 className="text-sm font-bold text-[#0c7f57] dark:text-[#34f5a8] uppercase tracking-wider mb-3 flex items-center gap-2">
                                <span className="p-1.5 bg-[#0d8a60]/12 dark:bg-[#2bd496]/14 rounded-lg">
                                  <BookOpen size={16} className="text-[#0c7f57] dark:text-[#34f5a8]" />
                                </span>
                                الترجمة
                              </h4>
                              <div className="flex flex-col sm:flex-row sm:items-start gap-3">
                                <p className="font-sans text-base sm:text-lg text-[#11221d] dark:text-[#f3efe6] leading-relaxed flex-1 text-left" dir="ltr">
                                  {searchResult.metadata.translation}
                                </p>
                                <div className="flex sm:flex-col justify-end gap-2 opacity-100 md:opacity-0 md:group-hover:opacity-100 transition-opacity duration-300">
                                  <button 
                                    type="button"
                                    onClick={(e) => {
                                      e.stopPropagation();
                                      safeCopyToClipboard(searchResult.metadata.translation);
                                    }}
                                    className="p-2.5 rounded-xl bg-white dark:bg-[#101a18] text-[#8a6523] dark:text-[#e6c687] hover:scale-105 transition-transform shadow-xs border border-emerald-900/10 dark:border-white/[0.08]"
                                    title="نسخ الترجمة"
                                    aria-label="نسخ الترجمة"
                                  >
                                    <Copy size={16} />
                                  </button>
                                  <Suspense fallback={null}>
                                    <ReadAloud 
                                      text={searchResult.metadata.translation} 
                                      lang="en-US" 
                                      className="sm:flex-col gap-2" 
                                      buttonClassName="p-2.5 rounded-xl bg-white dark:bg-[#101a18] text-[#0c7f57] dark:text-[#34f5a8] hover:scale-105 transition-transform shadow-xs border border-emerald-900/10 dark:border-white/[0.08]"
                                    />
                                  </Suspense>
                                  <button 
                                    type="button"
                                    onClick={(e) => {
                                      e.stopPropagation();
                                      setAIContext(getEnrichedAIContext(searchResult.data.surah, searchResult.data.ayah));
                                      logAIEvent(`طلب مساعدة ذكية للآية ${searchResult.data.ayah.id} من ${getSurahDisplayName(searchResult.data.surah.name)}`, '✨');
                                      setShowAIHub(true);
                                    }}
                                    className="p-2.5 rounded-xl bg-[#0d8a60]/12 dark:bg-[#2bd496]/14 text-[#0c7f57] dark:text-[#34f5a8] hover:scale-105 transition-transform shadow-xs"
                                    title="اسأل نور - مساعدك الإسلامي"
                                    aria-label="اسأل نور - مساعدك الإسلامي"
                                  >
                                    <Sparkles size={16} />
                                  </button>
                                </div>
                              </div>
                            </div>
                          </div>
                        )}
                      </div>
                    )}

                    {searchResult.type === 'text' && searchResult.text && (
                      <motion.div 
                        initial={{ opacity: 0, scale: 0.95 }}
                        animate={{ opacity: 1, scale: 1 }}
                        className="bg-[#fbfaf6] dark:bg-[#0d1715]/95 backdrop-blur-md p-5 sm:p-8 rounded-2xl sm:rounded-3xl border border-emerald-900/12 dark:border-white/[0.08] shadow-xl relative overflow-hidden"
                      >
                        <div className="relative z-10 space-y-5 text-center md:text-right font-quran text-[#11221d] dark:text-[#f3efe6]" style={{ fontSize: `${fontSize * 1.7}px`, lineHeight: '2.2' }} dir="rtl">
                          {searchResult.text.split('\n').map((line, lIdx) => (
                            <motion.p 
                              key={lIdx} 
                              initial={{ opacity: 0, x: 20 }}
                              animate={{ opacity: 1, x: 0 }}
                              transition={{ delay: lIdx * 0.1 }}
                              className="mb-6 last:mb-0 leading-relaxed"
                            >
                              <TajweedText text={line} isTajweed={isTajweed} />
                            </motion.p>
                          ))}
                        </div>
                        
                        <div className="mt-12 pt-8 border-t border-emerald-900/10 dark:border-white/[0.08] flex justify-center">
                          <div className="px-6 py-2 bg-[#0d8a60]/10 dark:bg-[#2bd496]/12 border border-[#0d8a60]/20 dark:border-[#2bd496]/25 rounded-full text-sm font-bold text-[#0c7f57] dark:text-[#34f5a8]">
                            نص مصحح ومدقق لغوياً
                          </div>
                        </div>
                      </motion.div>
                    )}
                  </motion.div>
                )}
              </div>
            </motion.div>
          ) : viewMode === 'browse' ? (
              <motion.div key="browse" initial={{ opacity: 0, x: 20 }} animate={{ opacity: 1, x: 0 }} exit={{ opacity: 0, x: -20 }} className="space-y-8">
                {!selectedSurah ? (
                  <div className="space-y-6">
                    {/* Khatmah & Reading Progress Card */}
                    <Suspense fallback={null}>
                      <KhatmahProgressCard
                        khatmahState={khatmahState}
                        onResumeReading={handleResumeKhatmah}
                        onChangeDailyGoal={(goal) => setKhatmahState((prev) => updateDailyPageGoal(prev, goal))}
                      />
                    </Suspense>

                    {/* Surah Search, Juz Filter, Revelation Filter & Page Jump */}
                    <div className="rounded-3xl bg-white/80 dark:bg-[#101a18]/88 backdrop-blur-md border border-emerald-900/12 dark:border-white/[0.08] p-4 shadow-sm space-y-3.5" dir="rtl">
                      <div className="grid grid-cols-1 md:grid-cols-12 gap-3 items-center">
                        <div className="relative md:col-span-6">
                          <div className="absolute right-4 top-1/2 -translate-y-1/2 text-emerald-700/70 dark:text-[#2bd496]/80 pointer-events-none">
                            <Search size={19} />
                          </div>
                          <label htmlFor="surah-search-input" className="sr-only">البحث عن سورة</label>
                          <input 
                            id="surah-search-input"
                            type="text" 
                            placeholder="ابحث عن سورة بالاسم أو الرقم..." 
                            value={surahSearch}
                            onChange={(e) => setSurahSearch(e.target.value)}
                            className="w-full pr-12 pl-10 py-3 bg-[#f8f6f0] dark:bg-[#0b1412] rounded-2xl border border-emerald-900/12 dark:border-[#e6c687]/20 text-base text-[#111c19] dark:text-[#f3efe6] font-bold text-right focus:ring-2 focus:ring-[#2bd496]/35 focus:border-[#2bd496] outline-none transition-all placeholder:text-emerald-900/40 dark:placeholder:text-[#8ea09b]"
                            dir="rtl"
                            lang="ar"
                          />
                          {surahSearch && (
                            <button 
                              type="button"
                              onClick={() => setSurahSearch('')}
                              aria-label="مسح البحث"
                              className="absolute left-3.5 top-1/2 -translate-y-1/2 text-emerald-700/70 hover:text-emerald-950 dark:text-[#9fb1ab] dark:hover:text-[#f3efe6] transition-colors cursor-pointer"
                            >
                              <X size={18} />
                            </button>
                          )}
                        </div>

                        <div className="md:col-span-3">
                          <label htmlFor="juz-filter-select" className="sr-only">تصفية حسب الجزء</label>
                          <select
                            id="juz-filter-select"
                            aria-label="تصفية حسب الجزء"
                            value={selectedJuzFilter}
                            onChange={(e) => setSelectedJuzFilter(Number(e.target.value))}
                            className="w-full py-3 px-3.5 bg-[#f8f6f0] dark:bg-[#0b1412] rounded-2xl border border-emerald-900/12 dark:border-white/[0.12] text-sm font-bold text-[#111c19] dark:text-[#f3efe6] outline-none focus:ring-2 focus:ring-[#2bd496]/35 cursor-pointer"
                          >
                            <option value={0}>كل الأجزاء (30 جزءاً)</option>
                            {JUZ_LIST.map((juz) => (
                              <option key={juz.id} value={juz.id}>
                                {juz.name}
                              </option>
                            ))}
                          </select>
                        </div>

                        <form
                          onSubmit={(e) => {
                            e.preventDefault();
                            const num = parseInt(quickPageJump, 10);
                            if (Number.isFinite(num)) {
                              handleJumpToMushafPage(num);
                              setQuickPageJump('');
                            }
                          }}
                          className="md:col-span-3 flex items-center gap-1.5 bg-[#f8f6f0] dark:bg-[#0b1412] rounded-2xl border border-emerald-900/12 dark:border-white/[0.12] px-3 py-1.5"
                        >
                          <label htmlFor="quick-page-jump" className="sr-only">انتقال مباشر لصفحة المصحف</label>
                          <input
                            id="quick-page-jump"
                            type="number"
                            min={1}
                            max={604}
                            placeholder="صفحة (1-604)"
                            value={quickPageJump}
                            onChange={(e) => setQuickPageJump(e.target.value)}
                            className="w-full bg-transparent text-sm font-bold text-[#111c19] dark:text-[#f3efe6] outline-none py-1.5 placeholder:text-emerald-900/40 dark:placeholder:text-[#8ea09b]"
                          />
                          <button
                            type="submit"
                            className="min-h-[34px] px-3.5 py-1.5 rounded-xl bg-[#0d8a60]/12 dark:bg-[#2bd496]/15 text-[#0c7f57] dark:text-[#34f5a8] text-xs font-extrabold hover:bg-[#0d8a60]/20 transition-colors shrink-0 cursor-pointer"
                          >
                            انتقال
                          </button>
                        </form>
                      </div>

                      <div className="flex flex-wrap items-center justify-between gap-2.5">
                        <div className="flex flex-wrap items-center gap-2">
                          {(
                            [
                              { id: 'all', label: 'الكل (114)' },
                              { id: 'Meccan', label: 'مكية' },
                              { id: 'Medinan', label: 'مدنية' },
                            ] as const
                          ).map((tab) => (
                            <button
                              key={tab.id}
                              type="button"
                              aria-pressed={surahTypeFilter === tab.id}
                              onClick={() => setSurahTypeFilter(tab.id)}
                              className={`min-h-[36px] px-3.5 py-1.5 rounded-xl text-xs font-extrabold transition-colors cursor-pointer ${
                                surahTypeFilter === tab.id
                                  ? 'bg-[#0d8a60] dark:bg-[#2bd496] text-white dark:text-[#052016] shadow-xs'
                                  : 'bg-[#f4f1e8] dark:bg-[#0b1412] text-[#526860] dark:text-[#9fb1ab] hover:text-[#11221d] dark:hover:text-[#f3efe6] border border-emerald-900/8 dark:border-white/[0.06]'
                              }`}
                            >
                              {tab.label}
                            </button>
                          ))}
                          {(selectedJuzFilter !== 0 || surahTypeFilter !== 'all' || surahSearch) && (
                            <button
                              type="button"
                              onClick={() => {
                                setSelectedJuzFilter(0);
                                setSurahTypeFilter('all');
                                setSurahSearch('');
                              }}
                              className="min-h-[36px] px-3 py-1.5 rounded-xl text-xs font-bold text-rose-600 dark:text-rose-400 hover:bg-rose-500/10 transition-colors cursor-pointer"
                            >
                              إعادة ضبط ({filteredSurahs.length})
                            </button>
                          )}
                        </div>
                        <div className="flex flex-wrap items-center gap-2.5">
                          <button
                            type="button"
                            onClick={() => {
                              setIsTajweed(true);
                              handleJumpToMushafPage(khatmahState.lastRead?.pageNumber || 1);
                            }}
                            className="min-h-[36px] inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-xl bg-[#c9a45c]/18 dark:bg-[#e6c687]/18 border border-[#b68a38]/35 dark:border-[#e6c687]/35 text-[#8a6523] dark:text-[#e6c687] hover:bg-[#c9a45c]/28 transition-colors text-xs font-extrabold cursor-pointer"
                          >
                            <Palette size={15} />
                            <span>المصحف الملوّن (صور الصفحات)</span>
                          </button>
                          <span className="text-xs font-bold text-[#526860] dark:text-[#9fb1ab] tabular-nums">
                            عرض {filteredSurahs.length} سورة
                          </span>
                        </div>
                      </div>
                    </div>

                    {/* Surah Grid */}
                    <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-4 gap-3 sm:gap-4 p-0.5">
                      {filteredSurahs.map((surah, index) => {
                        const isCompleted = khatmahState.completedSurahs.includes(surah.id);
                        return (
                        <motion.button
                          key={surah.id}
                          initial={{ opacity: 0, y: 12 }}
                          animate={{ opacity: 1, y: 0 }}
                          transition={{ delay: Math.min(index * 0.015, 0.25), duration: 0.25 }}
                          whileHover={{ scale: 1.02, y: -2 }}
                          whileTap={{ scale: 0.98 }}
                          onClick={() => {
                            handleSurahSelect(surah);
                          }}
                          className={`p-4 sm:p-5 rounded-[1.25rem] text-right flex justify-between items-center group relative overflow-hidden transition-all duration-200 cursor-pointer ${
                            isCompleted
                              ? 'bg-emerald-50/90 dark:bg-[#11241e] border border-[#0d8a60]/35 dark:border-[#34f5a8]/35'
                              : index % 2 === 0
                              ? 'bg-white/85 dark:bg-[#101a18]/92 border border-emerald-900/12 dark:border-[#e6c687]/28 hover:border-[#e6c687]/65'
                              : 'bg-white/85 dark:bg-[#101a18]/92 border border-emerald-900/12 dark:border-[#2bd496]/28 hover:border-[#2bd496]/65'
                          }`}
                        >
                          <div className="absolute -left-5 -bottom-5 text-6xl text-emerald-900/[0.04] dark:text-[#e6c687]/[0.05] group-hover:text-[#2bd496]/[0.09] transition-colors duration-500 rotate-12 group-hover:rotate-0">۞</div>
                          <div className={`w-10 h-10 sm:w-11 sm:h-11 rounded-xl flex items-center justify-center text-base font-bold font-mono tabular-nums shrink-0 border transition-transform duration-300 group-hover:scale-105 ${
                            isCompleted
                              ? 'bg-[#0d8a60] dark:bg-[#2bd496] text-white dark:text-[#052016] border-transparent'
                              : index % 2 === 0
                              ? 'bg-amber-100/70 dark:bg-[#e6c687]/12 text-amber-900 dark:text-[#f0d69c] border-amber-300/60 dark:border-[#e6c687]/25'
                              : 'bg-emerald-100/70 dark:bg-[#2bd496]/12 text-emerald-900 dark:text-[#34f5a8] border-emerald-300/60 dark:border-[#2bd496]/25'
                          }`}>{surah.id}</div>
                          <div className="text-right z-10 min-w-0 pr-2">
                            <div className="flex items-center gap-1.5">
                              <div className="text-base sm:text-lg font-vazir font-extrabold leading-normal text-[#111c19] dark:text-[#f3efe6] group-hover:text-emerald-700 dark:group-hover:text-[#f0d69c] transition-colors truncate">{surah.name}</div>
                              {isCompleted && <CheckCircle2 size={15} className="text-[#0d8a60] dark:text-[#34f5a8] shrink-0" aria-label="تمت قراءتها" />}
                            </div>
                            <div className="text-[11px] font-medium text-emerald-900/65 dark:text-[#8ea09b] mt-0.5 tabular-nums">
                              {surah.total_verses} {surah.total_verses >= 3 && surah.total_verses <= 10 ? 'آيات' : 'آية'} • ص {getSurahStartPage(surah.id)}
                            </div>
                          </div>
                        </motion.button>
                        );
                      })}
                    </div>
                  </div>
                ) : (
                  <div className="space-y-8">
                    {/* Streamlined Surah Header Controls */}
                    <div className="glass-effect p-4 sm:p-6 rounded-[2rem] shadow-xl border border-emerald-900/12 dark:border-white/[0.08] space-y-4 relative z-10" dir="rtl">
                      <div className="flex flex-col lg:flex-row items-center justify-between gap-4">
                        {/* Primary Actions: Back, Play, Share */}
                        <div className="flex flex-wrap items-center justify-center lg:justify-start gap-2.5 w-full lg:w-auto order-2 lg:order-1">
                          <button
                            type="button"
                            onClick={(e) => { 
                              e.preventDefault();
                              try { stopRecitation(); } catch (err) { console.error(err); }
                              localStorage.removeItem('quran_selectedSurahId');
                              setSelectedSurah(null); 
                            }} 
                            className="min-h-[40px] inline-flex items-center justify-center gap-1.5 px-4 py-2 bg-[#c9a45c] hover:bg-[#b68a38] text-white dark:bg-[#e6c687] dark:hover:bg-[#f0d69c] dark:text-[#111c19] rounded-xl shadow-sm transition-all font-bold text-sm whitespace-nowrap cursor-pointer"
                          >
                            <ChevronRight size={18} /> عودة للقائمة
                          </button>

                          <button
                            type="button"
                            onClick={(e) => {
                              e.preventDefault();
                              if (isPlaying && playbackModeRef.current === 'continuous') {
                                stopRecitation();
                              } else {
                                playbackModeRef.current = 'continuous';
                                playRealRecitation(selectedSurah.id, 1, true);
                              }
                            }} 
                            className={`min-h-[40px] inline-flex items-center justify-center gap-2 px-4 py-2 rounded-xl transition-all font-bold text-sm whitespace-nowrap cursor-pointer ${isPlaying && playbackModeRef.current === 'continuous' ? 'bg-rose-600 hover:bg-rose-700 text-white shadow-md' : 'bg-[#0d8a60] hover:bg-[#0b7450] text-white dark:bg-[#2bd496] dark:hover:bg-[#34f5a8] dark:text-[#052016] shadow-md'}`}
                          >
                            {isPlaying && playbackModeRef.current === 'continuous' ? <Square fill="currentColor" size={17} /> : <Play fill="currentColor" size={17} />}
                            <span>{isPlaying && playbackModeRef.current === 'continuous' ? 'إيقاف السورة' : 'تشغيل السورة'}</span>
                          </button>

                          {canNativeShare() && (
                            <button
                              type="button"
                              onClick={(e) => {
                                e.preventDefault();
                                safeShare({
                                  title: `${getSurahDisplayName(selectedSurah.name)}`,
                                  text: `اقرأ واستمع إلى ${getSurahDisplayName(selectedSurah.name)} من القرآن الكريم.`,
                                  url: window.location.href,
                                });
                              }}
                              className="min-h-[40px] inline-flex items-center justify-center gap-1.5 px-3.5 py-2 bg-[#0d8a60]/10 dark:bg-[#2bd496]/12 text-[#0c7f57] dark:text-[#34f5a8] border border-[#0d8a60]/20 dark:border-[#2bd496]/25 rounded-xl hover:bg-[#0d8a60]/18 transition-all font-bold text-sm whitespace-nowrap cursor-pointer"
                              title="مشاركة السورة"
                            >
                              <Share2 size={16} /> مشاركة
                            </button>
                          )}
                        </div>

                        {/* Center: Surah Info */}
                        <div id="surah-header" className="text-center order-1 lg:order-2">
                          <h2 className="text-3xl sm:text-4xl font-bold text-[#11221d] dark:text-[#e6c687] mb-1 font-amiri">{selectedSurah.name}</h2>
                          <div className="text-[#526860] dark:text-[#9fb1ab] text-xs sm:text-sm font-bold flex items-center justify-center gap-2 flex-wrap tabular-nums">
                            <span>{getRevelationLabelAr(selectedSurah.type)}</span>
                            <span aria-hidden="true" className="opacity-45">·</span>
                            <span>
                              {selectedSurah.total_verses}{' '}
                              {selectedSurah.total_verses >= 3 && selectedSurah.total_verses <= 10 ? 'آيات' : 'آية'}
                            </span>
                            <span aria-hidden="true" className="opacity-45">·</span>
                            <span className="text-[#8a6523] dark:text-[#e6c687]">
                              {QIRAAT.find(q => q.id === selectedQiraat)?.name}
                            </span>
                          </div>
                        </div>

                        {/* Left Controls: Display Mode, Tajweed, Hifz/Settings Drawer */}
                        <div className="flex flex-wrap items-center justify-center lg:justify-end gap-2 w-full lg:w-auto order-3">
                          <div className="inline-flex rounded-xl border border-emerald-900/15 dark:border-white/[0.12] bg-[#f8f6f0] dark:bg-[#0b1412] p-1">
                            <button
                              type="button"
                              aria-pressed={mushafDisplayMode === 'text'}
                              onClick={() => setMushafDisplayMode('text')}
                              className={`min-h-[32px] px-3 py-1 rounded-lg text-xs sm:text-sm font-bold transition-colors whitespace-nowrap cursor-pointer ${mushafDisplayMode === 'text' ? 'bg-[#0d8a60] dark:bg-[#2bd496] text-white dark:text-[#052016]' : 'text-[#526860] dark:text-[#9fb1ab] hover:text-[#11221d] dark:hover:text-[#f3efe6]'}`}
                            >
                              نص رقمي
                            </button>
                            <button
                              type="button"
                              aria-pressed={mushafDisplayMode === 'pages'}
                              onClick={() => setMushafDisplayMode('pages')}
                              className={`min-h-[32px] px-3 py-1 rounded-lg text-xs sm:text-sm font-bold transition-colors whitespace-nowrap cursor-pointer ${mushafDisplayMode === 'pages' ? 'bg-[#0d8a60] dark:bg-[#2bd496] text-white dark:text-[#052016]' : 'text-[#526860] dark:text-[#9fb1ab] hover:text-[#11221d] dark:hover:text-[#f3efe6]'}`}
                            >
                              صفحات المصحف{hasMushafPageImages(selectedQiraat) ? ' ✓' : ''}
                            </button>
                          </div>

                          <button 
                            type="button"
                            aria-pressed={isTajweed}
                            onClick={() => setIsTajweed(!isTajweed)} 
                            className={`min-h-[40px] px-3.5 py-2 rounded-xl border transition-all font-bold text-xs sm:text-sm inline-flex items-center justify-center gap-1.5 whitespace-nowrap cursor-pointer ${isTajweed ? 'bg-[#0d8a60] dark:bg-[#2bd496] border-transparent text-white dark:text-[#052016] shadow-sm' : 'bg-[#f8f6f0] dark:bg-[#0b1412] border-emerald-900/15 dark:border-white/[0.12] text-[#11221d] dark:text-[#e6c687] hover:border-[#0d8a60]/40'}`}
                            title={mushafDisplayMode === 'pages' ? 'تبديل صور مصحف التجويد الملوّن' : 'تبديل تلوين أحكام التجويد'}
                          >
                            <Palette size={16} />
                            <span>مصحف أحكام التجويد</span>
                          </button>

                          <button
                            type="button"
                            onClick={() => setShowSurahAdvancedControls((prev) => !prev)}
                            aria-expanded={showSurahAdvancedControls}
                            className={`min-h-[40px] px-3.5 py-2 rounded-xl border transition-all font-bold text-xs sm:text-sm inline-flex items-center gap-1.5 whitespace-nowrap cursor-pointer ${
                              showSurahAdvancedControls
                                ? 'bg-[#c9a45c]/18 dark:bg-[#e6c687]/18 border-[#b68a38]/40 dark:border-[#e6c687]/40 text-[#8a6523] dark:text-[#e6c687]'
                                : 'bg-[#f8f6f0] dark:bg-[#0b1412] border-emerald-900/15 dark:border-white/[0.12] text-[#526860] dark:text-[#9fb1ab] hover:text-[#11221d] dark:hover:text-[#f3efe6]'
                            }`}
                          >
                            <SlidersHorizontal size={16} />
                            <span>خيارات القراءة والحفظ</span>
                          </button>

                          <button 
                            type="button"
                            onClick={() => setShowTajweedInfo(true)} 
                            className="min-h-[40px] min-w-[40px] p-2 inline-flex items-center justify-center rounded-xl border border-emerald-900/15 dark:border-white/[0.12] text-[#8a6523] dark:text-[#e6c687] hover:bg-emerald-900/[0.06] dark:hover:bg-white/[0.06] transition-colors bg-[#f8f6f0] dark:bg-[#0b1412] cursor-pointer"
                            title="دليل أحكام التجويد"
                            aria-label="دليل أحكام التجويد"
                          >
                            <Info size={18} />
                          </button>
                        </div>
                      </div>

                      {/* Collapsible Reading, Reciter, Tafsir, Translation, Qiraat & Hifz Tools */}
                      {showSurahAdvancedControls && (
                        <div className="pt-4 border-t border-emerald-900/10 dark:border-white/[0.08] grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
                          <div className="flex flex-col gap-1">
                            <label htmlFor="browse-reciter-select" className="text-xs text-[#526860] dark:text-[#9fb1ab] font-bold">
                              القارئ ({allReciters.length})
                            </label>
                            <select id="browse-reciter-select" value={selectedReciter} onChange={(e) => setSelectedReciter(e.target.value)} className="bg-[#f8f6f0] dark:bg-[#0b1412] border border-emerald-900/15 dark:border-white/[0.12] rounded-xl px-3 py-2 text-xs sm:text-sm text-[#11221d] dark:text-[#f3efe6] font-bold outline-none focus:ring-2 focus:ring-[#2bd496]/40 cursor-pointer">
                              <optgroup label={`تلاوات آية بآية (${RECITERS.length})`}>
                                {RECITERS.map(r => <option key={r.id} value={r.id}>{r.name}</option>)}
                              </optgroup>
                              {matchingQiraatReciters.length > 0 && (
                                <optgroup label={`موافقون لرواية القراءة (${matchingQiraatReciters.length})`}>
                                  {matchingQiraatReciters.map(r => <option key={r.id} value={r.id}>{r.name}</option>)}
                                </optgroup>
                              )}
                              {mp3QuranReciters.length > 0 && (
                                <optgroup label={`جميع القراء والروايات — MP3Quran (${mp3QuranReciters.length})`}>
                                  {mp3QuranReciters.filter(r => !matchingQiraatReciters.some(m => m.id === r.id)).map(r => <option key={r.id} value={r.id}>{r.name}</option>)}
                                </optgroup>
                              )}
                            </select>
                          </div>

                          <div className="flex flex-col gap-1">
                            <label htmlFor="browse-tafsir-select" className="text-xs text-[#526860] dark:text-[#9fb1ab] font-bold">
                              التفسير ({Math.max(0, allTafsirs.length - 1)})
                            </label>
                            <select id="browse-tafsir-select" value={selectedTafsir} onChange={(e) => setSelectedTafsir(e.target.value)} className="bg-[#f8f6f0] dark:bg-[#0b1412] border border-emerald-900/15 dark:border-white/[0.12] rounded-xl px-3 py-2 text-xs sm:text-sm text-[#11221d] dark:text-[#f3efe6] font-bold outline-none focus:ring-2 focus:ring-[#2bd496]/40 cursor-pointer">
                              {allTafsirs.filter((t) => t.id === 'none' || t.id === 'ai.explanation').map(t => <option key={t.id} value={t.id}>{t.name}</option>)}
                              <optgroup label={`تفاسير عربية (${allTafsirs.filter((t) => t.id !== 'none' && t.id !== 'ai.explanation' && isArabicTafsir(t)).length})`}>
                                {allTafsirs.filter((t) => t.id !== 'none' && t.id !== 'ai.explanation' && isArabicTafsir(t)).map(t => <option key={t.id} value={t.id}>{t.name}</option>)}
                              </optgroup>
                              {allTafsirs.some((t) => !isArabicTafsir(t)) && (
                                <optgroup label={`تفاسير بلغات أخرى (${allTafsirs.filter((t) => !isArabicTafsir(t)).length})`}>
                                  {allTafsirs.filter((t) => !isArabicTafsir(t)).map(t => <option key={t.id} value={t.id}>{t.name}</option>)}
                                </optgroup>
                              )}
                            </select>
                          </div>

                          <div className="flex flex-col gap-1">
                            <label htmlFor="browse-translation-select" className="text-xs text-[#526860] dark:text-[#9fb1ab] font-bold">
                              الترجمة ({Math.max(0, allTranslations.length - 1)})
                            </label>
                            <select id="browse-translation-select" value={selectedTranslation} onChange={(e) => setSelectedTranslation(e.target.value)} className="bg-[#f8f6f0] dark:bg-[#0b1412] border border-emerald-900/15 dark:border-white/[0.12] rounded-xl px-3 py-2 text-xs sm:text-sm text-[#11221d] dark:text-[#f3efe6] font-bold outline-none focus:ring-2 focus:ring-[#2bd496]/40 cursor-pointer">
                              {allTranslations.map(t => <option key={t.id} value={t.id}>{t.name}</option>)}
                            </select>
                          </div>

                          <div className="flex flex-col gap-1">
                            <label htmlFor="browse-qiraat-select" className="text-xs text-[#526860] dark:text-[#9fb1ab] font-bold">القراءة</label>
                            <select id="browse-qiraat-select" value={selectedQiraat} onChange={(e) => { setSelectedQiraat(e.target.value); setUserOverrodeFont(false); }} className="bg-[#f8f6f0] dark:bg-[#0b1412] border border-emerald-900/15 dark:border-white/[0.12] rounded-xl px-3 py-2 text-xs sm:text-sm text-[#11221d] dark:text-[#f3efe6] font-bold outline-none focus:ring-2 focus:ring-[#2bd496]/40 cursor-pointer">
                              {QIRAAT.map(q => (
                                <option key={q.id} value={q.id}>
                                  {q.name}{q.hasDedicatedText ? '' : ' (حواشي القراءات)'}
                                </option>
                              ))}
                            </select>
                          </div>

                          <div className="flex flex-col gap-1">
                            <label htmlFor="hifz-repeat-select" className="text-xs text-[#526860] dark:text-[#9fb1ab] font-bold flex items-center gap-1">
                              <Repeat size={12} /> تكرار الآية (للحفظ)
                            </label>
                            <select
                              id="hifz-repeat-select"
                              value={ayahRepeatTarget}
                              onChange={(e) => {
                                ayahRepeatProgressRef.current = 1;
                                setAyahRepeatTarget(Number(e.target.value));
                              }}
                              className="bg-[#f8f6f0] dark:bg-[#0b1412] border border-emerald-900/15 dark:border-white/[0.12] rounded-xl px-3 py-2 text-xs sm:text-sm text-[#11221d] dark:text-[#e6c687] font-bold outline-none focus:ring-2 focus:ring-[#2bd496]/40 cursor-pointer"
                            >
                              <option value={1}>مرة واحدة (عادي)</option>
                              <option value={3}>3 مرات للآية</option>
                              <option value={5}>5 مرات للآية</option>
                              <option value={7}>7 مرات للآية</option>
                              <option value={0}>تكرار مستمر (∞)</option>
                            </select>
                          </div>

                          <div className="flex flex-col gap-1 justify-end">
                            <span className="text-xs text-[#526860] dark:text-[#9fb1ab] font-bold">اختبار الحفظ والتسميع الصوتي</span>
                            <div className="flex items-center gap-2">
                              <button
                                type="button"
                                onClick={() => {
                                  const next = !hifzBlurMode;
                                  setHifzBlurMode(next);
                                  if (!next) {
                                    stopHifzVoiceMic();
                                  }
                                  resetHifzProgress();
                                }}
                                className={`min-h-[38px] flex-1 inline-flex items-center justify-center gap-1.5 px-3 py-2 rounded-xl border text-xs sm:text-sm font-bold transition-colors cursor-pointer ${
                                  hifzBlurMode
                                    ? 'bg-[#0d8a60] dark:bg-[#2bd496] text-white dark:text-[#052016] border-transparent'
                                    : 'bg-[#f8f6f0] dark:bg-[#0b1412] border-emerald-900/15 dark:border-white/[0.12] text-[#11221d] dark:text-[#f3efe6]'
                                }`}
                              >
                                {hifzBlurMode ? <EyeOff size={15} /> : <Eye size={15} />}
                                <span>{hifzBlurMode ? 'التسميع مفعّل' : 'إخفاء للتسميع'}</span>
                              </button>
                              <button
                                type="button"
                                onClick={toggleHifzVoiceMic}
                                title={isHifzMicActive ? 'إيقاف المايك' : 'فتح المايك للتسميع كلمة بكلمة'}
                                className={`min-h-[38px] inline-flex items-center justify-center gap-1.5 px-3 py-2 rounded-xl border text-xs sm:text-sm font-bold transition-all cursor-pointer shrink-0 ${
                                  isHifzMicActive
                                    ? 'bg-rose-600 text-white border-transparent'
                                    : 'bg-[#c9a45c]/18 dark:bg-[#e6c687]/18 border-[#b68a38]/35 dark:border-[#e6c687]/35 text-[#8a6523] dark:text-[#e6c687]'
                                }`}
                              >
                                {isHifzMicActive ? <MicOff size={15} /> : <Mic size={15} />}
                                <span>{isHifzMicActive ? 'إيقاف المايك' : 'تسميع بالمايك'}</span>
                              </button>
                            </div>
                          </div>
                        </div>
                      )}
                    </div>

                    {/* Non-blocking inline Qiraat informational notice (never covers verses!) */}
                    {qiraatNotice && (
                      <div
                        dir="rtl"
                        className="flex items-start justify-between gap-3 rounded-2xl border border-[#b68a38]/35 dark:border-[#e6c687]/30 bg-[#fbf6e9] dark:bg-[#1a1811] px-4 py-3 text-xs sm:text-sm font-bold text-[#7c5a1e] dark:text-[#e6c687] shadow-sm"
                      >
                        <div className="flex items-start gap-2">
                          <Info size={18} className="shrink-0 mt-0.5" />
                          <span>{qiraatNotice}</span>
                        </div>
                        <button
                          type="button"
                          onClick={() => setQiraatNotice('')}
                          aria-label="إخفاء الملاحظة"
                          className="p-0.5 rounded-lg hover:bg-[#b68a38]/15 shrink-0 cursor-pointer"
                        >
                          <X size={16} />
                        </button>
                      </div>
                    )}

                    {/* Ten Qiraat live marginal notes (فرش وأصول الشاطبية والدرة) for non-Hafs narrations */}
                    {selectedQiraat !== 'hafs' && (
                      <Suspense fallback={null}>
                        <QiraatNotesPanel
                          pageNumber={mushafPageNumber}
                          qiraatName={QIRAAT.find((q) => q.id === selectedQiraat)?.name || selectedQiraat}
                        />
                      </Suspense>
                    )}

                    {/* Verse Display */}
                    <div className={`bg-[#fbfaf6] dark:bg-[#0d1715] p-4 sm:p-8 md:p-14 rounded-t-3xl sm:rounded-t-[6rem] rounded-b-2xl shadow-2xl border-4 sm:border-8 border-emerald-900/10 dark:border-[#e6c687]/18 relative overflow-hidden quran-bg islamic-border mihrab-arch ${isExpanded ? 'expanded-view' : ''}`}>
                      {/* Mihrab Arch Decoration */}
                      <div className="hidden sm:block absolute top-0 left-1/2 -translate-x-1/2 w-full max-w-5xl h-64 opacity-[0.06] pointer-events-none">
                        <svg viewBox="0 0 400 200" className="w-full h-full fill-[#0d8a60] dark:fill-[#e6c687]">
                          <path d="M0,200 L0,100 C0,44.77 89.54,0 200,0 C310.46,0 400,44.77 400,100 L400,200 Z" />
                          <path d="M20,200 L20,110 C20,60.29 100.59,20 200,20 C299.41,20 380,60.29 380,110 L380,200 Z" opacity="0.5" />
                          <path d="M40,200 L40,120 C40,75.82 111.64,40 200,40 C288.36,40 360,75.82 360,120 L360,200 Z" opacity="0.3" />
                        </svg>
                      </div>

                      {/* Expand/Smart Buttons for Browse Mode */}
                      <div className="relative z-20 max-w-5xl mx-auto px-1 sm:px-6 flex justify-end gap-2 mb-3">
                        <SmartActionButton onClick={() => setShowAIHub(true)} size={18} />
                        <button 
                          type="button"
                          onClick={() => setIsExpanded(!isExpanded)} 
                          className="min-h-[38px] min-w-[38px] bg-emerald-900/[0.06] dark:bg-white/[0.07] text-[#11221d] dark:text-[#e6c687] p-2 inline-flex items-center justify-center rounded-xl backdrop-blur-sm border border-emerald-900/12 dark:border-white/[0.08] shadow-xs hover:scale-105 transition-all cursor-pointer"
                          title={isExpanded ? "تصغير" : "ملء الشاشة"}
                          aria-label={isExpanded ? "تصغير" : "ملء الشاشة"}
                        >
                          {isExpanded ? <Minimize size={18} /> : <Maximize size={18} />}
                        </button>
                      </div>

                      {/* Side Pillars - desktop subtle frame */}
                      <div className="hidden sm:block absolute left-0 top-0 bottom-0 w-10 bg-gradient-to-r from-[#0d8a60]/10 via-[#0d8a60]/[0.03] dark:from-[#e6c687]/10 dark:via-[#e6c687]/[0.03] to-transparent pointer-events-none border-r border-emerald-900/10 dark:border-white/[0.06]"></div>
                      <div className="hidden sm:block absolute right-0 top-0 bottom-0 w-10 bg-gradient-to-l from-[#0d8a60]/10 via-[#0d8a60]/[0.03] dark:from-[#e6c687]/10 dark:via-[#e6c687]/[0.03] to-transparent pointer-events-none border-l border-emerald-900/10 dark:border-white/[0.06]"></div>

                      <div className="relative z-10 max-w-5xl mx-auto pt-1 pb-8 px-1 sm:px-6">
                        {mushafDisplayMode === 'pages' ? (
                          <Suspense fallback={null}>
                            <MushafPagesViewer
                              qiraatId={selectedQiraat}
                              qiraatName={QIRAAT.find((q) => q.id === selectedQiraat)?.name || selectedQiraat}
                              pageNumber={mushafPageNumber}
                              isTajweed={isTajweed}
                              onToggleTajweed={() => setIsTajweed((prev) => !prev)}
                              onOpenFullGuide={() => setShowTajweedInfo(true)}
                              onPageChange={(nextPage) => {
                                setMushafPageNumber(nextPage);
                                setKhatmahState((prev) =>
                                  recordReadingPosition(prev, {
                                    surahId: selectedSurah.id,
                                    surahName: selectedSurah.name,
                                    ayahId: 1,
                                    pageNumber: nextPage,
                                  })
                                );
                              }}
                            />
                          </Suspense>
                        ) : (
                        <>
                        {isTajweed && (
                          <Suspense fallback={null}>
                            <TajweedLegendBar onOpenFullGuide={() => setShowTajweedInfo(true)} />
                          </Suspense>
                        )}
                        {hifzBlurMode && (
                          <div dir="rtl" className="mb-4 rounded-2xl border border-[#0d8a60]/25 dark:border-[#2bd496]/25 bg-[#0d8a60]/8 dark:bg-[#2bd496]/10 p-3.5 text-xs font-bold text-[#0c7f57] dark:text-[#34f5a8] space-y-2.5">
                            <div className="flex flex-wrap items-center justify-between gap-2.5">
                              <div className="flex flex-wrap items-center gap-2">
                                <button
                                  type="button"
                                  onClick={toggleHifzVoiceMic}
                                  className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl font-bold transition-all cursor-pointer ${
                                    isHifzMicActive
                                      ? 'bg-rose-600 text-white shadow-sm'
                                      : 'bg-[#0d8a60] dark:bg-[#2bd496] text-white dark:text-[#052016] shadow-xs'
                                  }`}
                                >
                                  {isHifzMicActive ? <MicOff size={14} /> : <Mic size={14} />}
                                  <span>{isHifzMicActive ? 'إيقاف المايك' : 'فتح المايك للتسميع'}</span>
                                </button>
                                <span className="px-2.5 py-1 rounded-lg bg-white/70 dark:bg-[#0b1412]/70 border border-[#0d8a60]/15 dark:border-[#2bd496]/20 tabular-nums">
                                  {revealedWordKeys.size} / {hifzWordTokens.length} كلمة (
                                  {hifzWordTokens.length > 0
                                    ? Math.round((revealedWordKeys.size / hifzWordTokens.length) * 100)
                                    : 0}
                                  %)
                                </span>
                                {hifzHeardSnippet && (
                                  <span className="text-[11px] text-[#526860] dark:text-[#9fb1ab]">
                                    آخر ما سُمع: «{hifzHeardSnippet}»
                                  </span>
                                )}
                              </div>
                              <div className="flex flex-wrap items-center gap-2">
                                <button
                                  type="button"
                                  onClick={resetHifzProgress}
                                  className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg border border-current/20 hover:bg-white/30 dark:hover:bg-black/20 cursor-pointer"
                                  title="إعادة إخفاء جميع الكلمات"
                                >
                                  <RotateCcw size={13} />
                                  <span>إعادة الإخفاء</span>
                                </button>
                                <button
                                  type="button"
                                  onClick={revealAllHifzWords}
                                  className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg border border-current/20 hover:bg-white/30 dark:hover:bg-black/20 cursor-pointer"
                                >
                                  <Eye size={13} />
                                  <span>إظهار السورة</span>
                                </button>
                                <button
                                  type="button"
                                  onClick={() => {
                                    stopHifzVoiceMic();
                                    setHifzBlurMode(false);
                                  }}
                                  className="underline shrink-0 cursor-pointer px-1"
                                >
                                  إلغاء الإخفاء
                                </button>
                              </div>
                            </div>
                            <div className="text-[11px] text-[#526860] dark:text-[#9fb1ab]">
                              {hifzMicStatusText ||
                                'اضغط «فتح المايك للتسميع» وابدأ بالقراءة؛ كل كلمة تقرؤها صحيحة سيزول عنها الضباب تلقائياً حتى تكمل السورة، أو انقر أي كلمة لإظهارها.'}
                            </div>
                            {hifzWordTokens.length > 0 && (
                              <div className="h-1.5 rounded-full bg-white/50 dark:bg-black/30 overflow-hidden">
                                <div
                                  className="h-full rounded-full bg-[#0d8a60] dark:bg-[#2bd496] transition-all duration-300"
                                  style={{
                                    width: `${Math.min(100, Math.round((revealedWordKeys.size / hifzWordTokens.length) * 100))}%`,
                                  }}
                                />
                              </div>
                            )}
                          </div>
                        )}
                        {/* Prepend Basmala if it's the first page of a Surah (except At-Tawbah, and Al-Fatiha when Basmalah is verse 1) */}
                        {currentPage === 1 && Number(selectedSurah.id) !== 9 && (Number(selectedSurah.id) !== 1 || basmalahIsSeparateFromFatiha(selectedQiraat)) && (
                          <div className="text-center mb-12 py-8 border-b border-emerald-900/10 dark:border-white/[0.08]">
                            <motion.div 
                              initial={{ opacity: 0, y: 10 }}
                              animate={{ opacity: 1, y: 0 }}
                              className="text-4xl md:text-6xl font-quran text-[#8a6523] dark:text-[#e6c687] drop-shadow-sm"
                            >
                              بِسْمِ اللَّهِ الرَّحْمَٰنِ الرَّحِيمِ
                            </motion.div>
                          </div>
                        )}
                        <div 
                          className="font-quran text-[#11221d] dark:text-[#f3efe6]" 
                          style={{ 
                            fontSize: `${fontSize * 2.2}px`, 
                            lineHeight: selectedTranslation === 'none' ? '2.2' : '2.8',
                            textAlign: selectedTranslation === 'none' ? 'justify' : 'right',
                            textJustify: selectedTranslation === 'none' ? 'inter-word' : 'auto'
                          }} 
                          dir="rtl"
                        >
                          {selectedTranslation === 'none' ? (
                            <div className="leading-loose" style={{ textJustify: 'inter-word' }}>
                              {selectedSurah.verses.slice((currentPage - 1) * VERSES_PER_PAGE, currentPage * VERSES_PER_PAGE).map((ayah) => (
                                <span 
                                  key={ayah.id}
                                  id={`ayah-${ayah.id}`}
                                  onClick={(e) => { 
                                    if (e.detail === 3) {
                                      handleTripleClick(selectedSurah, ayah);
                                    } else {
                                      ayahRepeatProgressRef.current = 1;
                                      playbackModeRef.current = 'single'; 
                                      playRealRecitation(selectedSurah.id, ayah.id); 
                                      setAIContext(getEnrichedAIContext(selectedSurah, ayah));
                                      logAIEvent(`الاستماع للآية ${ayah.id} من سورة ${selectedSurah.name}`, '🔊');
                                    }
                                  }}
                                  onContextMenu={(e) => { 
                                    e.preventDefault(); 
                                    setAyahContextMenu({
                                      x: e.clientX,
                                      y: e.clientY,
                                      visible: true,
                                      surahId: selectedSurah.id,
                                      ayahId: ayah.id,
                                      text: ayah.text
                                    });
                                  }}
                                  onTouchStart={(e) => {
                                    const touch = e.touches[0];
                                    const timer = setTimeout(() => {
                                      setAyahContextMenu({
                                        x: touch.clientX,
                                        y: touch.clientY,
                                        visible: true,
                                        surahId: selectedSurah.id,
                                        ayahId: ayah.id,
                                        text: ayah.text
                                      });
                                    }, 600);
                                    (e.currentTarget as any)._longPressTimer = timer;
                                  }}
                                  onTouchEnd={(e) => {
                                    clearTimeout((e.currentTarget as any)._longPressTimer);
                                  }}
                                  onTouchMove={(e) => {
                                    clearTimeout((e.currentTarget as any)._longPressTimer);
                                  }}
                                  className={`cursor-pointer transition-all duration-300 ${activeAyah?.surah === selectedSurah.id && (activeAyah?.ayah === ayah.id || (activeAyah?.ayah === 0 && ayah.id === 1)) ? 'text-[#0c7f57] dark:text-[#34f5a8] bg-[#0d8a60]/12 dark:bg-[#2bd496]/15 rounded-lg' : 'hover:text-[#0d8a60] dark:hover:text-[#e6c687]'}`}
                                >
                                  {hifzBlurMode ? (
                                    <Suspense fallback={null}>
                                      <TajweedWordBlur
                                        text={ayah.text}
                                        surahId={selectedSurah.id}
                                        ayahId={ayah.id}
                                        isTajweed={isTajweed}
                                        isAyahRevealed={revealedAyahIds.includes(ayah.id)}
                                        revealedWordKeys={revealedWordKeys}
                                        onRevealWord={revealSingleHifzWord}
                                      />
                                    </Suspense>
                                  ) : (
                                    <TajweedText text={ayah.text} isTajweed={isTajweed} surahId={selectedSurah.id} ayahId={ayah.id} />
                                  )}
                                  <span className="inline-flex items-center justify-center mx-2 text-[0.4em] border border-[#b68a38]/50 dark:border-[#e6c687]/45 rounded-full text-[#8a6523] dark:text-[#e6c687] font-bold bg-[#f4f1e8] dark:bg-[#101a18]" style={{ width: '2em', height: '2em', transform: 'translateY(-0.2em)' }}>
                                    {ayah.id}
                                  </span>
                                </span>
                              ))}
                            </div>
                          ) : (
                            <div className="flex flex-col gap-6">
                              {selectedSurah.verses.slice((currentPage - 1) * VERSES_PER_PAGE, currentPage * VERSES_PER_PAGE).map((ayah) => (
                                <span 
                                  key={ayah.id}
                                  id={`ayah-${ayah.id}`}
                                  onClick={(e) => { 
                                    if (hifzBlurMode && !revealedAyahIds.includes(ayah.id)) {
                                      setRevealedAyahIds((prev) => [...prev, ayah.id]);
                                      return;
                                    }
                                    if (e.detail === 3) {
                                      handleTripleClick(selectedSurah, ayah);
                                    } else {
                                      ayahRepeatProgressRef.current = 1;
                                      playbackModeRef.current = 'single'; 
                                      playRealRecitation(selectedSurah.id, ayah.id); 
                                      setAIContext(getEnrichedAIContext(selectedSurah, ayah));
                                      logAIEvent(`الاستماع للآية ${ayah.id} من سورة ${selectedSurah.name}`, '🔊');
                                    }
                                  }}
                                  onContextMenu={(e) => { 
                                    e.preventDefault(); 
                                    setAyahContextMenu({
                                      x: e.clientX,
                                      y: e.clientY,
                                      visible: true,
                                      surahId: selectedSurah.id,
                                      ayahId: ayah.id,
                                      text: ayah.text
                                    });
                                  }}
                                  onTouchStart={(e) => {
                                    const touch = e.touches[0];
                                    const timer = setTimeout(() => {
                                      setAyahContextMenu({
                                        x: touch.clientX,
                                        y: touch.clientY,
                                        visible: true,
                                        surahId: selectedSurah.id,
                                        ayahId: ayah.id,
                                        text: ayah.text
                                      });
                                    }, 600);
                                    (e.currentTarget as any)._longPressTimer = timer;
                                  }}
                                  onTouchEnd={(e) => {
                                    clearTimeout((e.currentTarget as any)._longPressTimer);
                                  }}
                                  onTouchMove={(e) => {
                                    clearTimeout((e.currentTarget as any)._longPressTimer);
                                  }}
                                  className={`group cursor-pointer px-4 py-4 rounded-3xl transition-all duration-500 hover:bg-emerald-900/[0.04] dark:hover:bg-white/[0.04] block m-1.5 ${activeAyah?.surah === selectedSurah.id && (activeAyah?.ayah === ayah.id || (activeAyah?.ayah === 0 && ayah.id === 1)) ? 'bg-[#ecf8f3] dark:bg-[#142822] shadow-2xl ring-4 ring-[#0d8a60]/25 dark:ring-[#2bd496]/25 scale-[1.01] z-20 relative' : 'relative'}`}
                                >
                                  <div className="flex flex-col gap-4">
                                    <div className="text-right leading-[2.8] relative overflow-hidden rounded-3xl">
                                      {/* Active Ayah Glow in Mihrab */}
                                      {activeAyah?.surah === selectedSurah.id && activeAyah?.ayah === ayah.id && (
                                        <motion.div 
                                          layoutId="mihrab-active-glow"
                                          className="absolute inset-0 bg-[#2bd496]/10 blur-xl rounded-full -z-10"
                                          animate={{ opacity: [0.2, 0.4, 0.2] }}
                                          transition={{ duration: 2, repeat: Infinity }}
                                        />
                                      )}
                                      {hifzBlurMode ? (
                                        <Suspense fallback={null}>
                                          <TajweedWordBlur
                                            text={ayah.text}
                                            surahId={selectedSurah.id}
                                            ayahId={ayah.id}
                                            isTajweed={isTajweed}
                                            isAyahRevealed={revealedAyahIds.includes(ayah.id)}
                                            revealedWordKeys={revealedWordKeys}
                                            onRevealWord={revealSingleHifzWord}
                                          />
                                        </Suspense>
                                      ) : (
                                        <TajweedText text={ayah.text} isTajweed={isTajweed} surahId={selectedSurah.id} ayahId={ayah.id} />
                                      )}
                                      <span className="inline-flex items-center justify-center w-14 h-14 mx-4 text-2xl border-2 border-[#b68a38]/55 dark:border-[#e6c687]/45 rounded-full text-[#8a6523] dark:text-[#e6c687] font-bold bg-[#f4f1e8] dark:bg-[#101a18] shadow-inner">
                                        {ayah.id}
                                      </span>
                                    </div>
                                    
                                    {/* Action Bar */}
                                    <div className="flex flex-wrap justify-end gap-1.5 md:absolute md:top-3 md:left-3 opacity-100 md:opacity-0 md:group-hover:opacity-100 transition-opacity duration-300 z-10">
                                      <button 
                                        type="button"
                                        onClick={(e) => {
                                          e.stopPropagation();
                                          analyzeQiraat(selectedSurah.id, ayah.id, ayah.text);
                                        }}
                                        className="p-2 rounded-full bg-emerald-900/[0.06] dark:bg-white/[0.07] text-[#8a6523] dark:text-[#e6c687] hover:scale-105 transition-transform shadow-xs"
                                        title="تحليل القراءات"
                                        aria-label="تحليل القراءات"
                                      >
                                        <BookOpen size={15} />
                                      </button>
                                      <button 
                                        type="button"
                                        onClick={(e) => {
                                          e.stopPropagation();
                                          handleTafsirSelect(selectedTafsir, selectedSurah.id, ayah.id);
                                        }}
                                        className="p-2 rounded-full bg-emerald-900/[0.06] dark:bg-white/[0.07] text-[#8a6523] dark:text-[#e6c687] hover:scale-105 transition-transform shadow-xs"
                                        title="تفسير"
                                        aria-label="تفسير"
                                      >
                                        <Info size={15} />
                                      </button>
                                      <Suspense fallback={null}>
                                        <ReadAloud 
                                          text={ayah.text} 
                                          buttonClassName="p-2 rounded-full bg-emerald-900/[0.06] dark:bg-white/[0.07] text-[#0c7f57] dark:text-[#34f5a8] hover:scale-105 transition-transform shadow-xs"
                                        />
                                      </Suspense>
                                      <button 
                                        type="button"
                                        onClick={(e) => {
                                          e.stopPropagation();
                                          safeCopyToClipboard(ayah.text);
                                        }}
                                        className="p-2 rounded-full bg-emerald-900/[0.06] dark:bg-white/[0.07] text-[#8a6523] dark:text-[#e6c687] hover:scale-105 transition-transform shadow-xs"
                                        title="نسخ الآية"
                                        aria-label="نسخ الآية"
                                      >
                                        <Copy size={15} />
                                      </button>
                                      {canNativeShare() && (
                                        <button 
                                          type="button"
                                          onClick={(e) => {
                                            e.stopPropagation();
                                            safeShare({
                                              title: `${getSurahDisplayName(selectedSurah.name)} - آية ${ayah.id}`,
                                              text: `${ayah.text}\n[${getSurahDisplayName(selectedSurah.name)} - آية ${ayah.id}]`,
                                            });
                                          }}
                                          className="p-2 rounded-full bg-emerald-900/[0.06] dark:bg-white/[0.07] text-[#8a6523] dark:text-[#e6c687] hover:scale-105 transition-transform shadow-xs"
                                          title="مشاركة الآية"
                                          aria-label="مشاركة الآية"
                                        >
                                          <Share2 size={15} />
                                        </button>
                                      )}
                                      <button 
                                        type="button"
                                        onClick={(e) => {
                                          e.stopPropagation();
                                          const isBookmarked = bookmarks.some(b => b.surah === selectedSurah.id && b.ayah === ayah.id);
                                          if (isBookmarked) {
                                            setBookmarks(prev => prev.filter(b => !(b.surah === selectedSurah.id && b.ayah === ayah.id)));
                                          } else {
                                            setBookmarks(prev => [...prev, { surah: selectedSurah.id, ayah: ayah.id, text: ayah.text, surahName: selectedSurah.name }]);
                                          }
                                        }}
                                        className={`p-2 rounded-full transition-transform shadow-xs hover:scale-105 relative ${bookmarks.some(b => b.surah === selectedSurah.id && b.ayah === ayah.id) ? 'bg-[#c9a45c] dark:bg-[#e6c687] text-white dark:text-[#111c19]' : 'bg-emerald-900/[0.06] dark:bg-white/[0.07] text-[#8a6523] dark:text-[#e6c687]'}`}
                                        title="حفظ الآية"
                                        aria-label="حفظ الآية"
                                      >
                                        <Star size={15} fill={bookmarks.some(b => b.surah === selectedSurah.id && b.ayah === ayah.id) ? 'currentColor' : 'none'} />
                                      </button>
                                      <button 
                                        type="button"
                                        onClick={(e) => {
                                          e.stopPropagation();
                                          setAIContext(getEnrichedAIContext(selectedSurah, ayah));
                                          logAIEvent(`طلب مساعدة ذكية للآية ${ayah.id} من سورة ${selectedSurah.name}`, '✨');
                                          setShowAIHub(true);
                                        }}
                                        className="p-2 rounded-full bg-[#0d8a60]/12 dark:bg-[#2bd496]/14 text-[#0c7f57] dark:text-[#34f5a8] hover:scale-105 transition-transform shadow-xs"
                                        title="اسأل نور - مساعدك الإسلامي"
                                        aria-label="اسأل نور - مساعدك الإسلامي"
                                      >
                                        <Sparkles size={15} />
                                      </button>
                                    </div>

                                    {selectedTranslation !== 'none' && translationsData[ayah.id] && (
                                      <div className={`text-left ${fontFamily} text-base sm:text-lg text-[#304740] dark:text-[#b7c7c2] leading-relaxed border border-emerald-900/12 dark:border-white/[0.08] px-4 py-3 bg-[#f4f1e8]/90 dark:bg-[#0b1412]/90 rounded-2xl relative group/trans flex flex-col gap-2`} dir="ltr">
                                        <span>{translationsData[ayah.id]}</span>
                                        <div className="flex justify-end gap-1.5 opacity-100 md:opacity-0 md:group-hover/trans:opacity-100 transition-opacity">
                                          <button 
                                            type="button"
                                            onClick={(e) => {
                                              e.stopPropagation();
                                              safeCopyToClipboard(translationsData[ayah.id]);
                                            }}
                                            className="p-2 rounded-lg bg-white dark:bg-[#101a18] shadow-xs text-[#8a6523] dark:text-[#e6c687] border border-emerald-900/10 dark:border-white/[0.08]"
                                            title="نسخ الترجمة"
                                            aria-label="نسخ الترجمة"
                                          >
                                            <Copy size={14} />
                                          </button>
                                          <button 
                                            type="button"
                                            onClick={(e) => {
                                              e.stopPropagation();
                                              isSpeaking ? stopSpeaking() : speakText(translationsData[ayah.id]);
                                            }}
                                            className="p-2 rounded-lg bg-white dark:bg-[#101a18] shadow-xs border border-emerald-900/10 dark:border-white/[0.08]"
                                            title="قراءة الترجمة"
                                            aria-label="قراءة الترجمة"
                                          >
                                            {isSpeaking ? <Square size={14} className="text-rose-500" /> : <Volume2 size={14} className="text-[#8a6523] dark:text-[#e6c687]" />}
                                          </button>
                                          <button 
                                            type="button"
                                            onClick={(e) => {
                                              e.stopPropagation();
                                              setAIContext(getEnrichedAIContext(selectedSurah, ayah));
                                              logAIEvent(`طلب مساعدة ذكية للآية ${ayah.id} من ${getSurahDisplayName(selectedSurah.name)}`, '✨');
                                              setShowAIHub(true);
                                            }}
                                            className="p-2 rounded-lg bg-[#0d8a60]/12 dark:bg-[#2bd496]/14 shadow-xs text-[#0c7f57] dark:text-[#34f5a8]"
                                            title="اسأل نور - مساعدك الإسلامي"
                                            aria-label="اسأل نور - مساعدك الإسلامي"
                                          >
                                            <Sparkles size={14} />
                                          </button>
                                        </div>
                                      </div>
                                    )}
                                  </div>
                                </span>
                              ))}
                            </div>
                          )}
                        </div>

                        {/* Pagination Controls */}
                        {selectedSurah.verses.length > VERSES_PER_PAGE && (
                          <div className="flex justify-center items-center gap-3 sm:gap-5 mt-10 mb-6" dir="rtl">
                            <button
                              type="button"
                              onClick={() => {
                                setCurrentPage(p => Math.min(Math.ceil(selectedSurah.verses.length / VERSES_PER_PAGE), p + 1));
                                document.getElementById('surah-header')?.scrollIntoView({ behavior: 'smooth' });
                              }}
                              disabled={currentPage === Math.ceil(selectedSurah.verses.length / VERSES_PER_PAGE)}
                              className="min-h-[40px] flex items-center gap-2 px-4 sm:px-5 py-2 rounded-xl bg-[#0d8a60]/12 dark:bg-[#2bd496]/14 text-[#0c7f57] dark:text-[#34f5a8] border border-[#0d8a60]/20 dark:border-[#2bd496]/25 disabled:opacity-45 hover:bg-[#0d8a60]/20 dark:hover:bg-[#2bd496]/22 transition-colors font-bold text-sm shadow-xs cursor-pointer disabled:cursor-not-allowed"
                            >
                              <span>الصفحة التالية</span>
                              <ChevronLeft size={18} />
                            </button>
                            
                            <span className="min-h-[40px] inline-flex items-center text-sm text-[#11221d] dark:text-[#e6c687] font-bold bg-[#f4f1e8] dark:bg-[#0b1412] px-4 py-2 rounded-xl border border-emerald-900/12 dark:border-white/[0.08] tabular-nums">
                              {currentPage} / {Math.ceil(selectedSurah.verses.length / VERSES_PER_PAGE)}
                            </span>

                            <button
                              type="button"
                              onClick={() => {
                                setCurrentPage(p => Math.max(1, p - 1));
                                document.getElementById('surah-header')?.scrollIntoView({ behavior: 'smooth' });
                              }}
                              disabled={currentPage === 1}
                              className="min-h-[40px] flex items-center gap-2 px-4 sm:px-5 py-2 rounded-xl bg-[#0d8a60]/12 dark:bg-[#2bd496]/14 text-[#0c7f57] dark:text-[#34f5a8] border border-[#0d8a60]/20 dark:border-[#2bd496]/25 disabled:opacity-45 hover:bg-[#0d8a60]/20 dark:hover:bg-[#2bd496]/22 transition-colors font-bold text-sm shadow-xs cursor-pointer disabled:cursor-not-allowed"
                            >
                              <ChevronRight size={18} />
                              <span>الصفحة السابقة</span>
                            </button>
                          </div>
                        )}
                        {/* Surah Completion & Next/Prev Surah Footer Navigation */}
                        <div className="mt-10 pt-6 border-t border-emerald-900/12 dark:border-white/[0.08] flex flex-col sm:flex-row items-center justify-between gap-3" dir="rtl">
                          <div className="flex items-center gap-2 w-full sm:w-auto justify-between sm:justify-start">
                            {selectedSurah.id > 1 && quranData && (
                              <button
                                type="button"
                                onClick={() => {
                                  const prevSurah = quranData.find((s) => s.id === selectedSurah.id - 1);
                                  if (prevSurah) {
                                    handleSurahSelect(prevSurah);
                                    document.getElementById('surah-header')?.scrollIntoView({ behavior: 'smooth' });
                                  }
                                }}
                                className="min-h-[40px] inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-[#f4f1e8] dark:bg-[#0b1412] border border-emerald-900/12 dark:border-white/[0.1] text-xs sm:text-sm font-bold text-[#11221d] dark:text-[#f3efe6] hover:border-[#0d8a60] transition-colors cursor-pointer"
                              >
                                <ChevronRight size={17} />
                                <span>السورة السابقة</span>
                              </button>
                            )}
                            {selectedSurah.id < 114 && quranData && (
                              <button
                                type="button"
                                onClick={() => {
                                  const nextSurah = quranData.find((s) => s.id === selectedSurah.id + 1);
                                  if (nextSurah) {
                                    handleSurahSelect(nextSurah);
                                    document.getElementById('surah-header')?.scrollIntoView({ behavior: 'smooth' });
                                  }
                                }}
                                className="min-h-[40px] inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-[#f4f1e8] dark:bg-[#0b1412] border border-emerald-900/12 dark:border-white/[0.1] text-xs sm:text-sm font-bold text-[#11221d] dark:text-[#f3efe6] hover:border-[#0d8a60] transition-colors cursor-pointer"
                              >
                                <span>السورة التالية</span>
                                <ChevronLeft size={17} />
                              </button>
                            )}
                          </div>

                          <button
                            type="button"
                            onClick={() => setKhatmahState((prev) => toggleSurahCompletion(prev, selectedSurah.id))}
                            className={`min-h-[40px] inline-flex items-center justify-center gap-2 px-5 py-2 rounded-xl font-extrabold text-xs sm:text-sm transition-all cursor-pointer w-full sm:w-auto ${
                              khatmahState.completedSurahs.includes(selectedSurah.id)
                                ? 'bg-[#0d8a60] dark:bg-[#2bd496] text-white dark:text-[#052016] shadow-md'
                                : 'bg-[#c9a45c]/15 dark:bg-[#e6c687]/15 text-[#8a6523] dark:text-[#e6c687] border border-[#b68a38]/30 dark:border-[#e6c687]/30 hover:bg-[#c9a45c]/25'
                            }`}
                          >
                            <CheckCircle2 size={17} />
                            <span>
                              {khatmahState.completedSurahs.includes(selectedSurah.id)
                                ? 'تمت قراءة السورة ✓'
                                : 'تحديد السورة كمقروءة'}
                            </span>
                          </button>
                        </div>
                        </>
                        )}
                      </div>
                    </div>

                    {/* Tafsir Panel removed as it now opens in AI Hub */}
                  </div>
                )}
              </motion.div>
            ) : viewMode === 'duas' ? (
              <motion.div key="duas" initial={{ opacity: 0, scale: 0.95 }} animate={{ opacity: 1, scale: 1 }} exit={{ opacity: 0, scale: 0.95 }}>
                <div className={`transition-all duration-500 ${isExpanded ? 'expanded-view p-4 sm:p-8 md:p-12' : ''}`}>
                  <div className="flex justify-end gap-2 mb-3">
                    <SmartActionButton onClick={() => setShowAIHub(true)} size={18} />
                    <button 
                      type="button"
                      onClick={() => setIsExpanded(!isExpanded)} 
                      className="bg-[#fbfaf6] dark:bg-[#101a18] text-[#11221d] dark:text-[#e6c687] p-2.5 rounded-xl border border-emerald-900/12 dark:border-white/[0.08] shadow-xs hover:scale-105 transition-all"
                      title={isExpanded ? "تصغير" : "ملء الشاشة"}
                      aria-label={isExpanded ? "تصغير" : "ملء الشاشة"}
                    >
                      {isExpanded ? <Minimize size={20} /> : <Maximize size={20} />}
                    </button>
                  </div>
                  <ErrorBoundary variant="section" resetKey="duas" sectionLabel="قسم الأدعية">
                    <Suspense fallback={<SectionFallback label="جاري فتح الأدعية..." />}>
                      <DuaSection speakText={speakText} stopSpeaking={stopSpeaking} isSpeaking={isSpeaking} />
                    </Suspense>
                  </ErrorBoundary>
                </div>
              </motion.div>
            ) : viewMode === 'qibla' ? (
              <motion.div key="qibla" initial={{ opacity: 0, y: 20 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, y: -20 }}>
                <ErrorBoundary variant="section" resetKey="qibla" sectionLabel="اتجاه القبلة">
                  <Suspense fallback={<SectionFallback label="جاري تجهيز بوصلة القبلة..." />}>
                    <QiblaSection />
                  </Suspense>
                </ErrorBoundary>
              </motion.div>
            ) : viewMode === 'tasbih' ? (
              <motion.div key="tasbih" initial={{ opacity: 0, scale: 0.95 }} animate={{ opacity: 1, scale: 1 }} exit={{ opacity: 0, scale: 0.95 }}>
                <ErrorBoundary variant="section" resetKey="tasbih" sectionLabel="السبحة">
                  <Suspense fallback={<SectionFallback label="جاري فتح السبحة..." />}>
                    <TasbihSection />
                  </Suspense>
                </ErrorBoundary>
              </motion.div>
            ) : viewMode === 'bookmarks' ? (
              <motion.div key="bookmarks" initial={{ opacity: 0, y: 20 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, y: -20 }}>
                <div className={`space-y-6 mx-auto transition-all duration-500 ${isExpanded ? 'expanded-view p-4 sm:p-8 md:p-12' : 'max-w-4xl'}`}>
                  <div className="text-center space-y-3">
                    <div className="flex justify-end gap-2">
                      <SmartActionButton onClick={() => setShowAIHub(true)} size={18} />
                      <button 
                        type="button"
                        onClick={() => setIsExpanded(!isExpanded)} 
                        className="bg-[#fbfaf6] dark:bg-[#101a18] text-[#11221d] dark:text-[#e6c687] p-2.5 rounded-xl border border-emerald-900/12 dark:border-white/[0.08] shadow-xs hover:scale-105 transition-all"
                        title={isExpanded ? "تصغير" : "ملء الشاشة"}
                        aria-label={isExpanded ? "تصغير" : "ملء الشاشة"}
                      >
                        {isExpanded ? <Minimize size={20} /> : <Maximize size={20} />}
                      </button>
                    </div>
                    <h2 className="text-2xl sm:text-4xl font-black text-[#11221d] dark:text-[#e6c687]">المحفوظات</h2>
                    <p className="text-sm sm:text-base text-[#526860] dark:text-[#9fb1ab]">الآيات التي قمت بحفظها للرجوع إليها لاحقاً</p>
                    {bookmarks.length > 0 && (
                      <div className="flex flex-wrap justify-center gap-3 mt-3">
                        {canNativeShare() && (
                          <button
                            type="button"
                            onClick={() => {
                              const text = bookmarks.map(b => `${b.text}\n[${getSurahDisplayName(b.surahName)} - آية ${b.ayah}]`).join('\n\n');
                              safeShare({
                                title: 'آياتي المحفوظة',
                                text: text,
                              });
                            }}
                            className="px-4 py-2 rounded-full text-sm font-bold bg-[#0d8a60]/12 dark:bg-[#2bd496]/14 text-[#0c7f57] dark:text-[#34f5a8] border border-[#0d8a60]/20 dark:border-[#2bd496]/25 hover:bg-[#0d8a60]/20 transition-colors inline-flex items-center gap-2"
                          >
                            <Share2 size={16} />
                            <span>مشاركة الكل</span>
                          </button>
                        )}
                        <button
                          type="button"
                          onClick={() => setBookmarks([])}
                          className="px-4 py-2 rounded-full text-sm font-bold bg-rose-500/12 dark:bg-rose-500/15 text-rose-700 dark:text-rose-300 border border-rose-500/20 hover:bg-rose-500/20 transition-colors inline-flex items-center gap-2"
                        >
                          <X size={16} />
                          <span>مسح الكل</span>
                        </button>
                      </div>
                    )}
                  </div>
                  
                  {bookmarks.length === 0 ? (
                    <div className="bg-[#fbfaf6] dark:bg-[#0d1715] p-8 sm:p-12 rounded-3xl shadow-xl border border-emerald-900/12 dark:border-white/[0.08] text-center">
                      <Star size={48} className="mx-auto text-[#c9a45c] dark:text-[#e6c687] mb-4" />
                      <h3 className="text-xl font-bold text-[#11221d] dark:text-[#f3efe6] mb-1.5">لا توجد آيات محفوظة</h3>
                      <p className="text-sm text-[#526860] dark:text-[#9fb1ab]">قم بحفظ الآيات من خلال الضغط على أيقونة الحفظ في أي آية.</p>
                    </div>
                  ) : (
                    <div className="grid gap-4 sm:gap-5">
                      {bookmarks.map((bookmark, index) => (
                        <motion.div 
                          key={`${bookmark.surah}-${bookmark.ayah}-${index}`}
                          initial={{ opacity: 0, y: 20 }}
                          animate={{ opacity: 1, y: 0 }}
                          transition={{ delay: index * 0.05 }}
                          className="bg-[#fbfaf6] dark:bg-[#0d1715] p-4 sm:p-6 rounded-2xl sm:rounded-3xl shadow-md border border-emerald-900/12 dark:border-white/[0.08] group relative overflow-hidden"
                        >
                          <div className="absolute top-0 right-0 w-32 h-32 bg-[#c9a45c]/12 dark:bg-[#e6c687]/10 rounded-bl-[100px] -z-10 transition-transform group-hover:scale-110" />
                          
                          <div className="flex justify-between items-start mb-6">
                            <div className="bg-[#c9a45c]/16 dark:bg-[#e6c687]/14 px-4 py-2 rounded-xl text-[#8a6523] dark:text-[#e6c687] border border-[#b68a38]/25 dark:border-[#e6c687]/25 font-bold text-sm flex items-center gap-2">
                              <BookOpen size={16} />
                              {getSurahDisplayName(bookmark.surahName)} - آية {bookmark.ayah}
                            </div>
                            <button 
                              type="button"
                              onClick={() => setBookmarks(prev => prev.filter(b => !(b.surah === bookmark.surah && b.ayah === bookmark.ayah)))}
                              className="p-2 text-rose-500 hover:bg-rose-500/10 rounded-full transition-colors"
                              title="إزالة من المحفوظات"
                              aria-label="إزالة من المحفوظات"
                            >
                              <X size={20} />
                            </button>
                          </div>
                          
                          <div className="text-right leading-[2.8] mb-6 text-[#11221d] dark:text-[#f3efe6]">
                            <TajweedText text={bookmark.text} isTajweed={isTajweed} surahId={bookmark.surah} ayahId={bookmark.ayah} />
                          </div>
                          
                          <div className="flex gap-2 justify-end border-t border-emerald-900/10 dark:border-white/[0.08] pt-4">
                            <Suspense fallback={null}>
                              <ReadAloud 
                                text={bookmark.text} 
                                buttonClassName="p-2 rounded-full bg-emerald-900/[0.06] dark:bg-white/[0.07] text-[#0c7f57] dark:text-[#34f5a8] hover:scale-105 transition-transform"
                              />
                            </Suspense>
                            <button
                              type="button"
                              onClick={() => {
                                const surahObj = quranData?.find(s => s.id === bookmark.surah);
                                if (surahObj) {
                                  setSelectedSurah(surahObj);
                                  setCurrentPage(Math.ceil(bookmark.ayah / VERSES_PER_PAGE));
                                  setViewMode('browse');
                                  setTimeout(() => {
                                    const element = document.getElementById(`ayah-${bookmark.ayah}`);
                                    if (element) {
                                      element.scrollIntoView({ behavior: 'smooth', block: 'center' });
                                      element.classList.add('bg-[#0d8a60]/15', 'dark:bg-[#2bd496]/15');
                                      setTimeout(() => element.classList.remove('bg-[#0d8a60]/15', 'dark:bg-[#2bd496]/15'), 2000);
                                    }
                                  }, 100);
                                }
                              }}
                              className="p-2 rounded-full bg-emerald-900/[0.06] dark:bg-white/[0.07] text-[#0c7f57] dark:text-[#34f5a8] hover:scale-105 transition-transform"
                              title="الذهاب للآية"
                              aria-label="الذهاب للآية"
                            >
                              <Navigation size={18} />
                            </button>
                            <button 
                              type="button"
                              onClick={() => safeCopyToClipboard(bookmark.text)}
                              className="p-2 rounded-full bg-emerald-900/[0.06] dark:bg-white/[0.07] text-[#8a6523] dark:text-[#e6c687] hover:scale-105 transition-transform"
                              title="نسخ الآية"
                              aria-label="نسخ الآية"
                            >
                              <Copy size={18} />
                            </button>
                            {canNativeShare() && (
                              <button 
                                type="button"
                                onClick={() => {
                                  safeShare({
                                    title: `${getSurahDisplayName(bookmark.surahName)} - آية ${bookmark.ayah}`,
                                    text: `${bookmark.text}\n[${getSurahDisplayName(bookmark.surahName)} - آية ${bookmark.ayah}]`,
                                  });
                                }}
                                className="p-2 rounded-full bg-emerald-900/[0.06] dark:bg-white/[0.07] text-[#8a6523] dark:text-[#e6c687] hover:scale-105 transition-transform"
                                title="مشاركة الآية"
                                aria-label="مشاركة الآية"
                              >
                                <Share2 size={18} />
                              </button>
                            )}
                            <button 
                              type="button"
                              onClick={() => {
                                setAIContext({ surah: bookmark.surahName, ayah: bookmark.ayah, text: bookmark.text });
                                logAIEvent(`طلب مساعدة ذكية للآية ${bookmark.ayah} من ${getSurahDisplayName(bookmark.surahName)}`, '✨');
                                setShowAIHub(true);
                              }}
                              className="p-2 rounded-full bg-[#0d8a60]/12 dark:bg-[#2bd496]/14 text-[#0c7f57] dark:text-[#34f5a8] hover:scale-105 transition-transform"
                              title="اسأل نور - مساعدك الإسلامي"
                              aria-label="اسأل نور - مساعدك الإسلامي"
                            >
                              <Sparkles size={18} />
                            </button>
                          </div>
                        </motion.div>
                      ))}
                    </div>
                  )}
                </div>
              </motion.div>
            ) : viewMode === 'calendar' ? (
              <motion.div key="calendar" initial={{ opacity: 0, y: 20 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, y: -20 }}>
                <ErrorBoundary variant="section" resetKey="calendar" sectionLabel="اليومية الهجرية">
                  <Suspense fallback={<SectionFallback label="جاري فتح اليومية الهجرية..." />}>
                    <IslamicCalendar />
                  </Suspense>
                </ErrorBoundary>
              </motion.div>
            ) : viewMode === 'image_generator' ? (
              <motion.div key="image_generator" initial={{ opacity: 0, y: 20 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, y: -20 }} className="space-y-4">
                <div className="flex justify-between items-center">
                  <button
                    type="button"
                    onClick={() => setViewMode('search')}
                    className="flex items-center gap-2 px-4 py-2 rounded-xl bg-[#fbfaf6] dark:bg-[#101a18] text-[#11221d] dark:text-[#e6c687] border border-emerald-900/12 dark:border-white/[0.08] hover:border-[#0d8a60]/40 dark:hover:border-[#e6c687]/40 font-bold text-sm transition-colors"
                  >
                    <ChevronRight size={18} />
                    <span>العودة للبحث</span>
                  </button>
                  <SmartActionButton onClick={() => setShowAIHub(true)} size={18} />
                </div>
                <ErrorBoundary variant="section" resetKey="image_generator" sectionLabel="مولد الصور">
                  <Suspense fallback={<SectionFallback label="جاري فتح مولد الصور..." />}>
                    <ImageGenerator />
                  </Suspense>
                </ErrorBoundary>
              </motion.div>
            ) : viewMode === 'ai-chat' ? (
              <motion.div 
                key="ai-chat" 
                initial={{ opacity: 0, y: 12 }} 
                animate={{ opacity: 1, y: 0 }} 
                exit={{ opacity: 0, y: -12 }} 
                className="flex-1 min-h-[84dvh] bg-[#f7f4ec] dark:bg-[#08100f] rounded-2xl shadow-xl border border-emerald-900/12 dark:border-white/[0.08] overflow-hidden flex flex-col relative"
              >
                <div className="absolute inset-0 bg-gradient-to-b from-[#0d9968]/[0.04] to-transparent dark:from-[#2bd496]/[0.04] pointer-events-none"></div>
                <ErrorBoundary variant="section" resetKey="ai-chat" sectionLabel="المساعد الذكي">
                  <Suspense fallback={<SectionFallback label="جاري فتح المساعد الذكي..." />}>
                    <AIHub 
                      isOpen={true} 
                      onClose={() => setViewMode('search')} 
                      provider={provider} 
                      currentContext={aiContext}
                      isFullScreen={true}
                      onAction={handleAIAction}
                      selectedVoice={selectedVoice}
                      viewMode={viewMode}
                      lastSearchedText={lastSearchedText}
                      selectedReciter={selectedReciter}
                      selectedQiraat={selectedQiraat}
                      selectedTafsir={selectedTafsir}
                      selectedTranslation={selectedTranslation}
                    />
                  </Suspense>
                </ErrorBoundary>
              </motion.div>
            ) : null}
          </AnimatePresence>
        </main>
        </div>

        {/* Settings Panel Modal Overlay (renders cleanly in viewport above navigation and AIHub) */}
        <AnimatePresence>
          {showSettings && (
            <motion.div
              key="settings-backdrop"
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              transition={{ duration: 0.18 }}
              role="dialog"
              aria-modal="true"
              aria-label="إعدادات التطبيق"
              onClick={(e) => {
                if (e.target === e.currentTarget) setShowSettings(false);
              }}
              className="fixed inset-0 z-[85] flex items-start sm:items-center justify-center p-3 sm:p-6 bg-black/55 backdrop-blur-sm overflow-y-auto"
            >
              <div className="w-full max-w-4xl max-h-[92vh] overflow-y-auto my-auto rounded-2xl [&>*]:mb-0">
                <ErrorBoundary variant="section" resetKey="settings" sectionLabel="الإعدادات">
                  <Suspense fallback={<SectionFallback label="جاري فتح الإعدادات..." />}>
                    <SettingsPanel
                    show={showSettings}
                    onClose={() => setShowSettings(false)}
                provider={provider}
                apiKeyInput={apiKeyInput}
                selectedTranslation={selectedTranslation}
                selectedQiraat={selectedQiraat}
                selectedTafsir={selectedTafsir}
                selectedReciter={selectedReciter}
                isTajweed={isTajweed}
                fontSize={fontSize}
                fontFamily={fontFamily}
                uiFontFamily={uiFontFamily}
                applyFontToUI={applyFontToUI}
                allReciters={allReciters}
                allTafsirs={allTafsirs}
                allTranslations={allTranslations}
                isLoadingCatalog={isLoadingCatalog}
                catalogError={catalogError}
                onProviderChange={handleProviderChange}
                onApiKeyChange={handleApiKeyChange}
                onTranslationChange={setSelectedTranslation}
                onQiraatChange={(q) => { setSelectedQiraat(q); setUserOverrodeFont(false); }}
                onTafsirChange={setSelectedTafsir}
                onReciterChange={setSelectedReciter}
                onTajweedChange={setIsTajweed}
                onFontSizeChange={setFontSize}
                onFontFamilyChange={(f) => { setFontFamily(f); setUserOverrodeFont(true); }}
                onUiFontFamilyChange={setUiFontFamily}
                onApplyFontToUIChange={setApplyFontToUI}
                onRefreshCatalog={async () => {
                  await loadLiveQuranCatalogs(true);
                }}
                selectedVoice={selectedVoice}
                onVoiceChange={setSelectedVoice}
                ttsModel={ttsModel}
                onTtsModelChange={setTtsModel}
                aiRecitationSettings={aiRecitationSettings}
                onAiRecitationSettingsChange={setAiRecitationSettings}
                humanRecitationSettings={humanRecitationSettings}
                onHumanRecitationSettingsChange={setHumanRecitationSettings}
                disableAutoFallback={disableAutoFallback}
                onDisableAutoFallbackChange={handleDisableAutoFallbackChange}
                onResetApp={() => {
                  localStorage.removeItem('quran_app_unlocked_v2');
                  localStorage.removeItem('app_unlocked');
                  setIsUnlocked(false);
                  setShowSettings(false);
                }}
                onRefreshModels={async () => {
                  await fetchAllProvidersModels(true);
                }}
              />
                  </Suspense>
                </ErrorBoundary>
              </div>
            </motion.div>
          )}
        </AnimatePresence>

        {/* Global Permissions & Device Access Floating Bar (سماح / دائماً / رفض) */}
        {allowBackgroundOpenCodePoll && !showMidadAlRahman && !showAIHub && viewMode !== 'ai-chat' && (
          <div className="fixed top-14 left-1/2 -translate-x-1/2 w-[calc(100%-1rem)] max-w-2xl z-[125] pointer-events-auto empty:hidden">
            <Suspense fallback={null}>
              <OpenCodePermissionsBanner compact />
            </Suspense>
          </div>
        )}

        {/* PWA Install Banner & Three-Dot Menu Guide */}
        {!showAIHub && !showMidadAlRahman && !showSettings && !showUserGuide && (
          <PwaInstallBanner />
        )}

        {/* Midad Al-Rahman - Moved to end for better stacking context */}
        <AnimatePresence>
          {showMidadAlRahman && (
            <ErrorBoundary variant="section" resetKey="midad" sectionLabel="مداد الرحمن">
              <Suspense fallback={<SectionFallback label="جاري فتح مداد الرحمن..." />}>
                <MidadAlRahman 
                  onClose={() => setShowMidadAlRahman(false)} 
                  selectedVoice={selectedVoice} 
                  currentContext={midadContext} 
                />
              </Suspense>
            </ErrorBoundary>
          )}
        </AnimatePresence>

        {/* Hidden Audio Element - Must remain in DOM */}
        <audio ref={audioRef} onPlay={() => setIsPlaying(true)} onPause={() => setIsPlaying(false)} className="hidden" />

        {/* Global Audio Bar */}
        {(isPlaying || activeAyah !== null || currentAudioData !== null) && (
          <ErrorBoundary variant="section" resetKey="playback" sectionLabel="مشغل التلاوة">
            <Suspense fallback={<SectionFallback compact label="جاري تجهيز المشغل..." />}>
              <PlaybackControls
                isPlaying={isPlaying}
                activeAyah={activeAyah}
                quranData={quranData}
                audioProgress={audioProgress}
                currentAudioData={currentAudioData}
                currentMimeType={currentMimeType}
                togglePlayPause={togglePlayPause}
                stopRecitation={stopRecitation}
                skipForward={skipForward}
                skipBackward={skipBackward}
              />
            </Suspense>
          </ErrorBoundary>
        )}

        {/* Status Toasts */}
        <AnimatePresence>
          {status && (
            <motion.div initial={{ opacity: 0, y: 50 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, y: 50 }} className="fixed bottom-32 left-1/2 -translate-x-1/2 bg-[#fbfaf6] dark:bg-[#101a18] text-[#0c7f57] dark:text-[#34f5a8] px-6 sm:px-8 py-4 rounded-2xl shadow-2xl border border-[#0d8a60]/25 dark:border-[#2bd496]/30 text-center z-[110] flex items-center gap-3">
              <Sparkles className="animate-pulse text-[#0d8a60] dark:text-[#2bd496]" size={20} />
              <span className="text-base sm:text-lg font-bold">{status}</span>
              <button type="button" onClick={() => setStatus('')} aria-label="إغلاق الإشعار" className="p-1 hover:bg-emerald-900/10 dark:hover:bg-white/10 rounded-lg transition-colors">✕</button>
            </motion.div>
          )}
          {error && (
            <motion.div initial={{ opacity: 0, y: 50 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, y: 50 }} className="fixed bottom-32 left-1/2 -translate-x-1/2 bg-rose-50 dark:bg-[#1f1014] text-rose-700 dark:text-rose-300 px-6 sm:px-8 py-4 rounded-2xl shadow-2xl border border-rose-200 dark:border-rose-500/30 text-center z-[110] flex flex-col items-center gap-3">
              <div className="flex items-center gap-4">
                <span className="text-base sm:text-xl font-bold">{error}</span>
                <button type="button" onClick={() => setError('')} aria-label="إغلاق التنبيه" className="p-1 hover:bg-rose-100 dark:hover:bg-rose-500/20 rounded-lg transition-colors">✕</button>
              </div>
              {(typeof error === 'string' && (error.includes('تجاوز الحد') || error.includes('مفتاح API'))) && (
                <button 
                  type="button"
                  onClick={() => {
                    setShowSettings(true);
                    setError('');
                  }}
                  className="flex items-center gap-2 px-4 py-2 bg-[#0d8a60] hover:bg-[#0b7450] dark:bg-[#2bd496] dark:text-[#052016] text-white rounded-xl text-sm font-bold transition-colors"
                >
                  <Settings2 size={16} />
                  {provider === 'gemini' ? 'تغيير المزود من الإعدادات' : 'فتح الإعدادات لإضافة مفتاحك الخاص'}
                </button>
              )}
            </motion.div>
          )}
        </AnimatePresence>

        {/* Persistent Mobile 5-Tab Bottom Navigation Bar */}
        {!showSettings && !showMidadAlRahman && !showAIHub && !showUserGuide && (
          <NoorBottomNav
            activeTab={resolveActiveNavTab(viewMode, showMoreDrawer)}
            onSelectTab={handlePrimaryNavSelect}
          />
        )}

        {/* Secondary Tools Bottom Sheet / Modal */}
        {showMoreDrawer && (
          <ErrorBoundary variant="section" resetKey="more-drawer" sectionLabel="المزيد">
            <Suspense fallback={<SectionFallback compact label="جاري فتح القائمة..." />}>
              <NoorMoreDrawer
                isOpen={showMoreDrawer}
                onClose={() => setShowMoreDrawer(false)}
                onNavigateView={(nextView) => {
                  setShowMidadAlRahman(false);
                  setViewMode(nextView);
                }}
                onOpenMidad={() => setShowMidadAlRahman(true)}
                onOpenAIHubTab={handleOpenAIHubTab}
                onOpenSettings={() => setShowSettings(true)}
                onOpenGuide={() => setShowUserGuide(true)}
                onOpenSpiritualVision={triggerRandomVision}
                onToggleTheme={toggleThemeMode}
                themeMode={themeMode}
              />
            </Suspense>
          </ErrorBoundary>
        )}

        {/* AI Hub Component */}
        {(showAIHub || hasOpenedAIHub) && (
          <ErrorBoundary variant="section" resetKey="ai-hub-modal" sectionLabel="المساعد الذكي">
            <Suspense fallback={showAIHub ? <SectionFallback label="جاري فتح المساعد الذكي..." /> : null}>
              <AIHub
                isOpen={showAIHub}
                onClose={() => {
                  setShowAIHub(false);
                  setAiHubInitialInput('');
                }}
                currentContext={aiContext}
                provider={provider}
                onAction={handleAIAction}
                selectedVoice={selectedVoice}
                viewMode={viewMode}
                lastSearchedText={lastSearchedText}
                selectedReciter={selectedReciter}
                selectedQiraat={selectedQiraat}
                selectedTafsir={selectedTafsir}
                selectedTranslation={selectedTranslation}
                initialInput={aiHubInitialInput}
                autoSendToken={aiHubAutoSendToken}
              />
            </Suspense>
          </ErrorBoundary>
        )}

        {/* User Guide Modal */}
        {showUserGuide && (
          <ErrorBoundary variant="section" resetKey="user-guide" sectionLabel="دليل المستخدم">
            <Suspense fallback={<SectionFallback label="جاري فتح الدليل..." />}>
              <UserGuide show={showUserGuide} onClose={() => setShowUserGuide(false)} />
            </Suspense>
          </ErrorBoundary>
        )}

        {/* Qiraat Analysis Loader */}
        <AnimatePresence>
          {isAnalyzingQiraat && (
            <motion.div 
              initial={{ opacity: 0 }} 
              animate={{ opacity: 1 }} 
              exit={{ opacity: 0 }}
              className="fixed inset-0 z-[110] flex items-center justify-center bg-black/45 backdrop-blur-[2px]"
            >
              <div className="bg-[#fbfaf6] dark:bg-[#0d1715] p-8 rounded-3xl shadow-2xl flex flex-col items-center gap-4 border border-emerald-900/12 dark:border-white/[0.08]">
                <div className="w-12 h-12 border-4 border-[#0d8a60] dark:border-[#2bd496] border-t-transparent rounded-full animate-spin"></div>
                <p className="text-xl font-bold text-[#11221d] dark:text-[#e6c687]">جاري تحليل القراءات العشر...</p>
              </div>
            </motion.div>
          )}
        </AnimatePresence>

        {/* Tafsir Modal removed as it now opens in AI Hub */}


        {/* Tajweed Info Modal */}
        <AnimatePresence>
          {showTajweedInfo && (
            <motion.div 
              initial={{ opacity: 0 }} 
              animate={{ opacity: 1 }} 
              exit={{ opacity: 0 }} 
              className="fixed inset-0 z-[200] flex items-center justify-center p-4 bg-black/50 backdrop-blur-sm" 
              onClick={() => setShowTajweedInfo(false)}
            >
              <motion.div 
                initial={{ scale: 0.9, y: 20 }} 
                animate={{ scale: 1, y: 0 }} 
                exit={{ scale: 0.9, y: 20 }} 
                className="bg-[#fbfaf6] dark:bg-[#0d1715] rounded-3xl p-6 sm:p-8 max-w-md w-full shadow-2xl border border-emerald-900/12 dark:border-white/[0.08]" 
                onClick={e => e.stopPropagation()} 
                dir="rtl"
              >
                <div className="flex justify-between items-center mb-6 border-b border-emerald-900/10 dark:border-white/[0.08] pb-4">
                  <div>
                    <h3 className="text-2xl font-bold text-[#11221d] dark:text-[#e6c687] font-quran">دليل مصحف أحكام التجويد الملون</h3>
                    <p className="text-xs text-[#526860] dark:text-[#9fb1ab] font-sans mt-0.5">القواعد والألوان المعتمدة في مصاحف التجويد المعيارية</p>
                  </div>
                  <button type="button" onClick={() => setShowTajweedInfo(false)} aria-label="إغلاق دليل ألوان التجويد" className="text-[#526860] hover:text-[#11221d] dark:text-[#9fb1ab] dark:hover:text-[#f3efe6] transition-colors bg-emerald-900/[0.06] dark:bg-white/[0.07] p-2 rounded-xl">
                    <X size={24} />
                  </button>
                </div>
                <div className="space-y-3.5 max-h-[65vh] overflow-y-auto custom-scrollbar pr-1">
                  {TAJWEED_RULES.map(rule => (
                    <div key={rule.id} className="flex items-start gap-3.5 p-3.5 rounded-2xl bg-[#f4f1e8] dark:bg-[#101a18] border border-emerald-900/10 dark:border-white/[0.06]">
                      <div 
                        className="w-5 h-5 rounded-full flex-shrink-0 shadow-sm mt-1 border border-black/10" 
                        style={{ backgroundColor: rule.colorHex }}
                      />
                      <div className="flex-1 min-w-0">
                        <div className="flex items-center justify-between gap-2">
                          <p className={`font-bold text-base sm:text-lg font-quran ${rule.class}`}>{rule.name}</p>
                          <span className="text-[11px] font-mono px-2 py-0.5 rounded-full bg-emerald-900/[0.05] dark:bg-white/[0.08] text-[#526860] dark:text-[#9fb1ab]">
                            {rule.colorName}
                          </span>
                        </div>
                        <p className="text-xs sm:text-sm text-[#526860] dark:text-[#9fb1ab] mt-1 font-sans leading-relaxed">{rule.description}</p>
                        {rule.example && (
                          <div className="mt-1.5 inline-block text-xs font-quran px-2.5 py-0.5 rounded-lg bg-black/[0.03] dark:bg-white/[0.05] text-[#11221d] dark:text-[#f3efe6]">
                            مثال: <span className={rule.class}>{rule.example}</span>
                          </div>
                        )}
                      </div>
                    </div>
                  ))}
                </div>
              </motion.div>
            </motion.div>
          )}
        </AnimatePresence>

        {/* Ayah Context Menu */}
        <AnimatePresence>
          {ayahContextMenu && ayahContextMenu.visible && (
            <motion.div
              initial={{ opacity: 0, scale: 0.95, y: 10 }}
              animate={{ opacity: 1, scale: 1, y: 0 }}
              exit={{ opacity: 0, scale: 0.95, y: 10 }}
              style={{ 
                position: 'fixed', 
                top: Math.min(Math.max(ayahContextMenu.y, 20), window.innerHeight - 350),
                left: Math.min(Math.max(ayahContextMenu.x, 20), window.innerWidth - 300),
                zIndex: 300 
              }}
              className="bg-[#fbfaf6] dark:bg-[#0d1715] border border-emerald-900/15 dark:border-white/[0.1] rounded-3xl shadow-2xl overflow-hidden min-w-[280px] islamic-pattern"
              onClick={(e) => e.stopPropagation()}
              dir="rtl"
            >
              {/* Header */}
              <div className="bg-[#f4f1e8] dark:bg-[#101a18] p-4 border-b border-emerald-900/10 dark:border-white/[0.08] flex items-center justify-between">
                <span className="text-[#11221d] dark:text-[#e6c687] font-bold text-sm">خيارات الآية</span>
                <button type="button" onClick={() => setAyahContextMenu(null)} aria-label="إغلاق خيارات الآية" className="p-1 hover:bg-emerald-900/10 dark:hover:bg-white/10 rounded-full transition-colors">
                  <X size={16} className="text-[#8a6523] dark:text-[#e6c687]" />
                </button>
              </div>

              <div className="p-3 space-y-1">
                <button
                  type="button"
                  onClick={() => {
                    analyzeQiraat(ayahContextMenu.surahId, ayahContextMenu.ayahId, ayahContextMenu.text);
                    setAyahContextMenu(null);
                  }}
                  className="w-full text-right px-4 py-3 rounded-2xl hover:bg-emerald-900/[0.06] dark:hover:bg-white/[0.06] transition-all flex items-center gap-3 text-[#11221d] dark:text-[#f3efe6] font-bold"
                >
                  <BookOpen size={18} className="text-[#8a6523] dark:text-[#e6c687]" />
                  <span>تحليل القراءات</span>
                </button>
                
                <button
                  type="button"
                  onClick={() => {
                    setVisionText(ayahContextMenu.text);
                    setAyahContextMenu(null);
                  }}
                  className="w-full text-right px-4 py-3 rounded-2xl hover:bg-[#0d8a60]/10 dark:hover:bg-[#2bd496]/10 transition-all flex items-center gap-3 text-[#0c7f57] dark:text-[#34f5a8] font-bold"
                >
                  <ImageIcon size={18} className="text-[#0d8a60] dark:text-[#2bd496]" />
                  <span>رؤية بصرية</span>
                </button>
                
                <div className="h-px bg-emerald-900/10 dark:bg-white/[0.08] my-1" />
                
                <div className="px-4 py-2 text-[10px] text-[#8a6523] dark:text-[#e6c687] font-bold uppercase tracking-widest">التفسير</div>
                
                <div className="max-h-[200px] overflow-y-auto custom-scrollbar">
                  {allTafsirs.filter((t) => t.id !== 'none').map((tafsir) => (
                    <button
                      type="button"
                      key={tafsir.id}
                      onClick={() => handleTafsirSelect(tafsir.id, ayahContextMenu.surahId, ayahContextMenu.ayahId)}
                      className="w-full text-right px-4 py-2.5 rounded-xl hover:bg-emerald-900/[0.05] dark:hover:bg-white/[0.06] transition-colors flex items-center gap-3 text-[#11221d] dark:text-[#f3efe6] text-sm"
                    >
                      {tafsir.id === 'ai.explanation' ? <Sparkles size={14} className="text-[#0d8a60] dark:text-[#2bd496]" /> : <div className="w-1.5 h-1.5 rounded-full bg-[#c9a45c] dark:bg-[#e6c687]" />}
                      {tafsir.name}
                    </button>
                  ))}
                </div>
              </div>
              
              {/* Decorative Footer */}
              <div className="p-2 bg-[#f4f1e8] dark:bg-[#0b1412] flex justify-center">
                <div className="text-[10px] text-[#526860] dark:text-[#8ea09b] font-quran">مداد الرحمن · نور - مساعدك الإسلامي</div>
              </div>
            </motion.div>
          )}
        </AnimatePresence>
    </div>
      )}
    </ErrorBoundary>
  );
}

export default App;
