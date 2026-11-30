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

export function extrudeFootprint(ring, h) {
  const t = new Tris();
  const c = new THREE.Color(1, 1, 1);
  pushWallsAndTop(t, ring, h, c, c);
  return t.toGeometry();
}

// All buildings in one vertex-coloured mesh: one draw call.
export function buildBuildingsMesh(buildings, { skipIds = new Set() } = {}) {
  const t = new Tris();
  for (const b of buildings) {
    if (skipIds.has(b.id)) continue;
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
  return group;
}
