import { test, expect } from 'vitest';
import { toLocal, toLonLat } from '../../src/shared/project.js';

test('origin maps to 0,0', () => {
  const [x, z] = toLocal(-118.28543, 34.02058);
  expect(x).toBeCloseTo(0, 9);
  expect(z).toBeCloseTo(0, 9);
});

test('north is negative z, east is positive x', () => {
  const [x, z] = toLocal(-118.28443, 34.02158);
  expect(x).toBeGreaterThan(90); expect(x).toBeLessThan(95);
  expect(z).toBeLessThan(-110); expect(z).toBeGreaterThan(-112);
});

test('round trip within 1 cm', () => {
  const [lon, lat] = toLonLat(...toLocal(-118.28, 34.027));
  expect(lon).toBeCloseTo(-118.28, 7);
  expect(lat).toBeCloseTo(34.027, 7);
});
