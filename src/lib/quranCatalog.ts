import { Reciter, Surah, Tafsir, Translation } from '../types';

export const DEFAULT_QURAN_FONT_SIZE = 12;
export const DEFAULT_QURAN_FONT_FAMILY = 'font-quran';
export const DEFAULT_UI_FONT_FAMILY = 'font-vazir';
export const DEFAULT_QURAN_TAFSIR = 'none';
export const DEFAULT_QURAN_TRANSLATION = 'none';
export const DEFAULT_QURAN_TAJWEED = false;

const MP3QURAN_CACHE_KEY = 'quran_mp3quran_reciters_v3';
const MP3QURAN_COOLDOWN_KEY = 'quran_mp3quran_cooldown_v3';
const TRANSLATIONS_CACHE_KEY = 'quran_alquran_translations_v3';
const TRANSLATIONS_COOLDOWN_KEY = 'quran_alquran_translations_cooldown_v3';
const TAFSIRS_CACHE_KEY = 'quran_spa5k_tafsirs_v3';
const TAFSIRS_COOLDOWN_KEY = 'quran_spa5k_tafsirs_cooldown_v3';

const CATALOG_CACHE_TTL_MS = 24 * 60 * 60 * 1000; // 24 hours

export type ArabicFontCategory = 'mushaf' | 'naskh' | 'calligraphy' | 'modern';

export interface ArabicFontOption {
  id: string;
  name: string;
  cssFamily: string;
  category: ArabicFontCategory;
  note?: string;
}

export const ARABIC_FONT_CATEGORY_LABELS: Record<ArabicFontCategory, string> = {
  mushaf: 'خطوط المصاحف ومجمع الملك فهد',
  naskh: 'خطوط النسخ والخطوط التراثية',
  calligraphy: 'الرقعة والكوفي والنستعليق والزخرفي',
  modern: 'الخطوط العربية الحديثة والواضحة',
};

