import test from 'node:test';
import assert from 'node:assert/strict';
import {
  getSurahDisplayName,
  isShareCanceledError,
  canNativeShare,
  safeShare,
  formatCoordinates,
} from './utils';

test('getSurahDisplayName prefixes سورة only when missing', () => {
  assert.equal(getSurahDisplayName('الفاتحة'), 'سورة الفاتحة');
  assert.equal(getSurahDisplayName('سورة البقرة'), 'سورة البقرة');
  assert.equal(getSurahDisplayName('سُورَةُ يُوسُفَ'), 'سُورَةُ يُوسُفَ');
  assert.equal(getSurahDisplayName(''), '');
});

test('isShareCanceledError detects abort and cancellation variants', () => {
  assert.equal(isShareCanceledError(null), false);
  assert.equal(isShareCanceledError('Share canceled by user'), true);
  assert.equal(isShareCanceledError('share cancelled'), true);
  assert.equal(isShareCanceledError({ name: 'AbortError' }), true);
  assert.equal(isShareCanceledError({ message: 'User aborted request' }), true);
  assert.equal(isShareCanceledError({ name: 'NotAllowedError', message: 'Permission denied' }), false);
});

test('canNativeShare reflects navigator.share availability', () => {
  const originalNavigator = globalThis.navigator;
  try {
    Object.defineProperty(globalThis, 'navigator', {
      value: {},
      configurable: true,
    });
    assert.equal(canNativeShare(), false);

    Object.defineProperty(globalThis, 'navigator', {
      value: { share: async () => {} },
      configurable: true,
    });
    assert.equal(canNativeShare(), true);
  } finally {
    Object.defineProperty(globalThis, 'navigator', {
      value: originalNavigator,
      configurable: true,
    });
  }
});

test('safeShare handles success, user cancellation, and non-cancel failure gracefully', async () => {
  const originalNavigator = globalThis.navigator;
  try {
    Object.defineProperty(globalThis, 'navigator', {
      value: {},
      configurable: true,
    });
    assert.equal(await safeShare({ title: 'T', text: 'B' }), false);

    Object.defineProperty(globalThis, 'navigator', {
      value: { share: async () => {} },
      configurable: true,
    });
    assert.equal(await safeShare({ title: 'T', text: 'B' }), true);

    Object.defineProperty(globalThis, 'navigator', {
      value: {
        share: async () => {
          throw Object.assign(new Error('Share canceled'), { name: 'AbortError' });
        },
      },
      configurable: true,
    });
    assert.equal(await safeShare({ title: 'T', text: 'B' }), false);
  } finally {
    Object.defineProperty(globalThis, 'navigator', {
      value: originalNavigator,
      configurable: true,
    });
  }
});

test('formatCoordinates formats N/S and E/W hemispheres accurately', () => {
  assert.equal(formatCoordinates(33.5731, -7.5898), '33.5731° N, 7.5898° W');
  assert.equal(formatCoordinates(21.4225, 39.8262), '21.4225° N, 39.8262° E');
  assert.equal(formatCoordinates(-33.8688, 151.2093), '33.8688° S, 151.2093° E');
  assert.equal(formatCoordinates(-22.9068, -43.1729), '22.9068° S, 43.1729° W');
  assert.equal(formatCoordinates(0, -0), '0.0000° N, 0.0000° E');
});

