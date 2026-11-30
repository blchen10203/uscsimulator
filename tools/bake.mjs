// Bakes tools/cache/* into public/data/*.json. Run `npm run fetch-data` first.
import { readFile, writeFile, mkdir } from 'node:fs/promises';
import { parseOsm } from './lib/osm.js';
import { assignHeights } from './lib/heights.js';
import { toLocal } from '../src/shared/project.js';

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
const areas = [...named, ...(await read('./areas.src.json')).areas];

const files = {
  'buildings.json': { v: 1, buildings: assignHeights(osm.buildings, la) },
  'ground.json': { v: 1, roads: osm.roads, paths: osm.paths, grass: osm.grass, plazas: osm.plazas, water: osm.water },
  'trees.json': { v: 1, trees: osm.trees, lamps: osm.lamps, benches: osm.benches.map(([x, z, a]) => [x, z, Math.round(a * 100) / 100]) },
  'areas.json': { v: 1, areas },
};

await mkdir(OUT, { recursive: true });
for (const [name, data] of Object.entries(files)) await writeFile(new URL(name, OUT), JSON.stringify(data));
console.log(`buildings ${files['buildings.json'].buildings.length}, roads ${osm.roads.length}, paths ${osm.paths.length}, grass ${osm.grass.length}, plazas ${osm.plazas.length}, water ${osm.water.length}, trees ${osm.trees.length}, lamps ${osm.lamps.length}, benches ${osm.benches.length}, areas ${areas.length}`);
