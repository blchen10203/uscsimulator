import { test, expect } from 'vitest';
import * as THREE from 'three';
import { extrudeFootprint, buildBuildingsMesh } from '../../src/world/buildings.js';
import { scatterInRings } from '../../src/world/trees.js';
import { pointInRing } from '../../src/shared/geometry.js';

const sq = [[0, 0], [10, 0], [10, 10], [0, 10]];
const rect = [[0, 0], [20, 0], [20, 10], [0, 10]];

const STYLE = {
  wall: '#a04b33', wallTop: '#a85540', base: { h: 1, color: '#ddcfb2' }, cornice: { h: 0.8, color: '#e2d5b8' },
  windows: { type: 'punched', w: 1.4, h: 2.4, spacing: 3.4, sill: 0.9, glass: '#343d4a', frame: '#4a3d33', ground: 'same' },
  arcade: null, roof: { shape: 'hip', color: '#b0553a', pitch: 24, overhang: 0.9 },
};
const ARCADE = { ...STYLE, windows: { ...STYLE.windows, ground: 'arcade' }, arcade: { span: 4, pier: 0.9, spring: 3.4, depth: 3.2, where: 'all' } };
const styles = { s: STYLE, arc: ARCADE };

const child = (g, name) => g.children.find((m) => m.name === name);
const ys = (g) => g.children.flatMap((m) => [...m.geometry.getAttribute('position').array].filter((_, i) => i % 3 === 1));
const count = (g) => g.children.reduce((s, m) => s + m.geometry.getAttribute('position').count, 0);

test('extruded 10x10 footprint spans y 0..h and x/z of ring', () => {
  const g = extrudeFootprint(sq, 12);
  g.computeBoundingBox();
  expect(g.boundingBox.min.toArray()).toEqual([0, 0, 0]);
  expect(g.boundingBox.max.toArray()).toEqual([10, 12, 10]);
});

test('flat roof: the highest point is h', () => {
  const g = buildBuildingsMesh([{ id: 'a', h: 12, ring: sq, roof: { shape: 'flat', eave: 12 }, style: 's' }], { styles });
  expect(Math.max(...ys(g))).toBeCloseTo(12, 2);
  expect(Math.min(...ys(g))).toBeCloseTo(0, 2);
});

test('gable roof: ridge at h, nothing past the overhang', () => {
  const g = buildBuildingsMesh([{ id: 'a', h: 10, ring: rect, roof: { shape: 'gable', eave: 7, ridgeDeg: 0, pitchDeg: 31 }, style: 's' }], { styles });
  const pos = child(g, 'roofs').geometry.getAttribute('position');
  let top = -Infinity;
  for (let i = 0; i < pos.count; i++) {
    top = Math.max(top, pos.getY(i));
    expect(pos.getX(i)).toBeGreaterThan(-0.95);
    expect(pos.getX(i)).toBeLessThan(20.95);
    expect(pos.getZ(i)).toBeGreaterThan(-0.95);
    expect(pos.getZ(i)).toBeLessThan(10.95);
  }
  expect(top).toBeCloseTo(10, 1);
});

test('style roof (no LiDAR) on a non-rectangular footprint stays within the overhang', () => {
  const ell = [[0, 0], [20, 0], [20, 8], [8, 8], [8, 20], [0, 20]];
  const g = buildBuildingsMesh([{ id: 'a', h: 12, ring: ell, style: 's' }], { styles });
  const pos = child(g, 'roofs').geometry.getAttribute('position');
  for (let i = 0; i < pos.count; i++) {
    expect(pos.getX(i)).toBeGreaterThan(-0.95);
    expect(pos.getZ(i)).toBeLessThan(20.95);
    expect(pos.getY(i)).toBeLessThan(12.05);
  }
});

test('complex roof parts raise the building to the part height', () => {
  const tower = [[2, 2], [5, 2], [5, 5], [2, 5]];
  const g = buildBuildingsMesh([{ id: 'a', h: 30, ring: sq, roof: { shape: 'complex', eave: 12, parts: [{ h: 30, ring: tower }] }, style: 's' }], { styles });
  expect(Math.max(...ys(g))).toBeCloseTo(30, 1);
});

