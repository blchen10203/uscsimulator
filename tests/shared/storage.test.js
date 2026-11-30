import { test, expect, beforeEach, afterEach } from 'vitest';
import { loadLook, saveLook, DEFAULT_LOOK } from '../../src/ui/customise.js';
import { loadSettings } from '../../src/ui/settings.js';
import { playerId } from '../../src/net/net.js';

// Browsers with cookies/storage blocked throw on merely reading `localStorage`.
let saved;
beforeEach(() => {
  saved = Object.getOwnPropertyDescriptor(globalThis, 'localStorage');
  Object.defineProperty(globalThis, 'localStorage', { configurable: true, get() { throw new DOMException('Access is denied', 'SecurityError'); } });
});
afterEach(() => {
  if (saved) Object.defineProperty(globalThis, 'localStorage', saved);
  else delete globalThis.localStorage;
});

test('blocked storage: loadLook falls back to defaults', () => expect(loadLook()).toEqual(DEFAULT_LOOK));
test('blocked storage: saveLook does not throw', () => expect(() => saveLook(DEFAULT_LOOK)).not.toThrow());
test('blocked storage: playerId still returns an id', () => expect(playerId()).toMatch(/^[0-9a-f-]{36}$/));
test('blocked storage: loadSettings falls back to the pointer default', () => expect(loadSettings(undefined, true)).toEqual({ quality: 'low' }));
