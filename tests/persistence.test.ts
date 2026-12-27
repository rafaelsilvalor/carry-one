import { afterEach, expect, it, vi } from 'vitest';
import { askToKeepData } from '../src/storage/persistence';

afterEach(() => vi.unstubAllGlobals());

it.each([
  ['granted', { storage: { persist: async () => true } }],
  ['denied', { storage: { persist: async () => false } }],
  ['denied', { storage: { persist: async () => { throw new TypeError(); } } }],
  ['granted', { storage: { persisted: async () => true, persist: async () => false } }],
  ['granted', { storage: { persisted: async () => false, persist: async () => true } }],
  ['granted', { storage: { persisted: async () => { throw new TypeError(); }, persist: async () => true } }],
  ['unsupported', { storage: {} }],
  // Outside HTTPS the browser hides the whole object.
  ['unsupported', {}],
])('answers %s', async (answer, navigator) => {
  vi.stubGlobal('navigator', navigator);
  expect(await askToKeepData()).toBe(answer);
});
