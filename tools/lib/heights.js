import { toLocal } from '../../src/shared/project.js';
import { pointInRing, ringCentroid } from '../../src/shared/geometry.js';

const FT = 0.3048;
const round = (v) => Math.round(v * 10) / 10;

// Priority: OSM height → LiDAR top → tallest LA County outline whose centroid is inside → levels × 3.5 → 8 m.
// `roofs[i]` is fitRoof's result for buildings[i] (or null); its shape is kept unless it disagrees with OSM height.
export function assignHeights(buildings, laFeatures, roofs = []) {
  const la = laFeatures
    .filter((f) => f.properties.CODE !== 'Courtyard' && f.properties.HEIGHT > 0 && f.geometry?.type === 'Polygon')
    .map((f) => ({ c: ringCentroid(f.geometry.coordinates[0].slice(0, -1).map(([lon, lat]) => toLocal(lon, lat))), h: f.properties.HEIGHT * FT }));
  return buildings.map(({ id, name, kind, levels, height, ring }, i) => {
    let h = height, fit = roofs[i];
    if (fit && h > 0 && Math.abs(fit.top - h) > Math.max(5, 0.3 * h)) fit = null; // shortcut: treat as a different structure (e.g. a tower part), trust OSM
    if (!(h > 0) && fit) h = fit.top;
    if (!(h > 0)) {
      const hits = la.filter((f) => pointInRing(f.c, ring)).map((f) => f.h);
      h = hits.length ? Math.max(...hits) : levels > 0 ? levels * 3.5 : 8;
    }
    const out = { id, name, kind, h: round(h), ring };
    if (fit) { const { top, ...roof } = fit; out.roof = roof; }
    return out;
  });
}
