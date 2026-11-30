import * as THREE from 'three';
import { Tris, vertexColorMaterial } from './tris.js';

const C = {
  base: new THREE.Color('#b9ae98'),
  road: new THREE.Color('#4a4a4f'),
  path: new THREE.Color('#cdbfa8'),
  grass: new THREE.Color('#6f9a4f'),
  plaza: new THREE.Color('#d9cbb2'),
  water: new THREE.Color('#5aa0c8'),
};
// Layer heights keep the flat layers from z-fighting.
const Y = { grass: 0.03, plaza: 0.06, road: 0.09, path: 0.12, water: 0.15 };

function ribbon(t, pts, w, y, color) {
  const hw = w / 2;
  for (let i = 0; i < pts.length - 1; i++) {
    const [ax, az] = pts[i], [bx, bz] = pts[i + 1];
    const len = Math.hypot(bx - ax, bz - az);
    if (len < 0.01) continue;
    const dx = (bx - ax) / len, dz = (bz - az) / len;
    const nx = -dz * hw, nz = dx * hw;
    // Extend each segment by half a width so joints overlap instead of gapping.
    const sx = ax - dx * hw, sz = az - dz * hw, ex = bx + dx * hw, ez = bz + dz * hw;
    t.quad([sx + nx, y, sz + nz], [ex + nx, y, ez + nz], [ex - nx, y, ez - nz], [sx - nx, y, sz - nz], color, [0, 1, 0]);
  }
}

export function buildGround(ground) {
  const t = new Tris();
  const S = 2500;
  t.flat([[-S, -S], [S, -S], [S, S], [-S, S]], 0, C.base);
  for (const r of ground.grass) t.flat(r, Y.grass, C.grass);
  for (const r of ground.plazas) t.flat(r, Y.plaza, C.plaza);
  for (const r of ground.roads) ribbon(t, r.pts, r.w, Y.road, C.road);
  for (const p of ground.paths) ribbon(t, p.pts, p.w, Y.path, C.path);
  for (const r of ground.water) t.flat(r, Y.water, C.water);
  const group = new THREE.Group();
  group.add(new THREE.Mesh(t.toGeometry(), vertexColorMaterial()));
  return group;
}
