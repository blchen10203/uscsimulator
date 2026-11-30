import { pointInRing, closestPointOnRing, ringCentroid } from '../shared/geometry.js';

// Pushes a circle out of building footprints. Rings are bucketed in a grid by bounding box.
export function createCollider(rings, cellSize = 20) {
  const grid = new Map();
  const key = (i, j) => i * 100003 + j;
  rings.forEach((ring, idx) => {
    const xs = ring.map((p) => p[0]), zs = ring.map((p) => p[1]);
    for (let i = Math.floor(Math.min(...xs) / cellSize); i <= Math.floor(Math.max(...xs) / cellSize); i++) {
      for (let j = Math.floor(Math.min(...zs) / cellSize); j <= Math.floor(Math.max(...zs) / cellSize); j++) {
        const k = key(i, j);
        if (!grid.has(k)) grid.set(k, []);
        grid.get(k).push(idx);
      }
    }
  });

  function nearby([x, z], r) {
    const out = new Set();
    for (let i = Math.floor((x - r) / cellSize); i <= Math.floor((x + r) / cellSize); i++) {
      for (let j = Math.floor((z - r) / cellSize); j <= Math.floor((z + r) / cellSize); j++) {
        for (const idx of grid.get(key(i, j)) || []) out.add(idx);
      }
    }
    return out;
  }

  function resolve(p, r) {
    let [x, z] = p;
    for (let pass = 0; pass < 4; pass++) {
      let moved = false;
      for (const idx of nearby([x, z], r)) {
        const ring = rings[idx];
        const inside = pointInRing([x, z], ring);
        const { point, dist } = closestPointOnRing([x, z], ring);
        if (!inside && dist >= r) continue;
        let dx, dz;
        if (dist > 1e-6) {
          dx = (x - point[0]) / dist; dz = (z - point[1]) / dist;
          if (inside) { dx = -dx; dz = -dz; }
        } else {
          // Exactly on the boundary: leave away from the centre of the ring.
          const c = ringCentroid(ring);
          const l = Math.hypot(x - c[0], z - c[1]) || 1;
          dx = (x - c[0]) / l; dz = (z - c[1]) / l;
        }
        x = point[0] + dx * r;
        z = point[1] + dz * r;
        moved = true;
      }
      if (!moved) break;
    }
    if (insideAny([x, z], r)) return escape([x, z], r) ?? [x, z];
    return [x, z];
  }

  function insideAny(q, r) {
    for (const idx of nearby(q, r)) if (pointInRing(q, rings[idx])) return true;
    return false;
  }

  function free(q, r) {
    for (const idx of nearby(q, r)) {
      if (pointInRing(q, rings[idx]) || closestPointOnRing(q, rings[idx]).dist < r - 1e-6) return false;
    }
    return true;
  }

  // Pushing ring by ring can bounce between buildings that share a wall. Rare, so search
  // outward in widening circles for the nearest spot that is clear of every footprint.
  function escape([x, z], r) {
    for (let d = 0.5; d <= 80; d += 0.5) {
      for (let k = 0; k < 24; k++) {
        const a = (k / 24) * Math.PI * 2;
        const q = [x + Math.cos(a) * d, z + Math.sin(a) * d];
        if (free(q, r)) return q;
      }
    }
    return null;
  }

  return { resolve };
}
