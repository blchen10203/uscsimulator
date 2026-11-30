import { test, expect } from 'vitest';
import { loadLook, saveLook, DEFAULT_LOOK } from '../../src/ui/customise.js';
import { loadSettings } from '../../src/ui/settings.js';

const mem = (v) => {
  const store = { v };
  return { getItem: () => store.v, setItem: (_k, val) => { store.v = val; }, store };
};

test('missing → defaults', () => expect(loadLook(mem(null))).toEqual(DEFAULT_LOOK));
test('corrupt JSON → defaults', () => expect(loadLook(mem('{not json'))).toEqual(DEFAULT_LOOK));
test('non-object JSON → defaults', () => expect(loadLook(mem('42'))).toEqual(DEFAULT_LOOK));
test('bad field falls back, good field kept', () =>
  expect(loadLook(mem(JSON.stringify({ top: '#00ff00', skin: 42, outfit: 'cape' })))).toEqual({ ...DEFAULT_LOOK, top: '#00ff00' }));
test('save then load round-trips', () => {
  const s = mem(null);
  saveLook({ ...DEFAULT_LOOK, hair: '#123456', outfit: 'dress' }, s);
  expect(loadLook(s)).toEqual({ ...DEFAULT_LOOK, hair: '#123456', outfit: 'dress' });
});
test('storage that throws does not crash', () => {
  const bad = { getItem: () => { throw new Error('blocked'); }, setItem: () => { throw new Error('blocked'); } };
  expect(loadLook(bad)).toEqual(DEFAULT_LOOK);
  expect(() => saveLook(DEFAULT_LOOK, bad)).not.toThrow();
});

test('settings default by pointer type and reject junk', () => {
  expect(loadSettings(mem(null), true)).toEqual({ quality: 'low' });
  expect(loadSettings(mem(null), false)).toEqual({ quality: 'high' });
  expect(loadSettings(mem('{"quality":"ultra"}'), false)).toEqual({ quality: 'high' });
  expect(loadSettings(mem('{"quality":"low"}'), false)).toEqual({ quality: 'low' });
});