test('vertical wall faces face outward, for either ring winding', () => {
  for (const ring of [sq, [...sq].reverse()]) {
    const g = buildBuildingsMesh([{ id: 'a', h: 12, ring, roof: { shape: 'flat', eave: 12 }, style: 's' }], { styles });
    const pos = child(g, 'walls').geometry.getAttribute('position');
    const a = new THREE.Vector3(), b = new THREE.Vector3(), c = new THREE.Vector3();
    for (let i = 0; i < pos.count; i += 3) {
      a.fromBufferAttribute(pos, i); b.fromBufferAttribute(pos, i + 1); c.fromBufferAttribute(pos, i + 2);
      const n = new THREE.Vector3().crossVectors(b.clone().sub(a), c.clone().sub(a)).normalize();
      if (Math.abs(n.y) > 0.1) continue;
      const mid = a.clone().add(b).add(c).divideScalar(3);
      expect(n.dot(new THREE.Vector3(mid.x - 5, 0, mid.z - 5))).toBeGreaterThan(0);
    }
  }
});

test('an arcade style adds arcade geometry, a plain one adds none', () => {
  const plain = buildBuildingsMesh([{ id: 'a', h: 14, ring: rect, roof: { shape: 'flat', eave: 14 }, style: 's' }], { styles });
  const arc = buildBuildingsMesh([{ id: 'a', h: 14, ring: rect, roof: { shape: 'flat', eave: 14 }, style: 'arc' }], { styles });
  expect(child(plain, 'arcades').geometry.getAttribute('position').count).toBe(0);
  expect(child(arc, 'arcades').geometry.getAttribute('position').count).toBeGreaterThan(0);
});

test('a 3 m building gets no windows', () => {
  const g = buildBuildingsMesh([{ id: 'a', h: 3, ring: sq, roof: { shape: 'flat', eave: 3 }, style: 's' }], { styles });
  const kind = child(g, 'walls').geometry.getAttribute('winKind');
  for (let i = 0; i < kind.count; i++) expect(kind.getX(i)).toBe(0);
});

test('a tall building gets windows on its walls', () => {
  const g = buildBuildingsMesh([{ id: 'a', h: 20, ring: rect, roof: { shape: 'flat', eave: 20 }, style: 's' }], { styles });
  const f = child(g, 'walls').geometry.getAttribute('facade');
  let withWindows = 0;
  for (let i = 0; i < f.count; i++) if (f.getZ(i) > 0) withWindows++;
  expect(withWindows).toBeGreaterThan(0);
});

test('old data with no roof and no styles still builds', () => {
  const g = buildBuildingsMesh([{ id: 'a', h: 15, ring: sq }, { id: 'b', h: 6, ring: sq.map(([x, z]) => [x + 20, z]) }]);
  expect(child(g, 'walls').geometry.getAttribute('position').count).toBeGreaterThan(0);
  expect(typeof g.userData.setNight).toBe('function');
});

test('skipIds removes those buildings', () => {
  const tall = { h: 30, name: null, style: 's' };
  const one = buildBuildingsMesh([{ id: 'a', ring: sq, ...tall }], { styles, skipIds: new Set() });
  const two = buildBuildingsMesh([{ id: 'a', ring: sq, ...tall }, { id: 'b', ring: sq.map(([x, z]) => [x + 20, z]), ...tall }], { styles, skipIds: new Set(['b']) });
  expect(count(two)).toBe(count(one));
});

test('every child casts and receives shadows', () => {
  const g = buildBuildingsMesh([{ id: 'a', h: 12, ring: sq, style: 's' }], { styles });
  for (const m of g.children) { expect(m.castShadow).toBe(true); expect(m.receiveShadow).toBe(true); }
});

test('scatter is deterministic and stays inside the rings', () => {
  const big = [[0, 0], [100, 0], [100, 100], [0, 100]];
  const a = scatterInRings([big], 1 / 250, 42);
  expect(a).toEqual(scatterInRings([big], 1 / 250, 42));
  expect(a.length).toBeGreaterThan(20);
  expect(a.every((p) => pointInRing(p, big))).toBe(true);
});

test('a style palette gives buildings different wall colours', () => {
  const pal = { ...STYLE, palette: ['#ff0000', '#00ff00', '#0000ff'] };
  const bs = Array.from({ length: 12 }, (_, i) => ({ id: `h${i}`, h: 6, ring: sq.map(([x, z]) => [x + i * 20, z]), roof: { shape: 'flat', eave: 6 }, style: 'p' }));
  const g = buildBuildingsMesh(bs, { styles: { p: pal } });
  const c = child(g, 'walls').geometry.getAttribute('color');
  const dominant = new Set();
  for (let i = 0; i < c.count; i++) { const rgb = [c.getX(i), c.getY(i), c.getZ(i)]; if (Math.max(...rgb) > 0.5) dominant.add(rgb.indexOf(Math.max(...rgb))); }
  expect(dominant.size).toBe(3);
});
