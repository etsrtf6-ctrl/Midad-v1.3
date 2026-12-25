import test from 'node:test';
import assert from 'node:assert/strict';
import {
  analyzeSpeechContext,
  AudioPlaybackHandle,
  buildTtsCacheKey,
  cleanMessageForSpeech,
  findFirstReadableIndex,
  findNextReadableIndex,
  ReadableChatMessage,
  SequentialTtsEngine,
  SequentialTtsState,
} from './ttsQueue';

test('cleanMessageForSpeech preserves full text in one unit while stripping markdown syntax', () => {
  const raw = [
    '### تفسير سورة الإخلاص',
    '**الآية الكريمة:** ﴿قُلْ هُوَ اللَّهُ أَحَدٌ﴾.',
    '- التوحيد الخالص لله عز وجل.',
    '1. المعنى الأول واضح [اقرأ المزيد](https://example.com/tafsir).',
    '```ts\nconst x = 1;\n```',
    'زوروا https://example.com للتفاصيل.',
  ].join('\n');

  const cleaned = cleanMessageForSpeech(raw);
  assert.ok(cleaned.includes('تفسير سورة الإخلاص'));
  assert.ok(cleaned.includes('﴿قُلْ هُوَ اللَّهُ أَحَدٌ﴾'));
  assert.ok(cleaned.includes('التوحيد الخالص لله عز وجل.'));
  assert.ok(cleaned.includes('اقرأ المزيد'));
  assert.ok(!cleaned.includes('https://example.com'));
  assert.ok(!cleaned.includes('###'));
  assert.ok(!cleaned.includes('**'));
  assert.ok(!cleaned.includes('```'));
});

test('analyzeSpeechContext tailors style and language to Quran, Dua, Fiqh, Technical, and English contexts', () => {
  const quranProfile = analyzeSpeechContext({
    text: 'قال تعالى: ﴿إِنَّا أَعْطَيْنَاكَ الْكَوْثَرَ﴾ في تفسير سورة الكوثر.',
    previousUserText: 'ما تفسير سورة الكوثر؟',
    persona: 'midad',
  });
  assert.equal(quranProfile.language, 'ar-SA');
  assert.equal(quranProfile.contextCategory, 'تفسير وقرآن');
  assert.match(quranProfile.speechStyle, /reverent/i);
  assert.match(quranProfile.speechStyle, /Midad/i);

  const duaProfile = analyzeSpeechContext({
    text: 'اللهم إني أسألك الهدى والتقى والعفاف والغنى، آمين.',
    previousUserText: 'أريد دعاءً للسكينة',
    persona: 'noor',
  });
  assert.equal(duaProfile.contextCategory, 'دعاء وخشوع');
  assert.match(duaProfile.speechStyle, /humble|heartfelt/i);
  assert.match(duaProfile.speechStyle, /Noor/i);

  const conciseFiqhProfile = analyzeSpeechContext({
    text: 'حكم صلاة التراويح أنها سنة مؤكدة عند جمهور الفقهاء.',
    previousUserText: 'لخص لي حكم التراويح باختصار',
  });
  assert.equal(conciseFiqhProfile.contextCategory, 'فقه وعلم');
  assert.match(conciseFiqhProfile.speechStyle, /scholarly/i);
  assert.match(conciseFiqhProfile.speechStyle, /brisker|crisp/i);

  const englishProfile = analyzeSpeechContext({
    text: 'Here is a simple explanation of TypeScript generics and async iterators.',
    previousUserText: 'Explain TypeScript generics briefly',
  });
  assert.equal(englishProfile.language, 'en-US');
  assert.equal(englishProfile.contextCategory, 'شرح عملي');
});

test('findNextReadableIndex skips user and streaming messages', () => {
  const list: ReadableChatMessage[] = [
    { key: 'u1', role: 'user', content: 'سؤال ١' },
    { key: 'a1', role: 'assistant', content: 'إجابة أولى مفيدة' },
    { key: 'u2', role: 'user', content: 'سؤال ٢' },
    { key: 'a2', role: 'assistant', content: '   ' },
    { key: 'a3', role: 'assistant', content: 'إجابة ثانية مكتملة' },
    { key: 'a4', role: 'assistant', content: 'جاري البث...', isStreaming: true },
  ];

  assert.equal(findFirstReadableIndex(list), 1);
  assert.equal(findNextReadableIndex(list, 1), 4);
  assert.equal(findNextReadableIndex(list, 4), null);
});

test('buildTtsCacheKey invalidates when voice, text, or style changes', () => {
  const k1 = buildTtsCacheKey('m1', 'Zephyr', 'نص', 'calm');
  const k2 = buildTtsCacheKey('m1', 'Kore', 'نص', 'calm');
  const k3 = buildTtsCacheKey('m1', 'Zephyr', 'نص آخر', 'calm');
  const k4 = buildTtsCacheKey('m1', 'Zephyr', 'نص', 'reverent');

  assert.notEqual(k1, k2);
  assert.notEqual(k1, k3);
  assert.notEqual(k1, k4);
});

