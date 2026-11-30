import * as THREE from 'three';
import { sunPosition } from './sun.js';
import { USC_WEATHER } from '../shared/config.js';

const SKY = {
  night: new THREE.Color('#0b1026'),
  dusk: new THREE.Color('#e7936b'),
  day: new THREE.Color('#9cc3e0'),
};
const SUN = { low: new THREE.Color('#ffb36b'), high: new THREE.Color('#fff4e0'), moon: new THREE.Color('#8fa6d8') };
const smooth = (a, b, x) => { const t = Math.min(1, Math.max(0, (x - a) / (b - a))); return t * t * (3 - 2 * t); };

// Sky colour, sun, ambient and night lights from the real sun position.
// `dim` (0..1) lets weather darken things (clouds/rain).
export function createLighting(scene, { lampMaterial, litWindows } = {}) {
  const hemi = new THREE.HemisphereLight('#dfeaf5', '#8a7a62', 1.6);
  const sun = new THREE.DirectionalLight('#fff4e0', 2.2);
  scene.add(hemi, sun, sun.target);
  scene.background = new THREE.Color();
  const tmp = new THREE.Color();

  const state = { elevation: 0, night: false, dim: 0, focus: new THREE.Vector3() };

  function update(date) {
    const { elevation, azimuth } = sunPosition(date, USC_WEATHER.lat, USC_WEATHER.lon);
    state.elevation = elevation;
    const day = smooth(-0.1, 0.25, elevation); // 0 night → 1 full day
    const golden = smooth(-0.12, 0.02, elevation) * (1 - smooth(0.05, 0.3, elevation));

    const sky = scene.background;
    sky.copy(SKY.night).lerp(SKY.day, day);
    sky.lerp(tmp.copy(SKY.dusk), golden * 0.7);
    sky.lerp(tmp.set('#7d8590'), state.dim * 0.6 * day);
    if (scene.fog) scene.fog.color.copy(sky);

    const up = elevation > -0.05;
    const el = up ? Math.max(elevation, 0.05) : 0.9;
    const az = up ? azimuth : azimuth + Math.PI; // moon roughly opposite
    const dir = new THREE.Vector3(Math.sin(az) * Math.cos(el), Math.sin(el), -Math.cos(az) * Math.cos(el));
    sun.position.copy(state.focus).addScaledVector(dir, 400);
    sun.target.position.copy(state.focus);
    sun.color.copy(up ? SUN.low : SUN.moon).lerp(SUN.high, up ? smooth(0.05, 0.6, elevation) : 0);
    sun.intensity = (up ? 0.4 + 2.0 * day : 0.35) * (1 - state.dim * 0.7);
    hemi.intensity = (0.35 + 1.25 * day) * (1 - state.dim * 0.3);
    hemi.color.copy(sky).lerp(tmp.set('#ffffff'), 0.4);

    state.night = elevation < -0.05;
    if (litWindows) litWindows.visible = state.night;
    if (lampMaterial) lampMaterial.emissive.set(state.night ? '#ffd58a' : '#000000');
  }

  return { update, state };
}
