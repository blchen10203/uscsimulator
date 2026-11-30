import * as THREE from 'three';
import { principalAngle } from '../../shared/geometry.js';
import { toLocal } from '../../shared/project.js';
import tommyTrojan from './tommyTrojan.js';
import doheny from './doheny.js';
import bovard from './bovard.js';
import mudd from './mudd.js';
import leavey from './leavey.js';
import villageClockTower from './villageClockTower.js';
import coliseum from './coliseum.js';
import { dohenyFountain, villageFountain } from './fountain.js';

export const LANDMARKS = [tommyTrojan, doheny, bovard, mudd, leavey, villageClockTower, dohenyFountain, villageFountain, coliseum];

// Centre, size and angle of a footprint's bounding box along its longest edge.
function frame(ring) {
  const a = principalAngle(ring), c = Math.cos(a), s = Math.sin(a);
  const u = ring.map(([x, z]) => x * c + z * s), v = ring.map(([x, z]) => -x * s + z * c);
  const [u0, u1, v0, v1] = [Math.min(...u), Math.max(...u), Math.min(...v), Math.max(...v)];
  const cu = (u0 + u1) / 2, cv = (v0 + v1) / 2;
  return { angle: a, centroid: [cu * c - cv * s, cu * s + cv * c], size: [u1 - u0, v1 - v0] };
}

// Places each landmark: on its matched building (which it replaces) or at fixed lon/lat.
// Models are built with their long side on local x and their front on local +z.
export function placeLandmarks(buildings, landmarks = LANDMARKS) {
  const group = new THREE.Group();
  const replacedIds = new Set();
  const extraRings = []; // collision rings for landmarks that are not replacing a building
  for (const lm of landmarks) {
    let ctx;
    if (lm.match) {
      const b = buildings.find((x) => lm.match.test(x.name || ''));
      if (!b) { console.warn(`Landmark ${lm.id}: no building matches ${lm.match}`); continue; }
      ctx = { ring: b.ring, height: b.h, ...frame(b.ring) };
      replacedIds.add(b.id);
    } else {
      ctx = { ring: null, height: null, angle: 0, centroid: lm.local || toLocal(...lm.at), size: null };
    }
    // Of the four sides, turn the model's front (+z) to the one facing `face`; a quarter turn swaps width and depth.
    let ry = -ctx.angle;
    if (lm.face && !ctx.ring) {
      ry = Math.atan2(lm.face[0] - ctx.centroid[0], lm.face[1] - ctx.centroid[1]); // point landmarks turn exactly
    } else if (lm.face) {
      let best = -Infinity, bestK = 0;
      for (let k = 0; k < 4; k++) {
        const r = -ctx.angle + (k * Math.PI) / 2;
        const d = Math.sin(r) * (lm.face[0] - ctx.centroid[0]) + Math.cos(r) * (lm.face[1] - ctx.centroid[1]);
        if (d > best) { best = d; bestK = k; }
      }
      ry = -ctx.angle + (bestK * Math.PI) / 2;
      if (bestK % 2 && ctx.size) ctx.size = [ctx.size[1], ctx.size[0]];
    }
    const obj = lm.build(ctx);
    obj.name = lm.id;
    obj.position.set(ctx.centroid[0], 0, ctx.centroid[1]);
    obj.rotation.y = ry;
    obj.updateMatrix();
    group.add(obj);
    if (lm.footprint) {
      const c = Math.cos(ry), s = Math.sin(ry);
      extraRings.push(lm.footprint.map(([x, z]) => [ctx.centroid[0] + x * c + z * s, ctx.centroid[1] - x * s + z * c]));
    }
  }
  return { group, replacedIds, extraRings };
}