export const ARABIC_FONTS: ArabicFontOption[] = [
  // Mushaf & Qira'at official fonts (KFGQPC + Amiri Quran)
  { id: 'font-kfgqpc-hafs', name: 'مصحف حفص عن عاصم (مجمع الملك فهد v18)', cssFamily: '"hafs18", "Amiri Quran", serif', category: 'mushaf', note: 'رسم عثماني' },
  { id: 'font-kfgqpc-hafs-smart', name: 'مصحف حفص الذكي (مجمع الملك فهد v8)', cssFamily: '"hafssmart8", "Amiri Quran", serif', category: 'mushaf', note: 'رسم عثماني' },
  { id: 'font-kfgqpc-warsh', name: 'مصحف ورش عن نافع (مجمع الملك فهد v10)', cssFamily: '"warsh10", "Amiri Quran", serif', category: 'mushaf', note: 'مغربي/مدني' },
  { id: 'font-kfgqpc-qaloon', name: 'مصحف قالون عن نافع (مجمع الملك فهد v10)', cssFamily: '"qaloon10", "Amiri Quran", serif', category: 'mushaf', note: 'مدني' },
  { id: 'font-kfgqpc-shouba', name: 'مصحف شعبة عن عاصم (مجمع الملك فهد v8)', cssFamily: '"shouba8", "Amiri Quran", serif', category: 'mushaf', note: 'كوفي' },
  { id: 'font-kfgqpc-bazzi', name: 'مصحف البزي عن ابن كثير (مجمع الملك فهد v7)', cssFamily: '"bazzi7", "Amiri Quran", serif', category: 'mushaf', note: 'مكي' },
  { id: 'font-kfgqpc-qumbul', name: 'مصحف قنبل عن ابن كثير (مجمع الملك فهد v7)', cssFamily: '"qumbul7", "Amiri Quran", serif', category: 'mushaf', note: 'مكي' },
  { id: 'font-kfgqpc-doori', name: 'مصحف الدوري عن أبي عمرو (مجمع الملك فهد v9)', cssFamily: '"doori9", "Amiri Quran", serif', category: 'mushaf', note: 'بصري' },
  { id: 'font-kfgqpc-soosi', name: 'مصحف السوسي عن أبي عمرو (مجمع الملك فهد v9)', cssFamily: '"soosi9", "Amiri Quran", serif', category: 'mushaf', note: 'بصري' },
  { id: 'font-quran', name: 'أميري قرآن (Amiri Quran)', cssFamily: '"Amiri Quran", "Amiri", serif', category: 'mushaf', note: 'مصاحف' },
  { id: 'font-amiri-quran-colored', name: 'أميري قرآن الملوّن (Colored Amiri Quran)', cssFamily: '"AmiriQuranColored", "Amiri Quran", serif', category: 'mushaf', note: 'تشكيل ملون' },
  { id: 'font-uthmanic-hafs-v09', name: 'العثماني حفص (Uthmanic Hafs v09)', cssFamily: '"UthmanicHafsV09", "Amiri Quran", serif', category: 'mushaf', note: 'مجمع الملك فهد' },
  { id: 'font-hafs-uthmanic-v14', name: 'العثماني حفص (Hafs Uthmanic v14)', cssFamily: '"HafsUthmanicV14", "Amiri Quran", serif', category: 'mushaf', note: 'مجمع الملك فهد' },
  { id: 'font-uthman-taha', name: 'عثمان طه نسخ (Uthman Taha Naskh)', cssFamily: '"UthmanTahaNaskh", "Amiri Quran", serif', category: 'mushaf', note: 'مصحف المدينة' },
  { id: 'font-quran-taha', name: 'قرآن طه (Quran Taha)', cssFamily: '"QuranTaha", "Amiri Quran", serif', category: 'mushaf', note: 'المدينة المنورة' },
  { id: 'font-maddina', name: 'مصحف المدينة (Maddina)', cssFamily: '"MaddinaQuran", "Amiri Quran", serif', category: 'mushaf', note: 'مدني' },
  { id: 'font-almushaf', name: 'المصحف (AlMushaf)', cssFamily: '"AlMushaf", "Amiri Quran", serif', category: 'mushaf', note: 'مصحف كلاسيكي' },
  { id: 'font-me-quran', name: 'مي قرآن (Me Quran R3)', cssFamily: '"MeQuran", "Amiri Quran", serif', category: 'mushaf', note: 'مشهور عالمياً' },
  { id: 'font-me-quran-volt', name: 'مي قرآن فولت (Me Quran Volt)', cssFamily: '"MeQuranVolt", "Amiri Quran", serif', category: 'mushaf', note: 'رسم دقيق' },
  { id: 'font-me-quran-2', name: 'مي قرآن ٢ (Me Quran 2)', cssFamily: '"MeQuran2", "Amiri Quran", serif', category: 'mushaf', note: 'مطور' },
  { id: 'font-kitab', name: 'كتاب (Kitab Quran)', cssFamily: '"KitabQuran", "Amiri Quran", serif', category: 'mushaf', note: 'مصحف عثماني' },
  { id: 'font-qur-std', name: 'القرآن القياسي (Qur Std)', cssFamily: '"QurStd", "Amiri Quran", serif', category: 'mushaf', note: 'مصحف' },
  { id: 'font-rustam-quran', name: 'رستم قرآن (Rustam Quran)', cssFamily: '"RustamQuran", "Amiri Quran", serif', category: 'mushaf', note: 'رسم عثماني' },
  { id: 'font-hafs-nastaleeq', name: 'حفص نستعليق (Hafs Nastaleeq v10)', cssFamily: '"HafsNastaleeqV10", "Amiri Quran", serif', category: 'mushaf', note: 'نستعليق قرآني' },
  { id: 'font-alqalam-majeed', name: 'القلم قرآن مجيد (Al-Qalam Majeed)', cssFamily: '"AlQalamQuranMajeed", "Amiri Quran", serif', category: 'mushaf', note: 'باكستاني/هندي' },
  { id: 'font-alqalam-majeed-1', name: 'القلم قرآن مجيد ١ (Al-Qalam Majeed 1)', cssFamily: '"AlQalamQuranMajeed1", "Amiri Quran", serif', category: 'mushaf', note: 'باكستاني/هندي' },
  { id: 'font-alqalam-majeed-2', name: 'القلم قرآن مجيد ٢ (Al-Qalam Majeed 2)', cssFamily: '"AlQalamQuranMajeed2", "Amiri Quran", serif', category: 'mushaf', note: 'باكستاني/هندي' },
  { id: 'font-alqalam-quran', name: 'القلم قرآن (Al-Qalam Quran)', cssFamily: '"AlQalamQuran", "Amiri Quran", serif', category: 'mushaf', note: 'باكستاني/هندي' },
  { id: 'font-noorehuda', name: 'نور هدى (Noorehuda)', cssFamily: '"Noorehuda", "Amiri Quran", serif', category: 'mushaf', note: 'IndoPak' },
  { id: 'font-noorehira', name: 'نور حراء (Noorehira)', cssFamily: '"Noorehira", "Amiri Quran", serif', category: 'mushaf', note: 'IndoPak' },
  { id: 'font-noorehidayat', name: 'نور هدايت (Noorehidayat)', cssFamily: '"Noorehidayat", "Amiri Quran", serif', category: 'mushaf', note: 'IndoPak' },

  // Naskh & Classical heritage fonts
  { id: 'font-amiri', name: 'أميري (Amiri)', cssFamily: '"Amiri", serif', category: 'naskh' },
  { id: 'font-scheherazade', name: 'شهرزاد الجديد (Scheherazade New)', cssFamily: '"Scheherazade New", "Amiri Quran", serif', category: 'naskh' },
  { id: 'font-noto-naskh', name: 'نوتو نسخ عربي (Noto Naskh Arabic)', cssFamily: '"Noto Naskh Arabic", serif', category: 'naskh' },
  { id: 'font-droid-naskh', name: 'درويد نسخ عربي (Droid Arabic Naskh)', cssFamily: '"DroidArabicNaskh", serif', category: 'naskh' },
  { id: 'font-sahl-naskh', name: 'سهل نسخ (Sahl Naskh)', cssFamily: '"SahlNaskh", "Amiri Quran", serif', category: 'naskh' },
  { id: 'font-lateef', name: 'لطيف (Lateef)', cssFamily: '"Lateef", "Amiri Quran", serif', category: 'naskh' },
  { id: 'font-harmattan', name: 'هرمتان (Harmattan)', cssFamily: '"Harmattan", "Amiri Quran", serif', category: 'naskh' },
  { id: 'font-mirza', name: 'ميرزا (Mirza)', cssFamily: '"Mirza", serif', category: 'naskh' },
  { id: 'font-markazi', name: 'مركزي (Markazi Text)', cssFamily: '"Markazi Text", serif', category: 'naskh' },
  { id: 'font-alkalami', name: 'القلمي (Alkalami)', cssFamily: '"Alkalami", serif', category: 'naskh' },

  // Calligraphy, Kufi, Ruqaa, Nastaliq & Display fonts
  { id: 'font-nastaliq', name: 'نوتو نستعليق عربي (Noto Nastaliq Arabic)', cssFamily: '"Noto Nastaliq Arabic", "Amiri Quran", serif', category: 'calligraphy' },
  { id: 'font-gulzar', name: 'گلزار نستعليق (Gulzar)', cssFamily: '"Gulzar", "Noto Nastaliq Arabic", serif', category: 'calligraphy' },
  { id: 'font-aref-ruqaa', name: 'عارف رقعة (Aref Ruqaa)', cssFamily: '"Aref Ruqaa", serif', category: 'calligraphy' },
  { id: 'font-aref-ruqaa-ink', name: 'عارف رقعة محبّر (Aref Ruqaa Ink)', cssFamily: '"Aref Ruqaa Ink", "Aref Ruqaa", serif', category: 'calligraphy' },
  { id: 'font-kufi', name: 'ريم كوفي (Reem Kufi)', cssFamily: '"Reem Kufi", sans-serif', category: 'calligraphy' },
  { id: 'font-reem-kufi-fun', name: 'ريم كوفي مزخرف (Reem Kufi Fun)', cssFamily: '"Reem Kufi Fun", "Reem Kufi", sans-serif', category: 'calligraphy' },
  { id: 'font-noto-kufi', name: 'نوتو كوفي عربي (Noto Kufi Arabic)', cssFamily: '"Noto Kufi Arabic", sans-serif', category: 'calligraphy' },
  { id: 'font-droid-kufi', name: 'درويد كوفي عربي (Droid Arabic Kufi)', cssFamily: '"DroidArabicKufi", sans-serif', category: 'calligraphy' },
  { id: 'font-ishraq', name: 'إشراق (Ishraq)', cssFamily: '"IshraqArabic", sans-serif', category: 'calligraphy' },
  { id: 'font-hama', name: 'حماة (Hama)', cssFamily: '"HamaArabic", sans-serif', category: 'calligraphy' },
  { id: 'font-katibeh', name: 'كتيبة (Katibeh)', cssFamily: '"Katibeh", serif', category: 'calligraphy' },
  { id: 'font-rakkas', name: 'رقّاص (Rakkas)', cssFamily: '"Rakkas", serif', category: 'calligraphy' },
  { id: 'font-lalezar', name: 'لاله زار (Lalezar)', cssFamily: '"Lalezar", sans-serif', category: 'calligraphy' },
  { id: 'font-qahiri', name: 'قاهري كوفي (Qahiri)', cssFamily: '"Qahiri", sans-serif', category: 'calligraphy' },
  { id: 'font-lemonada', name: 'ليمونادا (Lemonada)', cssFamily: '"Lemonada", cursive', category: 'calligraphy' },
  { id: 'font-marhey', name: 'مرحي (Marhey)', cssFamily: '"Marhey", sans-serif', category: 'calligraphy' },

  // Modern & UI Arabic fonts
  { id: 'font-vazir', name: 'وزيرمتن (Vazirmatn)', cssFamily: '"Vazirmatn", sans-serif', category: 'modern' },
  { id: 'font-noto-sans-arabic', name: 'نوتو سانس عربي (Noto Sans Arabic)', cssFamily: '"Noto Sans Arabic", sans-serif', category: 'modern' },
  { id: 'font-cairo', name: 'القاهرة (Cairo)', cssFamily: '"Cairo", sans-serif', category: 'modern' },
  { id: 'font-tajawal', name: 'تجول (Tajawal)', cssFamily: '"Tajawal", sans-serif', category: 'modern' },
  { id: 'font-almarai', name: 'المراعي (Almarai)', cssFamily: '"Almarai", sans-serif', category: 'modern' },
  { id: 'font-ibm-plex-arabic', name: 'IBM Plex Sans Arabic', cssFamily: '"IBM Plex Sans Arabic", sans-serif', category: 'modern' },
  { id: 'font-readex-pro', name: 'Readex Pro', cssFamily: '"Readex Pro", sans-serif', category: 'modern' },
  { id: 'font-alexandria', name: 'الإسكندرية (Alexandria)', cssFamily: '"Alexandria", sans-serif', category: 'modern' },
  { id: 'font-el-messiri', name: 'المسيري (El Messiri)', cssFamily: '"El Messiri", sans-serif', category: 'modern' },
  { id: 'font-changa', name: 'تشانجا (Changa)', cssFamily: '"Changa", sans-serif', category: 'modern' },
  { id: 'font-mada', name: 'مدى (Mada)', cssFamily: '"Mada", sans-serif', category: 'modern' },
  { id: 'font-baloo-bhaijaan', name: 'بالو (Baloo Bhaijaan 2)', cssFamily: '"Baloo Bhaijaan 2", sans-serif', category: 'modern' },
  { id: 'font-rubik', name: 'روبيك (Rubik)', cssFamily: '"Rubik", sans-serif', category: 'modern' },
  { id: 'font-beiruti', name: 'بيروتي (Beiruti)', cssFamily: '"Beiruti", sans-serif', category: 'modern' },
  { id: 'font-fustat', name: 'فسطاط (Fustat)', cssFamily: '"Fustat", sans-serif', category: 'modern' },
  { id: 'font-playpen-arabic', name: 'بلاي بن عربي (Playpen Sans Arabic)', cssFamily: '"Playpen Sans Arabic", cursive', category: 'modern' },
  { id: 'font-zain', name: 'زين (Zain)', cssFamily: '"Zain", sans-serif', category: 'modern' },
  { id: 'font-sans', name: 'خط النظام (System Sans)', cssFamily: 'system-ui, -apple-system, sans-serif', category: 'modern' },
  { id: 'font-mono', name: 'خط ثابت العرض (Monospace)', cssFamily: 'ui-monospace, SFMono-Regular, monospace', category: 'modern' },
];

