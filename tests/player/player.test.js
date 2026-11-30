import { test, expect } from 'vitest';
import { createPlayer } from '../../src/player/player.js';
import { createCollider } from '../../src/player/collision.js';

const intent = (o = {}) => ({ moveX: 0, moveZ: 0, run: false, toggleRide: false, ...o });
const make = (rings = []) => createPlayer({ colliders: [createCollider(rings)], character: null });

test('huge dt is clamped', () => {
  const pl = make();
  pl.step(5, intent({ moveZ: -1, run: true }), 0);
  expect(Math.hypot(...pl.pos)).toBeLessThanOrEqual(0.4 + 1e-9);
});

test('forward with yaw 0 walks north (−z) at 1.6 m/s', () => {
  const pl = make();
  pl.step(0.1, intent({ moveZ: -1 }), 0);
  expect(pl.pos[0]).toBeCloseTo(0);
  expect(pl.pos[1]).toBeCloseTo(-0.16);
  expect(pl.anim).toBe('walk');
});

test('camera yaw turns the move direction', () => {
  const pl = make();
  pl.step(0.1, intent({ moveZ: -1 }), Math.PI / 2);
  expect(pl.pos[0]).toBeCloseTo(-0.16);
  expect(pl.pos[1]).toBeCloseTo(0);
});

test('diagonal input is not faster', () => {
  const pl = make();
  pl.step(0.1, intent({ moveX: 1, moveZ: -1 }), 0);
  expect(Math.hypot(...pl.pos)).toBeCloseTo(0.16);
});

test('idle when no input; run when running', () => {
  const pl = make();
  pl.step(0.1, intent(), 0);
  expect(pl.anim).toBe('idle');
  pl.step(0.1, intent({ moveX: 1, run: true }), 0);
  expect(pl.anim).toBe('run');
});

test('walls stop the player', () => {
  const pl = createPlayer({ colliders: [createCollider([[[-5, -1], [5, -1], [5, -3], [-5, -3]]])], character: null });
  for (let i = 0; i < 50; i++) pl.step(0.1, intent({ moveZ: -1, run: true }), 0);
  expect(pl.pos[1]).toBeGreaterThan(-1);
});

test('toggleRide switches to riding at 7 m/s and is consumed', () => {
  const pl = make();
  const it = intent({ toggleRide: true, moveZ: -1 });
  pl.step(0.1, it, 0);
  expect(it.toggleRide).toBe(false);
  expect(pl.anim).toBe('ride');
  expect(pl.riding).toBe(true);
  expect(pl.pos[1]).toBeCloseTo(-0.7);
});

test('toggling again goes back to walking', () => {
  const pl = make();
  pl.step(0.1, intent({ toggleRide: true }), 0);
  pl.step(0.1, intent({ toggleRide: true, moveZ: -1 }), 0);
  expect(pl.riding).toBe(false);
  expect(pl.anim).toBe('walk');
});

test('riding uses a bigger collision radius', () => {
  const wall = [[-5, -1], [5, -1], [5, -3], [-5, -3]];
  const pl = createPlayer({ colliders: [createCollider([wall])], character: null });
  pl.step(0.1, intent({ toggleRide: true }), 0);
  for (let i = 0; i < 50; i++) pl.step(0.1, intent({ moveZ: -1 }), 0);
  expect(pl.pos[1]).toBeCloseTo(-0.4, 1); // 1 m wall face + 0.6 m radius
});

test('spawn sets the start position', () => {
  const pl = createPlayer({ colliders: [], character: null, spawn: [3, 4] });
  expect(pl.pos).toEqual([3, 4]);
});
