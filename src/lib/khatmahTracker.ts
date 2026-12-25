import { safeLocalStorageGet, safeLocalStorageSet } from './utils';

export interface JuzInfo {
  id: number;
  name: string;
  startPage: number;
  startSurah: number;
  endSurah: number;
}

export const JUZ_LIST: JuzInfo[] = [
  { id: 1, name: 'الجزء الأول (آلم)', startPage: 1, startSurah: 1, endSurah: 2 },
  { id: 2, name: 'الجزء الثاني (سيقول)', startPage: 22, startSurah: 2, endSurah: 2 },
  { id: 3, name: 'الجزء الثالث (تلك الرسل)', startPage: 42, startSurah: 2, endSurah: 3 },
  { id: 4, name: 'الجزء الرابع (لن تنالوا)', startPage: 62, startSurah: 3, endSurah: 4 },
  { id: 5, name: 'الجزء الخامس (والمحصنات)', startPage: 82, startSurah: 4, endSurah: 4 },
  { id: 6, name: 'الجزء السادس (لا يحب الله)', startPage: 102, startSurah: 4, endSurah: 5 },
  { id: 7, name: 'الجزء السابع (وإذا سمعوا)', startPage: 121, startSurah: 5, endSurah: 6 },
  { id: 8, name: 'الجزء الثامن (ولو أننا)', startPage: 142, startSurah: 6, endSurah: 7 },
  { id: 9, name: 'الجزء التاسع (قال الملأ)', startPage: 162, startSurah: 7, endSurah: 8 },
  { id: 10, name: 'الجزء العاشر (واعلموا)', startPage: 182, startSurah: 8, endSurah: 9 },
  { id: 11, name: 'الجزء الحادي عشر (يعتذرون)', startPage: 201, startSurah: 9, endSurah: 11 },
  { id: 12, name: 'الجزء الثاني عشر (وما من دابة)', startPage: 222, startSurah: 11, endSurah: 12 },
  { id: 13, name: 'الجزء الثالث عشر (وما أبرئ)', startPage: 242, startSurah: 12, endSurah: 14 },
  { id: 14, name: 'الجزء الرابع عشر (ربما)', startPage: 262, startSurah: 15, endSurah: 16 },
  { id: 15, name: 'الجزء الخامس عشر (سبحان الذي)', startPage: 282, startSurah: 17, endSurah: 18 },
  { id: 16, name: 'الجزء السادس عشر (قال ألم)', startPage: 302, startSurah: 18, endSurah: 20 },
  { id: 17, name: 'الجزء السابع عشر (اقترب للناس)', startPage: 322, startSurah: 21, endSurah: 22 },
  { id: 18, name: 'الجزء الثامن عشر (قد أفلح)', startPage: 342, startSurah: 23, endSurah: 25 },
  { id: 19, name: 'الجزء التاسع عشر (وقال الذين)', startPage: 362, startSurah: 25, endSurah: 27 },
  { id: 20, name: 'الجزء العشرون (أمن خلق)', startPage: 382, startSurah: 27, endSurah: 29 },
  { id: 21, name: 'الجزء الحادي والعشرون (اتل ما أوحي)', startPage: 402, startSurah: 29, endSurah: 33 },
  { id: 22, name: 'الجزء الثاني والعشرون (ومن يقنت)', startPage: 422, startSurah: 33, endSurah: 36 },
  { id: 23, name: 'الجزء الثالث والعشرون (وما لي)', startPage: 442, startSurah: 36, endSurah: 39 },
  { id: 24, name: 'الجزء الرابع والعشرون (فمن أظلم)', startPage: 462, startSurah: 39, endSurah: 41 },
  { id: 25, name: 'الجزء الخامس والعشرون (إليه يرد)', startPage: 482, startSurah: 41, endSurah: 45 },
  { id: 26, name: 'الجزء السادس والعشرون (حم)', startPage: 502, startSurah: 46, endSurah: 51 },
  { id: 27, name: 'الجزء السابع والعشرون (قال فما خطبكم)', startPage: 522, startSurah: 51, endSurah: 57 },
  { id: 28, name: 'الجزء الثامن والعشرون (قد سمع)', startPage: 542, startSurah: 58, endSurah: 66 },
  { id: 29, name: 'الجزء التاسع والعشرون (تبارك)', startPage: 562, startSurah: 67, endSurah: 77 },
  { id: 30, name: 'الجزء الثلاثون (عمّ)', startPage: 582, startSurah: 78, endSurah: 114 },
];

