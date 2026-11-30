import { OUTFITS } from '../player/character.js';
import { storage as defaultStorage } from '../shared/storage.js';

const KEY = 'usc-sim.look.v1';
export const DEFAULT_LOOK = { skin: '#c68a5e', hair: '#2b1d14', top: '#990000', bottom: '#2f3440', outfit: 'hoodie' };
const HEX = /^#[0-9a-f]{6}$/i;

const SWATCHES = {
  skin: ['#f3d2b3', '#e0ac85', '#c68a5e', '#9c6640', '#6e4429', '#4a2c1a'],
  hair: ['#1b1310', '#2b1d14', '#5a3a22', '#a86d3a', '#d9b46a', '#8a8a8a'],
  top: ['#990000', '#ffcc00', '#f4f1ea', '#1d2a44', '#2f5d3a', '#6b4ea0', '#e8833a', '#222222'],
  bottom: ['#2f3440', '#3b5b86', '#1f1f22', '#b9ab8c', '#6d5b4b', '#990000'],
};
const LABELS = { skin: 'Skin', hair: 'Hair', top: 'Top', bottom: 'Bottom', outfit: 'Outfit' };

// Each field is checked on its own: a bad field falls back to its default, good ones are kept.
export function loadLook(storage = defaultStorage()) {
  let raw;
  try { raw = JSON.parse(storage?.getItem(KEY) ?? 'null'); } catch { raw = null; }
  return sanitizeLook(raw);
}

// Also used for looks that arrive from other players.
export function sanitizeLook(raw) {
  if (!raw || typeof raw !== 'object') return { ...DEFAULT_LOOK };
  const look = { ...DEFAULT_LOOK };
  for (const k of ['skin', 'hair', 'top', 'bottom']) if (typeof raw[k] === 'string' && HEX.test(raw[k])) look[k] = raw[k];
  if (OUTFITS.includes(raw.outfit)) look.outfit = raw.outfit;
  return look;
}

export function saveLook(look, storage = defaultStorage()) {
  try { storage?.setItem(KEY, JSON.stringify(look)); } catch { /* private mode / storage full: keep playing */ }
}

// Panel of swatches; every change applies live via onChange and is saved.
export function createCustomisePanel(root, look, { onChange, onDone }) {
  const el = document.createElement('div');
  el.className = 'panel customise';
  el.hidden = true;
  const rows = Object.entries(SWATCHES).map(([k, colors]) => `
    <div class="row"><span class="label">${LABELS[k]}</span><div class="swatches" data-k="${k}">
      ${colors.map((c) => `<button type="button" class="swatch" data-v="${c}" style="background:${c}" aria-label="${LABELS[k]} ${c}"></button>`).join('')}
    </div></div>`).join('');
  el.innerHTML = `<h2>Your character</h2>${rows}
    <div class="row"><span class="label">Outfit</span><div class="chips" data-k="outfit">
      ${OUTFITS.map((o) => `<button type="button" class="chip" data-v="${o}">${o}</button>`).join('')}
    </div></div>
    <button type="button" class="btn primary done">Done</button>`;
  root.append(el);

  const mark = () => el.querySelectorAll('[data-k]').forEach((g) =>
    g.querySelectorAll('[data-v]').forEach((b) => b.classList.toggle('on', b.dataset.v === look[g.dataset.k])));
  el.addEventListener('click', (e) => {
    const b = e.target.closest('[data-v]');
    if (b) {
      look[b.closest('[data-k]').dataset.k] = b.dataset.v;
      saveLook(look);
      onChange(look);
      mark();
    } else if (e.target.closest('.done')) onDone();
  });
  mark();
  return { show() { el.hidden = false; }, hide() { el.hidden = true; } };
}
