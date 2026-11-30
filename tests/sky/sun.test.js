import { test, expect } from 'vitest';
import { sunPosition, laTime, devClock } from '../../src/sky/sun.js';

const deg = (r) => (r * 180) / Math.PI;
const LAT = 34.0206, LON = -118.2854;

test('summer solstice near solar noon is ~79°', () =>
  expect(deg(sunPosition(new Date('2026-06-21T19:53:00Z'), LAT, LON).elevation)).toBeCloseTo(79.4, 0));

test('local midnight is well below horizon', () =>
  expect(deg(sunPosition(new Date('2026-06-21T07:00:00Z'), LAT, LON).elevation)).toBeLessThan(-20));

test('morning sun is in the east', () => {
  const az = deg(sunPosition(new Date('2026-03-20T15:00:00Z'), LAT, LON).azimuth);
  expect(az).toBeGreaterThan(80);
  expect(az).toBeLessThan(120);
});

test('afternoon sun is in the west', () => {
  const az = deg(sunPosition(new Date('2026-03-20T23:00:00Z'), LAT, LON).azimuth);
  expect(az).toBeGreaterThan(240);
  expect(az).toBeLessThan(280);
});

test('laTime converts UTC to LA', () => expect(laTime(new Date('2026-11-29T20:15:00Z'))).toEqual({ hours: 12, minutes: 15 }));

test('devClock shifts now to the requested LA time', () => {
  const now = () => new Date('2026-11-29T20:15:00Z');
  expect(laTime(devClock('22:30', now)())).toEqual({ hours: 22, minutes: 30 });
  expect(devClock(null, now)().getTime()).toBe(now().getTime());
  expect(devClock('garbage', now)().getTime()).toBe(now().getTime());
});
