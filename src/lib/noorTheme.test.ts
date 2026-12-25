import test from 'node:test';
import assert from 'node:assert/strict';
import {
  NOOR_QUICK_ACTIONS,
  NOOR_SUGGESTED_QUERIES,
  resolveActiveNavTab,
  formatHeaderHijriDate,
} from './noorTheme';

test('NOOR_QUICK_ACTIONS contains 4 alternating gold/emerald actions with corrected prayer label', () => {
  assert.equal(NOOR_QUICK_ACTIONS.length, 4);
  assert.equal(NOOR_QUICK_ACTIONS[0].accent, 'gold');
  assert.equal(NOOR_QUICK_ACTIONS[1].accent, 'emerald');
  assert.equal(NOOR_QUICK_ACTIONS[2].accent, 'emerald');
  assert.equal(NOOR_QUICK_ACTIONS[3].accent, 'gold');
  assert.equal(NOOR_QUICK_ACTIONS[2].subtitle, 'أوقات الصلاة والأذكار');
});

test('NOOR_SUGGESTED_QUERIES starts with the three primary mockup chips', () => {
  assert.ok(NOOR_SUGGESTED_QUERIES.length >= 3);
  assert.equal(NOOR_SUGGESTED_QUERIES[0].label, 'كيفية صلاة التراويح؟');
  assert.equal(NOOR_SUGGESTED_QUERIES[1].label, 'تفسير آية الكرسي');
  assert.equal(NOOR_SUGGESTED_QUERIES[2].label, 'أذكار الصباح');
  for (const q of NOOR_SUGGESTED_QUERIES) {
    assert.ok(q.prompt.trim().length > 10);
  }
});

test('resolveActiveNavTab maps view modes and drawer state accurately', () => {
  assert.equal(resolveActiveNavTab('ai-hub', false), 'assistant');
  assert.equal(resolveActiveNavTab('ai-chat', false), 'assistant');
  assert.equal(resolveActiveNavTab('search', false), 'home');
  assert.equal(resolveActiveNavTab('browse', false), 'quran');
  assert.equal(resolveActiveNavTab('qibla', false), 'qibla');
  assert.equal(resolveActiveNavTab('duas', false), 'more');
  assert.equal(resolveActiveNavTab('tasbih', false), 'more');
  assert.equal(resolveActiveNavTab('calendar', false), 'more');
  assert.equal(resolveActiveNavTab('bookmarks', false), 'more');
  assert.equal(resolveActiveNavTab('ai-hub', true), 'more');
});

test('formatHeaderHijriDate outputs clean Day Month Year without AH suffix', () => {
  const formatted = formatHeaderHijriDate(new Date('2026-03-09T12:00:00Z'));
  assert.match(formatted, /^\d{1,2}\s+[A-Za-zÀ-ÿ'\-\s]+\s+\d{4}$/);
  assert.ok(!formatted.includes('AH'));
});

test('ai-prompt actions carry non-empty prompts and view actions carry valid viewMode', () => {
  for (const action of NOOR_QUICK_ACTIONS) {
    if (action.targetType === 'ai-prompt') {
      assert.ok(action.prompt && action.prompt.length > 0);
    } else {
      assert.ok(action.viewMode);
    }
  }
});
