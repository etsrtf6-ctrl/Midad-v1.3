import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import {
  FAST_KILO_GATEWAY_URL,
  GeminiQuotaCooldownTracker,
  buildFastKiloModelCandidates,
  extractThoughtBlocks,
  formatFailoverTrace,
  getFastKiloEndpoints,
  isSpecializedNonChatGeminiModel,
  parseGeminiErrorDetails,
  shouldAbortHostLoop,
  withTimeout,
} from './geminiFailover.ts';

describe('geminiFailover helpers', () => {
  it('parses JSON 429 RESOURCE_EXHAUSTED quota errors accurately', () => {
    const rawErr = new Error(
      JSON.stringify({
        error: {
          code: 429,
          message:
            'You exceeded your current quota, please check your plan and billing details.',
          status: 'RESOURCE_EXHAUSTED',
        },
      })
    );
    const parsed = parseGeminiErrorDetails(rawErr);
    assert.equal(parsed.httpStatus, 429);
    assert.equal(parsed.statusText, 'RESOURCE_EXHAUSTED');
    assert.equal(parsed.isQuota, true);
    assert.equal(parsed.isBillingQuota, true);
    assert.equal(parsed.isAuthInvalid, false);
  });

  it('cools down exhausted (key, model) pairs and whole env keys after repeated billing quota failures', () => {
    const tracker = new GeminiQuotaCooldownTracker();
    const t0 = 1_000_000;
    const key = 'AIzaSyFakeKeyValueForUnitTesting12345';
    const quotaErr = new Error(
      '{"error":{"code":429,"message":"You exceeded your current quota, please check your plan and billing details.","status":"RESOURCE_EXHAUSTED"}}'
    );

    tracker.markFailure(key, 'env_gemini', 'gemini-3.1-flash-lite', quotaErr, t0);
    assert.equal(tracker.isModelCooledDown(key, 'gemini-3.1-flash-lite', t0 + 1000), true);
    assert.equal(tracker.isModelCooledDown(key, 'gemini-3.5-flash', t0 + 1000), false);
    assert.equal(tracker.isKeyCooledDown(key, t0 + 1000), false);

    tracker.markFailure(key, 'env_gemini', 'gemini-3.5-flash', quotaErr, t0 + 2000);
    assert.equal(tracker.isKeyCooledDown(key, t0 + 3000), true);
    assert.deepEqual(
      tracker.filterModelsForKey(key, ['gemini-3.1-flash-lite', 'gemini-3.5-flash', 'gemini-2.5-flash-lite'], t0 + 3000),
      []
    );

    assert.equal(tracker.isKeyCooledDown(key, t0 + 200_000), false);
  });

  it('formats concise single-line failover traces without raw JSON payloads', () => {
    const rawErr = new Error(
      '{"error":{"code":429,"message":"You exceeded your current quota, please check your plan and billing details.","status":"RESOURCE_EXHAUSTED"}}'
    );
    const trace = formatFailoverTrace('Generate', 'gemini-3.1-flash-lite', 'env_gemini', rawErr);
    assert.equal(
      trace,
      '[Generate] Failover from gemini-3.1-flash-lite (env_gemini) -> next candidate (quota_billing_429)'
    );
    assert.equal(trace.includes('billing details'), false);
  });

  it('prefers Kilo Gateway endpoint first and prioritizes fast verified free models', () => {
    const endpoints = getFastKiloEndpoints();
    assert.equal(endpoints[0], FAST_KILO_GATEWAY_URL);
    assert.equal(endpoints.length, 2);

    const cands = buildFastKiloModelCandidates('openrouter/free', true);
    assert.equal(cands[0], 'nvidia/nemotron-3.5-lightning:free');
    assert.equal(cands.includes('kilo-auto/free'), true);
    assert.equal(cands.includes('openrouter/free'), false);

    const customCands = buildFastKiloModelCandidates('vendor/custom:free', true);
    assert.equal(customCands[0], 'vendor/custom:free');
    assert.equal(customCands[1], 'nvidia/nemotron-3.5-lightning:free');
  });

  it('identifies specialized non-chat Gemini models including robotics', () => {
    assert.equal(isSpecializedNonChatGeminiModel('gemini-robotics-er-2-preview'), true);
    assert.equal(isSpecializedNonChatGeminiModel('gemini-3.8-flash-lite-tts'), true);
    assert.equal(isSpecializedNonChatGeminiModel('gemini-2.5-flash-image'), true);
    assert.equal(isSpecializedNonChatGeminiModel('gemini-3.1-flash-lite'), false);
    assert.equal(isSpecializedNonChatGeminiModel('gemini-3.5-flash'), false);
  });

  it('detects host-level timeout and network errors to abort dead host loops', () => {
    assert.equal(shouldAbortHostLoop(504), true);
    assert.equal(shouldAbortHostLoop(502), true);
    assert.equal(shouldAbortHostLoop(0, 'TimeoutError: operation aborted'), true);
    assert.equal(shouldAbortHostLoop(429, 'rate limit'), false);
  });

  it('enforces promise timeout via withTimeout', async () => {
    const fast = await withTimeout(Promise.resolve('ok'), 200);
    assert.equal(fast, 'ok');

    await assert.rejects(
      () => withTimeout(new Promise((r) => setTimeout(() => r('late'), 500)), 30, 'timed out!'),
      (err: Error) => err.name === 'TimeoutError' && err.message === 'timed out!'
    );
  });

  it('extracts closed and malformed unclosed think/thought blocks cleanly', () => {
    const closed = extractThoughtBlocks('<thought>step 1</thought>السلام عليكم');
    assert.equal(closed.thinking, 'step 1');
    assert.equal(closed.content, 'السلام عليكم');

    const malformed = extractThoughtBlocks('المقدمة\n<thought\ninternal trace without bracket');
    assert.equal(malformed.content, 'المقدمة');
    assert.equal(malformed.thinking, 'internal trace without bracket');
  });
});

