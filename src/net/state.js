import { sanitizeLook } from '../ui/customise.js';

const ANIMS = ['idle', 'walk', 'run', 'ride'];
const r = (v, k) => Math.round(v * k) / k || 0;

// The small object each player sends ~10× a second.
export function makeState(id, player, look) {
  return { id, x: r(player.pos[0], 100), z: r(player.pos[1], 100), heading: r(player.heading, 1000), anim: player.anim, look };
}

export const encodeState = (s) => JSON.stringify(s);

// Untrusted input from the network: anything malformed is dropped.
export function decodeState(str) {
  let s;
  try { s = JSON.parse(str); } catch { return null; }
  if (!s || typeof s !== 'object' || typeof s.id !== 'string' || !s.id || s.id.length > 64) return null;
  if (![s.x, s.z, s.heading].every(Number.isFinite) || !ANIMS.includes(s.anim)) return null;
  return { id: s.id, x: s.x, z: s.z, heading: s.heading, anim: s.anim, look: sanitizeLook(s.look) };
}

export function createSendTicker(hz = 10) {
  const every = 1 / hz;
  let acc = 0;
  return {
    shouldSend(dt) {
      acc += dt;
      if (acc + 1e-9 < every) return false;
      acc -= every;
      return true;
    },
  };
}
