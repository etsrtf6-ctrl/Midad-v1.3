import test from 'node:test';
import assert from 'node:assert/strict';
import {
  ARABIC_FONTS,
  DEFAULT_QURAN_FONT_FAMILY,
  DEFAULT_QURAN_FONT_SIZE,
  DEFAULT_QURAN_TAFSIR,
  DEFAULT_QURAN_TAJWEED,
  DEFAULT_QURAN_TRANSLATION,
  EVERYAYAH_FOLDERS,
  ISLAMIC_NETWORK_BITRATES,
  basmalahIsSeparateFromFatiha,
  getArabicFontCss,
  getMp3QuranSurahUrl,
  getMushafPageImageCandidates,
  getMushafPageImageUrl,
  getRevelationLabelAr,
  getSurahStartPage,
  getTajweedMushafPageImageUrls,
  hasMushafPageImages,
  isArabicTafsir,
  isForeignReciterId,
  matchesSurahRevelationFilter,
  normalizeQuranDataset,
  parseMp3QuranReciterId,
  reciterMatchesQiraat,
  resolveReciterAudioUrls,
  resolveTafsirSources,
  stripTrailingAyahNumber,
  surahAvailableInList,
  TAFSIR_LANGUAGE_LABELS,
} from './quranCatalog';
import { QIRAAT, QURAN_TEXT_URLS, RECITERS, TAFASIR, TRANSLATIONS } from '../constants';

test('first-time Quran settings defaults match user brief', () => {
  assert.equal(DEFAULT_QURAN_FONT_SIZE, 12);
  assert.equal(DEFAULT_QURAN_TAFSIR, 'none');
  assert.equal(DEFAULT_QURAN_TRANSLATION, 'none');
  assert.equal(DEFAULT_QURAN_TAJWEED, false);
  assert.ok(DEFAULT_QURAN_FONT_FAMILY.startsWith('font-'));
});

test('ARABIC_FONTS includes all KFGQPC Mushaf fonts and broad Arabic library', () => {
  const ids = new Set(ARABIC_FONTS.map((f) => f.id));
  assert.equal(ids.size, ARABIC_FONTS.length, 'font ids must be unique');
  assert.ok(ARABIC_FONTS.length >= 70, `expected >=70 fonts, got ${ARABIC_FONTS.length}`);
  for (const required of [
    'font-kfgqpc-hafs',
    'font-kfgqpc-hafs-smart',
    'font-kfgqpc-warsh',
    'font-kfgqpc-qaloon',
    'font-kfgqpc-shouba',
    'font-kfgqpc-bazzi',
    'font-kfgqpc-qumbul',
    'font-kfgqpc-doori',
    'font-kfgqpc-soosi',
    'font-quran',
    'font-amiri-quran-colored',
    'font-uthman-taha',
    'font-me-quran',
    'font-alqalam-majeed',
    'font-noorehuda',
    'font-kitab',
    'font-maddina',
    'font-droid-naskh',
    'font-droid-kufi',
    'font-amiri',
    'font-scheherazade',
    'font-noto-naskh',
    'font-noto-kufi',
    'font-nastaliq',
    'font-aref-ruqaa',
    'font-cairo',
    'font-tajawal',
  ]) {
    assert.ok(ids.has(required), `missing required font ${required}`);
  }
  assert.ok(getArabicFontCss('font-kfgqpc-warsh').includes('warsh10'));
  assert.ok(getArabicFontCss('font-nonexistent').includes('Amiri Quran'));
});

test('QURAN_TEXT_URLS fixes broken KFGQPC paths for all 8 dedicated narrations', () => {
  assert.equal(QURAN_TEXT_URLS.shuba.includes('/shouba/data/ShoubaData08.json'), true);
  assert.equal(QURAN_TEXT_URLS.warsh.includes('/warsh/data/warshData_v10.json'), true);
  assert.equal(QURAN_TEXT_URLS.qaloon.includes('/qaloon/data/QaloonData_v10.json'), true);
  assert.equal(QURAN_TEXT_URLS['al-bazzi'].includes('/bazzi/data/BazziData_v07.json'), true);
  assert.equal(QURAN_TEXT_URLS.qunbul.includes('/qumbul/data/QumbulData_v07.json'), true);
  assert.equal(QURAN_TEXT_URLS['ad-douri'].includes('/doori/data/DooriData_v09.json'), true);
  assert.equal(QURAN_TEXT_URLS.alsusi.includes('/soosi/data/SoosiData09.json'), true);

  const dedicated = QIRAAT.filter((q) => q.hasDedicatedText);
  assert.equal(dedicated.length, 8);
  assert.equal(QIRAAT.length, 20);
});

