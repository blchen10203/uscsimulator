import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';

export const COLORS = {
  brick: '#a5543d', brickDark: '#8a4331', stone: '#d8c3a0', roof: '#b5603b',
  dark: '#2b2626', bronze: '#7a5a2e', granite: '#9a958c', glass: '#5d6b7c',
};

// Collects geometries by colour, then merges each colour into one mesh (few draw calls per landmark).
export class Parts {
  byColor = new Map();
  add(geom, color) {
    const g = geom.index ? geom.toNonIndexed() : geom;
    g.deleteAttribute('uv');
    if (!this.byColor.has(color)) this.byColor.set(color, []);
    this.byColor.get(color).push(g);
    return this;
  }
  group() {
    const group = new THREE.Group();
    for (const [color, geoms] of this.byColor) {
      group.add(new THREE.Mesh(mergeGeometries(geoms), new THREE.MeshLambertMaterial({ color: COLORS[color] || color })));
    }
    return group;
  }
}

// Moves/rotates/scales a geometry in place and returns it.
export function at(geom, { x = 0, y = 0, z = 0, rx = 0, ry = 0, rz = 0, sx = 1, sy = 1, sz = 1 } = {}) {
  const m = new THREE.Matrix4().compose(
    new THREE.Vector3(x, y, z),
    new THREE.Quaternion().setFromEuler(new THREE.Euler(rx, ry, rz)),
    new THREE.Vector3(sx, sy, sz),
  );
  return geom.applyMatrix4(m);
}

// Box resting on y (bottom at y).
export const box = (w, h, d, x = 0, y = 0, z = 0) => at(new THREE.BoxGeometry(w, h, d), { x, y: y + h / 2, z });

// Square-based pyramid w × d, `rise` tall, base at y.
export const pyramid = (w, d, rise, x = 0, y = 0, z = 0) =>
  at(new THREE.ConeGeometry(Math.SQRT1_2, 1, 4).rotateY(Math.PI / 4), { x, y: y + rise / 2, z, sx: w, sy: rise, sz: d });

// Gable roof: ridge along x, `len` long, `width` deep, `rise` tall, base at y.
export function gable(len, width, rise, x = 0, y = 0, z = 0, ry = 0) {
  const s = new THREE.Shape([new THREE.Vector2(-width / 2, 0), new THREE.Vector2(width / 2, 0), new THREE.Vector2(0, rise)]);
  const g = new THREE.ExtrudeGeometry(s, { depth: len, bevelEnabled: false }).translate(0, 0, -len / 2).rotateY(Math.PI / 2);
  return at(g, { x, y, z, ry });
}

// Wall `w` wide, `h` tall, `depth` thick with `n` round-topped openings; centred on x, bottom at y, facing ±z.
export function archWall(w, h, depth, n, archW, archH, x = 0, y = 0, z = 0, ry = 0) {
  const s = new THREE.Shape();
  s.moveTo(-w / 2, 0); s.lineTo(w / 2, 0); s.lineTo(w / 2, h); s.lineTo(-w / 2, h); s.lineTo(-w / 2, 0);
  const step = w / n;
  for (let i = 0; i < n; i++) {
    const cx = -w / 2 + step * (i + 0.5), r = archW / 2, spring = archH - r;
    const hole = new THREE.Path();
    hole.moveTo(cx - r, 0.01); hole.lineTo(cx + r, 0.01); hole.lineTo(cx + r, spring);
    hole.absarc(cx, spring, r, 0, Math.PI, false);
    hole.lineTo(cx - r, 0.01);
    s.holes.push(hole);
  }
  const g = new THREE.ExtrudeGeometry(s, { depth, bevelEnabled: false, curveSegments: 6 }).translate(0, 0, -depth / 2);
  return at(g, { x, y, z, ry });
}

export const cylinder = (r, h, x = 0, y = 0, z = 0, seg = 8) => at(new THREE.CylinderGeometry(r, r, h, seg), { x, y: y + h / 2, z });

// A row of dark window slots along a facade at depth z (facing +z when sign = 1).
export function windowRow(parts, len, y, z, { every = 4, w = 1.4, h = 2.6, color = 'dark' } = {}) {
  const n = Math.max(1, Math.floor(len / every));
  for (let i = 0; i < n; i++) parts.add(box(w, h, 0.2, -len / 2 + (i + 0.5) * (len / n), y, z), color);
}
