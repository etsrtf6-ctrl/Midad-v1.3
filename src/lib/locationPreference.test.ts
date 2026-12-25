import test from 'node:test';
import assert from 'node:assert/strict';
import { CITY_STORAGE_KEY, DEFAULT_CITY_LOCATION, loadSavedCity, saveCity } from './locationPreference.ts';

function installMockStorage(initial: Record<string, string> = {}) {
  const store = new Map<string, string>(Object.entries(initial));
  (globalThis as any).window = {
    localStorage: {
      getItem: (k: string) => (store.has(k) ? store.get(k)! : null),
      setItem: (k: string, v: string) => {
        store.set(k, v);
      },
      removeItem: (k: string) => {
        store.delete(k);
      },
    },
  };
  return store;
}

test('loadSavedCity returns null when empty or malformed', () => {
  installMockStorage();
  assert.equal(loadSavedCity(), null);
  installMockStorage({ [CITY_STORAGE_KEY]: '{invalid' });
  assert.equal(loadSavedCity(), null);
  installMockStorage({ [CITY_STORAGE_KEY]: JSON.stringify({ lat: 999, lng: 0, name: 'bad' }) });
  assert.equal(loadSavedCity(), null);
});

test('saveCity and loadSavedCity persist valid coordinates and default label', () => {
  installMockStorage();
  saveCity(DEFAULT_CITY_LOCATION);
  assert.deepEqual(loadSavedCity(), DEFAULT_CITY_LOCATION);

  saveCity({ lat: 21.4225, lng: 39.8262, name: '   ' });
  assert.deepEqual(loadSavedCity(), { lat: 21.4225, lng: 39.8262, name: 'موقعي الحالي' });
});
