// Rings are open arrays of [x, z]; the first point is not repeated at the end.

// Positive when the ring runs x→z (clockwise seen from above with z pointing south).
export function signedArea(ring) {
  let a = 0;
  for (let i = 0, j = ring.length - 1; i < ring.length; j = i++) {
    a += ring[j][0] * ring[i][1] - ring[i][0] * ring[j][1];
  }
  return a / 2;
}

export function ringArea(ring) {
  return Math.abs(signedArea(ring));
}

export function ringCentroid(ring) {
  const a = signedArea(ring);
  if (Math.abs(a) < 1e-9) {
    const n = ring.length;
    return [ring.reduce((s, p) => s + p[0], 0) / n, ring.reduce((s, p) => s + p[1], 0) / n];
  }
  let cx = 0, cz = 0;
  for (let i = 0, j = ring.length - 1; i < ring.length; j = i++) {
    const f = ring[j][0] * ring[i][1] - ring[i][0] * ring[j][1];
    cx += (ring[j][0] + ring[i][0]) * f;
    cz += (ring[j][1] + ring[i][1]) * f;
  }
  return [cx / (6 * a), cz / (6 * a)];
}

function segDist2(p, a, b) {
  const dx = b[0] - a[0], dz = b[1] - a[1];
  const len2 = dx * dx + dz * dz;
  let t = len2 ? ((p[0] - a[0]) * dx + (p[1] - a[1]) * dz) / len2 : 0;
  t = Math.max(0, Math.min(1, t));
  const q = [a[0] + t * dx, a[1] + t * dz];
  return { q, d2: (p[0] - q[0]) ** 2 + (p[1] - q[1]) ** 2 };
}

function dp(pts, tol2, out) {
  // Iterative Douglas–Peucker over an open polyline; keeps both endpoints.
  const keep = new Uint8Array(pts.length);
  keep[0] = keep[pts.length - 1] = 1;
  const stack = [[0, pts.length - 1]];
  while (stack.length) {
    const [s, e] = stack.pop();
    let best = -1, bestD = tol2;
    for (let i = s + 1; i < e; i++) {
      const { d2 } = segDist2(pts[i], pts[s], pts[e]);
      if (d2 > bestD) { bestD = d2; best = i; }
    }
    if (best >= 0) { keep[best] = 1; stack.push([s, best], [best, e]); }
  }
  for (let i = 0; i < pts.length; i++) if (keep[i]) out.push(pts[i]);
}

export function simplifyRing(ring, tolerance) {
  if (ring.length <= 3) return ring.slice();
  // Split at the point farthest from ring[0] so the ring becomes two polylines.
  let far = 1, farD = -1;
  for (let i = 1; i < ring.length; i++) {
    const d = (ring[i][0] - ring[0][0]) ** 2 + (ring[i][1] - ring[0][1]) ** 2;
    if (d > farD) { farD = d; far = i; }
  }
  const tol2 = tolerance * tolerance;
  const a = [], b = [];
  dp(ring.slice(0, far + 1), tol2, a);
  dp([...ring.slice(far), ring[0]], tol2, b);
  const out = [...a, ...b.slice(1, -1)];
  return out.length >= 3 ? out : ring.slice(0, 3);
}

export function pointInRing([x, z], ring) {
  let inside = false;
  for (let i = 0, j = ring.length - 1; i < ring.length; j = i++) {
    const [xi, zi] = ring[i], [xj, zj] = ring[j];
    if ((zi > z) !== (zj > z) && x < ((xj - xi) * (z - zi)) / (zj - zi) + xi) inside = !inside;
  }
  return inside;
}

export function principalAngle(ring) {
  let best = 0, bestLen = -1;
  for (let i = 0; i < ring.length; i++) {
    const a = ring[i], b = ring[(i + 1) % ring.length];
    const len = Math.hypot(b[0] - a[0], b[1] - a[1]);
    if (len > bestLen) { bestLen = len; best = Math.atan2(b[1] - a[1], b[0] - a[0]); }
  }
  best %= Math.PI;
  if (best < 0) best += Math.PI;
  return Math.abs(best - Math.PI) < 1e-9 ? 0 : best;
}

export function closestPointOnRing(p, ring) {
  let best = null, bestD2 = Infinity;
  for (let i = 0; i < ring.length; i++) {
    const { q, d2 } = segDist2(p, ring[i], ring[(i + 1) % ring.length]);
    if (d2 < bestD2) { bestD2 = d2; best = q; }
  }
  return { point: best, dist: Math.sqrt(bestD2) };
}
