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
import { createTitle } from './ui/title.js';
import { loadLook, createCustomisePanel } from './ui/customise.js';
import { createMinimap } from './ui/minimap.js';
import { areaAt, createAreaTitle } from './ui/areaTitle.js';
import { createSettings } from './ui/settings.js';
import { createFooter } from './ui/footer.js';
import { showLoadError } from './ui/loading.js';
import { pointInRing } from './shared/geometry.js';
import { createOfflineNet, playerId } from './net/net.js';
import { makeState, createSendTicker } from './net/state.js';
import { createRemotePlayers } from './net/remotePlayers.js';

const params = new URLSearchParams(location.search);
const dev = (k) => (import.meta.env.DEV ? params.get(k) : null);

const canvas = document.getElementById('game');
const ui = document.getElementById('ui');
const coarse = matchMedia('(pointer: coarse)').matches;
let renderer;
try {
  renderer = new THREE.WebGLRenderer({ canvas, antialias: !coarse });
} catch (e) {
  showLoadError("Your browser can't show 3D here (WebGL is off or unsupported).");
  throw e;
}
renderer.shadowMap.enabled = true;
renderer.shadowMap.type = THREE.PCFSoftShadowMap;
const scene = new THREE.Scene();
const camera = new THREE.PerspectiveCamera(60, 1, 0.5, 2500);
createFooter(ui);

function resize() {
  renderer.setSize(innerWidth, innerHeight); // CSS size too: 100vh is wrong on phones with a toolbar
  camera.aspect = innerWidth / innerHeight;
  camera.updateProjectionMatrix();
}
addEventListener('resize', resize);
resize();

// World
let world;
try {
  world = await loadWorld();
} catch (e) {
  showLoadError("Couldn't load the campus. Tap to retry.");
  throw e;
}
const blocked = (p) => world.buildings.some((b) => pointInRing(p, b.ring));
const shadows = (obj, cast, receive) => obj.traverse((o) => { if (o.isMesh) { o.castShadow = cast; o.receiveShadow = receive; } });
const groundGroup = buildGround(world.ground);
shadows(groundGroup, false, true);
scene.add(groundGroup);
const landmarks = placeLandmarks(world.buildings);
shadows(landmarks.group, true, true);
scene.add(landmarks.group);
const buildingsGroup = buildBuildingsMesh(world.buildings, { styles: world.styles, skipIds: landmarks.replacedIds });
scene.add(buildingsGroup);
const treesGroup = buildTrees(world.trees, world.ground, blocked);
shadows(treesGroup, true, false);
scene.add(treesGroup);

// Sky
const now = devClock(dev('time'));
const lighting = createLighting(scene, { lampMaterial: treesGroup.userData.lampMaterial, setNight: buildingsGroup.userData.setNight });
lighting.update(now());
const effects = createWeatherEffects(scene, camera, { drops: 3000 });
const hud = createHud(ui);
async function refreshWeather() {
  const forced = dev('weather');
  const w = forced ? { condition: forced, tempF: null } : await fetchWeather();
  effects.set(w.condition);
  lighting.state.dim = DIM[effects.condition];
  hud.setWeather(w);
}
refreshWeather(); // not awaited: the game starts with clear weather and catches up
setInterval(refreshWeather, 15 * 60 * 1000);

// Player
const look = loadLook();
const character = createCharacter(look);
shadows(character.object3d, true, false);
scene.add(character.object3d);
const buildingCollider = createCollider([...world.buildings.map((b) => b.ring), ...landmarks.extraRings]);
const player = createPlayer({ colliders: [buildingCollider, createBoundsCollider(boundsRing())], character, spawn: [0, 6] });
character.update(player, 0);
const keyboard = createKeyboardControls();
const follow = createFollowCamera(camera, canvas);
if (coarse) createTouchControls(canvas, keyboard.intent, follow);

