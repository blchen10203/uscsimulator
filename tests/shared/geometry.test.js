import { test, expect } from 'vitest';
import { ringArea, ringCentroid, simplifyRing, pointInRing, principalAngle, closestPointOnRing } from '../../src/shared/geometry.js';

const sq = [[0, 0], [10, 0], [10, 10], [0, 10]];

test('area', () => expect(ringArea(sq)).toBe(100));
test('area is absolute for clockwise rings', () => expect(ringArea([...sq].reverse())).toBe(100));
test('centroid', () => expect(ringCentroid(sq)).toEqual([5, 5]));
test('pip inside/outside', () => {
  expect(pointInRing([5, 5], sq)).toBe(true);
  expect(pointInRing([15, 5], sq)).toBe(false);
});
test('simplify drops collinear point', () =>
  expect(simplifyRing([[0, 0], [5, 0.01], [10, 0], [10, 10], [0, 10]], 0.1)).toHaveLength(4));
test('simplify never below 3 points', () =>
  expect(simplifyRing([[0, 0], [0.01, 0], [0, 0.01]], 5).length).toBeGreaterThanOrEqual(3));
test('principal angle of wide rect is 0', () =>
  expect(principalAngle([[0, 0], [20, 0], [20, 5], [0, 5]])).toBeCloseTo(0));
test('principal angle of tall rect is pi/2', () =>
  expect(principalAngle([[0, 0], [5, 0], [5, 20], [0, 20]])).toBeCloseTo(Math.PI / 2));
test('closest point', () => expect(closestPointOnRing([5, -3], sq)).toEqual({ point: [5, 0], dist: 3 }));
