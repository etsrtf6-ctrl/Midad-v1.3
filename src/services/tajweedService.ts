/**
 * tajweedService.ts
 * خدمة مصحف أحكام التجويد الملون الشاملة والمحققة
 * تدعم تنسيق القرآن المجود المعتمد عالمياً (quran-tajweed) والنص العثماني الخام لكافة الروايات (حفص، ورش، قالون، إلخ).
 */

export interface TajweedRuleInfo {
  id: string;
  tag?: string;
  name: string;
  colorName: string;
  colorHex: string;
  class: string;
  description: string;
  example: string;
}

export const TAJWEED_RULES: TajweedRuleInfo[] = [
  {
    id: 'madd-lazim',
    tag: 'm',
    name: 'المد اللازم (6 حركات)',
    colorName: 'أحمر داكن / قرمزي',
    colorHex: '#dc2626',
    class: 'tajweed-madd-lazim',
    description: 'يمد 6 حركات وجوباً عند وقوع سكون أصلي أو شدة بعد حرف المد (مثل: الضَّآلِّينَ، الٓمٓ).',
    example: 'الضَّآلِّينَ'
  },
  {
    id: 'madd-wajib',
    tag: 'o',
    name: 'المد الواجب المتصل والمنفصل (4-5 حركات)',
    colorName: 'أحمر فاقع',
    colorHex: '#ef4444',
    class: 'tajweed-madd-wajib',
    description: 'يمد 4 أو 5 حركات لوجود الهمزة بعد حرف المد متصلة في كلمة أو منفصلة (مثل: جَآءَ، السَّمَآءِ، بِمَآ أُنزِلَ).',
    example: 'السَّمَآءِ'
  },
  {
    id: 'madd-arid',
    tag: 'p',
    name: 'المد العارض للسكون واللين (2-4-6 حركات)',
    colorName: 'برتقالي عنبري دافئ',
    colorHex: '#d97706',
    class: 'tajweed-madd-arid',
    description: 'مد الحرف قبل الأخير عند الوقف في أواخر الآيات (مثل: الرَّحِيمِ، الْعَالَمِينَ، نَسْتَعِينُ).',
    example: 'الرَّحِيمِ'
  },
  {
    id: 'ghunnah',
    tag: 'g',
    name: 'الغنة المشددة (حركتان)',
    colorName: 'أخضر زمردي عميق',
    colorHex: '#059669',
    class: 'tajweed-ghunnah',
    description: 'صوت رخيم يخرج من الخيشوم بمقدار حركتين في النون والميم المشددتين (مثل: إِنَّ، عَمَّ، النَّاسِ).',
    example: 'إِنَّ'
  },
  {
    id: 'ikhfa',
    tag: 'f',
    name: 'الإخفاء الحقيقي والشفوي (حركتان)',
    colorName: 'أخضر عشبي',
    colorHex: '#16a34a',
    class: 'tajweed-ikhfa',
    description: 'ستر النون الساكنة أو التنوين عند حروف الإخفاء الـ 15، أو الميم الساكنة قبل الباء (مثل: أَنفُسَهُمْ، كُنتُمْ، مِن قَبْلِ).',
    example: 'مِن قَبْلِ'
  },
  {
    id: 'iqlab',
    tag: 'i',
    name: 'الإقلاب (حركتان)',
    colorName: 'أزرق سماوي',
    colorHex: '#0284c7',
    class: 'tajweed-iqlab',
    description: 'قلب النون الساكنة أو التنوين ميماً مخفاة بغنة عند ملاقاتها لحرف الباء (مثل: مِۢ بَعْدِ، أَنۢبِئْهُم).',
    example: 'مِۢ بَعْدِ'
  },
  {
    id: 'idgham-ghunnah',
    tag: 'a',
    name: 'الإدغام بغنة (حركتان)',
    colorName: 'برتقالي ناصع',
    colorHex: '#ea580c',
    class: 'tajweed-idgham-ghunnah',
    description: 'إدخال النون الساكنة أو التنوين في حروف (يَنْمُو) مع إبقاء الغنة (مثل: مَن يَقُولُ، هُدًى وَرَحْمَةٌ).',
    example: 'مَن يَقُولُ'
  },
  {
    id: 'idgham-no-ghunnah',
    tag: 'u',
    name: 'الإدغام بغير غنة',
    colorName: 'رمادي رصاصي',
    colorHex: '#64748b',
    class: 'tajweed-idgham-no-ghunnah',
    description: 'إدخال النون الساكنة أو التنوين في اللام والراء إدخالاً تاماً دون غنة (مثل: مِن لَّدُنْهُ، مِن رَّبِّهِمْ).',
    example: 'مِن لَّدُنْهُ'
  },
  {
    id: 'qalqalah',
    tag: 'q',
    name: 'القلقلة (صغرى وكبرى)',
    colorName: 'أزرق ناصع',
    colorHex: '#2563eb',
    class: 'tajweed-qalqalah',
    description: 'اضطراب واهتزاز المخرج عند النطق بحروف (قُطْبُ جَدٍّ) ساكنة أو موقوفاً عليها (مثل: يَقْطَعُونَ، الْفَلَقِ، أَحَدٌ).',
    example: 'الْفَلَقِ'
  },
  {
    id: 'silent',
    tag: 's',
    name: 'حروف تسقط وصلاً ولا تلفظ',
    colorName: 'رمادي خافت',
    colorHex: '#94a3b8',
    class: 'tajweed-silent',
    description: 'الحروف المكتوبة التي لا تُنطق وصلاً كهمزة الوصل واللام الشمسية وألف الجماعة (مثل: بِسْمِ ٱللَّهِ، قَالُواْ).',
    example: 'بِسْمِ ٱللَّهِ'
  }
];

