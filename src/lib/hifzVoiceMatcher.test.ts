import test from 'node:test';
import assert from 'node:assert/strict';
import {
  normalizeArabicForHifz,
  doesSpokenWordMatchToken,
  buildSurahWordTokens,
  matchTranscriptAgainstSurah,
  splitTajweedHtmlIntoWords,
  getWordKey,
} from './hifzVoiceMatcher.ts';

test('normalizeArabicForHifz handles Uthmani diacritics, alef variants, and punctuation', () => {
  assert.equal(normalizeArabicForHifz('بِسْمِ ٱللَّهِ ٱلرَّحْمَـٰنِ ٱلرَّحِيمِ'), 'بسم الله الرحمن الرحيم');
  assert.equal(normalizeArabicForHifz('ٱهْدِنَا ٱلصِّرَٲطَ'), 'اهدنا الصراط');
});

test('doesSpokenWordMatchToken matches Uthmani words against standard ASR spellings', () => {
  const tokens = buildSurahWordTokens([
    { id: 1, text: 'بِسْمِ ٱللَّهِ ٱلرَّحْمَـٰنِ ٱلرَّحِيمِ' },
    { id: 4, text: 'مَـٰلِكِ يَوْمِ ٱلدِّينِ' },
  ]);

  assert.equal(doesSpokenWordMatchToken('بسم', tokens[0]), true);
  assert.equal(doesSpokenWordMatchToken('الله', tokens[1]), true);
  assert.equal(doesSpokenWordMatchToken('الرحمان', tokens[2]), true);
  assert.equal(doesSpokenWordMatchToken('مالك', tokens[4]), true);
  assert.equal(doesSpokenWordMatchToken('العالمين', tokens[0]), false);
});

test('matchTranscriptAgainstSurah reveals words progressively and avoids unlocking future identical words', () => {
  const tokens = buildSurahWordTokens([
    { id: 1, text: 'بِسْمِ ٱللَّهِ ٱلرَّحْمَـٰنِ ٱلرَّحِيمِ' },
    { id: 2, text: 'ٱلْحَمْدُ لِلَّهِ رَبِّ ٱلْعَـٰلَمِينَ' },
    { id: 3, text: 'ٱلرَّحْمَـٰنِ ٱلرَّحِيمِ' },
  ]);

  // User recites first ayah only
  const res1 = matchTranscriptAgainstSurah('بسم الله الرحمن الرحيم', tokens, {
    cursor: 0,
    revealedKeys: new Set(),
  });

  assert.deepEqual(res1.newlyRevealedKeys, ['1:0', '1:1', '1:2', '1:3']);
  assert.equal(res1.cursor, 4);

  // Ayah 3 words ("الرحمن الرحيم") remain locked until cursor gets near them
  assert.equal(res1.newlyRevealedKeys.includes(getWordKey(3, 0)), false);
  assert.equal(res1.newlyRevealedKeys.includes(getWordKey(3, 1)), false);

  // User now recites Ayah 2 + Ayah 3
  const res2 = matchTranscriptAgainstSurah('الحمد لله رب العالمين الرحمن الرحيم', tokens, {
    cursor: res1.cursor,
    revealedKeys: new Set(res1.newlyRevealedKeys),
  });

  assert.deepEqual(res2.newlyRevealedKeys, ['2:0', '2:1', '2:2', '2:3', '3:0', '3:1']);
  assert.equal(res2.cursor, tokens.length);
});

test('matchTranscriptAgainstSurah tolerates slight ASR skips within lookahead and fills missed word later', () => {
  const tokens = buildSurahWordTokens([
    { id: 5, text: 'إِيَّاكَ نَعْبُدُ وَإِيَّاكَ نَسْتَعِينُ' },
  ]);

  // Suppose ASR missed "نعبد" and heard "اياك واياك نستعين"
  const res1 = matchTranscriptAgainstSurah('إياك وإياك نستعين', tokens, {
    cursor: 0,
    revealedKeys: new Set(),
  });
  assert.deepEqual(res1.newlyRevealedKeys, ['5:0', '5:2', '5:3']);

  // User repeats the missed word "نعبد" -> lookback catches it!
  const res2 = matchTranscriptAgainstSurah('نعبد', tokens, {
    cursor: res1.cursor,
    revealedKeys: new Set(res1.newlyRevealedKeys),
  });
  assert.deepEqual(res2.newlyRevealedKeys, ['5:1']);
});

test('splitTajweedHtmlIntoWords preserves Tajweed span tags across word boundaries', () => {
  const sample =
    '<span class="tajweed-ikhfa" title="إخفاء">مِن قَ</span>بْلِ <span class="tajweed-qalqalah" title="قلقلة">أَحَدٌ</span>';
  const words = splitTajweedHtmlIntoWords(sample);

  assert.equal(words.length, 3);
  assert.equal(words[0], '<span class="tajweed-ikhfa" title="إخفاء">مِن</span>');
  assert.equal(words[1], '<span class="tajweed-ikhfa" title="إخفاء">قَ</span>بْلِ');
  assert.equal(words[2], '<span class="tajweed-qalqalah" title="قلقلة">أَحَدٌ</span>');
});
