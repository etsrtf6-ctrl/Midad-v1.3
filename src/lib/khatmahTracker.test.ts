import test from 'node:test';
import assert from 'node:assert/strict';
import {
  JUZ_LIST,
  createDefaultKhatmahState,
  normalizeKhatmahState,
  getJuzForPage,
  isSurahInJuz,
  recordReadingPosition,
  toggleSurahCompletion,
  updateDailyPageGoal,
  calculateKhatmahStats,
} from './khatmahTracker';

test('JUZ_LIST covers all 30 Juz in ascending page order', () => {
  assert.equal(JUZ_LIST.length, 30);
  assert.equal(JUZ_LIST[0].startPage, 1);
  assert.equal(JUZ_LIST[29].id, 30);
  assert.equal(JUZ_LIST[29].endSurah, 114);
  for (let i = 1; i < JUZ_LIST.length; i++) {
    assert.ok(JUZ_LIST[i].startPage > JUZ_LIST[i - 1].startPage);
  }
});

test('getJuzForPage maps boundary Mushaf pages accurately', () => {
  assert.equal(getJuzForPage(1).id, 1);
  assert.equal(getJuzForPage(21).id, 1);
  assert.equal(getJuzForPage(22).id, 2);
  assert.equal(getJuzForPage(582).id, 30);
  assert.equal(getJuzForPage(604).id, 30);
});

test('isSurahInJuz maps Juz 30 (An-Naba 78 to An-Nas 114) and Juz 1 correctly', () => {
  assert.equal(isSurahInJuz(1, 1), true);
  assert.equal(isSurahInJuz(2, 1), true);
  assert.equal(isSurahInJuz(3, 1), false);
  assert.equal(isSurahInJuz(78, 30), true);
  assert.equal(isSurahInJuz(114, 30), true);
  assert.equal(isSurahInJuz(77, 30), false);
});

test('recordReadingPosition updates lastRead, visitedPages, and pagesReadToday cleanly', () => {
  const fixedDate = new Date('2026-12-21T10:00:00Z');
  let state = createDefaultKhatmahState(fixedDate);
  state = recordReadingPosition(
    state,
    { surahId: 18, surahName: 'الكهف', ayahId: 10, pageNumber: 294 },
    fixedDate
  );

  assert.equal(state.lastRead?.surahId, 18);
  assert.equal(state.lastRead?.ayahId, 10);
  assert.equal(state.lastRead?.pageNumber, 294);
  assert.deepEqual(state.visitedPages, [294]);
  assert.equal(state.pagesReadToday, 1);

  // Re-reading the same page on the same day should not double-count pagesReadToday
  state = recordReadingPosition(
    state,
    { surahId: 18, surahName: 'الكهف', ayahId: 12, pageNumber: 294 },
    fixedDate
  );
  assert.equal(state.pagesReadToday, 1);
  assert.equal(state.lastRead?.ayahId, 12);
});

test('normalizeKhatmahState resets pagesReadToday when day changes while preserving lifetime progress', () => {
  const day1 = new Date('2026-12-21T10:00:00Z');
  const day2 = new Date('2026-12-22T10:00:00Z');
  let state = createDefaultKhatmahState(day1);
  state = recordReadingPosition(
    state,
    { surahId: 2, surahName: 'البقرة', ayahId: 255, pageNumber: 42 },
    day1
  );
  state = toggleSurahCompletion(state, 1, day1);
  assert.equal(state.pagesReadToday, 1);

  const nextDayState = normalizeKhatmahState(state, day2);
  assert.equal(nextDayState.pagesReadToday, 0);
  assert.deepEqual(nextDayState.completedSurahs, [1]);
  assert.deepEqual(nextDayState.visitedPages, [42]);
  assert.equal(nextDayState.lastRead?.surahId, 2);
});

test('toggleSurahCompletion and calculateKhatmahStats compute percentages and remaining days', () => {
  const date = new Date('2026-12-21T10:00:00Z');
  let state = createDefaultKhatmahState(date);
  state = updateDailyPageGoal(state, 20, date);
  state = toggleSurahCompletion(state, 1, date);
  state = toggleSurahCompletion(state, 114, date);
  state = recordReadingPosition(
    state,
    { surahId: 114, surahName: 'الناس', ayahId: 6, pageNumber: 604 },
    date
  );

  const stats = calculateKhatmahStats(state);
  assert.equal(stats.completedSurahsCount, 2);
  assert.equal(stats.surahPercentage, 2);
  assert.equal(stats.visitedPagesCount, 1);
  assert.equal(stats.currentJuz.id, 30);
  assert.equal(stats.dailyProgressPercent, 5);
  assert.equal(stats.estimatedDaysRemaining, Math.ceil(603 / 20));

  // Toggling again removes surah 1
  state = toggleSurahCompletion(state, 1, date);
  assert.deepEqual(state.completedSurahs, [114]);
});