export function getArabicFontCss(fontId: string): string {
  const found = ARABIC_FONTS.find((f) => f.id === fontId);
  return found ? found.cssFamily : '"Amiri Quran", "Amiri", serif';
}

export const QIRAAT_TO_FONT_ID: Record<string, string> = {
  hafs: 'font-kfgqpc-hafs',
  shuba: 'font-kfgqpc-shouba',
  warsh: 'font-kfgqpc-warsh',
  qaloon: 'font-kfgqpc-qaloon',
  'al-bazzi': 'font-kfgqpc-bazzi',
  qunbul: 'font-kfgqpc-qumbul',
  'ad-douri': 'font-kfgqpc-doori',
  alsusi: 'font-kfgqpc-soosi',
};

// In Nafi' (Warsh/Qaloon) and Abu Amr (Douri/Susi) ayah-counting traditions, Basmalah is NOT ayah 1 of Al-Fatihah.
export const SEPARATE_FATIHah_BASMALAH_QIRAAT = new Set<string>([
  'warsh',
  'qaloon',
  'ad-douri',
  'alsusi',
]);

export function basmalahIsSeparateFromFatiha(qiraatId: string): boolean {
  return SEPARATE_FATIHah_BASMALAH_QIRAAT.has(qiraatId);
}

// Live 604-page Madinah Mushaf WebP images (654x960) hosted on Cloudflare Pages (HTTP 200 checked)
export const MOTAKAFI_MUSHAF_SLUGS: Record<string, string> = {
  hafs: 'hafs',
  warsh: 'warsh',
  qaloon: 'qalun',
  shuba: 'shubah',
  'ad-douri': 'duri',
  alsusi: 'susi',
};

export function hasMushafPageImages(qiraatId: string): boolean {
  return Boolean(MOTAKAFI_MUSHAF_SLUGS[qiraatId]);
}

export function getMushafPageImageUrl(qiraatId: string, pageNumber: number): string | null {
  const slug = MOTAKAFI_MUSHAF_SLUGS[qiraatId];
  if (!slug) return null;
  const clamped = Math.max(1, Math.min(604, Math.floor(pageNumber)));
  return `https://motakafi-mushaf.pages.dev/images/${slug}/${String(clamped).padStart(3, '0')}.webp`;
}

// Live 604-page Colored Tajweed Mushaf PNG images (Dar Al-Maarifa color coding, HTTP 200 verified)
export function getTajweedMushafPageImageUrls(pageNumber: number): string[] {
  const clamped = Math.max(1, Math.min(604, Math.floor(pageNumber)));
  return [
    `https://cdn.jsdelivr.net/gh/QuranHub/quran-pages-images@main/ayat/tajweed/${clamped}.png`,
    `https://raw.githubusercontent.com/QuranHub/quran-pages-images/main/ayat/tajweed/${clamped}.png`,
  ];
}

export interface MushafPageImageCandidates {
  urls: string[];
  effectiveQiraatId: string;
  isTajweedImage: boolean;
  isQiraatFallback: boolean;
}

export function getMushafPageImageCandidates(
  qiraatId: string,
  pageNumber: number,
  isTajweed = false
): MushafPageImageCandidates {
  const clamped = Math.max(1, Math.min(604, Math.floor(pageNumber)));
  if (isTajweed) {
    return {
      urls: getTajweedMushafPageImageUrls(clamped),
      effectiveQiraatId: 'hafs',
      isTajweedImage: true,
      isQiraatFallback: qiraatId !== 'hafs',
    };
  }

  const effectiveQiraatId = MOTAKAFI_MUSHAF_SLUGS[qiraatId] ? qiraatId : 'hafs';
  const primary = getMushafPageImageUrl(effectiveQiraatId, clamped);
  const kfgqpcMirror =
    effectiveQiraatId === 'warsh'
      ? `https://cdn.jsdelivr.net/gh/QuranHub/quran-pages-images@main/kfgqpc/warsh/${clamped}.png`
      : `https://cdn.jsdelivr.net/gh/QuranHub/quran-pages-images@main/ayat/hafs/${clamped}.png`;

  const urls = primary ? [primary, kfgqpcMirror] : [kfgqpcMirror];
  return {
    urls,
    effectiveQiraatId,
    isTajweedImage: false,
    isQiraatFallback: effectiveQiraatId !== qiraatId,
  };
}

// Verified Madinah Mushaf start page (1..604) for each of the 114 surahs from mp3quran.net/api/v3/suwar
export const SURAH_START_PAGES: number[] = [
  1, 2, 50, 77, 106, 128, 151, 177, 187, 208,
  221, 235, 249, 255, 262, 267, 282, 293, 305, 312,
  322, 332, 342, 350, 359, 367, 377, 385, 396, 404,
  411, 415, 418, 428, 434, 440, 446, 453, 458, 467,
  477, 483, 489, 496, 499, 502, 507, 511, 515, 518,
  520, 523, 526, 528, 531, 534, 537, 542, 545, 549,
  551, 553, 554, 556, 558, 560, 562, 564, 566, 568,
  570, 572, 574, 575, 577, 578, 580, 582, 583, 585,
  586, 587, 587, 589, 590, 591, 591, 592, 593, 594,
  595, 595, 596, 596, 597, 597, 598, 598, 599, 599,
  600, 600, 601, 601, 601, 602, 602, 602, 603, 603,
  603, 604, 604, 604,
];

export function getSurahStartPage(surahId: number): number {
  const idx = Math.floor(surahId) - 1;
  if (idx < 0 || idx >= SURAH_START_PAGES.length) return 1;
  return SURAH_START_PAGES[idx];
}

export function getRevelationLabelAr(surahType?: string): 'مكية' | 'مدنية' {
  return String(surahType || '').trim().toLowerCase() === 'meccan' ? 'مكية' : 'مدنية';
}

export function matchesSurahRevelationFilter(
  surahType: string | undefined,
  filter: 'all' | 'Meccan' | 'Medinan'
): boolean {
  if (filter === 'all') return true;
  return String(surahType || '').trim().toLowerCase() === filter.toLowerCase();
}

export interface QiraatPageNotes {
  page: number;
  farsh: string[];
  usul: string[];
}