export interface LastReadPosition {
  surahId: number;
  surahName: string;
  ayahId: number;
  pageNumber: number;
  updatedAt: number;
}

export interface KhatmahState {
  lastRead: LastReadPosition | null;
  completedSurahs: number[];
  visitedPages: number[];
  dailyPageGoal: number;
  pagesReadToday: number;
  lastActiveDate: string;
}

export interface KhatmahStats {
  completedSurahsCount: number;
  totalSurahs: number;
  surahPercentage: number;
  visitedPagesCount: number;
  totalPages: number;
  pagePercentage: number;
  currentJuz: JuzInfo;
  dailyProgressPercent: number;
  estimatedDaysRemaining: number;
}

const KHATMAH_STORAGE_KEY = 'midad_khatmah_progress_v1';

export function getLocalDateKey(date: Date = new Date()): string {
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, '0');
  const day = String(date.getDate()).padStart(2, '0');
  return `${year}-${month}-${day}`;
}

export function createDefaultKhatmahState(date: Date = new Date()): KhatmahState {
  return {
    lastRead: null,
    completedSurahs: [],
    visitedPages: [],
    dailyPageGoal: 10,
    pagesReadToday: 0,
    lastActiveDate: getLocalDateKey(date),
  };
}

export function normalizeKhatmahState(raw: unknown, date: Date = new Date()): KhatmahState {
  const fallback = createDefaultKhatmahState(date);
  if (!raw || typeof raw !== 'object') return fallback;
  const obj = raw as Record<string, unknown>;
  const todayKey = getLocalDateKey(date);
  const lastActiveDate = typeof obj.lastActiveDate === 'string' && obj.lastActiveDate ? obj.lastActiveDate : todayKey;
  const isSameDay = lastActiveDate === todayKey;

  const completedSurahs = Array.isArray(obj.completedSurahs)
    ? Array.from(
        new Set(
          obj.completedSurahs
            .map((id) => Number(id))
            .filter((id) => Number.isInteger(id) && id >= 1 && id <= 114)
        )
      ).sort((a, b) => a - b)
    : [];

  const visitedPages = Array.isArray(obj.visitedPages)
    ? Array.from(
        new Set(
          obj.visitedPages
            .map((p) => Number(p))
            .filter((p) => Number.isInteger(p) && p >= 1 && p <= 604)
        )
      ).sort((a, b) => a - b)
    : [];

  const dailyGoalRaw = Number(obj.dailyPageGoal);
  const dailyPageGoal = Number.isFinite(dailyGoalRaw) && dailyGoalRaw >= 1 && dailyGoalRaw <= 100
    ? Math.floor(dailyGoalRaw)
    : 10;

  const pagesTodayRaw = Number(obj.pagesReadToday);
  const pagesReadToday = isSameDay && Number.isFinite(pagesTodayRaw) && pagesTodayRaw >= 0
    ? Math.floor(pagesTodayRaw)
    : 0;

  let lastRead: LastReadPosition | null = null;
  if (obj.lastRead && typeof obj.lastRead === 'object') {
    const lr = obj.lastRead as Record<string, unknown>;
    const surahId = Number(lr.surahId);
    const ayahId = Number(lr.ayahId);
    const pageNumber = Number(lr.pageNumber);
    if (
      Number.isInteger(surahId) && surahId >= 1 && surahId <= 114 &&
      typeof lr.surahName === 'string' && lr.surahName.trim().length > 0
    ) {
      lastRead = {
        surahId,
        surahName: lr.surahName,
        ayahId: Number.isInteger(ayahId) && ayahId >= 1 ? ayahId : 1,
        pageNumber: Number.isInteger(pageNumber) && pageNumber >= 1 && pageNumber <= 604 ? pageNumber : 1,
        updatedAt: Number.isFinite(Number(lr.updatedAt)) ? Number(lr.updatedAt) : Date.now(),
      };
    }
  }

  return {
    lastRead,
    completedSurahs,
    visitedPages,
    dailyPageGoal,
    pagesReadToday,
    lastActiveDate: todayKey,
  };
}

export function loadKhatmahState(date: Date = new Date()): KhatmahState {
  try {
    const raw = safeLocalStorageGet(KHATMAH_STORAGE_KEY);
    if (!raw) return createDefaultKhatmahState(date);
    return normalizeKhatmahState(JSON.parse(raw), date);
  } catch {
    return createDefaultKhatmahState(date);
  }
}

