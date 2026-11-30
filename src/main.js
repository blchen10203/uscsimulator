import * as THREE from 'three';
import { createCharacter } from './player/character.js';
import { createCollider } from './player/collision.js';
import { createPlayer } from './player/player.js';
import { createKeyboardControls } from './player/controls.js';
import { createFollowCamera } from './player/camera.js';
import { createTouchControls } from './player/touch.js';
import './ui/ui.css';
import { loadWorld } from './world/load.js';
import { buildGround } from './world/ground.js';
import { buildBuildingsMesh } from './world/buildings.js';
import { buildTrees } from './world/trees.js';
import { placeLandmarks } from './world/landmarks/index.js';
import { boundsRing, createBoundsCollider } from './world/bounds.js';
import { createLighting } from './sky/lighting.js';
import { devClock, laTime } from './sky/sun.js';
import { fetchWeather } from './sky/weather.js';
import { createWeatherEffects, DIM } from './sky/effects.js';
import { createHud } from './ui/hud.js';
import { pointInRing } from './shared/geometry.js';

const params = new URLSearchParams(location.search);
const dev = (k) => (import.meta.env.DEV ? params.get(k) : null);

const canvas = document.getElementById('game');
const coarse = matchMedia('(pointer: coarse)').matches;
const renderer = new THREE.WebGLRenderer({ canvas, antialias: !coarse });
renderer.setPixelRatio(Math.min(devicePixelRatio, coarse ? 1.5 : 2));
const scene = new THREE.Scene();
const camera = new THREE.PerspectiveCamera(60, 1, 0.5, 2500);

const frameFns = [];
const onFrame = (fn) => frameFns.push(fn);

function resize() {
  renderer.setSize(innerWidth, innerHeight, false);
  camera.aspect = innerWidth / innerHeight;
  camera.updateProjectionMatrix();
}
addEventListener('resize', resize);
resize();

const world = await loadWorld();
const blocked = (p) => world.buildings.some((b) => pointInRing(p, b.ring));
scene.add(buildGround(world.ground));
const landmarks = placeLandmarks(world.buildings);
scene.add(landmarks.group);
const buildingsGroup = buildBuildingsMesh(world.buildings, { skipIds: landmarks.replacedIds });
scene.add(buildingsGroup);
const treesGroup = buildTrees(world.trees, world.ground, blocked);
scene.add(treesGroup);

const now = devClock(dev('time'));
const lighting = createLighting(scene, { lampMaterial: treesGroup.userData.lampMaterial, litWindows: buildingsGroup.userData.litWindows });
lighting.update(now());

const DEFAULT_LOOK = { skin: '#c68a5e', hair: '#2b1d14', top: '#990000', bottom: '#2f3440', outfit: 'hoodie' };
const character = createCharacter(DEFAULT_LOOK);
scene.add(character.object3d);
const buildingCollider = createCollider([...world.buildings.map((b) => b.ring), ...landmarks.extraRings]);
const player = createPlayer({ colliders: [buildingCollider, createBoundsCollider(boundsRing())], character, spawn: [0, 6] });
const keyboard = createKeyboardControls();
const follow = createFollowCamera(camera, canvas);
follow.snap(player.pos);
if (coarse) createTouchControls(canvas, keyboard.intent, follow);

const ui = document.getElementById('ui');
const hud = createHud(ui);
const effects = createWeatherEffects(scene, camera, { drops: coarse ? 1000 : 3000 });
async function refreshWeather() {
  const forced = dev('weather');
  const w = forced ? { condition: forced, tempF: null } : await fetchWeather();
  effects.set(w.condition);
  lighting.state.dim = DIM[effects.condition];
  hud.setWeather(w);
}
refreshWeather(); // not awaited: the game starts with clear weather and catches up
setInterval(refreshWeather, 15 * 60 * 1000);

let lightTimer = Infinity;
onFrame((dt) => {
  player.step(dt, keyboard.intent, follow.yaw);
  follow.update(player.pos, dt);
  effects.update(dt);
  lighting.state.focus.set(player.pos[0], 0, player.pos[1]);
  if ((lightTimer += dt) > 1) {
    lightTimer = 0;
    const t = now();
    lighting.update(t);
    hud.setTime(laTime(t));
  }
});

const clock = new THREE.Clock();
let frozen = false; // dev-only: __look() pauses the loop so a camera shot can be inspected
if (import.meta.env.DEV) {
  Object.assign(window, {
    __player: player, __renderer: renderer, __lighting: lighting, __follow: follow,
    __look: (p, t) => { frozen = true; camera.position.set(...p); camera.lookAt(...t); renderer.render(scene, camera); },
    __resume: () => { frozen = false; },
  });
}
renderer.setAnimationLoop(() => {
  if (frozen) return;
  const dt = clock.getDelta();
  for (const fn of frameFns) fn(dt);
  renderer.render(scene, camera);
});
