import { test, expect } from 'vitest';
import { createCollider } from '../../src/player/collision.js';
import { pointInRing } from '../../src/shared/geometry.js';

const a = [[0, 0], [10, 0], [10, 10], [0, 10]];
const b = [[10, 0], [20, 0], [20, 10], [10, 10]];

test('outside stays put', () => expect(createCollider([a]).resolve([-5, 5], 0.35)).toEqual([-5, 5]));

test('overlap pushed to radius distance', () => {
  const [x, z] = createCollider([a]).resolve([-0.1, 5], 0.35);
  expect(x).toBeCloseTo(-0.35);
  expect(z).toBeCloseTo(5);
});

test('inside a footprint is pushed out', () => {
  const p = createCollider([a]).resolve([5, 1], 0.35);
  expect(pointInRing(p, a)).toBe(false);
  expect(p[1]).toBeCloseTo(-0.35);
});

test('seam between touching buildings ends outside both', () => {
  const p = createCollider([a, b]).resolve([10, 0.2], 0.35);
  expect(pointInRing(p, a) || pointInRing(p, b)).toBe(false);
});

test('just inside a footprint next to a shared wall still escapes both', () => {
  const p = createCollider([a, b]).resolve([9.9, 5], 0.35);
  expect(pointInRing(p, a) || pointInRing(p, b)).toBe(false);
});

test('deep inside a block of touching buildings escapes to the outside', () => {
  const c = [[0, 10], [10, 10], [10, 20], [0, 20]];
  const p = createCollider([a, b, c]).resolve([9.5, 9.5], 0.35);
  expect(pointInRing(p, a) || pointInRing(p, b) || pointInRing(p, c)).toBe(false);
});

test('rings far from the point are ignored by the grid', () => {
  const far = [[1000, 1000], [1010, 1000], [1010, 1010], [1000, 1010]];
  expect(createCollider([far]).resolve([1005, 1005], 0.35)).not.toEqual([1005, 1005]);
  expect(createCollider([far]).resolve([5, 5], 0.35)).toEqual([5, 5]);
});
