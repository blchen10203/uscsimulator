import { pointInRing, principalAngle } from '../../src/shared/geometry.js';

const round = (v) => Math.round(v * 10) / 10;
const pct = (sorted, p) => sorted[Math.min(sorted.length - 1, Math.floor(sorted.length * p))];

function edgeDist(x, z, ring) {
  let best = Infinity;
  for (let i = 0, j = ring.length - 1; i < ring.length; j = i++) {
    const [ax, az] = ring[j], [bx, bz] = ring[i];
    const dx = bx - ax, dz = bz - az, l2 = dx * dx + dz * dz;
    const t = l2 ? Math.max(0, Math.min(1, ((x - ax) * dx + (z - az) * dz) / l2)) : 0;
    best = Math.min(best, (x - ax - t * dx) ** 2 + (z - az - t * dz) ** 2);
  }
  return Math.sqrt(best);
}

// Least squares y = a + b·d; returns { a, b, rms }.
function line(ds, ys) {
  const n = ds.length;
  let sd = 0, sy = 0, sdd = 0, sdy = 0;
  for (let i = 0; i < n; i++) { sd += ds[i]; sy += ys[i]; sdd += ds[i] * ds[i]; sdy += ds[i] * ys[i]; }
  const b = (n * sdy - sd * sy) / (n * sdd - sd * sd || 1), a = (sy - b * sd) / n;
  let e = 0;
  for (let i = 0; i < n; i++) e += (ys[i] - a - b * ds[i]) ** 2;
  return { a, b, rms: Math.sqrt(e / n) };
}

// Tries a ridge along angle `ang`: fits height against distance from the ridge line on the
// middle 30% of the length (clear of hip ends), then checks whether the ends drop (hip):
// within half a half-width of each end, a hip is at most halfway up, a gable is still at the ridge.
function tryRidge(ring, roof, ang) {
  const c = Math.cos(ang), s = Math.sin(ang);
  const us = ring.map(([x, z]) => x * c + z * s), vs = ring.map(([x, z]) => -x * s + z * c);
  const u0 = Math.min(...us), u1 = Math.max(...us), v0 = Math.min(...vs), v1 = Math.max(...vs);
  const uc = (u0 + u1) / 2, vc = (v0 + v1) / 2, half = (u1 - u0) / 2, endZone = (v1 - v0) / 4;
  const mid = { d: [], y: [] }, ends = [];
  for (const [x, z, y] of roof) {
    const u = x * c + z * s - uc, d = Math.abs(-x * s + z * c - vc);
    if (Math.abs(u) < 0.3 * half) { mid.d.push(d); mid.y.push(y); }
    else if (Math.abs(u) > half - endZone) ends.push(y);
  }
  if (mid.d.length < 20) return null;
  // Drop the worst 10% (trees, vents) and refit.
  let fit = line(mid.d, mid.y);
  const keep = mid.d.map((d, i) => [d, mid.y[i], Math.abs(mid.y[i] - fit.a - fit.b * d)]).sort((p, q) => p[2] - q[2]).slice(0, Math.ceil(mid.d.length * 0.9));
  fit = line(keep.map((k) => k[0]), keep.map((k) => k[1]));
  const rise = -fit.b * ((v1 - v0) / 2);
  ends.sort((p, q) => p - q);
  const hip = ends.length >= 10 && fit.a - pct(ends, 0.9) > 0.3 * rise;
  return { fit, rise, hip, ang };
}

const CELL = 2; // m; ~35 points per cell at 8.8 pts/m²
const GAP = 1.5; // m between height clusters; a continuous slope never has one

// Outline loops of a set of grid cells ("i,j"), as [i, j] corners, interior on the left. Holes are dropped.
function traceCells(mask) {
  const next = new Map();
  const edge = (a, b) => next.set(a.join(), b);
  for (const key of mask) {
    const [i, j] = key.split(',').map(Number);
    if (!mask.has(`${i},${j - 1}`)) edge([i, j], [i + 1, j]);
    if (!mask.has(`${i + 1},${j}`)) edge([i + 1, j], [i + 1, j + 1]);
    if (!mask.has(`${i},${j + 1}`)) edge([i + 1, j + 1], [i, j + 1]);
    if (!mask.has(`${i - 1},${j}`)) edge([i, j + 1], [i, j]);
  }
  const loops = [];
  while (next.size) {
    const [startKey, first] = next.entries().next().value;
    const loop = [startKey.split(',').map(Number)];
    next.delete(startKey);
    for (let p = first; p.join() !== startKey && next.has(p.join());) {
      loop.push(p);
      const k = p.join();
      p = next.get(k);
      next.delete(k);
    }
    // Drop corners on straight runs.
    const pts = loop.filter((p, n) => {
      const a = loop[(n + loop.length - 1) % loop.length], b = loop[(n + 1) % loop.length];
      return (p[0] - a[0]) * (b[1] - p[1]) !== (p[1] - a[1]) * (b[0] - p[0]);
    });
    let area = 0;
    for (let n = 0, m = pts.length - 1; n < pts.length; m = n++) area += pts[m][0] * pts[n][1] - pts[n][0] * pts[m][1];
    if (area > 0 && pts.length >= 4) loops.push(pts);
  }
  return loops;
}

