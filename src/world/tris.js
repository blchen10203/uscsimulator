import * as THREE from 'three';

// Collects flat-shaded, vertex-coloured triangles into one non-indexed BufferGeometry.
// Optional extra attributes: new Tris({ facade: 4 }) then pass { facade: [va, vb, vc] } per triangle
// (missing ones are zero-filled).
export class Tris {
  pos = [];
  col = [];

  constructor(attrs = {}) {
    this.attrs = Object.fromEntries(Object.entries(attrs).map(([k, size]) => [k, { size, arr: [] }]));
  }

  // Adds triangle a,b,c ([x,y,z] each). `color` is one THREE.Color or one per vertex.
  // If `hint` is given, flips it so its normal agrees with the hint.
  tri(a, b, c, color, hint, extra) {
    let flip = false;
    if (hint) {
      const ux = b[0] - a[0], uy = b[1] - a[1], uz = b[2] - a[2];
      const vx = c[0] - a[0], vy = c[1] - a[1], vz = c[2] - a[2];
      const nx = uy * vz - uz * vy, ny = uz * vx - ux * vz, nz = ux * vy - uy * vx;
      if (nx * hint[0] + ny * hint[1] + nz * hint[2] < 0) { [b, c] = [c, b]; flip = true; }
    }
    this.pos.push(...a, ...b, ...c);
    const cs = Array.isArray(color) ? (flip ? [color[0], color[2], color[1]] : color) : [color, color, color];
    for (const k of cs) this.col.push(k.r, k.g, k.b);
    for (const [k, { size, arr }] of Object.entries(this.attrs)) {
      const v = extra?.[k];
      if (!v) { for (let i = 0; i < 3 * size; i++) arr.push(0); continue; }
      arr.push(...v[0], ...(flip ? v[2] : v[1]), ...(flip ? v[1] : v[2]));
    }
  }

  // color: one or [ca, cb, cc, cd]; extra: { name: [va, vb, vc, vd] }
  quad(a, b, c, d, color, hint, extra) {
    const pick = (i, j, k) => extra && Object.fromEntries(Object.entries(extra).map(([n, v]) => [n, [v[i], v[j], v[k]]]));
    const col = (i, j, k) => (Array.isArray(color) ? [color[i], color[j], color[k]] : color);
    this.tri(a, b, c, col(0, 1, 2), hint, pick(0, 1, 2));
    this.tri(a, c, d, col(0, 2, 3), hint, pick(0, 2, 3));
  }

  // Horizontal polygon at height y, facing up (or down with `down`).
  flat(ring, y, color, down = false) {
    const faces = THREE.ShapeUtils.triangulateShape(ring.map(([x, z]) => new THREE.Vector2(x, z)), []);
    for (const [i, j, k] of faces) {
      this.tri([ring[i][0], y, ring[i][1]], [ring[j][0], y, ring[j][1]], [ring[k][0], y, ring[k][1]], color, [0, down ? -1 : 1, 0]);
    }
  }

  toGeometry() {
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(this.pos, 3));
    g.setAttribute('color', new THREE.Float32BufferAttribute(this.col, 3));
    for (const [k, { size, arr }] of Object.entries(this.attrs)) g.setAttribute(k, new THREE.Float32BufferAttribute(arr, size));
    g.computeVertexNormals();
    return g;
  }
}

export const vertexColorMaterial = () => new THREE.MeshLambertMaterial({ vertexColors: true });
