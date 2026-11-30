import { test, expect } from 'vitest';
import { codeToCondition, fetchWeather } from '../../src/sky/weather.js';
import { formatTime, formatWeather } from '../../src/ui/hud.js';

test.each([[0, 'clear'], [1, 'clear'], [2, 'cloudy'], [3, 'cloudy'], [45, 'fog'], [48, 'fog'], [61, 'rain'], [81, 'rain'], [95, 'rain'], [71, 'cloudy']])(
  'code %i → %s', (c, want) => expect(codeToCondition(c)).toBe(want));

test('network error → clear', async () =>
  expect(await fetchWeather({ fetchImpl: () => Promise.reject(new Error('x')) })).toEqual({ condition: 'clear', tempF: null }));

test('hang → clear after timeout', async () =>
  expect(await fetchWeather({ fetchImpl: () => new Promise(() => {}), timeoutMs: 20 })).toEqual({ condition: 'clear', tempF: null }));

test('HTTP error → clear', async () =>
  expect(await fetchWeather({ fetchImpl: async () => ({ ok: false, json: async () => ({}) }) })).toEqual({ condition: 'clear', tempF: null }));

test('parses current block', async () => {
  const res = { ok: true, json: async () => ({ current: { weather_code: 61, temperature_2m: 61.6 } }) };
  expect(await fetchWeather({ fetchImpl: async () => res })).toEqual({ condition: 'rain', tempF: 62 });
});

test('requests the USC forecast URL', async () => {
  let url;
  await fetchWeather({ fetchImpl: async (u) => { url = u; return { ok: true, json: async () => ({ current: { weather_code: 0, temperature_2m: 70 } }) }; } });
  expect(url).toBe('https://api.open-meteo.com/v1/forecast?latitude=34.0224&longitude=-118.2851&current=weather_code,temperature_2m,cloud_cover&temperature_unit=fahrenheit');
});

test('HUD formatting', () => {
  expect(formatTime({ hours: 18, minutes: 38 })).toBe('6:38 PM');
  expect(formatTime({ hours: 0, minutes: 5 })).toBe('12:05 AM');
  expect(formatWeather({ condition: 'rain', tempF: 62 })).toBe('RAIN · 62°F');
  expect(formatWeather({ condition: 'clear', tempF: null })).toBe('CLEAR');
});
