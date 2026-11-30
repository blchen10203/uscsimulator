import { toLocal } from '../../src/shared/project.js';
import { ringArea, simplifyRing } from '../../src/shared/geometry.js';

const PATH_W = { footway: 3, path: 3, pedestrian: 3, cycleway: 3, steps: 3 };
const ROAD_W = { service: 5, living_street: 6, residential: 10, unclassified: 10, tertiary: 10, secondary: 16, primary: 16, trunk: 16 };
const MIN_AREA = 4;
const round = (v) => Math.round(v * 10) / 10 || 0; // || 0 turns -0 into 0
const pt = (g) => toLocal(g.lon, g.lat).map(round);

// Closed list of {lat,lon} → open ring of local [x,z], or null if degenerate.
function toRing(geometry) {
  if (!geometry || geometry.length < 4) return null;
  const pts = geometry.map(pt);
  const [a, b] = [pts[0], pts[pts.length - 1]];
  if (a[0] === b[0] && a[1] === b[1]) pts.pop();
  if (pts.length < 3) return null;
  const ring = simplifyRing(pts, 0.3);
  return ringArea(ring) < MIN_AREA ? null : ring;
}

// Join outer member ways end-to-end into closed rings.
function stitch(members) {
  const segs = members.filter((m) => m.role === 'outer' && m.geometry?.length).map((m) => m.geometry.slice());
  const same = (p, q) => p.lat === q.lat && p.lon === q.lon;
  const rings = [];
  while (segs.length) {
    let cur = segs.shift();
    let grown = true;
    while (!same(cur[0], cur[cur.length - 1]) && grown) {
      grown = false;
      for (let i = 0; i < segs.length; i++) {
        const s = segs[i], end = cur[cur.length - 1];
        if (same(s[0], end)) cur = cur.concat(s.slice(1));
        else if (same(s[s.length - 1], end)) cur = cur.concat(s.slice(0, -1).reverse());
        else continue;
        segs.splice(i, 1); grown = true; break;
      }
    }
    if (same(cur[0], cur[cur.length - 1])) rings.push(cur);
  }
  return rings;
}

function num(v) {
  if (v == null) return null;
  const n = parseFloat(v);
  if (!Number.isFinite(n)) return null;
  return /ft|'/.test(v) ? n * 0.3048 : n;
}

function octagon([x, z], r) {
  return Array.from({ length: 8 }, (_, i) => [round(x + r * Math.cos((i * Math.PI) / 4)), round(z + r * Math.sin((i * Math.PI) / 4))]);
}

export function parseOsm(json) {
  const out = { buildings: [], roads: [], paths: [], grass: [], plazas: [], water: [], trees: [], lamps: [], benches: [] };
  for (const e of json.elements) {
    const t = e.tags || {};
    if (e.type === 'node') {
      if (t.natural === 'tree') out.trees.push(pt(e));
      else if (t.highway === 'street_lamp') out.lamps.push(pt(e));
      else if (t.amenity === 'bench') out.benches.push([...pt(e), ((num(t.direction) || 0) * Math.PI) / 180]);
      else if (t.amenity === 'fountain') out.water.push(octagon(pt(e), 2.5));
      continue;
    }
    if (t.building) {
      const rings = e.type === 'relation' ? stitch(e.members || []).map(toRing) : [toRing(e.geometry)];
      const id = (e.type === 'relation' ? 'r' : 'w') + e.id;
      rings.filter(Boolean).forEach((ring, i) => out.buildings.push({
        id: i ? `${id}_${i}` : id, name: t.name || null, kind: t.building, levels: num(t['building:levels']), height: num(t.height), ring,
      }));
      continue;
    }
    if (e.type !== 'way') continue;
    if (t.tunnel === 'yes' || t.indoor) continue;
    if (t.highway && (t.area === 'yes' || t['area:highway'])) { const r = toRing(e.geometry); if (r) out.plazas.push(r); continue; }
    if (t['area:highway'] || t.place === 'square') { const r = toRing(e.geometry); if (r) out.plazas.push(r); continue; }
    if (t.highway) {
      const pts = (e.geometry || []).map(pt);
      if (pts.length < 2) continue;
      if (PATH_W[t.highway]) out.paths.push({ w: PATH_W[t.highway], pts });
      else if (ROAD_W[t.highway]) out.roads.push({ w: ROAD_W[t.highway], pts });
      continue;
    }
    if (/^(park|pitch|garden)$/.test(t.leisure || '') || t.landuse === 'grass') { const r = toRing(e.geometry); if (r) out.grass.push(r); continue; }
    if (t.amenity === 'fountain') { const r = toRing(e.geometry); if (r) out.water.push(r); }
  }
  return out;
}
