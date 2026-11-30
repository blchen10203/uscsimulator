import { BBOX } from '../shared/config.js';
import { toLocal } from '../shared/project.js';
import { pointInRing, closestPointOnRing } from '../shared/geometry.js';

export function boundsRing(inset = 5) {
  const [x0, z1] = toLocal(BBOX.west, BBOX.south);
  const [x1, z0] = toLocal(BBOX.east, BBOX.north);
  return [[x0 + inset, z0 + inset], [x1 - inset, z0 + inset], [x1 - inset, z1 - inset], [x0 + inset, z1 - inset]];
}

// Keeps a circle inside the (convex) ring.
export function createBoundsCollider(ring) {
  return {
    resolve(p, r) {
      const inside = pointInRing(p, ring);
      const { point, dist } = closestPointOnRing(p, ring);
      if (inside && dist >= r) return p;
      const dx = inside ? p[0] - point[0] : point[0] - p[0];
      const dz = inside ? p[1] - point[1] : point[1] - p[1];
      const l = Math.hypot(dx, dz) || 1;
      return [point[0] + (dx / l) * r, point[1] + (dz / l) * r];
    },
  };
}
