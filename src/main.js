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
import { pointInRing } from './shared/geometry.js';

const canvas = document.getElementById('game');
const coarse = matchMedia('(pointer: coarse)').matches;
export const renderer = new THREE.WebGLRenderer({ canvas, antialias: !coarse });
renderer.setPixelRatio(Math.min(devicePixelRatio, coarse ? 1.5 : 2));
export const scene = new THREE.Scene();
scene.background = new THREE.Color('#9cc3e0');
export const camera = new THREE.PerspectiveCamera(60, 1, 0.5, 2500);
camera.position.set(-150, 220, 260);

const frameFns = [];
export const onFrame = (fn) => frameFns.push(fn);

scene.add(new THREE.HemisphereLight('#dfeaf5', '#8a7a62', 1.6));
const sun = new THREE.DirectionalLight('#fff4e0', 2.2);
sun.position.set(-300, 400, 200);
scene.add(sun);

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
scene.add(buildBuildingsMesh(world.buildings));
scene.add(buildTrees(world.trees, world.ground, blocked));

const DEFAULT_LOOK = { skin: '#c68a5e', hair: '#2b1d14', top: '#990000', bottom: '#2f3440', outfit: 'hoodie' };
const character = createCharacter(DEFAULT_LOOK);
scene.add(character.object3d);
const buildingCollider = createCollider(world.buildings.map((b) => b.ring));
const player = createPlayer({ colliders: [buildingCollider], character, spawn: [0, 6] });
const keyboard = createKeyboardControls();
const follow = createFollowCamera(camera, canvas);
follow.snap(player.pos);
if (coarse) createTouchControls(canvas, keyboard.intent, follow);
onFrame((dt) => {
  player.step(dt, keyboard.intent, follow.yaw);
  follow.update(player.pos, dt);
});

const clock = new THREE.Clock();
renderer.setAnimationLoop(() => {
  const dt = clock.getDelta();
  for (const fn of frameFns) fn(dt);
  renderer.render(scene, camera);
  if (import.meta.env.DEV) window.__player = player;
  if (import.meta.env.DEV) window.__calls = renderer.info.render.calls;
});
