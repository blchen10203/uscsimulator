import * as THREE from 'three';
import { Tris, vertexColorMaterial } from './tris.js';
import { signedArea, ringArea, ringCentroid } from '../shared/geometry.js';

export const PALETTE = {
  brick: new THREE.Color('#a5543d'),
  sandstone: new THREE.Color('#d8c3a0'),
  terracotta: new THREE.Color('#b5603b'),
  flatRoof: new THREE.Color('#9c9286'),
};

function hash(s) {
  let h = 2166136261;
  for (let i = 0; i < s.length; i++) h = Math.imul(h ^ s.charCodeAt(i), 16777619);
  return (h >>> 0) / 4294967296;
}

// Walls face outward only when the ring winds this way (see geometry.signedArea).
const orient = (ring) => (signedArea(ring) > 0 ? [...ring].reverse() : ring);

function pushWallsAndTop(t, ring, h, wall, top) {
  ring = orient(ring);
  for (let i = 0; i < ring.length; i++) {
    const [ax, az] = ring[i], [bx, bz] = ring[(i + 1) % ring.length];
    t.quad([ax, 0, az], [bx, 0, bz], [bx, h, bz], [ax, h, az], wall);
  }
  if (top) t.flat(ring, h, top);
}

// Low hip-ish roof: a frustum from the footprint up to a shrunken copy of it.
function pushHipRoof(t, ring, h, color) {
  ring = orient(ring);
  const [cx, cz] = ringCentroid(ring);
  const rh = Math.min(4, Math.max(1, Math.sqrt(ringArea(ring)) * 0.12));
  const inner = ring.map(([x, z]) => [cx + (x - cx) * 0.55, cz + (z - cz) * 0.55]);
  for (let i = 0; i < ring.length; i++) {
    const j = (i + 1) % ring.length;
    const [ax, az] = ring[i], [bx, bz] = ring[j];
    const out = [-(bz - az), 1, bx - ax];
    t.quad([ax, h, az], [bx, h, bz], [inner[j][0], h + rh, inner[j][1]], [inner[i][0], h + rh, inner[i][1]], color, out);
  }
  t.flat(inner, h + rh, color);
}

const GLASS = new THREE.Color('#5d6b7c');
const WARM = new THREE.Color('#ffd58a');

// One glass band per floor per wall; about half of them get a lit twin for night.
function pushWindowBands(day, lit, ring, h, id) {
  if (h < 5) return;
  ring = orient(ring);
  const floors = Math.min(8, Math.floor((h - 1.5) / 3.5));
  for (let i = 0; i < ring.length; i++) {
    const [ax, az] = ring[i], [bx, bz] = ring[(i + 1) % ring.length];
    const len = Math.hypot(bx - ax, bz - az);
    if (len < 4) continue;
    const ux = (bx - ax) / len, uz = (bz - az) / len, nx = -uz, nz = ux;
    const sx = ax + ux * 1, sz = az + uz * 1, ex = bx - ux * 1, ez = bz - uz * 1;
    for (let f = 0; f < floors; f++) {
      const y0 = 1.4 + f * 3.5, y1 = y0 + 1.1;
      if (y1 > h - 0.6) break;
      const o = 0.05;
      const quad = (t, c, off) => t.quad([sx + nx * off, y0, sz + nz * off], [ex + nx * off, y0, ez + nz * off], [ex + nx * off, y1, ez + nz * off], [sx + nx * off, y1, sz + nz * off], c, [nx, 0, nz]);
      quad(day, GLASS, o);
      if (hash(`${id}:${i}:${f}`) < 0.55) quad(lit, WARM, o * 2);
    }
  }
}

export function extrudeFootprint(ring, h) {
  const t = new Tris();
  const c = new THREE.Color(1, 1, 1);
  pushWallsAndTop(t, ring, h, c, c);
  return t.toGeometry();
}

// All buildings in one vertex-coloured mesh: one draw call.
// group.userData.litWindows is the night-only mesh (hidden by day).
export function buildBuildingsMesh(buildings, { skipIds = new Set(), windows = true } = {}) {
  const t = new Tris();
  const day = new Tris(), lit = new Tris();
  for (const b of buildings) {
    if (skipIds.has(b.id)) continue;
    if (windows) pushWindowBands(day, lit, b.ring, b.h, b.id);
    const r = hash(b.id);
    const wall = (r < 0.7 ? PALETTE.brick : PALETTE.sandstone).clone().multiplyScalar(0.92 + 0.16 * hash(b.id + 'v'));
    if (b.h <= 12) {
      pushWallsAndTop(t, b.ring, b.h, wall, null);
      pushHipRoof(t, b.ring, b.h, PALETTE.terracotta);
    } else {
      pushWallsAndTop(t, b.ring, b.h, wall, PALETTE.flatRoof);
    }
  }
  const group = new THREE.Group();
  group.add(new THREE.Mesh(t.toGeometry(), vertexColorMaterial()));
  if (windows) {
    group.add(new THREE.Mesh(day.toGeometry(), vertexColorMaterial()));
    const litMesh = new THREE.Mesh(lit.toGeometry(), new THREE.MeshBasicMaterial({ vertexColors: true }));
    litMesh.visible = false;
    group.add(litMesh);
    group.userData.litWindows = litMesh;
  }
  return group;
}
