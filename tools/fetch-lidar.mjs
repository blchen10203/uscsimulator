// Downloads USGS 3DEP LiDAR points for the campus bbox into tools/cache/lidar.bin (gitignored).
//
// Source: USGS 3DEP "CA_LosAngeles_1_B23" (2023 flight), public Entwine Point Tiles on AWS:
//   https://s3-us-west-2.amazonaws.com/usgs-lidar-public/CA_LosAngeles_1_B23/
// Points are not classified as buildings; we keep class 1 (unclassified), 2 (ground) and 6 (building).
//
// Usage: node tools/fetch-lidar.mjs [--force]
import { mkdir, writeFile, access } from 'node:fs/promises';
import { createLazPerf } from 'laz-perf';
import { BBOX } from '../src/shared/config.js';
import { toLocal } from '../src/shared/project.js';
import { mercToLocal, nodeIntersects } from './lib/lidar.js';

const BASE = 'https://s3-us-west-2.amazonaws.com/usgs-lidar-public/CA_LosAngeles_1_B23/';
const DEPTH = 11; // ~124 m nodes; measured on a Doheny sample to give a few points per m², plenty for roof fits
const KEEP = new Set([1, 2, 6]);
const PAD = 20; // metres around BBOX so ground rings around edge buildings have points
const OUT = new URL('./cache/lidar.bin', import.meta.url);
const UA = { 'User-Agent': 'usc-simulator-data-bake' };

if (!process.argv.includes('--force')) {
  try { await access(OUT); console.log('lidar.bin cached'); process.exit(0); } catch { /* fetch */ }
}

const R = 6378137;
const merc = (lon, lat) => [R * lon * Math.PI / 180, R * Math.log(Math.tan(Math.PI / 4 + lat * Math.PI / 360))];
const [mx0, my0] = merc(BBOX.west, BBOX.south), [mx1, my1] = merc(BBOX.east, BBOX.north);
const box = [mx0 - PAD * 1.25, my0 - PAD * 1.25, mx1 + PAD * 1.25, my1 + PAD * 1.25]; // mercator metres are ~1.2× ground metres here
const [lx0, lz1] = toLocal(BBOX.west, BBOX.south), [lx1, lz0] = toLocal(BBOX.east, BBOX.north);

const get = async (path, type) => {
  for (let i = 0; ; i++) {
    const res = await fetch(BASE + path, { headers: UA });
    if (res.ok) return type === 'json' ? res.json() : new Uint8Array(await res.arrayBuffer());
    if (i === 2) throw new Error(`${path}: ${res.status}`);
  }
};

const ept = await get('ept.json', 'json');
const keys = [];
async function walk(hkey) {
  const h = await get(`ept-hierarchy/${hkey}.json`, 'json');
  for (const [k, n] of Object.entries(h)) {
    if (+k.split('-')[0] > DEPTH || !nodeIntersects(ept.bounds, k, box)) continue;
    if (n === -1) { if (k !== hkey) await walk(k); } else keys.push(k);
  }
}
await walk('0-0-0-0');
console.log(`${keys.length} nodes to fetch`);

const L = await createLazPerf();
const chunks = [];
let kept = 0, done = 0;
function decode(buf) {
  const ptr = L._malloc(buf.length);
  L.HEAPU8.set(buf, ptr);
  const las = new L.LASZip();
  las.open(ptr, buf.length);
  const dv = new DataView(buf.buffer, buf.byteOffset);
  const fmt = buf[104] & 0x3f, plen = dv.getUint16(105, true);
  const [sx, sy, sz] = [131, 139, 147].map((o) => dv.getFloat64(o, true));
  const [ox, oy, oz] = [155, 163, 171].map((o) => dv.getFloat64(o, true));
  const n = las.getCount(), pp = L._malloc(plen), out = [];
  for (let i = 0; i < n; i++) {
    las.getPoint(pp);
    const p = new DataView(L.HEAPU8.buffer, pp, plen);
    const cls = fmt >= 6 ? p.getUint8(16) : p.getUint8(15) & 31;
    if (!KEEP.has(cls)) continue;
    const [x, z] = mercToLocal(p.getInt32(0, true) * sx + ox, p.getInt32(4, true) * sy + oy);
    if (x < lx0 - PAD || x > lx1 + PAD || z < lz0 - PAD || z > lz1 + PAD) continue;
    out.push(x, z, p.getInt32(8, true) * sz + oz, cls);
  }
  las.delete(); L._free(ptr); L._free(pp);
  return out;
}

const queue = keys.slice();
await Promise.all(Array.from({ length: 8 }, async () => {
  while (queue.length) {
    const k = queue.shift();
    const pts = decode(await get(`ept-data/${k}.laz`));
    chunks.push(Float32Array.from(pts));
    kept += pts.length / 4;
    if (++done % 20 === 0) console.log(`${done}/${keys.length} nodes, ${kept} points`);
  }
}));

const all = new Float32Array(kept * 4);
let o = 0;
for (const c of chunks) { all.set(c, o); o += c.length; }
await mkdir(new URL('./cache/', import.meta.url), { recursive: true });
await writeFile(OUT, Buffer.from(all.buffer));
const area = (lx1 - lx0 + 2 * PAD) * (lz1 - lz0 + 2 * PAD);
console.log(`lidar.bin: ${kept} points, ${(kept / area).toFixed(1)} pts/m², ${(all.byteLength / 1e6).toFixed(0)} MB`);
