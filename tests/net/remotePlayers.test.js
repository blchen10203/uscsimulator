import { test, expect } from 'vitest';
import * as THREE from 'three';
import { createRemotePlayers } from '../../src/net/remotePlayers.js';

const look = { skin: '#c68a5e', hair: '#2b1d14', top: '#990000', bottom: '#2f3440', outfit: 'hoodie' };
const st = (x, z) => ({ id: 'p1', x, z, heading: 0, anim: 'walk', look });
const fakeCharacter = () => {
  const object3d = new THREE.Group();
  return { object3d, setLook() {}, setAnim() {}, update(p) { object3d.position.set(p.pos[0], 0, p.pos[1]); } };
};

test('remote interpolates halfway, 100 ms behind', () => {
  const scene = new THREE.Scene();
  const r = createRemotePlayers(scene, fakeCharacter);
  r.apply([st(0, 0)], 1000);
  r.apply([st(10, 0)], 1100);
  r.update(1050 + 100); // renders at 1050: halfway between the samples at 1000 and 1100
  expect(scene.children[0].position.x).toBeCloseTo(5);
});

test('remote holds the latest position after the last update', () => {
  const scene = new THREE.Scene();
  const r = createRemotePlayers(scene, fakeCharacter);
  r.apply([st(0, 0)], 1000);
  r.apply([st(10, 0)], 1100);
  r.update(5000);
  expect(scene.children[0].position.x).toBeCloseTo(10);
});

test('remote removed after 5 s silence', () => {
  const scene = new THREE.Scene();
  const r = createRemotePlayers(scene, fakeCharacter);
  r.apply([st(0, 0)], 1000);
  r.update(5999);
  expect(scene.children).toHaveLength(1);
  r.update(6001);
  expect(scene.children).toHaveLength(0);
});
