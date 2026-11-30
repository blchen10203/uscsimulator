import { USC_WEATHER } from '../shared/config.js';

const URL = `https://api.open-meteo.com/v1/forecast?latitude=${USC_WEATHER.lat}&longitude=${USC_WEATHER.lon}&current=weather_code,temperature_2m,cloud_cover&temperature_unit=fahrenheit`;
const FALLBACK = { condition: 'clear', tempF: null };

// WMO weather codes → the four looks the game has. Snow (rare in LA) shows as cloudy.
export function codeToCondition(code) {
  if (code <= 1) return 'clear';
  if (code === 45 || code === 48) return 'fog';
  if ((code >= 51 && code <= 67) || (code >= 80 && code <= 82) || code >= 95) return 'rain';
  return 'cloudy';
}

// Never rejects: anything going wrong gives clear weather with no temperature.
export async function fetchWeather({ fetchImpl = (...a) => fetch(...a), timeoutMs = 5000 } = {}) {
  let timer;
  const timeout = new Promise((resolve) => { timer = setTimeout(() => resolve(FALLBACK), timeoutMs); });
  const request = (async () => {
    try {
      const res = await fetchImpl(URL);
      if (!res.ok) return FALLBACK;
      const { current } = await res.json();
      if (!current || typeof current.weather_code !== 'number') return FALLBACK;
      const t = current.temperature_2m;
      return { condition: codeToCondition(current.weather_code), tempF: Number.isFinite(t) ? Math.round(t) : null };
    } catch {
      return FALLBACK;
    }
  })();
  try {
    return await Promise.race([request, timeout]);
  } finally {
    clearTimeout(timer);
  }
}
