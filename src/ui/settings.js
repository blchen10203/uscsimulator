import { storage } from '../shared/storage.js';

const KEY = 'usc-sim.settings.v1';

export function loadSettings(store = storage(), coarse = false) {
  let raw;
  try { raw = JSON.parse(store?.getItem(KEY) ?? 'null'); } catch { raw = null; }
  const quality = raw?.quality === 'low' || raw?.quality === 'high' ? raw.quality : coarse ? 'low' : 'high';
  return { quality };
}

// Gear button + panel with a graphics quality toggle.
export function createSettings(root, coarse) {
  const settings = loadSettings(storage(), coarse);
  const listeners = [];
  const gear = document.createElement('button');
  gear.type = 'button';
  gear.className = 'gear';
  gear.setAttribute('aria-label', 'Settings');
  gear.textContent = '⚙';
  const panel = document.createElement('div');
  panel.className = 'panel settings';
  panel.hidden = true;
  panel.innerHTML = `<h2>Settings</h2>
    <div class="row"><span class="label">Graphics</span><div class="chips">
      <button type="button" class="chip" data-q="low">low</button><button type="button" class="chip" data-q="high">high</button>
    </div></div>
    <p class="about">Map data © OpenStreetMap contributors. Building heights: USGS 3DEP LiDAR, LA County. Weather: Open-Meteo.</p>
    <button type="button" class="btn close">Close</button>`;
  root.append(gear, panel);
  const mark = () => panel.querySelectorAll('[data-q]').forEach((b) => b.classList.toggle('on', b.dataset.q === settings.quality));
  gear.addEventListener('click', () => { panel.hidden = !panel.hidden; });
  panel.addEventListener('click', (e) => {
    const q = e.target.closest('[data-q]')?.dataset.q;
    if (q) {
      settings.quality = q;
      try { storage()?.setItem(KEY, JSON.stringify(settings)); } catch { /* ignore */ }
      mark();
      listeners.forEach((cb) => cb(settings));
    } else if (e.target.closest('.close')) panel.hidden = true;
  });
  mark();
  return {
    get quality() { return settings.quality; },
    onChange(cb) { listeners.push(cb); },
    gear,
  };
}