// Map of canonical single-letter tags from standard Mushaf Tajweed format
const TAG_META: Record<string, { class: string; title: string }> = {
  m: { class: 'tajweed-madd-lazim', title: 'مد لازم (6 حركات)' },
  o: { class: 'tajweed-madd-wajib', title: 'مد واجب متصل أو جائز منفصل (4-5 حركات)' },
  p: { class: 'tajweed-madd-arid', title: 'مد عارض للسكون أو لين (2-4-6 حركات)' },
  g: { class: 'tajweed-ghunnah', title: 'غنة مشددة (حركتان)' },
  f: { class: 'tajweed-ikhfa', title: 'إخفاء حقيقي (حركتان)' },
  c: { class: 'tajweed-ikhfa-shafawi', title: 'إخفاء شفوي (حركتان)' },
  i: { class: 'tajweed-iqlab', title: 'إقلاب (حركتان)' },
  a: { class: 'tajweed-idgham-ghunnah', title: 'إدغام بغنة (حركتان)' },
  u: { class: 'tajweed-idgham-no-ghunnah', title: 'إدغام بغير غنة' },
  w: { class: 'tajweed-idgham-mithlayn', title: 'إدغام متماثلين / شفوي' },
  d: { class: 'tajweed-idgham-mutajanis', title: 'إدغام متجانسين ومتقاربين' },
  q: { class: 'tajweed-qalqalah', title: 'قلقلة (ق، ط، ب، ج، د)' },
  h: { class: 'tajweed-hamzat-wasl', title: 'همزة وصل تسقط وصلاً' },
  l: { class: 'tajweed-lam-shamsiyya', title: 'لام شمسية مدغمة' },
  s: { class: 'tajweed-silent', title: 'حرف لا يُلفظ وصلاً' },
  n: { class: 'tajweed-dagger', title: 'ألف خنجرية / علامة ضبط' },
};

// In-memory cache for loaded authentic Tajweed Quran data
let tajweedQuranCache: Map<string, string> | null = null;
let tajweedLoadingPromise: Promise<Map<string, string>> | null = null;

