import test from 'node:test';
import assert from 'node:assert/strict';
import {
  MIDAD_EXPAND_PREFIX,
  NOOR_EXPAND_PREFIX,
  MIDAD_EXPAND_PROMPT,
  NOOR_EXPAND_PROMPT,
  buildExpandPrompt,
  buildMidadSystemInstruction,
  buildNoorSystemInstruction,
} from './assistantPersonas';

test('exact fallback expand prompts address each assistant by name', () => {
  assert.equal(
    MIDAD_EXPAND_PROMPT,
    'توسع أكثر يا مداد الرحمن وفصل لي هذا الموضوع بأسلوب تدبري وبياني عميق.'
  );
  assert.equal(
    NOOR_EXPAND_PROMPT,
    'توسع أكثر يا نور وفصل لي هذا الموضوع بأسلوب تدبري وبياني عميق.'
  );
  assert.equal(buildExpandPrompt({ assistant: 'midad', messages: [] }), MIDAD_EXPAND_PROMPT);
  assert.equal(buildExpandPrompt({ assistant: 'noor', messages: [] }), NOOR_EXPAND_PROMPT);
});

test('buildExpandPrompt adapts to conversation context while preserving fixed prefix', () => {
  const midadHistoryPrompt = buildExpandPrompt({
    assistant: 'midad',
    messages: [
      { role: 'user', content: 'حدثني عن العصر الذهبي للعلوم في الإسلام' },
      { role: 'assistant', content: 'شهد العالم الإسلامي نهضة علمية كبرى في بغداد وبيت الحكمة.' },
    ],
  });
  assert.ok(midadHistoryPrompt.startsWith(MIDAD_EXPAND_PREFIX));
  assert.match(midadHistoryPrompt, /العصر الذهبي للعلوم في الإسلام/);
  assert.match(midadHistoryPrompt, /تاريخية وعلمية/);
  assert.match(midadHistoryPrompt, /بأسلوب تدبري وبياني عميق\.$/);

  const noorTajweedPrompt = buildExpandPrompt({
    assistant: 'noor',
    surah: 'الفاتحة',
    ayah: 7,
    messages: [
      { role: 'user', content: 'ما هي أحكام التجويد في سورة الفاتحة؟' },
      { role: 'assistant', content: 'تتضمن الآية مدّاً لازماً مثقلاً...' },
    ],
  });
  assert.ok(noorTajweedPrompt.startsWith(NOOR_EXPAND_PREFIX));
  assert.match(noorTajweedPrompt, /أحكام التجويد في سورة الفاتحة/);
  assert.match(noorTajweedPrompt, /أحكام التجويد والأمثلة التطبيقية/);
  assert.match(noorTajweedPrompt, /بأسلوب تدبري وبياني عميق\.$/);
});

test('buildExpandPrompt handles consecutive expand clicks without nesting prefixes', () => {
  const secondExpand = buildExpandPrompt({
    assistant: 'midad',
    messages: [
      { role: 'user', content: 'كيف أخشع في صلاتي؟' },
      { role: 'assistant', content: 'الخشوع روح الصلاة...' },
      { role: 'user', content: 'توسع أكثر يا مداد الرحمن وفصل لي موضوع «أخشع في صلاتي» بأسلوب تدبري وبياني عميق.' },
      { role: 'assistant', content: 'إليك تفصيلاً أعمق...' },
    ],
  });
  assert.ok(secondExpand.startsWith(MIDAD_EXPAND_PREFIX));
  assert.equal((secondExpand.match(/توسع أكثر/g) || []).length, 1);
  assert.match(secondExpand, /أخشع في صلاتي/);
  assert.match(secondExpand, /أبعاد جديدة/);
});

test('buildMidadSystemInstruction defines Midad identity distinctly from Noor', () => {
  const prompt = buildMidadSystemInstruction({
    globalContext: 'سورة الكهف',
    customInstructions: 'ركز على اللطائف البلاغية',
  });
  assert.match(prompt, /مداد الرحمن/);
  assert.match(prompt, /لست «نور/);
  assert.match(prompt, /يا مداد الرحمن/);
  assert.match(prompt, /سورة الكهف/);
  assert.match(prompt, /ركز على اللطائف البلاغية/);
});

test('buildNoorSystemInstruction defines Noor identity distinctly from Midad', () => {
  const prompt = buildNoorSystemInstruction({
    commandText: 'لا تستخدم وسوم [ACTION:...]',
  });
  assert.match(prompt, /نور - مساعدك الإسلامي/);
  assert.match(prompt, /لست «مداد الرحمن»/);
  assert.match(prompt, /يا نور/);
  assert.match(prompt, /لا تستخدم وسوم \[ACTION:\.\.\.\]/);
});
