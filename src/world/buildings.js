import * as THREE from 'three';
import { Tris, vertexColorMaterial } from './tris.js';
import { signedArea, ringArea, ringCentroid, principalAngle, pointInRing } from '../shared/geometry.js';
import { createFacadeMaterial } from './facade.js';

function hash(s) {
  let h = 2166136261;
  for (let i = 0; i < s.length; i++) h = Math.imul(h ^ s.charCodeAt(i), 16777619);
  // murmur3 fmix32: FNV alone barely changes the high bits for ids that differ in one character
  h ^= h >>> 16; h = Math.imul(h, 0x85ebca6b); h ^= h >>> 13; h = Math.imul(h, 0xc2b2ae35); h ^= h >>> 16;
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

export function extrudeFootprint(ring, h) {
  const t = new Tris();
  const c = new THREE.Color(1, 1, 1);
  pushWallsAndTop(t, ring, h, c, c);
  return t.toGeometry();
}

// Used when the data has no styles (old buildings.json): plain USC brick.
const DEFAULT_STYLE = {
  wall: '#9d4a35', wallTop: '#a4523d', base: { h: 0.8, color: '#d4c4a4' }, cornice: { h: 0.5, color: '#ddd0b2' },
  windows: { type: 'punched', w: 1.3, h: 2.2, spacing: 3.4, sill: 0.9, glass: '#38414f', frame: '#d8ccb2', ground: 'same' },
  arcade: null, roof: { shape: 'hip', color: '#b4583a', pitch: 24, overhang: 0.7 },
};
const WIN_TYPE = { none: 0, punched: 1, arched: 2, grid: 3, band: 4 };
const GROUND = { same: 0, shop: 1, arcade: 2 };
const FACADE_ATTRS = { facade: 4, win: 4, winKind: 4, glass: 3, frame: 3 };
const LIP = 0.15; // cornice overhang, m
const PARAPET = 0.5;
const FLAT_ROOF = '#9c9286'; // membrane/gravel grey for flat roofs on styles whose roof colour is tile

const colors = new Map();
const col = (hex) => colors.get(hex) || colors.set(hex, new THREE.Color(hex)).get(hex);
const rgb = (hex) => { const c = col(hex); return [c.r, c.g, c.b]; };
const outward = ([ax, az], [bx, bz]) => { const l = Math.hypot(bx - ax, bz - az) || 1; return [-(bz - az) / l, (bx - ax) / l]; };

const corniceH = (style, wallTop) => (style.cornice ? Math.min(style.cornice.h, wallTop * 0.15) : 0);
// Parapet stays within the cornice band so its back face never shares a plane with the wall body.
const parapetH = (style, wallTop) => (wallTop >= 4 ? Math.min(PARAPET, corniceH(style, wallTop)) : 0);

// Mitred outward offset of an oriented ring.
function offsetRing(ring, d) {
  return ring.map((p, i) => {
    const prev = ring[(i + ring.length - 1) % ring.length], next = ring[(i + 1) % ring.length];
    const [n1x, n1z] = outward(prev, p), [n2x, n2z] = outward(p, next);
    let mx = n1x + n2x, mz = n1z + n2z;
    const ml = Math.hypot(mx, mz) || 1;
    mx /= ml; mz /= ml;
    const k = d / Math.max(0.35, mx * n1x + mz * n1z);
    return [p[0] + mx * k, p[1] + mz * k];
  });
}

// Floor layout for one building: ground floor height g0 and upper floor height.
function floors(style, wallTop, g0) {
  const target = Math.max(3.4, style.windows.sill + style.windows.h + 0.7);
  if (g0 > 0) {
    const rest = wallTop - g0;
    return { g0, floorH: rest > 2 ? rest / Math.max(1, Math.round(rest / target)) : target };
  }
  const floorH = wallTop / Math.max(1, Math.round(wallTop / target));
  return { g0: floorH, floorH };
}

// Facade attributes for a wall quad from u=ua..ub (along the edge) and y=y0..y1, in quad vertex order.
function facadeAttrs(style, f, edge, y0, y1) {
  const w = style.windows;
  const f4 = (u, y) => [u, y, edge.n, edge.seed];
  const same = (v) => [v, v, v, v];
  return {
    facade: [f4(edge.ua, y0), f4(edge.ub, y0), f4(edge.ub, y1), f4(edge.ua, y1)],
    win: same([w.w, w.h, w.spacing, w.sill]),
    winKind: same([edge.n ? WIN_TYPE[w.type] ?? 1 : 0, edge.ground + 4 * Math.round(f.g0 * 10), f.floorH, f.bandTop]),
    glass: same(rgb(w.glass)),
    frame: same(rgb(w.frame)),
  };
}

// Which edges get an arcade, and its bay layout. Returns Map(edgeIndex → {nb, open, spring, archTop}).
function arcadeEdges(ring, style, wallTop) {
  const a = style.arcade, out = new Map();
  if (!a) return out;
  const lens = ring.map((p, i) => Math.hypot(ring[(i + 1) % ring.length][0] - p[0], ring[(i + 1) % ring.length][1] - p[1]));
  const longest = Math.max(...lens);
  lens.forEach((len, i) => {
    if (len < 2 * (a.span + a.pier) || (a.where === 'long' && len < 0.6 * longest)) return;
    const nb = Math.max(1, Math.floor((len - a.pier) / (a.span + a.pier)));
    const open = (len - a.pier) / nb - a.pier;
    const spring = Math.min(a.spring, wallTop - open / 2 - 2.5);
    if (spring < 2) return;
    out.set(i, { nb, open, spring, archTop: spring + open / 2 + 0.5 });
  });
  return out;
}

// Arcade on edge a→b: piers and arched spandrels at the wall plane, a recessed back wall and a ceiling.
function pushArcade(t, a, b, arc, style, wall) {
  const len = Math.hypot(b[0] - a[0], b[1] - a[1]);
  const dx = (b[0] - a[0]) / len, dz = (b[1] - a[1]) / len, [nx, nz] = outward(a, b);
  const p = style.arcade.pier, depth = style.arcade.depth;
  const P = (s, y, inset = 0) => [a[0] + dx * s - nx * inset, y, a[1] + dz * s - nz * inset];
  const stone = col(style.base.color), back = wall.clone().multiplyScalar(0.7), ceil = col((style.cornice || style.base).color);
  const out = [nx, 0, nz], inn = [-nx, 0, -nz];
  const face = (pts2d, inset, hint) => {
    const tri = THREE.ShapeUtils.triangulateShape(pts2d.map(([s, y]) => new THREE.Vector2(s, y)), []);
    for (const [i, j, k] of tri) t.tri(P(...pts2d[i], inset), P(...pts2d[j], inset), P(...pts2d[k], inset), wall, hint);
  };
  const { nb, open, spring, archTop } = arc, r = open / 2, SEG = 8;
  for (let k = 0; k <= nb; k++) {
    const s0 = k * (open + p);
    const pier = [[s0, 0], [s0 + p, 0], [s0 + p, archTop], [s0, archTop]];
    face(pier, 0, out); face(pier, p, inn);
    if (k === nb) break;
    const x0 = s0 + p, cx = x0 + r;
    const arcPts = Array.from({ length: SEG + 1 }, (_, i) => [cx - r * Math.cos((Math.PI * i) / SEG), spring + r * Math.sin((Math.PI * i) / SEG)]);
    const span = [...arcPts, [x0 + open, archTop], [x0, archTop]];
    face(span, 0, out); face(span, p, inn);
    // Jambs and the arch soffit, between the outer face and the screen's inner face.
    t.quad(P(x0, 0), P(x0, 0, p), P(x0, spring, p), P(x0, spring), stone, [dx, 0, dz]);
    t.quad(P(x0 + open, 0), P(x0 + open, 0, p), P(x0 + open, spring, p), P(x0 + open, spring), stone, [-dx, 0, -dz]);
    for (let i = 0; i < SEG; i++) {
      const [s1, y1] = arcPts[i], [s2, y2] = arcPts[i + 1];
      t.quad(P(s1, y1), P(s2, y2), P(s2, y2, p), P(s1, y1, p), stone, [cx - (s1 + s2) / 2, spring - (y1 + y2) / 2, 0].map((v, j) => (j === 0 ? v * dx : j === 1 ? v : v * dz)));
    }
  }
  t.quad(P(0, 0, depth), P(len, 0, depth), P(len, archTop, depth), P(0, archTop, depth), back, out);
  t.quad(P(0, archTop, p), P(len, archTop, p), P(len, archTop, depth), P(0, archTop, depth), ceil, [0, -1, 0]);
  t.quad(P(0, 0, p), P(0, 0, depth), P(0, archTop, depth), P(0, archTop, p), back, [dx, 0, dz]);
  t.quad(P(len, 0, p), P(len, 0, depth), P(len, archTop, depth), P(len, archTop, p), back, [-dx, 0, -dz]);
}

// Walls (base, body, cornice lip) of one oriented ring from y0 up to wallTop, with window attributes.
function pushWalls(B, ring, y0, wallTop, style, id, { wall, wallTop: wallTopColor, windows = true, arcades = new Map() } = {}) {
  const baseH = Math.min(style.base.h, wallTop * 0.25);
  const corH = corniceH(style, wallTop);
  const archTop = Math.max(0, ...[...arcades.values()].map((a) => a.archTop));
  const g0 = archTop || (style.windows.ground === 'shop' && wallTop > 7 ? Math.min(4.5, wallTop * 0.5) : 0);
  const f = { ...floors(style, wallTop, g0), bandTop: wallTop - corH - 0.15 };
  const colorAt = (y) => wall.clone().lerp(wallTopColor, Math.max(0, Math.min(1, y / wallTop)));
  const hasWin = windows && style.windows.type !== 'none' && wallTop >= 4;
  for (let i = 0; i < ring.length; i++) {
    const a = ring[i], b = ring[(i + 1) % ring.length];
    const len = Math.hypot(b[0] - a[0], b[1] - a[1]);
    if (len < 0.05) continue;
    const n = hasWin && len >= 2 ? Math.floor((len - 0.8) / style.windows.spacing) : 0;
    const u0 = (len - n * style.windows.spacing) / 2;
    const arc = arcades.get(i);
    const edge = { n, seed: 0.001 + 0.998 * hash(`${id}:${i}`), ua: -u0, ub: len - u0, ground: arc ? GROUND.arcade : style.windows.ground === 'shop' ? GROUND.shop : GROUND.same };
    const band = (ya, yb, c, attrs) => {
      if (yb - ya < 0.01) return;
      B.walls.quad([a[0], ya, a[1]], [b[0], ya, b[1]], [b[0], yb, b[1]], [a[0], yb, a[1]], c, null, attrs ? facadeAttrs(style, f, edge, ya, yb) : null);
    };
    const start = Math.max(y0, arc ? arc.archTop : 0);
    if (arc) pushArcade(B.arcades, a, b, arc, style, colorAt(arc.archTop / 2));
    else band(y0, Math.max(y0, baseH), col(style.base.color), true);
    const bodyLo = Math.max(start, baseH), bodyHi = wallTop - corH;
    band(bodyLo, bodyHi, [colorAt(bodyLo), colorAt(bodyLo), colorAt(bodyHi), colorAt(bodyHi)], true);
  }
  if (corH > 0) {
    const lip = offsetRing(ring, LIP), c = col(style.cornice.color), y = wallTop - corH;
    for (let i = 0; i < ring.length; i++) {
      const j = (i + 1) % ring.length;
      const a = ring[i], b = ring[j], la = lip[i], lb = lip[j];
      B.walls.quad([la[0], y, la[1]], [lb[0], y, lb[1]], [lb[0], wallTop, lb[1]], [la[0], wallTop, la[1]], c);
      B.walls.quad([a[0], y, a[1]], [b[0], y, b[1]], [lb[0], y, lb[1]], [la[0], y, la[1]], c, [0, -1, 0]);
      B.walls.quad([a[0], wallTop, a[1]], [b[0], wallTop, b[1]], [lb[0], wallTop, lb[1]], [la[0], wallTop, la[1]], c, [0, 1, 0]);
    }
  }
}

// Flat roof at wallTop; with a cornice it is a parapet around a slab set parapetH lower.
function pushFlatRoof(B, ring, wallTop, style, roofColor) {
  const p = parapetH(style, wallTop);
  if (!p) return B.roofs.flat(ring, wallTop, roofColor);
  const y = wallTop - p, c = col(style.cornice.color);
  B.roofs.flat(ring, y, roofColor);
  for (let i = 0; i < ring.length; i++) {
    const a = ring[i], b = ring[(i + 1) % ring.length], [nx, nz] = outward(a, b);
    B.roofs.quad([a[0], y, a[1]], [b[0], y, b[1]], [b[0], wallTop, b[1]], [a[0], wallTop, a[1]], c, [-nx, 0, -nz]);
  }
}

// Box roof over a near-rectangular footprint: ridge along `ang` at height h, eaves at `eave`, overhang o.
function pushBoxRoof(B, ring, ang, eave, h, o, hip, roofColor, wall) {
  const c = Math.cos(ang), s = Math.sin(ang);
  const us = ring.map(([x, z]) => x * c + z * s), vs = ring.map(([x, z]) => -x * s + z * c);
  const u0 = Math.min(...us), u1 = Math.max(...us), v0 = Math.min(...vs), v1 = Math.max(...vs), vc = (v0 + v1) / 2;
  const k = (h - eave) / ((v1 - v0) / 2);
  const U0 = u0 - o, U1 = u1 + o, V0 = v0 - o, V1 = v1 + o, ye = eave - o * k;
  const P = (u, v, y) => [u * c - v * s, y, u * s + v * c];
  const hw = hip ? Math.min((V1 - V0) / 2, (U1 - U0) / 2) : 0;
  const R0 = hip ? Math.min(U0 + hw, (U0 + U1) / 2) : U0, R1 = hip ? Math.max(U1 - hw, (U0 + U1) / 2) : U1;
  const side = (v, sign) => [s * sign, 1, -c * sign];
  B.roofs.quad(P(U0, V0, ye), P(U1, V0, ye), P(R1, vc, h), P(R0, vc, h), roofColor, side(V0, 1));
  B.roofs.quad(P(U1, V1, ye), P(U0, V1, ye), P(R0, vc, h), P(R1, vc, h), roofColor, side(V1, -1));
  if (hip) {
    B.roofs.tri(P(U0, V1, ye), P(U0, V0, ye), P(R0, vc, h), roofColor, [-c, 1, -s]);
    B.roofs.tri(P(U1, V0, ye), P(U1, V1, ye), P(R1, vc, h), roofColor, [c, 1, s]);
  } else {
    B.walls.tri(P(u0, v0, eave), P(u0, v1, eave), P(u0, vc, h), wall, [-c, 0, -s]);
    B.walls.tri(P(u1, v0, eave), P(u1, v1, eave), P(u1, vc, h), wall, [c, 0, s]);
  }
}

// Hip roof for any footprint: from the overhanging eave ring up to a shrunken copy at height h.
function pushRingHip(B, ring, eave, h, o, roofColor) {
  const [cx, cz] = ringCentroid(ring);
  const outer = offsetRing(ring, o), inner = ring.map(([x, z]) => [cx + (x - cx) * 0.4, cz + (z - cz) * 0.4]);
  const run = Math.max(0.5, Math.sqrt(ringArea(ring)) * 0.3);
  const ye = eave - (o * (h - eave)) / run;
  for (let i = 0; i < ring.length; i++) {
    const j = (i + 1) % ring.length, [nx, nz] = outward(ring[i], ring[j]);
    B.roofs.quad([outer[i][0], ye, outer[i][1]], [outer[j][0], ye, outer[j][1]], [inner[j][0], h, inner[j][1]], [inner[i][0], h, inner[i][1]], roofColor, [nx, 1, nz]);
  }
  B.roofs.flat(inner, h, roofColor);
}

function addBuilding(B, b, style, windows) {
  const ring = orient(b.ring);
  const tint = 0.92 + 0.16 * hash(b.id + 'v');
  // Optional style.palette: house paint and stucco vary from building to building.
  const paint = style.palette?.[Math.floor(hash(b.id + 'p') * style.palette.length)];
  const wall = col(paint || style.wall).clone().multiplyScalar(tint), wallTop = col(paint || style.wallTop).clone().multiplyScalar(tint);
  const roofColor = col(style.roof.color).clone().multiplyScalar(0.94 + 0.12 * hash(b.id + 'r'));
  const shape = b.roof?.shape || (b.h < 5 && style.roof.shape === 'hip' ? 'flat' : style.roof.shape);
  const o = style.roof.overhang;

  if (shape === 'hip' || shape === 'gable') {
    const ang = b.roof?.ridgeDeg != null ? (b.roof.ridgeDeg * Math.PI) / 180 : principalAngle(ring);
    const c = Math.cos(ang), s = Math.sin(ang);
    const us = ring.map(([x, z]) => x * c + z * s), vs = ring.map(([x, z]) => -x * s + z * c);
    const L = Math.max(...us) - Math.min(...us), W = Math.max(...vs) - Math.min(...vs);
    const rise = b.roof?.eave != null
      ? b.h - Math.max(2, Math.min(b.roof.eave, b.h - 0.3))
      : Math.min((W / 2) * Math.tan((style.roof.pitch * Math.PI) / 180), b.h * 0.4);
    const eave = b.h - rise;
    pushWalls(B, ring, 0, eave, style, b.id, { wall, wallTop, windows, arcades: arcadeEdges(ring, style, eave) });
    if (ringArea(ring) >= 0.95 * L * W) pushBoxRoof(B, ring, ang, eave, b.h, o, shape === 'hip', roofColor, wallTop);
    else pushRingHip(B, ring, eave, b.h, o, roofColor);
    return;
  }
  // flat or complex: the main body to its eave, then taller parts (towers, upper blocks) as their own prisms.
  const flatColor = style.roof.shape === 'flat' ? roofColor : col(FLAT_ROOF).clone().multiplyScalar(0.94 + 0.12 * hash(b.id + 'r'));
  let bodyTop = shape === 'complex' && b.roof?.eave != null ? Math.max(2, Math.min(b.roof.eave, b.h)) : b.h;
  const parts = (b.roof?.parts || []).filter((p) => p.h > bodyTop + 0.5).sort((p, q) => p.h - q.h);
  // Nothing measured above the main level but the building is taller: a pitched style gets its roof
  // over the body, a flat one a taller body, so the building still reaches h.
  const capped = !parts.length && b.h - bodyTop > 1.5 && style.roof.shape !== 'flat';
  if (!parts.length && !capped) bodyTop = b.h;
  pushWalls(B, ring, 0, bodyTop, style, b.id, { wall, wallTop, windows, arcades: arcadeEdges(ring, style, bodyTop) });
  if (capped) return pushRingHip(B, ring, bodyTop, b.h, o, roofColor);
  pushFlatRoof(B, ring, bodyTop, style, flatColor);
  // Each part rises from the roof of the tier it stands on, so nested tiers never overlap on a shared wall.
  const placed = [];
  for (const [k, part] of parts.entries()) {
    const pr = orient(part.ring);
    const c = ringCentroid(pr);
    const under = placed.findLast((q) => pointInRing(c, q.ring));
    const base = under ? under.h - parapetH(style, under.h) : bodyTop - parapetH(style, bodyTop);
    pushWalls(B, pr, base, part.h, style, `${b.id}#${k}`, { wall, wallTop, windows });
    pushFlatRoof(B, pr, part.h, style, flatColor);
    placed.push({ ring: pr, h: part.h });
  }
}

// All buildings in a few merged meshes: walls (facade shader), roofs, arcades.
// group.userData.setNight(bool) lights a share of the windows.
export function buildBuildingsMesh(buildings, { styles = {}, skipIds = new Set(), windows = true } = {}) {
  const B = { walls: new Tris(FACADE_ATTRS), roofs: new Tris(), arcades: new Tris() };
  for (const b of buildings) {
    if (skipIds.has(b.id)) continue;
    addBuilding(B, b, styles[b.style] || DEFAULT_STYLE, windows);
  }
  const facade = createFacadeMaterial();
  const roofMat = vertexColorMaterial();
  roofMat.side = THREE.DoubleSide; // eave overhangs are seen from below
  const group = new THREE.Group();
  for (const [name, mat] of [['walls', facade], ['roofs', roofMat], ['arcades', vertexColorMaterial()]]) {
    const mesh = new THREE.Mesh(B[name].toGeometry(), mat);
    mesh.name = name;
    mesh.castShadow = mesh.receiveShadow = true;
    group.add(mesh);
  }
  group.userData.setNight = facade.userData.setNight;
  return group;
}
