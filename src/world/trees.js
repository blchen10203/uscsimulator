import * as THREE from 'three';
import { ringArea, pointInRing } from '../shared/geometry.js';

function mulberry32(seed) {
  return () => {
    seed |= 0; seed = (seed + 0x6d2b79f5) | 0;
    let t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

// Deterministic random points inside rings, about `perM2` per square metre.
export function scatterInRings(rings, perM2, seed) {
  const rnd = mulberry32(seed);
  const out = [];
  for (const ring of rings) {
    const n = Math.round(ringArea(ring) * perM2);
    const xs = ring.map((p) => p[0]), zs = ring.map((p) => p[1]);
    const [x0, x1, z0, z1] = [Math.min(...xs), Math.max(...xs), Math.min(...zs), Math.max(...zs)];
    for (let got = 0, tries = 0; got < n && tries < n * 20; tries++) {
      const p = [x0 + rnd() * (x1 - x0), z0 + rnd() * (z1 - z0)];
      if (pointInRing(p, ring)) { out.push(p); got++; }
    }
  }
  return out;
}

// One lamp every `every` metres along each path, offset to one side.
function lampsAlong(paths, every = 30, side = 2.2) {
  const out = [];
  for (const { pts, w } of paths) {
    let carry = every / 2;
    for (let i = 0; i < pts.length - 1; i++) {
      const [ax, az] = pts[i], [bx, bz] = pts[i + 1];
      const len = Math.hypot(bx - ax, bz - az);
      for (let d = carry; d < len; d += every) {
        const f = d / len, nx = -(bz - az) / len, nz = (bx - ax) / len, o = w / 2 + side - 1;
        out.push([ax + (bx - ax) * f + nx * o, az + (bz - az) * f + nz * o]);
      }
      carry = (carry - len) % every;
      if (carry < 0) carry += every;
    }
  }
  return out;
}

function instanced(geom, mat, items, place) {
  const m = new THREE.InstancedMesh(geom, mat, Math.max(items.length, 1));
  m.count = items.length;
  const o = new THREE.Object3D();
  items.forEach((it, i) => { o.position.set(0, 0, 0); o.rotation.set(0, 0, 0); o.scale.set(1, 1, 1); place(o, it, i); o.updateMatrix(); m.setMatrixAt(i, o.matrix); });
  return m;
}

const lit = (color) => new THREE.MeshLambertMaterial({ color });

// `blocked(p)` returns true where nothing should stand (inside buildings).
export function buildTrees(trees, ground, blocked = () => false) {
  const rnd = mulberry32(7);
  const scattered = scatterInRings(ground.grass, 1 / 300, 1).filter((p) => !blocked(p));
  const all = [...trees.trees, ...scattered];
  const palms = [], leafy = [];
  all.forEach((p) => (rnd() < 0.3 ? palms : leafy).push([p[0], p[1], 0.8 + rnd() * 0.5, rnd() * Math.PI * 2]));
  const lamps = [...trees.lamps, ...lampsAlong(ground.paths)].filter((p) => !blocked(p));

  const group = new THREE.Group();
  const trunk = new THREE.CylinderGeometry(0.18, 0.28, 1, 5).translate(0, 0.5, 0);
  group.add(instanced(trunk, lit('#6b4a32'), leafy, (o, [x, z, s]) => { o.position.set(x, 0, z); o.scale.set(s, 3 * s, s); }));
  const canopy = new THREE.IcosahedronGeometry(2.2, 0);
  const leafyCanopy = instanced(canopy, lit('#ffffff'), leafy, (o, [x, z, s, r]) => { o.position.set(x, 4 * s, z); o.rotation.y = r; o.scale.setScalar(s); });
  const shade = new THREE.Color();
  leafy.forEach(([, , s], i) => leafyCanopy.setColorAt(i, shade.setHSL(0.27 + 0.04 * (s - 1), 0.45, 0.28 + 0.1 * (s - 0.8))));
  group.add(leafyCanopy);

  const palmTrunk = new THREE.CylinderGeometry(0.15, 0.22, 1, 5).translate(0, 0.5, 0);
  group.add(instanced(palmTrunk, lit('#8a7355'), palms, (o, [x, z, s]) => { o.position.set(x, 0, z); o.scale.set(1, 11 * s, 1); }));
  const crown = new THREE.ConeGeometry(2.4, 1.2, 7, 1, true).rotateX(Math.PI).translate(0, 0.2, 0);
  group.add(instanced(crown, new THREE.MeshLambertMaterial({ color: '#4f7a3a', side: THREE.DoubleSide }), palms,
    (o, [x, z, s, r]) => { o.position.set(x, 11 * s, z); o.rotation.y = r; o.scale.setScalar(s); }));

  const pole = new THREE.CylinderGeometry(0.06, 0.08, 4, 5).translate(0, 2, 0);
  group.add(instanced(pole, lit('#2d2d30'), lamps, (o, [x, z]) => o.position.set(x, 0, z)));
  const lampMaterial = new THREE.MeshLambertMaterial({ color: '#f2e6c8', emissive: '#000000' });
  group.add(instanced(new THREE.SphereGeometry(0.25, 6, 4), lampMaterial, lamps, (o, [x, z]) => o.position.set(x, 4.1, z)));

  const bench = new THREE.BoxGeometry(1.6, 0.45, 0.5).translate(0, 0.225, 0);
  group.add(instanced(bench, lit('#5a4632'), trees.benches, (o, [x, z, a]) => { o.position.set(x, 0, z); o.rotation.y = -a; }));

  group.userData.lampMaterial = lampMaterial;
  group.userData.lamps = lamps;
  return group;
}