// Multiplayer seam: offline in v1, so nothing is sent and no one else appears.
const net = createOfflineNet();
const myId = playerId();
const ticker = createSendTicker(10);
const remotes = createRemotePlayers(scene, createCharacter);
net.onPlayers((states) => remotes.apply(states, performance.now()));
net.connect();

// UI
const minimap = createMinimap(ui, world.buildings, world.ground);
const areaTitle = createAreaTitle(ui);
const settings = createSettings(ui, coarse);
const applyQuality = ({ quality }) => {
  renderer.setPixelRatio(Math.min(devicePixelRatio, quality === 'low' ? 1 : coarse ? 1.5 : 2));
  effects.setDrops(quality === 'low' ? 1000 : 3000);
  lighting.setShadows(quality === 'high');
  resize();
};
applyQuality(settings);
settings.onChange(applyQuality);

let state;
const setState = (s) => { state = s; document.body.dataset.state = s; };
const title = createTitle(ui, {
  onPlay: () => { setState('play'); follow.yaw = 0; follow.snap(player.pos); },
  onCustomise: () => { setState('customise'); panel.show(); },
});
const panel = createCustomisePanel(ui, look, {
  onChange: (l) => character.setLook(l),
  onDone: () => { panel.hide(); setState('title'); },
});
setState('title');
document.getElementById('loading')?.remove();

// Loop
let lightTimer = Infinity, mapTimer = 0, t = 0;
function frame(dt) {
  t += dt;
  if (state === 'play') {
    player.step(dt, keyboard.intent, follow.yaw);
    follow.update(player.pos, dt);
    if (ticker.shouldSend(dt)) net.sendState(makeState(myId, player, look));
    remotes.update(performance.now());
    if ((mapTimer += dt) > 0.1) {
      mapTimer = 0;
      const area = areaAt(player.pos, world.areas);
      minimap.update(player.pos, player.heading);
      minimap.setArea(area);
      areaTitle.update(area);
    }
  } else if (state === 'title') {
    const a = t * 0.05;
    camera.position.set(Math.sin(a) * 70, 45, 10 + Math.cos(a) * 70);
    camera.lookAt(0, 10, -15);
  } else {
    const [x, z] = player.pos;
    camera.position.set(x, 1.2, z - 4.4); // in front of the character (who faces north), framed high above the panel
    camera.lookAt(x, -0.6, z);
    character.setAnim('idle', t);
  }
  effects.update(dt);
  lighting.state.focus.set(player.pos[0], 0, player.pos[1]);
  if ((lightTimer += dt) > 1) {
    lightTimer = 0;
    const d = now();
    lighting.update(d);
    hud.setTime(laTime(d));
  }
}

const clock = new THREE.Clock();
let frozen = false; // dev-only: __look() pauses the loop so a camera shot can be inspected
if (import.meta.env.DEV) {
  Object.assign(window, {
    __player: player, __follow: follow, __setState: setState, __renderer: renderer, __scene: scene,
    __look: (p, tg) => { frozen = true; camera.position.set(...p); camera.lookAt(...tg); renderer.render(scene, camera); },
    __step: (n = 1) => { for (let i = 0; i < n; i++) frame(1 / 30); renderer.render(scene, camera); },
    __resume: () => { frozen = false; },
  });
}
// Dev-only frame-rate and draw-call counter.
const stats = import.meta.env.DEV ? Object.assign(document.createElement('div'), { className: 'dev-stats' }) : null;
if (stats) ui.append(stats);
let frames = 0, statT = 0;
renderer.setAnimationLoop(() => {
  if (frozen) return;
  const dt = Math.min(clock.getDelta(), 0.25);
  frame(dt);
  renderer.render(scene, camera);
  if (stats && (frames++, (statT += dt) > 1)) {
    stats.textContent = `${Math.round(frames / statT)} fps · ${renderer.info.render.calls} calls`;
    frames = 0; statT = 0;
  }
});
