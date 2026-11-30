import { readFile } from 'node:fs/promises';
import { toLocal } from '../../src/shared/project.js';

const R = 6378137;
const DEG = 180 / Math.PI;

// Web Mercator (EPSG:3857) metres → local [x east, z south] metres.
export function mercToLocal(mx, my) {
  return toLocal((mx / R) * DEG, (2 * Math.atan(Math.exp(my / R)) - Math.PI / 2) * DEG);
}

// Does EPT node `key` (D-X-Y-Z) overlap the x/y `box` [x0, y0, x1, y1]?
export function nodeIntersects(bounds, key, [x0, y0, x1, y1]) {
  const [d, X, Y] = key.split('-').map(Number);
  const size = (bounds[3] - bounds[0]) / 2 ** d;
  const nx = bounds[0] + X * size, ny = bounds[1] + Y * size;
  return nx <= x1 && nx + size >= x0 && ny <= y1 && ny + size >= y0;
}

// tools/cache/lidar.bin: Float32 records [x, z, y (m above sea level), class].
export async function readLidar(url) {
  const buf = await readFile(url);
  return new Float32Array(buf.buffer, buf.byteOffset, buf.byteLength / 4);
}
