import test from 'node:test';
import assert from 'node:assert/strict';
import { applyTajweed, TAJWEED_RULES, setTajweedCache, getTajweedTextForAyah } from './tajweedService';

test('TAJWEED_RULES includes canonical Tajweed rule categories', () => {
  const ids = TAJWEED_RULES.map((r) => r.id);
  assert.ok(ids.includes('madd-lazim'));
  assert.ok(ids.includes('madd-wajib'));
  assert.ok(ids.includes('madd-arid'));
  assert.ok(ids.includes('ghunnah'));
  assert.ok(ids.includes('ikhfa'));
  assert.ok(ids.includes('iqlab'));
  assert.ok(ids.includes('qalqalah'));
  assert.ok(ids.includes('silent'));
});

test('parseTaggedTajweed handles standard quran-tajweed bracket tags', () => {
  const taggedFatiha1 = 'بِسْمِ [h:1[ٱ]للَّهِ [h:2[ٱ][l[ل]رَّحْمَ[n[ـٰ]نِ [h:3[ٱ][l[ل]رَّح[p[ِي]مِ';
  const html = applyTajweed(taggedFatiha1);

  // Hamzat Wasl
  assert.ok(html.includes('class="tajweed-hamzat-wasl"'));
  assert.ok(html.includes('title="همزة وصل تسقط وصلاً"'));
  // Lam Shamsiyya
  assert.ok(html.includes('class="tajweed-lam-shamsiyya"'));
  assert.ok(html.includes('title="لام شمسية مدغمة"'));
  // Madd Arid
  assert.ok(html.includes('class="tajweed-madd-arid"'));
  assert.ok(html.includes('title="مد عارض للسكون أو لين (2-4-6 حركات)"'));
});

test('parseTaggedTajweed handles nested tags cleanly', () => {
  // Surah 2 Ayah 190 nested example: [o[ُوٓ[s[اْ]‌ۚ]
  const nested = 'وَلَا تَعْتَد[o[ُوٓ[s[اْ]‌ۚ] إِ[g[نّ]َ';
  const html = applyTajweed(nested);
  assert.ok(html.includes('class="tajweed-madd-wajib"'));
  assert.ok(html.includes('class="tajweed-silent"'));
  assert.ok(html.includes('class="tajweed-ghunnah"'));
});

test('applyTajweed handles raw Uthmani text with high accuracy', () => {
  // 1. Ghunnah in Inna and An-Naas
  const innaHtml = applyTajweed('إِنَّ النَّاسَ');
  assert.ok(innaHtml.includes('class="tajweed-ghunnah"'));

  // 2. Qalqalah at end of Ayah in Falaq and Ikhlas
  const falaqHtml = applyTajweed('قُلْ أَعُوذُ بِرَبِّ الْفَلَقِ ۝');
  assert.ok(falaqHtml.includes('class="tajweed-qalqalah"'));

  // 3. Madd Lazim in Ad-Dallin
  const dallinHtml = applyTajweed('وَلَا الضَّآلِّينَ');
  assert.ok(dallinHtml.includes('class="tajweed-madd-lazim"'));

  // 4. Ikhfa in kuntum and min sharri
  const kuntumHtml = applyTajweed('كُنتُمْ');
  assert.ok(kuntumHtml.includes('class="tajweed-ikhfa"'));

  // 5. Izhar in anamta should NOT be marked as ikhfa
  const anamtaHtml = applyTajweed('أَنْعَمْتَ');
  assert.ok(!anamtaHtml.includes('class="tajweed-ikhfa"'));
});

test('getTajweedTextForAyah retrieves cached authentic verses', () => {
  const map = new Map<string, string>();
  map.set('1:1', 'بِسْمِ [h:1[ٱ]للَّهِ');
  setTajweedCache(map);

  const text = getTajweedTextForAyah(1, 1);
  assert.equal(text, 'بِسْمِ [h:1[ٱ]للَّهِ');

  const missing = getTajweedTextForAyah(1, 2);
  assert.equal(missing, null);
});
