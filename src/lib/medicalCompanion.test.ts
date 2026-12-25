import test from 'node:test';
import assert from 'node:assert/strict';
import {
  formatPairedModelLabel,
  isMedicalOrGenomicProvider,
  isValidCompanionModel,
  isValidCompanionProvider,
  filterCompanionModels,
  resolveCompanionSelection,
  shouldBypassCompanionForVertex,
  stripProviderPrefix,
} from './medicalCompanion.ts';

const PROVIDERS = [
  'gemini',
  'openrouter',
  'kilogateway',
  'groq',
  'mistral',
  'deepseek',
  'huggingface',
  'opencode',
  'pollinations',
  'alphagenome',
  'deepmind_med',
] as const;

const savedModels: Record<string, string> = {
  gemini: 'gemini-3.1-flash-lite',
  groq: 'llama-3.3-70b-versatile',
  openrouter: 'google/gemini-2.5-flash',
  deepseek: 'deepseek-chat',
};

const getSaved = (p: string) => savedModels[p] || '';

test('isMedicalOrGenomicProvider identifies medical and genomic providers', () => {
  assert.equal(isMedicalOrGenomicProvider('deepmind_med'), true);
  assert.equal(isMedicalOrGenomicProvider('alphagenome'), true);
  assert.equal(isMedicalOrGenomicProvider('gemini'), false);
  assert.equal(isMedicalOrGenomicProvider('groq'), false);
  assert.equal(isMedicalOrGenomicProvider(null), false);
});

test('isValidCompanionProvider blocks recursive medical/genomic/image providers', () => {
  assert.equal(isValidCompanionProvider('gemini', PROVIDERS), true);
  assert.equal(isValidCompanionProvider('groq', PROVIDERS), true);
  assert.equal(isValidCompanionProvider('deepmind_med', PROVIDERS), false);
  assert.equal(isValidCompanionProvider('alphagenome', PROVIDERS), false);
  assert.equal(isValidCompanionProvider('pollinations', PROVIDERS), false);
  assert.equal(isValidCompanionProvider('unknown_provider', PROVIDERS), false);
  assert.equal(isValidCompanionProvider('', PROVIDERS), false);
});

test('resolveCompanionSelection prefers explicit override over saved preference', () => {
  const result = resolveCompanionSelection({
    explicitProvider: 'deepseek',
    explicitModel: 'deepseek-reasoner',
    savedCompanionProvider: 'groq',
    savedCompanionModel: 'llama-3.3-70b-versatile',
    activeProvider: 'deepmind_med',
    availableProviderKeys: PROVIDERS,
    getSavedModelForProvider: getSaved,
    defaultGeminiModel: 'gemini-3.1-flash-lite',
  });
  assert.deepEqual(result, { provider: 'deepseek', model: 'deepseek-reasoner' });
});

test('resolveCompanionSelection honors dedicated saved companion even when active provider is deepmind_med', () => {
  const result = resolveCompanionSelection({
    savedCompanionProvider: 'groq',
    savedCompanionModel: 'llama-3.3-70b-versatile',
    activeProvider: 'deepmind_med',
    availableProviderKeys: PROVIDERS,
    getSavedModelForProvider: getSaved,
    defaultGeminiModel: 'gemini-3.1-flash-lite',
  });
  assert.deepEqual(result, { provider: 'groq', model: 'llama-3.3-70b-versatile' });
});

test('resolveCompanionSelection strips provider|model prefixes safely', () => {
  assert.equal(stripProviderPrefix('groq|llama-3.3-70b-versatile'), 'llama-3.3-70b-versatile');
  assert.equal(stripProviderPrefix('gemini-3.1-flash-lite'), 'gemini-3.1-flash-lite');

  const result = resolveCompanionSelection({
    savedCompanionProvider: 'openrouter',
    savedCompanionModel: 'openrouter|meta-llama/llama-3.3-70b-instruct:free',
    activeProvider: 'alphagenome',
    availableProviderKeys: PROVIDERS,
    getSavedModelForProvider: getSaved,
    defaultGeminiModel: 'gemini-3.1-flash-lite',
  });
  assert.deepEqual(result, {
    provider: 'openrouter',
    model: 'meta-llama/llama-3.3-70b-instruct:free',
  });
});

