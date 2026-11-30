// Downloads raw map data for the campus bbox into tools/cache/ (gitignored).
//
// Sources:
//  - OpenStreetMap via Overpass: https://overpass-api.de/api/interpreter
//  - LA County LARIAC building outlines (2014), layer 1:
//    https://services.arcgis.com/RmCCgQtiZLDCtblq/arcgis/rest/services/Countywide_Building_Outlines/FeatureServer/1
//    Height field: HEIGHT, in feet. 2014 data, so newer buildings (e.g. USC Village) come from OSM only.
//
// Usage: node tools/fetch-data.mjs [--force]
import { mkdir, writeFile, access } from 'node:fs/promises';
import { BBOX } from '../src/shared/config.js';

const CACHE = new URL('./cache/', import.meta.url);
const UA = { 'User-Agent': 'usc-simulator-data-bake' };
const force = process.argv.includes('--force');
const { south: S, west: W, north: N, east: E } = BBOX;
const bb = `${S},${W},${N},${E}`;

const overpass = `[out:json][timeout:120];(
way["building"](${bb});relation["building"](${bb});
way["highway"](${bb});
way["leisure"~"park|pitch|garden"](${bb});way["landuse"="grass"](${bb});
way["area:highway"](${bb});way["place"="square"](${bb});
way["amenity"="fountain"](${bb});node["amenity"="fountain"](${bb});
node["natural"="tree"](${bb});node["highway"="street_lamp"](${bb});node["amenity"="bench"](${bb});
);out geom;`;

const LA = 'https://services.arcgis.com/RmCCgQtiZLDCtblq/arcgis/rest/services/Countywide_Building_Outlines/FeatureServer/1/query';

async function exists(url) {
  try { await access(url); return true; } catch { return false; }
}

async function fetchOsm() {
  const out = new URL('osm.json', CACHE);
  if (!force && await exists(out)) return console.log('osm.json cached');
  const res = await fetch('https://overpass-api.de/api/interpreter', {
    method: 'POST',
    headers: { ...UA, 'Content-Type': 'application/x-www-form-urlencoded' },
    body: 'data=' + encodeURIComponent(overpass),
  });
  if (!res.ok) throw new Error(`Overpass ${res.status}: ${await res.text()}`);
  const json = await res.json();
  await writeFile(out, JSON.stringify(json));
  console.log(`osm.json: ${json.elements.length} elements`);
}

async function fetchLa() {
  const out = new URL('la-buildings.geojson', CACHE);
  if (!force && await exists(out)) return console.log('la-buildings.geojson cached');
  const features = [];
  for (let offset = 0; ; offset += 2000) {
    const q = new URLSearchParams({
      where: "STATUS <> 'Destroyed'", geometry: `${W},${S},${E},${N}`, geometryType: 'esriGeometryEnvelope',
      inSR: '4326', outSR: '4326', spatialRel: 'esriSpatialRelIntersects',
      outFields: 'OBJECTID,CODE,HEIGHT', resultOffset: String(offset), resultRecordCount: '2000', f: 'geojson',
    });
    const res = await fetch(`${LA}?${q}`, { headers: UA });
    if (!res.ok) throw new Error(`LA County ${res.status}`);
    const page = await res.json();
    if (page.error) throw new Error(`LA County: ${JSON.stringify(page.error)}`);
    features.push(...page.features);
    if (page.features.length < 2000) break;
  }
  await writeFile(out, JSON.stringify({ type: 'FeatureCollection', features }));
  console.log(`la-buildings.geojson: ${features.length} features`);
}

await mkdir(CACHE, { recursive: true });
await fetchOsm();
await fetchLa();