test('SequentialTtsEngine prepares next message while current plays and advances automatically without duplicate requests', async () => {
  const playlist: ReadableChatMessage[] = [
    { key: 'u1', role: 'user', content: 'ما تفسير الفاتحة؟' },
    { key: 'a1', role: 'assistant', content: 'تفسير الفاتحة أم القرآن.', previousUserContent: 'ما تفسير الفاتحة؟' },
    { key: 'u2', role: 'user', content: 'وما الدعاء؟' },
    { key: 'a2', role: 'assistant', content: 'اللهم اهدنا الصراط المستقيم.', previousUserContent: 'وما الدعاء؟' },
    { key: 'a3', role: 'assistant', content: 'الرسالة الثالثة الختامية.' },
  ];

  const requestedKeys: string[] = [];
  const deferredFetches = new Map<string, { resolve: (v: { url: string }) => void; reject: (e: Error) => void; signal: AbortSignal }>();
  const playedHandles: Array<{ url: string; triggerEnd: () => void; paused: boolean }> = [];
  const stateLog: SequentialTtsState[] = [];

  const engine = new SequentialTtsEngine({
    prepareAudio: (item, _profile, signal) => {
      requestedKeys.push(item.key);
      return new Promise<{ url: string }>((resolve, reject) => {
        deferredFetches.set(item.key, { resolve, reject, signal });
        signal.addEventListener('abort', () => {
          const err = new Error('Aborted');
          err.name = 'AbortError';
          reject(err);
        });
      });
    },
    createAudioHandle: (url): AudioPlaybackHandle => {
      let endedCb: (() => void) | null = null;
      const entry = {
        url,
        paused: false,
        triggerEnd: () => endedCb?.(),
      };
      playedHandles.push(entry);
      return {
        play: async () => {},
        pause: () => {
          entry.paused = true;
        },
        onEnded: (cb) => {
          endedCb = cb;
        },
        onError: () => {},
      };
    },
    onStateChange: (s) => stateLog.push(s),
  });

  engine.updateConfig('Zephyr', 'متوازن', 'midad');
  engine.updatePlaylist(playlist);

  // Start playing a1
  const playPromise = engine.playFromKey('a1');

  // Wait microtask so prepareAudio('a1') is invoked; a2 must NOT be requested yet ("دون تعجل")
  await Promise.resolve();
  assert.deepEqual(requestedKeys, ['a1']);

  // Resolve a1 audio -> starts playing a1 -> MUST immediately prefetch a2 (and NOT a3!)
  deferredFetches.get('a1')!.resolve({ url: 'blob:a1' });
  await playPromise;
  await new Promise((r) => setTimeout(r, 0));

  assert.deepEqual(requestedKeys, ['a1', 'a2']);
  assert.equal(playedHandles.length, 1);
  assert.equal(playedHandles[0].url, 'blob:a1');
  assert.equal(engine.getState().activeKey, 'a1');
  assert.equal(engine.getState().status, 'playing');
  assert.equal(engine.getState().preparingNextKey, 'a2');

  // Resolve a2 while a1 is still playing -> readyNextKey becomes 'a2'
  deferredFetches.get('a2')!.resolve({ url: 'blob:a2' });
  await new Promise((r) => setTimeout(r, 0));
  assert.equal(engine.getState().readyNextKey, 'a2');
  assert.equal(engine.getState().preparingNextKey, null);

  // Finish a1 -> MUST play blob:a2 immediately WITHOUT re-requesting a2, AND immediately prefetch a3!
  playedHandles[0].triggerEnd();
  await new Promise((r) => setTimeout(r, 0));
  await new Promise((r) => setTimeout(r, 0));

  assert.equal(playedHandles.length, 2);
  assert.equal(playedHandles[1].url, 'blob:a2');
  assert.deepEqual(requestedKeys, ['a1', 'a2', 'a3']);
  assert.equal(engine.getState().activeKey, 'a2');
  assert.equal(engine.getState().preparingNextKey, 'a3');

  // Calling stop() aborts in-flight a3 prefetch and resets to idle
  const a3Signal = deferredFetches.get('a3')!.signal;
  engine.stop();
  assert.equal(a3Signal.aborted, true);
  assert.equal(playedHandles[1].paused, true);
  assert.equal(engine.getState().status, 'idle');
  assert.equal(engine.getState().activeKey, null);
});

test('SequentialTtsEngine awaits already in-flight prefetch if current message ends early', async () => {
  const playlist: ReadableChatMessage[] = [
    { key: 'a1', role: 'assistant', content: 'مرحبا' },
    { key: 'a2', role: 'assistant', content: 'هذه رسالة أطول يتم تهيئتها' },
  ];

  const requestedKeys: string[] = [];
  const resolvers = new Map<string, (v: { url: string }) => void>();
  const handles: Array<{ url: string; triggerEnd: () => void }> = [];

  const engine = new SequentialTtsEngine({
    prepareAudio: (item) => {
      requestedKeys.push(item.key);
      return new Promise((resolve) => {
        resolvers.set(item.key, resolve);
      });
    },
    createAudioHandle: (url) => {
      let onEndedCb: (() => void) | null = null;
      const h = { url, triggerEnd: () => onEndedCb?.() };
      handles.push(h);
      return {
        play: async () => {},
        pause: () => {},
        onEnded: (cb) => {
          onEndedCb = cb;
        },
        onError: () => {},
      };
    },
    onStateChange: () => {},
  });

  engine.updatePlaylist(playlist);
  const p = engine.playFromKey('a1');
  await Promise.resolve();
  resolvers.get('a1')!({ url: 'blob:a1' });
  await p;
  await new Promise((r) => setTimeout(r, 0));

  // a1 ends BEFORE a2 prefetch resolves
  handles[0].triggerEnd();
  await new Promise((r) => setTimeout(r, 0));

  // Still only ONE request for a2!
  assert.deepEqual(requestedKeys, ['a1', 'a2']);
  assert.equal(engine.getState().activeKey, 'a2');
  assert.equal(engine.getState().status, 'loading');

  // Now slow a2 prefetch resolves -> plays immediately!
  resolvers.get('a2')!({ url: 'blob:a2' });
  await new Promise((r) => setTimeout(r, 0));
  await new Promise((r) => setTimeout(r, 0));
  assert.equal(handles.length, 2);
  assert.equal(handles[1].url, 'blob:a2');
  assert.equal(engine.getState().status, 'playing');
});
