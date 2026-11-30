// Usage: node tools/gzsize.mjs <dir> — prints gzip size of each file and the total, in bytes.
import { readdirSync, readFileSync, statSync } from 'node:fs';
import { join } from 'node:path';
import { gzipSync } from 'node:zlib';

const walk = (d) => readdirSync(d).flatMap((f) => (statSync(join(d, f)).isDirectory() ? walk(join(d, f)) : [join(d, f)]));
let total = 0;
for (const f of walk(process.argv[2] || '.')) {
  const n = gzipSync(readFileSync(f)).length;
  total += n;
  console.log(String(n).padStart(10), f);
}
console.log(String(total).padStart(10), 'TOTAL');
