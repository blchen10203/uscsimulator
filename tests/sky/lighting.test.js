import { test, expect } from 'vitest';
import * as THREE from 'three';
import { createLighting } from '../../src/sky/lighting.js';

const NOON = new Date('2026-06-21T19:30:00Z'); // 12:30 in LA
const NIGHT = new Date('2026-06-21T08:00:00Z'); // 01:00 in LA
const sunOf = (scene) => scene.children.find((c) => c.isDirectionalLight);

test('update switches the night windows with the sun', () => {
  const calls = [];
  const l = createLighting(new THREE.Scene(), { setNight: (on) => calls.push(on) });
  l.update(NIGHT);
  l.update(NOON);
  expect(calls).toEqual([true, false]);
});

test('setShadows toggles the sun shadow; the shadow box is ±125 m with a 2048 map', () => {
  const scene = new THREE.Scene();
  const l = createLighting(scene);
  l.setShadows(true);
  const sun = sunOf(scene);
  expect(sun.castShadow).toBe(true);
  expect(sun.shadow.mapSize.x).toBe(2048);
  expect(sun.shadow.camera.right).toBe(125);
  expect(sun.shadow.camera.left).toBe(-125);
  l.setShadows(false);
  expect(sun.castShadow).toBe(false);
});

test('the shadow box follows the focus, snapped to 2 m', () => {
  const scene = new THREE.Scene();
  const l = createLighting(scene);
  l.state.focus.set(101.3, 0, -48.9);
  l.update(NOON);
  const tgt = sunOf(scene).target.position;
  expect(tgt.x).toBe(102);
  expect(tgt.z).toBe(-48);
});

test('the shadow camera projection really spans 250 m (projection matrix updated)', () => {
  const scene = new THREE.Scene();
  createLighting(scene);
  expect(sunOf(scene).shadow.camera.projectionMatrix.elements[0]).toBeCloseTo(2 / 250, 6);
});