const QIRAAT_NOTES_CACHE_KEY = 'quran_ten_qiraat_notes_v1';
const QIRAAT_NOTES_COOLDOWN_KEY = 'quran_ten_qiraat_notes_cooldown_v1';
let inMemoryQiraatNotes: Map<number, QiraatPageNotes> | null = null;

export async function fetchQiraatPageNotes(pageNumber: number): Promise<QiraatPageNotes | null> {
  const clamped = Math.max(1, Math.min(604, Math.floor(pageNumber)));
  if (inMemoryQiraatNotes) {
    return inMemoryQiraatNotes.get(clamped) || null;
  }

  try {
    const cached = readCachedJson<QiraatPageNotes[]>(QIRAAT_NOTES_CACHE_KEY, CATALOG_CACHE_TTL_MS);
    if (Array.isArray(cached) && cached.length > 0) {
      inMemoryQiraatNotes = new Map(cached.map((p) => [Number(p.page), p]));
      return inMemoryQiraatNotes.get(clamped) || null;
    }
    if (isOnCooldown(QIRAAT_NOTES_COOLDOWN_KEY)) return null;

    const res = await fetch('https://raw.githubusercontent.com/QZTA/qiraat-api/main/data/qiraat-notes.json', {
      signal: AbortSignal.timeout(12000),
    });
    if (!res.ok) throw new Error(`HTTP ${res.status}`);
    const json = await res.json();
    const pages: QiraatPageNotes[] = Array.isArray(json?.pages)
      ? json.pages
          .filter((p: any) => p && Number.isFinite(Number(p.page)))
          .map((p: any) => ({
            page: Number(p.page),
            farsh: Array.isArray(p.farsh) ? p.farsh.map(String) : [],
            usul: Array.isArray(p.usul) ? p.usul.map(String) : [],
          }))
      : [];
    if (pages.length > 0) {
      inMemoryQiraatNotes = new Map(pages.map((p) => [p.page, p]));
      writeCachedJson(QIRAAT_NOTES_CACHE_KEY, pages);
      return inMemoryQiraatNotes.get(clamped) || null;
    }
    return null;
  } catch {
    setCooldown(QIRAAT_NOTES_COOLDOWN_KEY);
    return null;
  }
}

// Verified live EveryAyah folders (HTTP 200 checked against everyayah.com)
export const EVERYAYAH_FOLDERS: Record<string, string> = {
  'ar.alafasy': 'Alafasy_128kbps',
  'ar.abdullahbasfar': 'Abdullah_Basfar_192kbps',
  'ar.abdurrahmaansudais': 'Abdurrahmaan_As-Sudais_192kbps',
  'ar.mahermuaiqly': 'Maher_AlMuaiqly_64kbps',
  'ar.husary': 'Husary_128kbps',
  'ar.husarymujawwad': 'Husary_128kbps_Mujawwad',
  'ar.husarymuallim': 'Husary_Muallim_128kbps',
  'ar.minshawi': 'Minshawy_Murattal_128kbps',
  'ar.minshawimujawwad': 'Minshawy_Mujawwad_192kbps',
  'ar.minshawiteacher': 'Minshawy_Teacher_128kbps',
  'ar.shaatree': 'Abu_Bakr_Ash-Shaatree_128kbps',
  'ar.ahmedajamy': 'Ahmed_ibn_Ali_al-Ajamy_128kbps_ketaballah.net',
  'ar.saoodshuraym': 'Saood_ash-Shuraym_128kbps',
  'ar.hudhaify': 'Hudhaify_128kbps',
  'ar.abdulbasitmurattal': 'Abdul_Basit_Murattal_192kbps',
  'ar.abdulsamad': 'Abdul_Basit_Mujawwad_128kbps',
  'ar.muhammadayyoub': 'Muhammad_Ayyoub_128kbps',
  'ar.muhammadjibreel': 'Muhammad_Jibreel_128kbps',
  'ar.aymanswoaid': 'Ayman_Sowaid_64kbps',
  'ar.hanirifai': 'Hani_Rifai_192kbps',
  'ar.ibrahimakhbar': 'Ibrahim_Akhdar_32kbps',
  'ar.parhizgar': 'Parhizgar_48kbps',
  'ar.yasseraddussary': 'Yasser_Ad-Dussary_128kbps',
  'ar.faresabbad': 'Fares_Abbad_64kbps',
  'ar.nasseralqatami': 'Nasser_Alqatami_128kbps',
  'ar.salahalbudair': 'Salah_Al_Budair_128kbps',
  'ar.alijaber': 'Ali_Jaber_64kbps',
  'ar.mahmoudalialbanna': 'mahmoud_ali_al_banna_32kbps',
  'ar.mustafaismail': 'Mustafa_Ismail_48kbps',
  'ar.khalidqahtani': 'Khaalid_Abdullaah_al-Qahtaanee_192kbps',
  'ar.ghamadi': 'Ghamadi_40kbps',
  'ar.tablaway': 'Mohammad_al_Tablaway_128kbps',
  'ar.muhammadabdulkareem': 'Muhammad_AbdulKareem_128kbps',
  'ar.sahlyassin': 'Sahl_Yassin_128kbps',
  'ar.akramalaqimy': 'Akram_AlAlaqimy_128kbps',
  'ar.abdullahmatroud': 'Abdullah_Matroud_128kbps',
  'ar.abdullahjuhani': 'Abdullaah_3awwaad_Al-Juhaynee_128kbps',
  'ar.salahbukhatir': 'Salaah_AbdulRahman_Bukhatir_128kbps',
  'ar.nabilrifai': 'Nabil_Rifa3i_48kbps',
  'ar.khalifaaltunaiji': 'khalefa_al_tunaiji_64kbps',
  'ar.azizalili': 'Aziz_Alili_128kbps',
  'ar.ahmedneana': 'Ahmed_Neana_128kbps',
  // Warsh verse-by-verse reciters
  'warsh.ibrahimaldosary': 'warsh/warsh_ibrahim_aldosary_128kbps',
  'warsh.yassinaljazaery': 'warsh/warsh_yassin_al_jazaery_64kbps',
  'warsh.abdulbasit': 'warsh/warsh_Abdul_Basit_128kbps',
  // Translation / non-Arabic audio reciters
  'en.walk': 'MultiLanguage/English/Ibrahim_Walk_192kbps_TR',
  'fa.hedayatfarfooladvand': 'MultiLanguage/Persian/Hedayatfar_40kbps',
  'fr.leclerc': 'French/Leclerc_128kbps',
  'ru.kuliev-audio': 'Russian/Russian_128kbps',
  'ur.khan': 'MultiLanguage/Urdu/Shamshad_Ali_Khan_48kbps',
  'zh.chinese': 'Chinese/Chinese_128kbps',
};

// Verified live cdn.islamic.network bitrates (HEAD checked: 200 vs 403)
export const ISLAMIC_NETWORK_BITRATES: Record<string, string> = {
  'ar.alafasy': '128',
  'ar.abdulbasitmurattal': '64',
  'ar.abdulsamad': '64',
  'ar.abdurrahmaansudais': '64',
  'ar.mahermuaiqly': '128',
  'ar.shaatree': '128',
  'ar.husary': '128',
  'ar.husarymujawwad': '128',
  'ar.minshawi': '128',
  'ar.minshawimujawwad': '64',
  'ar.muhammadayyoub': '128',
  'ar.muhammadjibreel': '128',
  'ar.saoodshuraym': '64',
  'ar.hudhaify': '128',
  'ar.ahmedajamy': '128',
  'ar.aymanswoaid': '64',
  'ar.hanirifai': '64',
  'ar.abdullahbasfar': '64',
  'ar.alafasy-2': '128',
  'ar.husary-2': '128',
  'ar.mahermuaiqly-2': '128',
  'ar.hudhaify-2': '128',
  'ar.husarymujawwad-2': '128',
  'ar.minshawi-2': '128',
  'ar.muhammadayyoub-2': '128',
  'ar.muhammadjibreel-2': '128',
  'en.walk': '192',
  'fa.hedayatfarfooladvand': '40',
  'ur.khan': '64',
};