test('resolveCompanionSelection ignores invalid saved companion and falls back to non-medical active provider', () => {
  const result = resolveCompanionSelection({
    savedCompanionProvider: 'deepmind_med',
    savedCompanionModel: 'alphafold-db',
    activeProvider: 'groq',
    availableProviderKeys: PROVIDERS,
    getSavedModelForProvider: getSaved,
    defaultGeminiModel: 'gemini-3.1-flash-lite',
  });
  assert.deepEqual(result, { provider: 'groq', model: 'llama-3.3-70b-versatile' });
});

test('resolveCompanionSelection falls back to gemini when active provider is medical and no companion saved', () => {
  const result = resolveCompanionSelection({
    savedCompanionProvider: null,
    savedCompanionModel: null,
    activeProvider: 'deepmind_med',
    availableProviderKeys: PROVIDERS,
    getSavedModelForProvider: getSaved,
    defaultGeminiModel: 'gemini-3.1-flash-lite',
  });
  assert.deepEqual(result, { provider: 'gemini', model: 'gemini-3.1-flash-lite' });
});

test('formatPairedModelLabel matches alphafold-db • gemini-3.1-flash-lite format', () => {
  assert.equal(
    formatPairedModelLabel('alphafold-db', 'gemini-3.1-flash-lite'),
    'alphafold-db • gemini-3.1-flash-lite'
  );
  assert.equal(
    formatPairedModelLabel('deepmind_med|google/medgemma-4b-it', 'groq|llama-3.3-70b-versatile'),
    'google/medgemma-4b-it • llama-3.3-70b-versatile'
  );
  assert.equal(
    formatPairedModelLabel('alphafold-db • gemini-3.1-flash-lite', 'groq'),
    'alphafold-db • gemini-3.1-flash-lite'
  );
  assert.equal(formatPairedModelLabel('alphafold-db', ''), 'alphafold-db');
  assert.equal(formatPairedModelLabel('', 'gemini-3.1-flash-lite'), 'gemini-3.1-flash-lite');
});

test('shouldBypassCompanionForVertex only bypasses companion synthesis in strict mode', () => {
  assert.equal(shouldBypassCompanionForVertex(true), true);
  assert.equal(shouldBypassCompanionForVertex(false), false);
});

test('filterCompanionModels removes non-chat media/audio/guard/batch models', () => {
  assert.equal(isValidCompanionModel('gemini-3.1-flash-lite'), true);
  assert.equal(isValidCompanionModel('llama-3.3-70b-versatile'), true);
  assert.equal(isValidCompanionModel('veo-3.1-fast'), false);
  assert.equal(isValidCompanionModel('lyria-4'), false);
  assert.equal(isValidCompanionModel('imagen-4.0-generate'), false);
  assert.equal(isValidCompanionModel('gemini-embedding-2'), false);
  assert.equal(isValidCompanionModel('gemini-3.8-flash-tts'), false);
  assert.equal(isValidCompanionModel('gemini-3.1-flash-lite:batch'), false);
  assert.equal(isValidCompanionModel('whisper-large-v3'), false);
  assert.equal(isValidCompanionModel('playai-tts-arabic'), false);
  assert.equal(isValidCompanionModel('meta-llama/llama-guard-4-12b'), false);

  const filtered = filterCompanionModels([
    'veo-3.1-fast',
    'gemini-3.1-flash-lite',
    'gemini-3.1-flash-lite:batch',
    'imagen-4.0-generate',
    'gemini-3.5-flash',
    'gemini-embedding-2',
  ], 'gemini-3.1-flash-lite');
  assert.deepEqual(filtered, ['gemini-3.1-flash-lite', 'gemini-3.5-flash']);
});
