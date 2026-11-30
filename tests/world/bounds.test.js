import { test, expect } from 'vitest';
import { boundsRing, createBoundsCollider } from '../../src/world/bounds.js';
import { pointInRing } from '../../src/shared/geometry.js';

test('bounds ring is the bbox inset by 5 m and contains the origin', () => {
  const r = boundsRing();
  expect(r).toHaveLength(4);
  expect(pointInRing([0, 0], r)).toBe(true);
});

test('point inside bounds unchanged', () => expect(createBoundsCollider(boundsRing()).resolve([10, 10], 0.35)).toEqual([10, 10]));

test('point outside bounds is pulled back inside', () => {
  const r = boundsRing();
  for (const q of [[99999, 0], [0, -99999], [-99999, 99999]]) {
    const p = createBoundsCollider(r).resolve(q, 0.35);
    expect(pointInRing(p, r)).toBe(true);
  }
});

test('point just inside but within radius of the edge is nudged in', () => {
  const r = boundsRing();
  const east = Math.max(...r.map((p) => p[0]));
  const [x] = createBoundsCollider(r).resolve([east - 0.1, 0], 0.35);
  expect(x).toBeCloseTo(east - 0.35);
});