// Verified EveryAyah-only reciters (avoid wasted 403 hits to cdn.islamic.network)
const EVERYAYAH_PRIMARY_RECITERS = new Set<string>([
  'ar.ibrahimakhbar',
  'ar.parhizgar',
  'ar.yasseraddussary',
  'ar.nasseralqatami',
  'ar.faresabbad',
  'ar.salahalbudair',
  'ar.alijaber',
  'ar.mahmoudalialbanna',
  'ar.mustafaismail',
  'ar.khalidqahtani',
  'ar.ghamadi',
  'ar.tablaway',
  'ar.muhammadabdulkareem',
  'ar.sahlyassin',
  'ar.akramalaqimy',
  'ar.abdullahmatroud',
  'ar.abdullahjuhani',
  'ar.salahbukhatir',
  'ar.nabilrifai',
  'ar.khalifaaltunaiji',
  'ar.azizalili',
  'ar.ahmedneana',
  'ar.husarymuallim',
  'ar.minshawiteacher',
  'warsh.ibrahimaldosary',
  'warsh.yassinaljazaery',
  'warsh.abdulbasit',
]);

// Verified spa5k/tafsir_api CDN slugs + alquran.cloud fallbacks
export const TAFSIR_SPA5K_SLUGS: Record<string, string> = {
  'ar.muyassar': 'ar-tafsir-muyassar',
  'ar.jalalayn': 'ar-tafsir-al-jalalayn',
  'ar.ibnkathir': 'ar-tafsir-ibn-kathir',
  'ar.saadi': 'ar-tafsir-as-saadi',
  'ar.tabari': 'ar-tafsir-al-tabari',
  'ar.qurtubi': 'ar-tafseer-al-qurtubi',
  'ar.baghawi': 'ar-tafseer-al-baghawi',
  'ar.waseet': 'ar-tafsir-al-wasit',
  'ar.miqbas': 'ar-tafseer-tanwir-al-miqbas',
  'ar.mukhtasar': 'ar-tafsir-al-mukhtasar',
  'ar.ibnashoor': 'ar-tafseer-tahrir-al-tanwir',
  'ar.razi': 'tafsir-al-razi',
  'ar.ibnuthaymeen': 'tafsir-ibn-uthaymeen',
  'ar.nasafi': 'tafsir-al-nasafi',
  'ar.baydawi': 'tafsir-al-baydawi',
  'ar.shawkani': 'fath-al-qadir-al-shawkani',
  'ar.adwaalbayan': 'adwa-al-bayan',
  'ar.bahrmuhit': 'al-bahr-al-muhit',
  'ar.durrmanthoor': 'al-durr-al-manthur',
  'ar.kashshaf': 'al-kashshaf-al-zamakhshari',
  'ar.tadabbur': 'tadabbur-wa-amal',
  'ar.siraj': 'asseraj-fi-bayan-gharib-alquran',
  'ar.irabmuyassar': 'al-i-rab-al-muyassar',
  'ar.ibnatiyyah': 'al-muharrar-al-wajiz-ibn-atiyyah',
  'ar.ibnjuzay': 'tafsir-ibn-juzay',
  'ar.ibnaljawzi': 'tafsir-ibn-al-jawzi',
  'ar.ibnalqayyim': 'tafsir-ibn-al-qayyim',
  'ar.alusi': 'tafsir-al-alusi',
  'ar.abialsuood': 'tafsir-abi-al-su-ood',
  'ar.mawardi': 'tafsir-al-mawardi',
  'ar.thaalibi': 'tafsir-al-tha-alibi',
  'ar.mathoor': 'mawsoo-at-al-tafsir-al-ma-thoor',
  'ar.nashr': 'al-nashr-li-ibn-al-jazari',
  'ar.qiraat': 'al-qira-at-al-mawsoo-ah-al-qur-aniyyah',
};

const ALQURAN_CLOUD_TAFSIRS = new Set<string>([
  'ar.muyassar',
  'ar.jalalayn',
  'ar.qurtubi',
  'ar.miqbas',
  'ar.waseet',
  'ar.baghawi',
]);

export interface TafsirSourceCandidate {
  url: string;
  format: 'spa5k' | 'alquran';
}

export function resolveTafsirSources(
  tafsirId: string,
  surahNum: number,
  ayahNum: number,
  customSpa5kSlug?: string
): TafsirSourceCandidate[] {
  if (!tafsirId || tafsirId === 'none' || tafsirId === 'ai.explanation') {
    return [];
  }

  const sources: TafsirSourceCandidate[] = [];
  const spa5kSlug = customSpa5kSlug || TAFSIR_SPA5K_SLUGS[tafsirId] || (tafsirId.startsWith('spa5k:') ? tafsirId.slice(6) : undefined);

  if (spa5kSlug) {
    sources.push({
      url: `https://cdn.jsdelivr.net/gh/spa5k/tafsir_api@main/tafsir/${spa5kSlug}/${surahNum}/${ayahNum}.json`,
      format: 'spa5k',
    });
  }

  if (ALQURAN_CLOUD_TAFSIRS.has(tafsirId)) {
    sources.push({
      url: `https://api.alquran.cloud/v1/ayah/${surahNum}:${ayahNum}/${tafsirId}`,
      format: 'alquran',
    });
  } else if (!spa5kSlug && /^[a-z]{2}\.[a-z0-9-]+$/i.test(tafsirId)) {
    sources.push({
      url: `https://api.alquran.cloud/v1/ayah/${surahNum}:${ayahNum}/${tafsirId}`,
      format: 'alquran',
    });
  }

  return sources;
}

const BASMALAH_PATTERNS = [
  /^[\uFEFF\s]*بِسْمِ\s+اللَّهِ\s+الرَّحْمَٰنِ\s+الرَّحِيمِ[\s\u06DD\u0660-\u0669]*/u,
  /^[\uFEFF\s]*بِسۡمِ\s+ٱللَّهِ\s+ٱلرَّحۡمَٰنِ\s+ٱلرَّحِيمِ[\s]*/u,
  /^[\uFEFF\s]*بِسْمِ\s+اللَّهِ\s+الرَّحْمَـٰنِ\s+الرَّحِيمِ[\s]*/u,
];

function stripLeadingBasmalah(text: string): string {
  let cleaned = text.replace(/^\uFEFF/, '');
  for (const pat of BASMALAH_PATTERNS) {
    if (pat.test(cleaned)) {
      const stripped = cleaned.replace(pat, '').trim();
      if (stripped.length > 0) return stripped;
    }
  }
  return cleaned.trim();
}

// Strip trailing embedded ayah numbers from KFGQPC JSON rows (e.g. "\u00A0١", "\u00A0٢٨٦", "۝١")
// so the UI circular ayah badge never shows duplicate numbers!
export function stripTrailingAyahNumber(text: string): string {
  return text
    .replace(/[\u00A0\s\u06DD]*[\u0660-\u0669\u06F0-\u06F90-9]+[\u00A0\s\u06DD]*$/u, '')
    .replace(/[\u00A0\s]*\u06DD[\u00A0\s]*$/u, '')
    .trim();
}

