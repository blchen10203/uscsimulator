import { test, expect } from 'vitest';
import { makeState, encodeState, decodeState, createSendTicker } from '../../src/net/state.js';
import { createOfflineNet } from '../../src/net/net.js';

const look = { skin: '#c68a5e', hair: '#2b1d14', top: '#990000', bottom: '#2f3440', outfit: 'hoodie' };
const player = { pos: [1.23456, -7.891], heading: 1.234567, anim: 'walk' };

test('makeState rounds position and heading', () =>
  expect(makeState('abc', player, look)).toEqual({ id: 'abc', x: 1.23, z: -7.89, heading: 1.235, anim: 'walk', look }));

test('encode/decode round trip', () => {
  const s = makeState('abc', player, look);
  expect(decodeState(encodeState(s))).toEqual(s);
});

test('decode rejects garbage', () => {
  expect(decodeState('nope')).toBeNull();
  expect(decodeState('{"id":1}')).toBeNull();
  expect(decodeState(JSON.stringify({ ...makeState('a', player, look), x: 'far' }))).toBeNull();
  expect(decodeState(JSON.stringify({ ...makeState('a', player, look), anim: 'fly' }))).toBeNull();
});

test('ticker sends 10 times per second', () => {
  const t = createSendTicker(10);
  let n = 0;
  for (let i = 0; i < 60; i++) if (t.shouldSend(1 / 60)) n++;
  expect(n).toBe(10);
});

test('offline net is a no-op that never reports players', async () => {
  const net = createOfflineNet();
  let called = false;
  net.onPlayers(() => { called = true; });
  await net.connect();
  net.sendState(makeState('a', player, look));
  net.close();
  expect(called).toBe(false);
});