// Height tiers of a complex roof on a 2 m grid aligned with the building: the main level (eave)
// plus outlines of each taller part (towers, upper blocks), extruded from the ground by the renderer.
function tiers(ring, roof) {
  const a = principalAngle(ring), c = Math.cos(a), s = Math.sin(a);
  const u0 = Math.min(...ring.map(([x, z]) => x * c + z * s)), v0 = Math.min(...ring.map(([x, z]) => -x * s + z * c));
  const bins = new Map();
  for (const [x, z, y] of roof) {
    const k = `${Math.floor((x * c + z * s - u0) / CELL)},${Math.floor((-x * s + z * c - v0) / CELL)}`;
    if (!bins.has(k)) bins.set(k, []);
    bins.get(k).push(y);
  }
  const cells = [...bins].filter(([, ys]) => ys.length >= 3).map(([k, ys]) => [k, ys.sort((p, q) => p - q)[ys.length >> 1]]);
  cells.sort((p, q) => p[1] - q[1]);
  const clusters = [];
  for (const cell of cells) {
    const last = clusters.at(-1);
    if (last && cell[1] - last.at(-1)[1] <= GAP) last.push(cell); else clusters.push([cell]);
  }
  const level = (cl) => cl[Math.floor(cl.length * 0.75)][1]; // p75: a sloped cluster reads at its visual mass
  const baseIdx = Math.max(0, clusters.findIndex((cl) => cl.length >= 0.15 * cells.length));
  const parts = [];
  for (let n = baseIdx + 1; n < clusters.length; n++) {
    if (clusters[n].length < 4) continue; // vents, stair hoods
    const mask = new Set(clusters.slice(n).flat().map(([k]) => k));
    for (const loop of traceCells(mask)) {
      const pts = loop.map(([i, j]) => { const u = u0 + i * CELL, v = v0 + j * CELL; return [round(u * c - v * s), round(u * s + v * c)]; });
      parts.push({ h: round(level(clusters[n])), ring: pts });
    }
  }
  return { eave: round(level(clusters[baseIdx])), parts: parts.filter((p) => p.ring.length >= 4) };
}

// Roof from LiDAR points ([x, z, y, class] records) near one footprint, or null if there's too little data.
// Heights in the result are metres above the surrounding ground.
export function fitRoof(ring, pts) {
  const ground = [], roof = [];
  for (let i = 0; i < pts.length; i += 4) {
    const x = pts[i], z = pts[i + 1], y = pts[i + 2], cls = pts[i + 3];
    const inside = pointInRing([x, z], ring);
    if (cls === 2) { if (!inside) { const d = edgeDist(x, z, ring); if (d >= 3 && d <= 15) ground.push(y); } }
    else if (inside && edgeDist(x, z, ring) >= 0.5) roof.push([x, z, y]);
  }
  if (ground.length < 5) return null;
  ground.sort((a, b) => a - b);
  const g = pct(ground, 0.5);
  const above = roof.map(([x, z, y]) => [x, z, y - g]).filter((p) => p[2] > 2); // drop courtyard/ground returns
  if (above.length < 30) return null;
  const ys = above.map((p) => p[2]).sort((a, b) => a - b);
  const top = pct(ys, 0.98), eave = pct(ys, 0.15);
  if (top - eave < 1.2) return { top: round(top), eave: round(eave), shape: 'flat' };

  const a = principalAngle(ring);
  const best = [tryRidge(ring, above, a), tryRidge(ring, above, a + Math.PI / 2)]
    .filter((r) => r && r.fit.b < -0.1 && r.fit.rms < 0.5 && r.rise > 0.8)
    .sort((p, q) => p.fit.rms - q.fit.rms)[0];
  if (!best) {
    const t = tiers(ring, above);
    return { top: round(Math.max(top, t.eave, ...t.parts.map((p) => p.h))), eave: t.eave, shape: 'complex', parts: t.parts };
  }
  const deg = ((best.ang * 180) / Math.PI) % 180;
  return {
    // Ridge height from the fit, not p98: trees over a pitched roof would otherwise lift it.
    top: round(best.fit.a), eave: round(Math.max(2, best.fit.a - best.rise)), shape: best.hip ? 'hip' : 'gable',
    ridgeDeg: round(deg < 0 ? deg + 180 : deg), pitchDeg: round((Math.atan(-best.fit.b) * 180) / Math.PI),
  };
}