export function saveKhatmahState(state: KhatmahState): void {
  try {
    safeLocalStorageSet(KHATMAH_STORAGE_KEY, JSON.stringify(state));
  } catch {
    // Ignore storage quota issues
  }
}

export function getJuzForPage(pageNumber: number): JuzInfo {
  const clamped = Math.max(1, Math.min(604, Math.floor(pageNumber || 1)));
  let current = JUZ_LIST[0];
  for (const juz of JUZ_LIST) {
    if (clamped >= juz.startPage) {
      current = juz;
    } else {
      break;
    }
  }
  return current;
}

export function isSurahInJuz(surahId: number, juzId: number): boolean {
  const juz = JUZ_LIST.find((j) => j.id === juzId);
  if (!juz) return false;
  return surahId >= juz.startSurah && surahId <= juz.endSurah;
}

export function recordReadingPosition(
  prev: KhatmahState,
  position: Omit<LastReadPosition, 'updatedAt'>,
  date: Date = new Date()
): KhatmahState {
  const normalized = normalizeKhatmahState(prev, date);
  const clampedPage = Math.max(1, Math.min(604, Math.floor(position.pageNumber || 1)));
  const isNewPageVisited = !normalized.visitedPages.includes(clampedPage);
  const visitedPages = isNewPageVisited
    ? [...normalized.visitedPages, clampedPage].sort((a, b) => a - b)
    : normalized.visitedPages;

  const lastReadChangedPage =
    !normalized.lastRead ||
    normalized.lastRead.pageNumber !== clampedPage ||
    normalized.lastRead.surahId !== position.surahId;

  const pagesReadToday =
    isNewPageVisited || lastReadChangedPage
      ? Math.min(604, normalized.pagesReadToday + (isNewPageVisited ? 1 : 0))
      : normalized.pagesReadToday;

  return {
    ...normalized,
    lastRead: {
      surahId: position.surahId,
      surahName: position.surahName,
      ayahId: Math.max(1, Math.floor(position.ayahId || 1)),
      pageNumber: clampedPage,
      updatedAt: date.getTime(),
    },
    visitedPages,
    pagesReadToday,
  };
}

export function toggleSurahCompletion(
  prev: KhatmahState,
  surahId: number,
  date: Date = new Date()
): KhatmahState {
  const normalized = normalizeKhatmahState(prev, date);
  if (surahId < 1 || surahId > 114) return normalized;
  const exists = normalized.completedSurahs.includes(surahId);
  const completedSurahs = exists
    ? normalized.completedSurahs.filter((id) => id !== surahId)
    : [...normalized.completedSurahs, surahId].sort((a, b) => a - b);
  return {
    ...normalized,
    completedSurahs,
  };
}

export function updateDailyPageGoal(
  prev: KhatmahState,
  goal: number,
  date: Date = new Date()
): KhatmahState {
  const normalized = normalizeKhatmahState(prev, date);
  const clampedGoal = Math.max(1, Math.min(100, Math.floor(goal || 10)));
  return {
    ...normalized,
    dailyPageGoal: clampedGoal,
  };
}

export function calculateKhatmahStats(state: KhatmahState): KhatmahStats {
  const completedSurahsCount = state.completedSurahs.length;
  const totalSurahs = 114;
  const surahPercentage = Math.round((completedSurahsCount / totalSurahs) * 100);

  const visitedPagesCount = state.visitedPages.length;
  const totalPages = 604;
  const pagePercentage = Math.round((visitedPagesCount / totalPages) * 100);

  const currentPage = state.lastRead?.pageNumber || 1;
  const currentJuz = getJuzForPage(currentPage);

  const dailyProgressPercent = Math.min(
    100,
    Math.round((state.pagesReadToday / Math.max(1, state.dailyPageGoal)) * 100)
  );
  const remainingPages = Math.max(0, totalPages - visitedPagesCount);
  const estimatedDaysRemaining = Math.ceil(remainingPages / Math.max(1, state.dailyPageGoal));

  return {
    completedSurahsCount,
    totalSurahs,
    surahPercentage,
    visitedPagesCount,
    totalPages,
    pagePercentage,
    currentJuz,
    dailyProgressPercent,
    estimatedDaysRemaining,
  };
}
