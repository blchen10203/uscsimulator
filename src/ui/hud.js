export function formatTime({ hours, minutes }) {
  const h = hours % 12 || 12;
  return `${h}:${String(minutes).padStart(2, '0')} ${hours < 12 ? 'AM' : 'PM'}`;
}

export function formatWeather({ condition, tempF }) {
  return condition.toUpperCase() + (tempF == null ? '' : ` · ${tempF}°F`);
}

export function createHud(root) {
  const el = document.createElement('div');
  el.className = 'hud';
  el.innerHTML = '<div class="hud-time"></div><div class="hud-weather"></div>';
  root.append(el);
  const [time, weather] = el.children;
  return {
    el,
    setTime(t) { time.textContent = formatTime(t); },
    setWeather(w) { weather.textContent = formatWeather(w); },
  };
}