export function normalizeQuranDataset(data: unknown, qiraatId: string): Surah[] {
  if (!data) return [];

  // Case 1: Already in Surah[] format (e.g. quran-json@3.1.2 for Hafs or fallback!)
  if (
    Array.isArray(data) &&
    data.length > 0 &&
    typeof data[0] === 'object' &&
    data[0] !== null &&
    Array.isArray((data[0] as Surah).verses)
  ) {
    return (data as Surah[])
      .map((s) => ({
        id: Number(s.id),
        name: s.name || '',
        transliteration: s.transliteration || '',
        translation: s.translation || '',
        type: s.type || '',
        total_verses: s.verses?.length || s.total_verses || 0,
        verses: (s.verses || []).map((v) => ({
          id: Number(v.id),
          text: typeof v.text === 'string' ? stripTrailingAyahNumber(v.text.replace(/^\uFEFF/, '')) : '',
          translation: v.translation || '',
          transliteration: v.transliteration || '',
        })),
      }))
      .sort((a, b) => a.id - b.id);
  }

  // Case 2: KFGQPC flat rows format (e.g. warshData_v10.json, QaloonData_v10.json, ShoubaData08.json...)
  const rawRows: any[] = Array.isArray(data)
    ? data
    : Array.isArray((data as any)?.verses)
      ? (data as any).verses
      : [];

  if (rawRows.length === 0) return [];

  const surahsMap: Record<number, Surah> = {};
  for (const row of rawRows) {
    const surahNo = Number(row?.sura_no ?? row?.surah_no ?? row?.surah);
    const ayahNo = Number(row?.aya_no ?? row?.ayah_no ?? row?.ayah);
    if (!Number.isFinite(surahNo) || surahNo <= 0 || !Number.isFinite(ayahNo) || ayahNo <= 0) {
      continue;
    }

    if (!surahsMap[surahNo]) {
      surahsMap[surahNo] = {
        id: surahNo,
        name: String(row.sura_name_ar || row.surah_name_ar || `سورة ${surahNo}`).trim(),
        transliteration: String(row.sura_name_en || row.surah_name_en || '').trim(),
        translation: '',
        type: String(row.type || ''),
        total_verses: 0,
        verses: [],
      };
    }

    let text = typeof row.aya_text === 'string'
      ? row.aya_text
      : typeof row.aya_text_emlaey === 'string'
        ? row.aya_text_emlaey
        : typeof row.text === 'string'
          ? row.text
          : '';

    // Always remove embedded trailing KFGQPC ayah digits (prevents duplicate numbers next to badge!)
    text = stripTrailingAyahNumber(text.replace(/^\uFEFF/, ''));

    // Remove Basmalah prefix from Ayah 1 when UI renders Basmalah header separately
    if (ayahNo === 1 && surahNo !== 9 && (surahNo !== 1 || basmalahIsSeparateFromFatiha(qiraatId))) {
      text = stripLeadingBasmalah(text);
    }

    surahsMap[surahNo].verses.push({
      id: ayahNo,
      text,
      translation: '',
      transliteration: '',
    });
  }

  return Object.values(surahsMap)
    .sort((a, b) => a.id - b.id)
    .map((s) => {
      const sortedVerses = [...s.verses].sort((a, b) => a.id - b.id);
      return {
        ...s,
        verses: sortedVerses,
        total_verses: sortedVerses.length,
      };
    });
}

export function isForeignReciterId(reciterId: string): boolean {
  return /^(en|fr|ru|ur|zh|fa|kk|tr|uz)\./i.test(reciterId);
}

export function parseMp3QuranReciterId(reciterId: string): { reciterId: number; moshafId: number } | null {
  if (!reciterId.startsWith('mp3quran:')) return null;
  const parts = reciterId.split(':');
  if (parts.length !== 3) return null;
  const rId = Number(parts[1]);
  const mId = Number(parts[2]);
  if (!Number.isFinite(rId) || !Number.isFinite(mId)) return null;
  return { reciterId: rId, moshafId: mId };
}

export function getMp3QuranSurahUrl(server: string, surahNum: number): string {
  const normalizedServer = server.endsWith('/') ? server : `${server}/`;
  return `${normalizedServer}${String(surahNum).padStart(3, '0')}.mp3`;
}

export function surahAvailableInList(surahList: string | undefined, surahNum: number): boolean {
  if (!surahList) return true;
  const target = String(surahNum);
  return surahList.split(',').some((s) => s.trim() === target);
}

export interface ResolvedAudioUrls {
  mode: 'ayah' | 'surah';
  primaryUrl: string;
  fallbackUrl: string;
  mirrorUrl: string;
  skipBasmalah?: boolean;
}

export function resolveReciterAudioUrls(params: {
  reciterId: string;
  surahNum: number;
  ayahNum: number;
  globalAyah: number;
  mp3QuranReciters?: Reciter[];
  forBasmalah?: boolean;
}): ResolvedAudioUrls | null {
  const { reciterId, surahNum, ayahNum, globalAyah, mp3QuranReciters = [], forBasmalah = false } = params;
  if (!reciterId || reciterId === 'ai.reciter.pro' || reciterId === 'ai.reciter.free') {
    return null;
  }

  // Case 1: MP3Quran v3 full-surah reciters (covers all mutawatir narrations)
  if (reciterId.startsWith('mp3quran:')) {
    const reciter = mp3QuranReciters.find((r) => r.id === reciterId);
    if (!reciter?.server) return null;
    if (!surahAvailableInList(reciter.surahList, surahNum)) return null;
    const surahUrl = getMp3QuranSurahUrl(reciter.server, surahNum);
    return {
      mode: 'surah',
      primaryUrl: surahUrl,
      fallbackUrl: '',
      mirrorUrl: '',
      skipBasmalah: true,
    };
  }

  const sp = String(forBasmalah ? 1 : surahNum).padStart(3, '0');
  const ap = String(forBasmalah ? 1 : ayahNum).padStart(3, '0');
  const targetGlobal = forBasmalah ? 1 : globalAyah;
  const folder = EVERYAYAH_FOLDERS[reciterId];
  const everyAyahUrl = folder ? `https://everyayah.com/data/${folder}/${sp}${ap}.mp3` : '';
  const mirrorUrl = everyAyahUrl ? everyAyahUrl.replace('everyayah.com', 'mirrors.quranicaudio.com/everyayah') : '';
  const bitrate = ISLAMIC_NETWORK_BITRATES[reciterId];
  const islamicNetworkUrl = bitrate && !reciterId.startsWith('warsh.')
    ? `https://cdn.islamic.network/quran/audio/${bitrate}/${reciterId}/${targetGlobal}.mp3`
    : '';

  const preferEveryAyah = isForeignReciterId(reciterId) || EVERYAYAH_PRIMARY_RECITERS.has(reciterId) || !islamicNetworkUrl;
  const primaryUrl = preferEveryAyah ? (everyAyahUrl || islamicNetworkUrl) : islamicNetworkUrl;
  const fallbackUrl = preferEveryAyah ? islamicNetworkUrl : everyAyahUrl;

  if (!primaryUrl) return null;
  return {
    mode: 'ayah',
    primaryUrl,
    fallbackUrl: fallbackUrl !== primaryUrl ? fallbackUrl : '',
    mirrorUrl,
  };
}

const QIRAAT_MATCH_KEYWORDS: Record<string, string[]> = {
  hafs: ['حفص'],
  shuba: ['شعبة'],
  warsh: ['ورش'],
  qaloon: ['قالون'],
  'al-bazzi': ['البزي'],
  qunbul: ['قنبل'],
  'ad-douri': ['الدوري عن أبي عمرو'],
  alsusi: ['السوسي'],
  hisham: ['هشام'],
  'ibn-dhakwan': ['ابن ذكوان'],
  khalaf: ['خلف عن حمزة'],
  khallad: ['خلاد'],
  'abu-al-harith': ['أبو الحارث', 'ابو الحارث'],
  'ad-douri-kisai': ['الدوري عن الكسائي'],
  'ibn-wardan': ['ابن وردان'],
  'ibn-jummaz': ['ابن جماز'],
  ruways: ['رويس', 'يعقوب'],
  rawh: ['روح', 'يعقوب'],
  ishaq: ['إسحاق', 'اسحاق'],
  idris: ['إدريس', 'ادريس'],
};

