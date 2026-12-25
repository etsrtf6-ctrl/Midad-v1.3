import test from 'node:test';
import assert from 'node:assert/strict';
import {
  buildChatTitle,
  buildMidadInstructionPrompt,
  filterAndSortChats,
  hasUserConversation,
  replaceAssistantPlaceholderWithError,
  stripMalformedThoughtTags,
  upsertChatInHistory,
  type MidadChatHistoryItem,
} from './midadChat';
import type { AIMessage } from '../services/aiService';

test('hasUserConversation ignores greeting-only histories', () => {
  const greetingOnly: AIMessage[] = [{ role: 'assistant', content: 'السلام عليكم' }];
  assert.equal(hasUserConversation(greetingOnly), false);

  const withUser: AIMessage[] = [
    ...greetingOnly,
    { role: 'user', content: 'اشرح سورة الفاتحة' },
  ];
  assert.equal(hasUserConversation(withUser), true);
});

test('upsertChatInHistory inserts new chat and preserves custom title on updates', () => {
  const messages: AIMessage[] = [
    { role: 'assistant', content: 'مرحبا' },
    { role: 'user', content: 'ما هي أسباب نزول سورة الكهف؟' },
    { role: 'assistant', content: 'الإجابة...' },
  ];
  const created = upsertChatInHistory([], 'chat-1', messages, 1000);
  assert.equal(created.length, 1);
  assert.equal(created[0].title, 'ما هي أسباب نزول سورة الكهف؟');

  const renamed: MidadChatHistoryItem[] = [{ ...created[0], title: 'تدبر سورة الكهف', pinned: true }];
  const updated = upsertChatInHistory(
    renamed,
    'chat-1',
    [...messages, { role: 'user', content: 'سؤال إضافي' }],
    2000
  );
  assert.equal(updated.length, 1);
  assert.equal(updated[0].title, 'تدبر سورة الكهف');
  assert.equal(updated[0].pinned, true);
  assert.equal(updated[0].timestamp, 2000);
  assert.equal(updated[0].messages.length, 4);
});

test('filterAndSortChats puts pinned chats first and filters pinned view', () => {
  const chats: MidadChatHistoryItem[] = [
    { id: '1', title: 'عادي قديم', timestamp: 100, messages: [], pinned: false },
    { id: '2', title: 'مثبت', timestamp: 50, messages: [], pinned: true },
    { id: '3', title: 'عادي جديد', timestamp: 200, messages: [], pinned: false },
  ];
  const allSorted = filterAndSortChats(chats, 'all');
  assert.deepEqual(allSorted.map((c) => c.id), ['2', '3', '1']);

  const pinnedOnly = filterAndSortChats(chats, 'pinned');
  assert.deepEqual(pinnedOnly.map((c) => c.id), ['2']);
});

test('replaceAssistantPlaceholderWithError updates empty placeholder instead of duplicating', () => {
  const msgs: AIMessage[] = [
    { id: 'u1', role: 'user', content: 'مرحبا' },
    { id: 'a1', role: 'assistant', content: '' },
  ];
  const next = replaceAssistantPlaceholderWithError(msgs, 'a1', 'انقطع الاتصال', 5000);
  assert.equal(next.length, 2);
  assert.ok(next[1].content.includes('انقطع الاتصال'));
});

test('buildChatTitle truncates long prompts cleanly', () => {
  const longText = 'أ'.repeat(70);
  const title = buildChatTitle([{ role: 'user', content: longText }]);
  assert.equal(title.endsWith('...'), true);
  assert.equal(title.length, 51);
});

test('buildMidadInstructionPrompt embeds user live context, date, surah, and world web scan rules', () => {
  const fixedDate = new Date('2026-12-21T09:30:00Z');
  const res = buildMidadInstructionPrompt({
    now: fixedDate,
    timeZone: 'UTC',
    surah: 'الكهف',
    ayah: 10,
    ayahText: 'رَبَّنَا آتِنَا مِن لَّدُنكَ رَحْمَةً',
    recentMessages: [
      { role: 'assistant', content: 'مرحبا' },
      { role: 'user', content: 'كيف أثبت في زمن الفتن؟' },
    ],
    existingInstructions: 'ركز على التطبيق العملي',
  });

  assert.ok(res.systemPrompt.includes('الحسم والوضوح'));
  assert.ok(res.systemPrompt.includes('2026-12-21'));
  assert.ok(res.userPrompt.includes('سورة الكهف (الآية 10)'));
  assert.ok(res.userPrompt.includes('كيف أثبت في زمن الفتن؟'));
  assert.ok(res.userPrompt.includes('ركز على التطبيق العملي'));
  assert.equal(res.summaryMeta.dayName, 'الإثنين');
});

test('stripMalformedThoughtTags handles closed, unclosed, and thought-only outputs without returning empty content', () => {
  const closed = stripMalformedThoughtTags('<think>تحليل</think>مرحباً بك');
  assert.equal(closed.content, 'مرحباً بك');
  assert.equal(closed.thinking, 'تحليل');

  const malformed = stripMalformedThoughtTags('<thought\nتفكير غير مغلق');
  assert.equal(malformed.content, 'تفكير غير مغلق');
  assert.equal(malformed.thinking, undefined);

  const mixed = stripMalformedThoughtTags('العصر الذهبي للعلوم <thought\nتفصيل إضافي');
  assert.equal(mixed.content, 'العصر الذهبي للعلوم');
  assert.equal(mixed.thinking, 'تفصيل إضافي');
});