test('normalizeQuranDataset handles both Surah[] fallback and KFGQPC flat rows', () => {
  // Fallback Hafs Surah[] passed while selectedQiraat is non-Hafs must NOT break!
  const surahShape = [
    {
      id: 1,
      name: 'الفاتحة',
      transliteration: 'Al-Fatihah',
      translation: 'The Opener',
      type: 'meccan',
      total_verses: 1,
      verses: [{ id: 1, text: 'بِسْمِ اللَّهِ الرَّحْمَٰنِ الرَّحِيمِ', translation: '', transliteration: '' }],
    },
  ];
  const fromFallback = normalizeQuranDataset(surahShape, 'hisham');
  assert.equal(fromFallback.length, 1);
  assert.equal(fromFallback[0].name, 'الفاتحة');
  assert.equal(fromFallback[0].verses[0].id, 1);

  // KFGQPC flat rows (Warsh strips Basmalah on surah 1 verse 1, keeps surah 9 intact)
  const kfgRows = [
    {
      sura_no: 2,
      sura_name_ar: 'البقرة',
      sura_name_en: 'Al-Baqarah',
      aya_no: 1,
      aya_text: 'بِسْمِ اللَّهِ الرَّحْمَٰنِ الرَّحِيمِ الـم\u00A0١',
    },
    {
      sura_no: 1,
      sura_name_ar: 'الفاتحة',
      sura_name_en: 'Al-Fatihah',
      aya_no: 1,
      aya_text: 'بِسْمِ اللَّهِ الرَّحْمَٰنِ الرَّحِيمِ الْحَمْدُ لِلَّهِ رَبِّ الْعَالَمِينَ\u00A0١',
    },
    {
      sura_no: 9,
      sura_name_ar: 'التوبة',
      sura_name_en: 'At-Tawbah',
      aya_no: 1,
      aya_text: 'بَرَاءَةٌ مِنَ اللَّهِ وَرَسُولِهِ\u00A0١',
    },
  ];
  const normalizedWarsh = normalizeQuranDataset(kfgRows, 'warsh');
  assert.deepEqual(normalizedWarsh.map((s) => s.id), [1, 2, 9]);
  assert.equal(normalizedWarsh[0].verses[0].text, 'الْحَمْدُ لِلَّهِ رَبِّ الْعَالَمِينَ');
  assert.equal(normalizedWarsh[1].verses[0].text, 'الـم');
  assert.equal(normalizedWarsh[2].verses[0].text, 'بَرَاءَةٌ مِنَ اللَّهِ وَرَسُولِهِ');

  // Trailing ayah digits (Arabic-Indic, Extended, ASCII, end-of-ayah glyph) are always removed
  assert.equal(stripTrailingAyahNumber('الرَّحِيمِ\u00A0٢'), 'الرَّحِيمِ');
  assert.equal(stripTrailingAyahNumber('الْمُسْتَقِيمَ\u00A0٢٨٦'), 'الْمُسْتَقِيمَ');
  assert.equal(stripTrailingAyahNumber('مَالِكِ يَوْمِ الدِّينِ ۝٣'), 'مَالِكِ يَوْمِ الدِّينِ');

  // Basmalah rule across traditions
  assert.equal(basmalahIsSeparateFromFatiha('warsh'), true);
  assert.equal(basmalahIsSeparateFromFatiha('qaloon'), true);
  assert.equal(basmalahIsSeparateFromFatiha('ad-douri'), true);
  assert.equal(basmalahIsSeparateFromFatiha('alsusi'), true);
  assert.equal(basmalahIsSeparateFromFatiha('hafs'), false);
  assert.equal(basmalahIsSeparateFromFatiha('shuba'), false);

  // 604-page printed Mushaf images & Surah start pages
  assert.equal(hasMushafPageImages('warsh'), true);
  assert.equal(hasMushafPageImages('qaloon'), true);
  assert.equal(hasMushafPageImages('shuba'), true);
  assert.equal(hasMushafPageImages('ad-douri'), true);
  assert.equal(hasMushafPageImages('alsusi'), true);
  assert.equal(hasMushafPageImages('hafs'), true);
  assert.equal(hasMushafPageImages('ishaq'), false);
  assert.equal(getMushafPageImageUrl('warsh', 1), 'https://motakafi-mushaf.pages.dev/images/warsh/001.webp');
  assert.equal(getMushafPageImageUrl('qaloon', 50), 'https://motakafi-mushaf.pages.dev/images/qalun/050.webp');
  assert.equal(getMushafPageImageUrl('ishaq', 1), null);
  assert.equal(getSurahStartPage(1), 1);
  assert.equal(getSurahStartPage(2), 2);
  assert.equal(getSurahStartPage(114), 604);

  // Colored Tajweed Mushaf 604-page images & candidate fallback resolution
  assert.deepEqual(getTajweedMushafPageImageUrls(0), [
    'https://cdn.jsdelivr.net/gh/QuranHub/quran-pages-images@main/ayat/tajweed/1.png',
    'https://raw.githubusercontent.com/QuranHub/quran-pages-images/main/ayat/tajweed/1.png',
  ]);
  assert.deepEqual(getTajweedMushafPageImageUrls(999), [
    'https://cdn.jsdelivr.net/gh/QuranHub/quran-pages-images@main/ayat/tajweed/604.png',
    'https://raw.githubusercontent.com/QuranHub/quran-pages-images/main/ayat/tajweed/604.png',
  ]);

  const tajweedHafs = getMushafPageImageCandidates('hafs', 1, true);
  assert.equal(tajweedHafs.isTajweedImage, true);
  assert.equal(tajweedHafs.isQiraatFallback, false);
  assert.equal(tajweedHafs.urls[0], 'https://cdn.jsdelivr.net/gh/QuranHub/quran-pages-images@main/ayat/tajweed/1.png');

  const tajweedWarsh = getMushafPageImageCandidates('warsh', 5, true);
  assert.equal(tajweedWarsh.isTajweedImage, true);
  assert.equal(tajweedWarsh.isQiraatFallback, true);
  assert.equal(tajweedWarsh.effectiveQiraatId, 'hafs');

  const plainWarsh = getMushafPageImageCandidates('warsh', 5, false);
  assert.equal(plainWarsh.isTajweedImage, false);
  assert.equal(plainWarsh.isQiraatFallback, false);
  assert.equal(plainWarsh.urls[0], 'https://motakafi-mushaf.pages.dev/images/warsh/005.webp');
  assert.equal(plainWarsh.urls[1], 'https://cdn.jsdelivr.net/gh/QuranHub/quran-pages-images@main/kfgqpc/warsh/5.png');

  const plainIshaq = getMushafPageImageCandidates('ishaq', 2, false);
  assert.equal(plainIshaq.isTajweedImage, false);
  assert.equal(plainIshaq.isQiraatFallback, true);
  assert.equal(plainIshaq.effectiveQiraatId, 'hafs');

  // Case-insensitive Meccan/Medinan classification & filter
  assert.equal(getRevelationLabelAr('meccan'), 'مكية');
  assert.equal(getRevelationLabelAr('Meccan'), 'مكية');
  assert.equal(getRevelationLabelAr('medinan'), 'مدنية');
  assert.equal(matchesSurahRevelationFilter('meccan', 'Meccan'), true);
  assert.equal(matchesSurahRevelationFilter('meccan', 'Medinan'), false);
  assert.equal(matchesSurahRevelationFilter('medinan', 'all'), true);
});

