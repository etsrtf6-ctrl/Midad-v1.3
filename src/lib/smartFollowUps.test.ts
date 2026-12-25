import test from 'node:test';
import assert from 'node:assert/strict';
import {
  SMART_FOLLOW_UP_MODEL,
  buildWorldContextQuery,
  buildFollowUpPrompt,
  parseFollowUpSuggestions,
} from './smartFollowUps';

test('targets gemini-3.5-flash-lite as the default follow-up model', () => {
  assert.equal(SMART_FOLLOW_UP_MODEL, 'gemini-3.5-flash-lite');
});

test('buildWorldContextQuery extracts concise Arabic query for regional/global grounding', () => {
  const q = buildWorldContextQuery(
    [
      { role: 'user', content: 'حدثني عن العصر الذهبي للعلوم في الإسلام' },
      { role: 'assistant', content: 'شهدت بغداد نهضة كبرى...' },
    ],
    undefined,
    new Date('2026-12-21T12:00:00Z')
  );
  assert.match(q, /العصر الذهبي للعلوم/);
  assert.match(q, /2026/);
});

test('buildFollowUpPrompt embeds assistant identity, reading context, date, and real-world snippets', () => {
  const { systemPrompt, userPrompt } = buildFollowUpPrompt({
    assistant: 'midad',
    surah: 'الكهف',
    ayah: 109,
    ayahText: 'قل لو كان البحر مداداً لكلمات ربي',
    globalContext: 'الذكاء الاصطناعي والعلم',
    worldSnippets: [
      { title: 'مؤتمر عالمي للذكاء الاصطناعي في التعليم', source: 'الجزيرة نت', snippet: 'مناقشة أخلاقيات التقنية.' },
    ],
    messages: [
      { role: 'user', content: 'ما علاقة العلم بالإيمان؟' },
      { role: 'assistant', content: 'العلم يكشف آيات الله في الآفاق.' },
    ],
    now: new Date('2026-12-21T12:00:00Z'),
  });

  assert.match(systemPrompt, /مداد الرحمن/);
  assert.match(systemPrompt, /"suggestions"/);
  assert.match(userPrompt, /الكهف/);
  assert.match(userPrompt, /109/);
  assert.match(userPrompt, /الذكاء الاصطناعي والعلم/);
  assert.match(userPrompt, /مؤتمر عالمي للذكاء الاصطناعي في التعليم/);
  assert.match(userPrompt, /ما علاقة العلم بالإيمان/);
});

test('parseFollowUpSuggestions parses fenced JSON, strips malformed thought tags, and deduplicates', () => {
  const raw = `<thought\nAnalyzing reply carefully...\n</thought>
\`\`\`json
{
  "suggestions": [
    { "label": "اربطه بواقع الذكاء الاصطناعي", "prompt": "كيف أربط ما ذكرته بتطورات الذكاء الاصطناعي اليوم؟", "kind": "world" },
    { "label": "تعمق في مثال ابن الهيثم", "prompt": "يا مداد الرحمن عمّق لي قصة المنهج التجريبي عند ابن الهيثم.", "kind": "deep" },
    { "label": "تعمق في مثال ابن الهيثم", "prompt": "يا مداد الرحمن عمّق لي قصة المنهج التجريبي عند ابن الهيثم.", "kind": "deep" },
    { "label": "خطوة عملية ليومي", "prompt": "اقترح خطوة يومية عملية أبدأ بها اليوم.", "kind": "practical" },
    { "label": "هل يتكرر هذا النموذج؟", "prompt": "هل يمكن لنهضة علمية مشابهة أن تحدث في عالمنا المعاصر؟", "kind": "question" }
  ]
}
\`\`\``;

  const parsed = parseFollowUpSuggestions(raw);
  assert.equal(parsed.length, 4);
  assert.equal(parsed[0].kind, 'world');
  assert.equal(parsed[1].kind, 'deep');
  assert.equal(parsed[2].kind, 'practical');
  assert.equal(parsed[3].kind, 'question');
});

test('parseFollowUpSuggestions returns empty array safely on malformed input', () => {
  assert.deepEqual(parseFollowUpSuggestions('not json at all'), []);
  assert.deepEqual(parseFollowUpSuggestions(''), []);
});