/**
 * Preloads or retrieves the authentic Tajweed Quran (all 114 surahs) instantly
 */
export async function loadFullTajweedQuran(): Promise<Map<string, string>> {
  if (tajweedQuranCache) return tajweedQuranCache;
  if (tajweedLoadingPromise) return tajweedLoadingPromise;

  tajweedLoadingPromise = (async () => {
    try {
      // 1. Try local bundled dataset (fastest, zero-latency)
      const res = await fetch('/data/quran-tajweed.json');
      if (res.ok) {
        const json = await res.json();
        const map = new Map<string, string>();
        const surahs = json?.data?.surahs || [];
        for (const s of surahs) {
          const sNum = s.number;
          for (const a of s.ayahs || []) {
            map.set(`${sNum}:${a.numberInSurah}`, a.text);
          }
        }
        tajweedQuranCache = map;
        return map;
      }
    } catch (e) {
      console.warn('Local quran-tajweed.json fetch failed, falling back to remote CDN:', e);
    }

    try {
      // 2. Fallback to AlQuran.cloud API
      const res = await fetch('https://api.alquran.cloud/v1/quran/quran-tajweed');
      if (res.ok) {
        const json = await res.json();
        const map = new Map<string, string>();
        const surahs = json?.data?.surahs || [];
        for (const s of surahs) {
          const sNum = s.number;
          for (const a of s.ayahs || []) {
            map.set(`${sNum}:${a.numberInSurah}`, a.text);
          }
        }
        tajweedQuranCache = map;
        return map;
      }
    } catch (err) {
      console.error('Remote quran-tajweed fetch failed:', err);
    }

    // Return empty map on total network failure; applyTajweed will fallback to regex engine
    const empty = new Map<string, string>();
    tajweedQuranCache = empty;
    return empty;
  })();

  return tajweedLoadingPromise;
}

/**
 * Synchronous accessor for preloaded authentic Tajweed ayah text
 */
export function getTajweedTextForAyah(surahNumber: number, ayahNumberInSurah: number): string | null {
  if (!tajweedQuranCache) {
    // Trigger lazy preload in background
    loadFullTajweedQuran().catch(() => {});
    return null;
  }
  return tajweedQuranCache.get(`${surahNumber}:${ayahNumberInSurah}`) || null;
}

/**
 * Injects preloaded Tajweed data directly into cache (used for tests and bootstrapping)
 */
export function setTajweedCache(map: Map<string, string>) {
  tajweedQuranCache = map;
}

/**
 * Parses bracketed Tajweed tags (e.g. `[h:1[ٱ]`, `[m[َا]ٓ`, `[p[ِي]مِ`) into colored accessible spans.
 */