export function reciterMatchesQiraat(reciter: Reciter, qiraatId: string): boolean {
  if (qiraatId === 'warsh' && reciter.id.startsWith('warsh.')) return true;
  if (qiraatId === 'hafs' && (!reciter.riwayah || reciter.riwayah.includes('حفص')) && !reciter.id.startsWith('warsh.')) {
    return true;
  }
  const keywords = QIRAAT_MATCH_KEYWORDS[qiraatId] || [];
  if (keywords.length === 0) return false;
  const riwayahText = reciter.riwayah || '';
  return keywords.some((kw) => riwayahText.includes(kw));
}

const CATALOG_TRANSIENT_COOLDOWN_MS = 30 * 1000; // 30 seconds on transient network errors

const inMemoryRecitersCache = { data: null as Reciter[] | null, savedAt: 0 };
const inMemoryTranslationsCache = { data: null as Translation[] | null, savedAt: 0 };
const inMemoryTafsirsCache = { data: null as Tafsir[] | null, savedAt: 0 };

let inFlightRecitersPromise: Promise<Reciter[]> | null = null;
let inFlightTranslationsPromise: Promise<Translation[]> | null = null;
let inFlightTafsirsPromise: Promise<Tafsir[]> | null = null;

async function fetchJsonWithTimeout(url: string, timeoutMs = 12000): Promise<any> {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);
  try {
    const res = await fetch(url, { signal: controller.signal });
    if (!res.ok) throw new Error(`HTTP ${res.status}`);
    return await res.json();
  } finally {
    clearTimeout(timer);
  }
}

function readCachedJson<T>(key: string, ttlMs: number): T | null {
  try {
    if (typeof window === 'undefined' || !window.localStorage) return null;
    const raw = window.localStorage.getItem(key);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as { savedAt: number; data: T };
    if (!parsed || typeof parsed.savedAt !== 'number') return null;
    if (Date.now() - parsed.savedAt > ttlMs) return null;
    return parsed.data;
  } catch {
    return null;
  }
}

function writeCachedJson<T>(key: string, data: T): void {
  try {
    if (typeof window === 'undefined' || !window.localStorage) return;
    window.localStorage.setItem(key, JSON.stringify({ savedAt: Date.now(), data }));
  } catch {
    // Storage quota full or disabled — in-memory cache still preserves the catalog
  }
}

function isOnCooldown(key: string): boolean {
  try {
    if (typeof window === 'undefined' || !window.localStorage) return false;
    const raw = Number(window.localStorage.getItem(key) || '0');
    return Number.isFinite(raw) && raw > Date.now();
  } catch {
    return false;
  }
}

function setCooldown(key: string, durationMs = CATALOG_TRANSIENT_COOLDOWN_MS): void {
  try {
    if (typeof window === 'undefined' || !window.localStorage) return;
    window.localStorage.setItem(key, String(Date.now() + durationMs));
  } catch {
    // Ignore
  }
}

function clearCooldown(key: string): void {
  try {
    if (typeof window === 'undefined' || !window.localStorage) return;
    window.localStorage.removeItem(key);
  } catch {
    // Ignore
  }
}

export async function fetchLiveMp3QuranReciters(forceRefresh = false): Promise<Reciter[]> {
  if (!forceRefresh) {
    if (
      inMemoryRecitersCache.data &&
      inMemoryRecitersCache.data.length > 0 &&
      Date.now() - inMemoryRecitersCache.savedAt < CATALOG_CACHE_TTL_MS
    ) {
      return inMemoryRecitersCache.data;
    }
    const cached = readCachedJson<Reciter[]>(MP3QURAN_CACHE_KEY, CATALOG_CACHE_TTL_MS);
    if (cached && cached.length > 0) {
      inMemoryRecitersCache.data = cached;
      inMemoryRecitersCache.savedAt = Date.now();
      return cached;
    }
    if (isOnCooldown(MP3QURAN_COOLDOWN_KEY)) return [];
    if (inFlightRecitersPromise) return inFlightRecitersPromise;
  } else {
    clearCooldown(MP3QURAN_COOLDOWN_KEY);
  }

  const promise = (async () => {
    try {
      const json = await fetchJsonWithTimeout('https://www.mp3quran.net/api/v3/reciters?language=ar', 15000);
      const list: Reciter[] = [];
      for (const r of json?.reciters || []) {
        const moshafs = Array.isArray(r?.moshaf) ? r.moshaf : [];
        for (const m of moshafs) {
          if (!m?.server || !r?.name) continue;
          const moshafLabel = String(m.name || '').trim();
          list.push({
            id: `mp3quran:${r.id}:${m.id}`,
            name: moshafLabel ? `${r.name} — ${moshafLabel}` : String(r.name),
            source: 'mp3quran',
            riwayah: moshafLabel,
            server: String(m.server),
            surahList: typeof m.surah_list === 'string' ? m.surah_list : undefined,
            surahTotal: Number(m.surah_total) || undefined,
          });
        }
      }
      list.sort((a, b) => a.name.localeCompare(b.name, 'ar'));
      if (list.length > 0) {
        inMemoryRecitersCache.data = list;
        inMemoryRecitersCache.savedAt = Date.now();
        clearCooldown(MP3QURAN_COOLDOWN_KEY);
        writeCachedJson(MP3QURAN_CACHE_KEY, list);
      }
      return list;
    } catch {
      setCooldown(MP3QURAN_COOLDOWN_KEY);
      return inMemoryRecitersCache.data || [];
    } finally {
      inFlightRecitersPromise = null;
    }
  })();

  inFlightRecitersPromise = promise;
  return promise;
}

const LANGUAGE_LABELS: Record<string, string> = {
  ar: 'العربية',
  en: 'English',
  fr: 'Français',
  es: 'Español',
  ur: 'اردو',
  tr: 'Türkçe',
  id: 'Bahasa Indonesia',
  ms: 'Bahasa Melayu',
  ru: 'Русский',
  de: 'Deutsch',
  zh: '中文',
  fa: 'فارسی',
  bn: 'বাংলা',
  hi: 'हिन्दी',
  it: 'Italiano',
  nl: 'Nederlands',
  pt: 'Português',
  sv: 'Svenska',
  no: 'Norsk',
  pl: 'Polski',
  ro: 'Română',
  cs: 'Čeština',
  bg: 'Български',
  sq: 'Shqip',
  bs: 'Bosanski',
  az: 'Azərbaycan',
  uz: 'Oʻzbek',
  ku: 'کوردی',
  ja: '日本語',
  ko: '한국어',
  th: 'ไทย',
  ta: 'தமிழ்',
  sw: 'Kiswahili',
  ha: 'Hausa',
  so: 'Soomaali',
  ps: 'پښتو',
  am: 'አማርኛ',
  ce: 'Нохчийн',
  ber: 'Tamazight',
  tt: 'Татарча',
  tg: 'Тоҷикӣ',
  dv: 'ދިވެހި',
  ml: 'മലയാളം',
  si: 'සිංහල',
  ug: 'ئۇيغۇرچە',
  sd: 'سنڌي',
};