test('resolveTafsirSources routes Ibn Kathir, Saadi, Tabari to live spa5k CDN and skips none/ai', () => {
  assert.deepEqual(resolveTafsirSources('none', 1, 1), []);
  assert.deepEqual(resolveTafsirSources('ai.explanation', 1, 1), []);

  const ibnKathir = resolveTafsirSources('ar.ibnkathir', 2, 255);
  assert.equal(ibnKathir.length, 1);
  assert.equal(ibnKathir[0].format, 'spa5k');
  assert.ok(ibnKathir[0].url.includes('ar-tafsir-ibn-kathir/2/255.json'));

  const saadi = resolveTafsirSources('ar.saadi', 1, 1);
  assert.ok(saadi[0].url.includes('ar-tafsir-as-saadi/1/1.json'));

  const tabari = resolveTafsirSources('ar.tabari', 1, 1);
  assert.ok(tabari[0].url.includes('ar-tafsir-al-tabari/1/1.json'));

  const muyassar = resolveTafsirSources('ar.muyassar', 1, 1);
  assert.equal(muyassar.length, 2);
  assert.equal(muyassar[0].format, 'spa5k');
  assert.equal(muyassar[1].format, 'alquran');

  const dynamicSpa5k = resolveTafsirSources('spa5k:ar-custom-tafsir', 3, 7);
  assert.equal(dynamicSpa5k[0].url, 'https://cdn.jsdelivr.net/gh/spa5k/tafsir_api@main/tafsir/ar-custom-tafsir/3/7.json');

  assert.equal(TAFASIR[0].id, 'none');
  assert.equal(TRANSLATIONS[0].id, 'none');
  assert.ok(TRANSLATIONS.some((t) => t.id === 'ur.kanzuliman'));
  assert.equal(TRANSLATIONS.some((t) => t.id === 'ur.ahmedraza'), false);
});