function parseTaggedTajweed(text: string): string {
  let processed = text;
  let iterations = 0;
  // Handle nested tags from inside out
  while (/\[([a-z])(?::\d+)?\[([^\[\]]*)\]/g.test(processed) && iterations < 8) {
    iterations++;
    processed = processed.replace(/\[([a-z])(?::\d+)?\[([^\[\]]*)\]/g, (_match, tag, inner) => {
      const meta = TAG_META[tag];
      if (!meta || tag === 'n') {
        return inner; // 'n' is normal small dagger alif
      }
      return `<span class="${meta.class}" title="${meta.title}">${inner}</span>`;
    });
  }
  return processed;
}

/**
 * Phonetic regex engine for raw untagged Uthmani text (Warsh, Qaloon, Shouba, or offline text).
 * Carefully designed to prevent false positives and reflect verified scholarly rules.
 */
function applyRawUthmaniTajweed(text: string): string {
  let processed = text;
  const placeholders: { id: string; html: string }[] = [];

  const addMatch = (matchedText: string, className: string, title: string) => {
    const id = `__TAJWEED_MATCH_${placeholders.length}__`;
    placeholders.push({
      id,
      html: `<span class="${className}" title="${title}">${matchedText}</span>`,
    });
    return id;
  };

  // 1. Hamzat Wasl (ٱ)
  processed = processed.replace(/(\u0671)/g, (m) => addMatch(m, 'tajweed-hamzat-wasl', 'همزة وصل تسقط وصلاً'));

  // 2. Lam Shamsiyya (اللام الشمسية المدغمة فيما بعدها)
  processed = processed.replace(/([\u0627\u0671]\u0644)(?=[\u062A\u062B\u062F\u0630\u0631\u0632\u0633\u0634\u0635\u0636\u0637\u0638\u0644\u0646][\u0610-\u061A\u064B-\u065F\u0670\u06D6-\u06ED]*\u0651)/g, (_m, al) => {
    return al[0] + addMatch(al[1], 'tajweed-lam-shamsiyya', 'لام شمسية مدغمة');
  });

  // 3. Silent plural Alif (واْ) with zero rounded
  processed = processed.replace(/([\u0648][\u0627][\u06DF])/g, (_m) => {
    return _m[0] + addMatch(_m.slice(1), 'tajweed-silent', 'ألف تفريق تسقط وصلاً ووقفاً');
  });

  // 4. Madd Lazim (المد اللازم 6 حركات: حرف مد يعلوه مدة يليه حرف مشدد أو فواتح السور)
  processed = processed.replace(/((?:[\u0627\u0648\u064A\u0670][\u0653\u06E4]|[\u0622])[\u0610-\u061A\u064B-\u065F\u0670\u06D6-\u06ED]*(?=[^\s\u0610-\u061A\u064B-\u065F\u0670\u06D6-\u06ED][\u0610-\u061A\u064B-\u065F\u0670\u06D6-\u06ED]*\u0651))/gu, (m) => {
    return addMatch(m, 'tajweed-madd-lazim', 'مد لازم (6 حركات)');
  });

  // 5. Madd Wajib & Jaiz (المد الواجب والمنفصل 4-5 حركات: حرف مد يعلوه مدة)
  processed = processed.replace(/((?:[\u0627\u0648\u064A\u0670][\u0653\u06E4]|[\u0622])[\u0610-\u061A\u064B-\u065F\u0670\u06D6-\u06ED]*)/gu, (m) => {
    return addMatch(m, 'tajweed-madd-wajib', 'مد واجب متصل أو جائز منفصل (4-5 حركات)');
  });

  // 6. Ghunnah Mushaddadah (الغنة المشددة في النون والميم: نّ، مّ)
  processed = processed.replace(/([\u0646\u0645]\u0651[\u0610-\u061A\u064B-\u065F\u0670\u06D6-\u06ED]*)/gu, (m) => {
    return addMatch(m, 'tajweed-ghunnah', 'غنة مشددة (حركتان)');
  });

  // 7. Iqlab (الإقلاب: نون أو تنوين مع ميم صغيرة)
  processed = processed.replace(/((?:[\u0646][\u0610-\u061A\u064B-\u065F\u0670\u06D6-\u06ED]*\u06E2|[\u064B\u064C\u064D]?\u06E2)[\u0610-\u061A\u064B-\u065F\u0670\u06D6-\u06ED]*\s*[\u0628][\u0610-\u061A\u064B-\u065F\u0670\u06D6-\u06ED]*)/gu, (m) => {
    return addMatch(m, 'tajweed-iqlab', 'إقلاب (حركتان)');
  });

  // 8. Ikhfa Haqiqi (الإخفاء الحقيقي: نون ساكنة أو تنوين متبوع بأحد أحرف الإخفاء الـ 15)
  processed = processed.replace(/((?:[\u0646](?:[\u0652\u06E1]?)|[\u064B\u064C\u064D])\s*[صذثكجشقسدطزفتضظ][\u0610-\u061A\u064B-\u065F\u0670\u06D6-\u06ED]*)/gu, (m) => {
    return addMatch(m, 'tajweed-ikhfa', 'إخفاء حقيقي (حركتان)');
  });

  // 9. Ikhfa Shafawi (الإخفاء الشفوي: ميم ساكنة تليها باء)
  processed = processed.replace(/([\u0645](?:[\u0652\u06E1]?)\s+[\u0628][\u0610-\u061A\u064B-\u065F\u0670\u06D6-\u06ED]*)/gu, (m) => {
    return addMatch(m, 'tajweed-ikhfa-shafawi', 'إخفاء شفوي (حركتان)');
  });

  // 10. Idgham bi Ghunnah (الإدغام بغنة: نون أو تنوين متبوع بأحد حروف يَنْمُو المشددة)
  processed = processed.replace(/((?:[\u0646](?:[\u0652\u06E1]?)|[\u064B\u064C\u064D])\s*[ينمو][\u0610-\u061A\u064B-\u065F\u0670\u06D6-\u06ED]*\u0651[\u0610-\u061A\u064B-\u065F\u0670\u06D6-\u06ED]*)/gu, (m) => {
    return addMatch(m, 'tajweed-idgham-ghunnah', 'إدغام بغنة (حركتان)');
  });

  // 11. Idgham bi Ghayr Ghunnah (الإدغام بغير غنة: نون أو تنوين متبوع بـ ل أو ر المشددة)
  processed = processed.replace(/((?:[\u0646](?:[\u0652\u06E1]?)|[\u064B\u064C\u064D])\s*[لر][\u0610-\u061A\u064B-\u065F\u0670\u06D6-\u06ED]*\u0651[\u0610-\u061A\u064B-\u065F\u0670\u06D6-\u06ED]*)/gu, (m) => {
    return addMatch(m, 'tajweed-idgham-no-ghunnah', 'إدغام بغير غنة');
  });

  // 12. Qalqalah (القلقلة في قطب جد: ساكنة أو عند الوقف في أواخر الكلمات والآيات)
  processed = processed.replace(/([قطبجد](?:[\u0652\u06E1]|[\u0610-\u061A\u064B-\u065F\u0670\u06D6-\u06ED]*(?=[\s۝ۖۗۚۘۙۜ\d\u06DD]+|$)))/gu, (m) => {
    return addMatch(m, 'tajweed-qalqalah', 'قلقلة (ق، ط، ب، ج، د)');
  });

  // 13. Madd Arid lil Sukun (المد العارض للسكون في حرف العلة قبل الأخير في الكلمة عند الوقف)
  processed = processed.replace(/([\u0627\u0648\u064A\u0670][\u0610-\u061A\u064B-\u065F\u0670\u06D6-\u06ED]*(?=[^\s\u0610-\u061A\u064B-\u065F\u0670\u06D6-\u06ED][\u0610-\u061A\u064B-\u065F\u0670\u06D6-\u06ED]*(?:[\s۝ۖۗۚۘۙۜ\d\u06DD]+|$)))/gu, (m) => {
    return addMatch(m, 'tajweed-madd-arid', 'مد عارض للسكون (2-4-6 حركات)');
  });

  // Replace all placeholders back with their stylized HTML
  placeholders.forEach(({ id, html }) => {
    processed = processed.replace(id, html);
  });

  return processed;
}

/**
 * Main Tajweed Application Function
 * Handles both tagged text (`[tag[...]`) and raw Arabic text seamlessly and instantly.
 */
export const applyTajweed = (text: string): string => {
  if (!text) return '';

  // 1. If text has standard bracketed Tajweed tags, parse them directly with 100% precision
  if (/\[[a-z](?::\d+)?\[/i.test(text)) {
    return parseTaggedTajweed(text);
  }

  // 2. Otherwise apply the comprehensive phonetic Uthmani rules
  return applyRawUthmaniTajweed(text);
};
