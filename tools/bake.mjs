// Bakes tools/cache/* into public/data/*.json. Run `npm run fetch-data` first.
import { readFile, writeFile, mkdir } from 'node:fs/promises';
import { parseOsm } from './lib/osm.js';
import { assignHeights } from './lib/heights.js';
import { readLidar } from './lib/lidar.js';
import { fitRoof } from './lib/roofs.js';
import { buildStyles } from './lib/styles.js';
import { toLocal } from '../src/shared/project.js';
import { pointInRing, ringCentroid } from '../src/shared/geometry.js';

const read = async (p) => JSON.parse(await readFile(new URL(p, import.meta.url), 'utf8'));
const OUT = new URL('../public/data/', import.meta.url);
const round = (v) => Math.round(v * 10) / 10 || 0;

const raw = await read('./cache/osm.json');
const osm = parseOsm(raw);
const la = (await read('./cache/la-buildings.geojson')).features;

// Named open spaces from OSM first (most specific), then the hand-drawn zones.
const isPlace = (t) => /^(park|pitch|garden)$/.test(t.leisure || '') || t.landuse === 'grass' || t.place === 'square' || (t.highway === 'pedestrian' && t.area === 'yes') || t.landcover === 'grass';
const named = raw.elements
  .filter((e) => e.type === 'way' && e.tags?.name && !e.tags.building && isPlace(e.tags) && e.geometry?.length >= 4)
  .map((e) => ({ name: e.tags.name, sub: /Exposition|Rose Garden/i.test(e.tags.name) ? 'Exposition Park' : 'USC', ring: e.geometry.slice(0, -1).map((p) => toLocal(p.lon, p.lat).map(round)) }));
const hand = (await read('./areas.src.json')).areas;
const areas = [...named, ...hand];

// LiDAR roofs: index points in 20 m cells so each building only looks at points near it.
const lidar = await readLidar(new URL('./cache/lidar.bin', import.meta.url));
const CELL = 20, cells = new Map();
for (let i = 0; i < lidar.length; i += 4) {
  const k = `${Math.floor(lidar[i] / CELL)},${Math.floor(lidar[i + 1] / CELL)}`;
  if (!cells.has(k)) cells.set(k, []);
  cells.get(k).push(i);
}
function near(ring, pad = 16) {
  const xs = ring.map((p) => p[0]), zs = ring.map((p) => p[1]);
  const out = [];
  for (let cx = Math.floor((Math.min(...xs) - pad) / CELL); cx <= Math.floor((Math.max(...xs) + pad) / CELL); cx++)
    for (let cz = Math.floor((Math.min(...zs) - pad) / CELL); cz <= Math.floor((Math.max(...zs) + pad) / CELL); cz++)
      for (const i of cells.get(`${cx},${cz}`) || []) out.push(lidar[i], lidar[i + 1], lidar[i + 2], lidar[i + 3]);
  return Float32Array.from(out);
}
const roofs = osm.buildings.map((b) => fitRoof(b.ring, near(b.ring)));

// shortcut: USC Village (2017) is newer than the LA County outlines; without LiDAR or OSM heights,
// Village buildings default to 18 m (about five storeys).
const village = hand.find((a) => a.name === 'USC Village').ring;
const buildings = assignHeights(osm.buildings, la, roofs).map((b, i) =>
  !(osm.buildings[i].height > 0) && !roofs[i] && b.h < 15 && pointInRing(ringCentroid(b.ring), village) ? { ...b, h: 18 } : b);
const shapes = {};
for (const b of buildings) shapes[b.roof?.shape || 'none'] = (shapes[b.roof?.shape || 'none'] || 0) + 1;
console.log('roofs', JSON.stringify(shapes));

const campus = hand.find((a) => a.name === 'University Park').ring;
const zone = (ring) => { const c = ringCentroid(ring); return pointInRing(c, village) ? 'village' : pointInRing(c, campus) ? 'campus' : null; };
const { styles, keys } = buildStyles(buildings.map((b) => ({ ...b, zone: zone(b.ring) })), await read('./styles.src.json'));
keys.forEach((k, i) => { buildings[i].style = k; delete buildings[i].kind; });
const used = {};
for (const k of keys) used[k] = (used[k] || 0) + 1;
console.log('styles', JSON.stringify(used));

const files = {
  'buildings.json': { v: 2, styles, buildings },
  'ground.json': { v: 1, roads: osm.roads, paths: osm.paths, grass: osm.grass, plazas: osm.plazas, water: osm.water },
  'trees.json': { v: 1, trees: osm.trees, lamps: osm.lamps, benches: osm.benches.map(([x, z, a]) => [x, z, Math.round(a * 100) / 100]) },
  'areas.json': { v: 1, areas },
};

await mkdir(OUT, { recursive: true });
for (const [name, data] of Object.entries(files)) await writeFile(new URL(name, OUT), JSON.stringify(data));
console.log(`buildings ${files['buildings.json'].buildings.length}, roads ${osm.roads.length}, paths ${osm.paths.length}, grass ${osm.grass.length}, plazas ${osm.plazas.length}, water ${osm.water.length}, trees ${osm.trees.length}, lamps ${osm.lamps.length}, benches ${osm.benches.length}, areas ${areas.length}`);
