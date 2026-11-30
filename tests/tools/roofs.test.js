import { test, expect } from 'vitest';
import { fitRoof } from '../../tools/lib/roofs.js';

// 20 × 10 m footprint centred on the origin, long side along x.
const ring = [[-10, -5], [10, -5], [10, 5], [-10, 5]];
const GROUND = 50, T30 = Math.tan(Math.PI / 6);

// Points every 0.33 m over the footprint (class 1) plus a ground ring 5–10 m outside (class 2).
function cloud(roofY, { step = 0.33, extra = [] } = {}) {
  const out = [];
  for (let x = -14; x <= 14; x += 0.5) for (let z = -9; z <= 9; z += 0.5) {
    if (Math.abs(x) > 15 || Math.abs(z) > 10) continue;
    if (Math.abs(x) < 13 && Math.abs(z) < 8) continue;
    out.push(x, z, GROUND, 2);
  }
  let i = 0;
  for (let x = -9.9; x < 10; x += step) for (let z = -4.9; z < 5; z += step) {
    out.push(x, z, GROUND + roofY(x, z, i++), 1);
  }
  out.push(...extra);
  return Float32Array.from(out);
}

const gable = (x, z) => 8 + T30 * (5 - Math.abs(z));
const hip = (x, z) => 8 + T30 * Math.min(5 - Math.abs(z), 10 - Math.abs(x));

test('flat slab at 12 m', () => {
  const r = fitRoof(ring, cloud(() => 12));
  expect(r.shape).toBe('flat');
  expect(r.top).toBeCloseTo(12, 0);
  expect(r.eave).toBeCloseTo(12, 0);
});

test('gable with ridge along x, 8 m eaves, 30° pitch', () => {
  const r = fitRoof(ring, cloud(gable));
  expect(r.shape).toBe('gable');
  expect(Math.min(r.ridgeDeg, 180 - r.ridgeDeg)).toBeLessThan(5);
  expect(r.pitchDeg).toBeGreaterThan(27);
  expect(r.pitchDeg).toBeLessThan(33);
  expect(r.top).toBeCloseTo(8 + 5 * T30, 0);
});

test('same roof with hipped ends is a hip', () => {
  const r = fitRoof(ring, cloud(hip));
  expect(r.shape).toBe('hip');
  expect(r.pitchDeg).toBeGreaterThan(27);
  expect(r.pitchDeg).toBeLessThan(33);
});

test('ridge along z is found too', () => {
  const sq = [[-5, -10], [5, -10], [5, 10], [-5, 10]];
  const pts = cloud(gable);
  for (let i = 0; i < pts.length; i += 4) [pts[i], pts[i + 1]] = [pts[i + 1], pts[i]];
  const r = fitRoof(sq, pts);
  expect(r.shape).toBe('gable');
  expect(Math.abs(r.ridgeDeg - 90)).toBeLessThan(5);
});

test('5% tree points 15 m up do not raise the top', () => {
  const r = fitRoof(ring, cloud((x, z, i) => (i % 20 === 0 ? 25 : gable(x, z))));
  expect(r.top).toBeLessThan(8 + 5 * T30 + 0.5);
});

test('too few points gives null', () => {
  const r = fitRoof(ring, cloud(() => 12, { step: 4 }));
  expect(r).toBeNull();
});

test('no ground points gives null', () => {
  const pts = cloud(() => 12).filter((_, i, a) => a[i - (i % 4) + 3] !== 2);
  expect(fitRoof(ring, Float32Array.from(pts))).toBeNull();
});

test('a 10 m block with a 4×4 m tower at 25 m becomes a complex roof with one tall part', () => {
  const r = fitRoof(ring, cloud((x, z) => (x > 4 && x < 8 && z > -3 && z < 1 ? 25 : 10)));
  expect(r.shape).toBe('complex');
  expect(r.eave).toBeCloseTo(10, 0);
  expect(r.top).toBeCloseTo(25, 0);
  expect(r.parts).toHaveLength(1);
  expect(r.parts[0].h).toBeCloseTo(25, 0);
  const xs = r.parts[0].ring.map((p) => p[0]), zs = r.parts[0].ring.map((p) => p[1]);
  const area = (Math.max(...xs) - Math.min(...xs)) * (Math.max(...zs) - Math.min(...zs));
  expect(area).toBeGreaterThan(8);
  expect(area).toBeLessThan(30);
  expect(Math.min(...xs)).toBeGreaterThan(2);
});

test('a flat roof with one small vent stays without parts', () => {
  const r = fitRoof(ring, cloud((x, z) => (Math.abs(x) < 0.6 && Math.abs(z) < 0.6 ? 14 : 10)));
  expect(r.parts ?? []).toHaveLength(0);
  expect(r.top).toBeLessThan(11);
});

// Review fixes
import { traceCells } from '../../tools/lib/roofs.js';

test('traceCells: cells touching only at a corner give two square loops, no diagonal wall', () => {
  const loops = traceCells(new Set(['0,0', '1,1']));
  expect(loops).toHaveLength(2);
  for (const l of loops) {
    expect(l).toHaveLength(4);
    l.forEach((p, i) => { const q = l[(i + 1) % l.length]; expect(p[0] === q[0] || p[1] === q[1]).toBe(true); });
  }
});

test('tier parts stay inside a footprint whose size is not a multiple of the grid', () => {
  const fp = [[-10.5, -5.5], [10.5, -5.5], [10.5, 5.5], [-10.5, 5.5]];
  const pts = [];
  for (let x = -16; x <= 16; x += 0.5) for (let z = -11; z <= 11; z += 0.5) if (Math.abs(x) > 14 || Math.abs(z) > 9) pts.push(x, z, 50, 2);
  for (let x = -10.4; x < 10.5; x += 0.3) for (let z = -5.4; z < 5.5; z += 0.3) pts.push(x, z, 50 + (x > 5 && z > 0.5 ? 25 : 10), 1);
  const r = fitRoof(fp, Float32Array.from(pts));
  expect(r.parts.length).toBeGreaterThan(0);
  for (const p of r.parts) for (const [x, z] of p.ring) {
    expect(Math.abs(x)).toBeLessThanOrEqual(10.55);
    expect(Math.abs(z)).toBeLessThanOrEqual(5.55);
  }
});