export const TAFSIR_LANGUAGE_LABELS: Record<string, string> = {
  arabic: 'العربية',
  english: 'English',
  urdu: 'اردو',
  bengali: 'বাংলা',
  turkish: 'Türkçe',
  french: 'Français',
  russian: 'Русский',
  persian: 'فارسی',
  indonesian: 'Bahasa Indonesia',
  kurdish: 'کوردی',
  bosnian: 'Bosanski',
  albanian: 'Shqip',
  spanish: 'Español',
  italian: 'Italiano',
  hindi: 'हिन्दी',
  chinese: '中文',
  japanese: '日本語',
  thai: 'ไทย',
  tamil: 'தமிழ்',
  telugu: 'తెలుగు',
  malayalam: 'മലയാളം',
  sinhala: 'සිංහල',
  pashto: 'پښتو',
  uighur: 'ئۇيغۇرچە',
  azeri: 'Azərbaycan',
  uzbek: 'Oʻzbek',
  kyrgyz: 'Кыргызча',
  serbian: 'Srpski',
  tagalog: 'Tagalog',
  vietnamese: 'Tiếng Việt',
  assamese: 'অসমীয়া',
  'central khmer': 'ភាសាខ្មែរ',
  fulah: 'Fulfulde',
};

export function isArabicTafsir(tafsir: Tafsir): boolean {
  if (tafsir.id === 'none' || tafsir.id === 'ai.explanation') return true;
  if (!tafsir.language) return true;
  const lang = tafsir.language.toLowerCase();
  return lang === 'ar' || lang === 'arabic';
}

export async function fetchLiveAlQuranTranslations(
  baseTranslations: Translation[],
  forceRefresh = false
): Promise<Translation[]> {
  if (!forceRefresh) {
    if (
      inMemoryTranslationsCache.data &&
      inMemoryTranslationsCache.data.length > baseTranslations.length &&
      Date.now() - inMemoryTranslationsCache.savedAt < CATALOG_CACHE_TTL_MS
    ) {
      return inMemoryTranslationsCache.data;
    }
    const cached = readCachedJson<Translation[]>(TRANSLATIONS_CACHE_KEY, CATALOG_CACHE_TTL_MS);
    if (cached && cached.length > baseTranslations.length) {
      inMemoryTranslationsCache.data = cached;
      inMemoryTranslationsCache.savedAt = Date.now();
      return cached;
    }
    if (isOnCooldown(TRANSLATIONS_COOLDOWN_KEY)) return baseTranslations;
    if (inFlightTranslationsPromise) return inFlightTranslationsPromise;
  } else {
    clearCooldown(TRANSLATIONS_COOLDOWN_KEY);
  }

  const promise = (async () => {
    try {
      const json = await fetchJsonWithTimeout('https://api.alquran.cloud/v1/edition/type/translation', 12000);
      const seen = new Set(baseTranslations.map((t) => t.id));
      const merged: Translation[] = [...baseTranslations];
      for (const e of json?.data || []) {
        if (e?.format !== 'text' || !e?.identifier || seen.has(e.identifier)) continue;
        seen.add(e.identifier);
        const lang = String(e.language || '').toLowerCase();
        const langLabel = LANGUAGE_LABELS[lang] || lang.toUpperCase();
        const editionName = e.name || e.englishName || e.identifier;
        merged.push({
          id: e.identifier,
          name: `${langLabel} — ${editionName}`,
          language: lang,
        });
      }
      if (merged.length > baseTranslations.length) {
        inMemoryTranslationsCache.data = merged;
        inMemoryTranslationsCache.savedAt = Date.now();
        clearCooldown(TRANSLATIONS_COOLDOWN_KEY);
        writeCachedJson(TRANSLATIONS_CACHE_KEY, merged);
      }
      return merged;
    } catch {
      setCooldown(TRANSLATIONS_COOLDOWN_KEY);
      return inMemoryTranslationsCache.data || baseTranslations;
    } finally {
      inFlightTranslationsPromise = null;
    }
  })();

  inFlightTranslationsPromise = promise;
  return promise;
}

export async function fetchLiveSpa5kTafsirs(
  baseTafsirs: Tafsir[],
  forceRefresh = false
): Promise<Tafsir[]> {
  if (!forceRefresh) {
    if (
      inMemoryTafsirsCache.data &&
      inMemoryTafsirsCache.data.length > baseTafsirs.length &&
      Date.now() - inMemoryTafsirsCache.savedAt < CATALOG_CACHE_TTL_MS
    ) {
      return inMemoryTafsirsCache.data;
    }
    const cached = readCachedJson<Tafsir[]>(TAFSIRS_CACHE_KEY, CATALOG_CACHE_TTL_MS);
    if (cached && cached.length > baseTafsirs.length && cached.some((t) => t.language && t.language !== 'ar')) {
      inMemoryTafsirsCache.data = cached;
      inMemoryTafsirsCache.savedAt = Date.now();
      return cached;
    }
    if (isOnCooldown(TAFSIRS_COOLDOWN_KEY)) return baseTafsirs;
    if (inFlightTafsirsPromise) return inFlightTafsirsPromise;
  } else {
    clearCooldown(TAFSIRS_COOLDOWN_KEY);
  }

  const promise = (async () => {
    try {
      const list = await fetchJsonWithTimeout('https://cdn.jsdelivr.net/gh/spa5k/tafsir_api@main/tafsir/editions.json', 12000);
      const knownSlugs = new Set([
        ...Object.values(TAFSIR_SPA5K_SLUGS),
        ...baseTafsirs.map((t) => t.spa5kSlug).filter(Boolean),
      ]);
      const arabicExtra: Tafsir[] = [];
      const otherLangExtra: Tafsir[] = [];

      for (const e of Array.isArray(list) ? list : []) {
        const slug = String(e?.slug || '').trim();
        if (!slug || knownSlugs.has(slug)) continue;
        knownSlugs.add(slug);

        const rawLang = String(e?.language_name || e?.language || '').trim().toLowerCase();
        const isArabic = rawLang === 'arabic' || slug.startsWith('ar-');
        const rawName = String(e?.name || slug).trim();
        const author = e?.author_name ? String(e.author_name).trim() : undefined;

        if (isArabic) {
          arabicExtra.push({
            id: `spa5k:${slug}`,
            name: rawName,
            spa5kSlug: slug,
            source: 'spa5k',
            author,
            language: 'ar',
          });
        } else {
          const langLabel = TAFSIR_LANGUAGE_LABELS[rawLang] || (rawLang ? rawLang.charAt(0).toUpperCase() + rawLang.slice(1) : 'Global');
          otherLangExtra.push({
            id: `spa5k:${slug}`,
            name: `${langLabel} — ${rawName}`,
            spa5kSlug: slug,
            source: 'spa5k',
            author,
            language: rawLang || 'other',
          });
        }
      }

      arabicExtra.sort((a, b) => a.name.localeCompare(b.name, 'ar'));
      otherLangExtra.sort((a, b) => a.name.localeCompare(b.name, 'en'));

      const merged: Tafsir[] = [
        ...baseTafsirs.map((t) => (t.language ? t : { ...t, language: 'ar' })),
        ...arabicExtra,
        ...otherLangExtra,
      ];

      if (merged.length > baseTafsirs.length) {
        inMemoryTafsirsCache.data = merged;
        inMemoryTafsirsCache.savedAt = Date.now();
        clearCooldown(TAFSIRS_COOLDOWN_KEY);
        writeCachedJson(TAFSIRS_CACHE_KEY, merged);
      }
      return merged;
    } catch {
      setCooldown(TAFSIRS_COOLDOWN_KEY);
      return inMemoryTafsirsCache.data || baseTafsirs;
    } finally {
      inFlightTafsirsPromise = null;
    }
  })();

  inFlightTafsirsPromise = promise;
  return promise;
}
