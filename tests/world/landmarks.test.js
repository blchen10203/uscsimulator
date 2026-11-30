import { test, expect, vi } from 'vitest';
import * as THREE from 'three';
import { placeLandmarks, LANDMARKS } from '../../src/world/landmarks/index.js';

const fake = (match, extra = {}) => ({
  id: 'fake', match, at: null, face: null,
  build: (ctx) => { const g = new THREE.Group(); g.userData.ctx = ctx; return g; },
  ...extra,
});
const doheny = { id: 'w1', name: 'Doheny Memorial Library', h: 20, ring: [[0, 0], [40, 0], [40, 20], [0, 20]] };

test('matched building is replaced and group sits at its centroid', () => {
  const { group, replacedIds } = placeLandmarks([doheny], [fake(/Doheny/)]);
  expect([...replacedIds]).toEqual(['w1']);
  expect(group.children[0].position.x).toBeCloseTo(20);
  expect(group.children[0].position.z).toBeCloseTo(10);
  expect(group.children[0].userData.ctx.size).toEqual([40, 20]);
  expect(group.children[0].userData.ctx.height).toBe(20);
});

test('missing match is skipped with a console warning, not a crash', () => {
  const warn = vi.spyOn(console, 'warn').mockImplementation(() => {});
  const { group, replacedIds } = placeLandmarks([doheny], [fake(/Nope/)]);
  expect(group.children).toHaveLength(0);
  expect(replacedIds.size).toBe(0);
  expect(warn).toHaveBeenCalled();
  warn.mockRestore();
});

test('point landmark is placed at its local coords', () => {
  const { group, replacedIds } = placeLandmarks([], [fake(null, { at: [-118.28543, 34.02058] })]);
  expect(group.children[0].position.x).toBeCloseTo(0);
  expect(group.children[0].position.z).toBeCloseTo(0);
  expect(replacedIds.size).toBe(0);
});

test('front (+z) is turned to face the face point', () => {
  // Face point south of the building (+z): front stays +z, so no half-turn.
  const south = placeLandmarks([doheny], [fake(/Doheny/, { face: [20, 100] })]).group.children[0];
  const north = placeLandmarks([doheny], [fake(/Doheny/, { face: [20, -100] })]).group.children[0];
  const front = (o) => new THREE.Vector3(0, 0, 1).applyQuaternion(o.quaternion);
  expect(front(south).z).toBeGreaterThan(0.9);
  expect(front(north).z).toBeLessThan(-0.9);
});

test('face point off a short side turns the model 90° and swaps its size', () => {
  const east = placeLandmarks([doheny], [fake(/Doheny/, { face: [200, 10] })]).group.children[0];
  const front = new THREE.Vector3(0, 0, 1).applyQuaternion(east.quaternion);
  expect(front.x).toBeGreaterThan(0.9);
  expect(east.userData.ctx.size).toEqual([20, 40]);
});

test('every real landmark builds without throwing at a typical size', () => {
  for (const lm of LANDMARKS) {
    const g = lm.build({ ring: doheny.ring, centroid: [0, 0], angle: 0, height: 25, size: [60, 40] });
    expect(g).toBeInstanceOf(THREE.Group);
    const meshes = [];
    g.traverse((o) => o.isMesh && meshes.push(o));
    expect(meshes.length).toBeGreaterThan(0);
    expect(meshes.length).toBeLessThanOrEqual(6);
  }
});
