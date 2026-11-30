// Bakes tools/cache/* into public/data/*.json. Run `npm run fetch-data` first.
import { readFile, writeFile, mkdir } from 'node:fs/promises';
import { parseOsm } from './lib/osm.js';
import { assignHeights } from './lib/heights.js';
import { toLocal } from '../src/shared/project.js';

const read = async (p) => JSON.parse(await readFile(new URL(p, import.meta.url), 'utf8'));
const OUT = new URL('../public/data/', import.meta.url);
const round = (v) => Math.round(v * 10) / 10 || 0;

const osm = parseOsm(await read('./cache/osm.json'));
const la = (await read('./cache/la-buildings.geojson')).features;
const areas = (await read('./areas.src.json')).areas.map(({ name, sub, ring }) => ({
  name, sub, ring: ring.map(([lon, lat]) => toLocal(lon, lat).map(round)),
}));

const files = {
  'buildings.json': { v: 1, buildings: assignHeights(osm.buildings, la) },
  'ground.json': { v: 1, roads: osm.roads, paths: osm.paths, grass: osm.grass, plazas: osm.plazas, water: osm.water },
  'trees.json': { v: 1, trees: osm.trees, lamps: osm.lamps, benches: osm.benches.map(([x, z, a]) => [x, z, Math.round(a * 100) / 100]) },
  'areas.json': { v: 1, areas },
};

await mkdir(OUT, { recursive: true });
for (const [name, data] of Object.entries(files)) await writeFile(new URL(name, OUT), JSON.stringify(data));
console.log(`buildings ${files['buildings.json'].buildings.length}, roads ${osm.roads.length}, paths ${osm.paths.length}, grass ${osm.grass.length}, plazas ${osm.plazas.length}, water ${osm.water.length}, trees ${osm.trees.length}, lamps ${osm.lamps.length}, benches ${osm.benches.length}, areas ${areas.length}`);
