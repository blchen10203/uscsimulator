import * as THREE from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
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

const orbit = new OrbitControls(camera, canvas);

const clock = new THREE.Clock();
renderer.setAnimationLoop(() => {
  const dt = clock.getDelta();
  for (const fn of frameFns) fn(dt);
  orbit.update();
  renderer.render(scene, camera);
  if (import.meta.env.DEV) window.__calls = renderer.info.render.calls;
});
