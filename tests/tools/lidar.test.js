import { test, expect } from 'vitest';
import { mercToLocal, nodeIntersects } from '../../tools/lib/lidar.js';
import { ORIGIN } from '../../src/shared/config.js';

const R = 6378137;
const merc = (lon, lat) => [R * lon * Math.PI / 180, R * Math.log(Math.tan(Math.PI / 4 + lat * Math.PI / 360))];

test('mercToLocal maps the origin to 0,0 and 100 m east to x≈100', () => {
  const [x, z] = mercToLocal(...merc(ORIGIN.lon, ORIGIN.lat));
  expect(Math.abs(x)).toBeLessThan(0.01);
  expect(Math.abs(z)).toBeLessThan(0.01);
  const dLon = 100 / (R * Math.cos(ORIGIN.lat * Math.PI / 180)) * 180 / Math.PI;
  const [x2, z2] = mercToLocal(...merc(ORIGIN.lon + dLon, ORIGIN.lat));
  expect(x2).toBeCloseTo(100, 0);
  expect(Math.abs(z2)).toBeLessThan(0.5);
});

test('mercToLocal: north is -z', () => {
  const [, z] = mercToLocal(...merc(ORIGIN.lon, ORIGIN.lat + 0.001));
  expect(z).toBeLessThan(-100);
});

test('nodeIntersects: root always hits, far depth-1 node misses', () => {
  const bounds = [0, 0, 0, 100, 100, 100];
  const box = [10, 10, 20, 20];
  expect(nodeIntersects(bounds, '0-0-0-0', box)).toBe(true);
  expect(nodeIntersects(bounds, '1-0-0-0', box)).toBe(true);
  expect(nodeIntersects(bounds, '1-1-1-0', box)).toBe(false);
});
