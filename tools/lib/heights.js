import { toLocal } from '../../src/shared/project.js';
import { pointInRing, ringCentroid } from '../../src/shared/geometry.js';

const FT = 0.3048;
const round = (v) => Math.round(v * 10) / 10;

// Priority: OSM height → tallest LA County outline whose centroid is inside → levels × 3.5 → 8 m.
export function assignHeights(buildings, laFeatures) {
  const la = laFeatures
    .filter((f) => f.properties.CODE !== 'Courtyard' && f.properties.HEIGHT > 0 && f.geometry?.type === 'Polygon')
    .map((f) => ({ c: ringCentroid(f.geometry.coordinates[0].slice(0, -1).map(([lon, lat]) => toLocal(lon, lat))), h: f.properties.HEIGHT * FT }));
  return buildings.map(({ id, name, levels, height, ring }) => {
    let h = height;
    if (!(h > 0)) {
      const hits = la.filter((f) => pointInRing(f.c, ring)).map((f) => f.h);
      h = hits.length ? Math.max(...hits) : levels > 0 ? levels * 3.5 : 8;
    }
    return { id, name, h: round(h), ring };
  });
}