test('resolveReciterAudioUrls fixes Mahmoud Ali Al-Banna, Warsh, EveryAyah-only, and MP3Quran v3 reciters', () => {
  assert.equal(EVERYAYAH_FOLDERS['ar.mahmoudalialbanna'], 'mahmoud_ali_al_banna_32kbps');
  assert.equal(EVERYAYAH_FOLDERS['ar.ahmedajamy'], 'Ahmed_ibn_Ali_al-Ajamy_128kbps_ketaballah.net');
  assert.equal(ISLAMIC_NETWORK_BITRATES['ar.abdurrahmaansudais'], '64');
  assert.equal(isForeignReciterId('en.walk'), true);
  assert.equal(isForeignReciterId('ar.alafasy'), false);

  // EveryAyah-only reciter avoids 403 on islamic.network
  const yasser = resolveReciterAudioUrls({
    reciterId: 'ar.yasseraddussary',
    surahNum: 1,
    ayahNum: 1,
    globalAyah: 1,
  });
  assert.equal(yasser?.mode, 'ayah');
  assert.equal(yasser?.primaryUrl, 'https://everyayah.com/data/Yasser_Ad-Dussary_128kbps/001001.mp3');
  assert.equal(yasser?.fallbackUrl, '');

  // Warsh verse-by-verse reciter
  const warshReciter = resolveReciterAudioUrls({
    reciterId: 'warsh.ibrahimaldosary',
    surahNum: 1,
    ayahNum: 2,
    globalAyah: 2,
  });
  assert.equal(warshReciter?.primaryUrl, 'https://everyayah.com/data/warsh/warsh_ibrahim_aldosary_128kbps/001002.mp3');

  // MP3Quran v3 full-surah reciter
  assert.deepEqual(parseMp3QuranReciterId('mp3quran:12:44'), { reciterId: 12, moshafId: 44 });
  assert.equal(getMp3QuranSurahUrl('https://cdn.mp3quran.net/audio/ibrahim-akhdar/r1', 2), 'https://cdn.mp3quran.net/audio/ibrahim-akhdar/r1/002.mp3');
  assert.equal(surahAvailableInList('1,2,3', 2), true);
  assert.equal(surahAvailableInList('1,2,3', 4), false);

  const mp3Reciters = [
    {
      id: 'mp3quran:12:44',
      name: 'قارئ ورش — ورش عن نافع - مرتل',
      source: 'mp3quran' as const,
      riwayah: 'ورش عن نافع - مرتل',
      server: 'https://cdn.mp3quran.net/audio/warsh-test/',
      surahList: '1,2,18',
    },
  ];
  const resolvedMp3 = resolveReciterAudioUrls({
    reciterId: 'mp3quran:12:44',
    surahNum: 18,
    ayahNum: 1,
    globalAyah: 2141,
    mp3QuranReciters: mp3Reciters,
    forBasmalah: true,
  });
  assert.equal(resolvedMp3?.mode, 'surah');
  assert.equal(resolvedMp3?.skipBasmalah, true);
  assert.equal(resolvedMp3?.primaryUrl, 'https://cdn.mp3quran.net/audio/warsh-test/018.mp3');

  assert.equal(reciterMatchesQiraat(mp3Reciters[0], 'warsh'), true);
  assert.equal(reciterMatchesQiraat(mp3Reciters[0], 'qaloon'), false);
  assert.ok(RECITERS.length >= 45);
});

test('isArabicTafsir distinguishes Arabic and multilingual tafsir editions', () => {
  assert.equal(isArabicTafsir({ id: 'none', name: 'بدون تفسير' }), true);
  assert.equal(isArabicTafsir({ id: 'ar.ibnkathir', name: 'ابن كثير' }), true);
  assert.equal(isArabicTafsir({ id: 'spa5k:ar-custom', name: 'تفسير', language: 'ar' }), true);
  assert.equal(isArabicTafsir({ id: 'spa5k:en-tafisr-ibn-kathir', name: 'English — Ibn Kathir', language: 'english' }), false);
  assert.equal(isArabicTafsir({ id: 'spa5k:ur-tafsir-bayan-ul-quran', name: 'اردو — بيان القرآن', language: 'urdu' }), false);
  assert.equal(TAFSIR_LANGUAGE_LABELS.english, 'English');
  assert.equal(TAFSIR_LANGUAGE_LABELS.urdu, 'اردو');
});
