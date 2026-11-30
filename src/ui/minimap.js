import { boundsRing } from '../world/bounds.js';

const PX_PER_M = 0.8;
const SIZE = 160; // css px

// North-up circular minimap. The whole campus is drawn once to an offscreen canvas.
export function createMinimap(root, buildings, ground) {
  const b = boundsRing(0);
  const x0 = Math.min(...b.map((p) => p[0])), z0 = Math.min(...b.map((p) => p[1]));
  const W = Math.ceil((Math.max(...b.map((p) => p[0])) - x0) * PX_PER_M);
  const H = Math.ceil((Math.max(...b.map((p) => p[1])) - z0) * PX_PER_M);
  const map = document.createElement('canvas');
  map.width = W; map.height = H;
  const m = map.getContext('2d');
  const tx = (x) => (x - x0) * PX_PER_M, tz = (z) => (z - z0) * PX_PER_M;
  const poly = (ring) => { m.beginPath(); ring.forEach(([x, z], i) => (i ? m.lineTo(tx(x), tz(z)) : m.moveTo(tx(x), tz(z)))); m.closePath(); m.fill(); };
  const line = (pts, w) => { m.lineWidth = w * PX_PER_M; m.beginPath(); pts.forEach(([x, z], i) => (i ? m.lineTo(tx(x), tz(z)) : m.moveTo(tx(x), tz(z)))); m.stroke(); };
  m.fillStyle = '#cfc4ae'; m.fillRect(0, 0, W, H);
  m.fillStyle = '#7fa860'; ground.grass.forEach(poly);
  m.fillStyle = '#e3d7c0'; ground.plazas.forEach(poly);
  m.lineCap = 'round';
  m.strokeStyle = '#5a5a60'; ground.roads.forEach((r) => line(r.pts, r.w));
  m.strokeStyle = '#efe6d4'; ground.paths.forEach((p) => line(p.pts, p.w + 1));
  m.fillStyle = '#6fa8d0'; ground.water.forEach(poly);
  m.fillStyle = '#9a4a36'; buildings.forEach((bd) => poly(bd.ring));

  const wrap = document.createElement('div');
  wrap.className = 'minimap';
  wrap.innerHTML = `<canvas width="${SIZE * 2}" height="${SIZE * 2}"></canvas><div class="minimap-label"><b></b><span></span></div>`;
  root.append(wrap);
  const c = wrap.querySelector('canvas').getContext('2d');
  const [nameEl, subEl] = wrap.querySelector('.minimap-label').children;

  return {
    el: wrap,
    update(pos, heading) {
      const s = SIZE * 2;
      c.clearRect(0, 0, s, s);
      c.save();
      c.beginPath(); c.arc(s / 2, s / 2, s / 2, 0, Math.PI * 2); c.clip();
      c.fillStyle = '#cfc4ae'; c.fillRect(0, 0, s, s);
      c.drawImage(map, tx(pos[0]) - s / 2, tz(pos[1]) - s / 2, s, s, 0, 0, s, s);
      c.translate(s / 2, s / 2);
      c.rotate(Math.PI - heading); // canvas "up" is north (−z); heading is atan2(dx, dz)
      c.fillStyle = '#ffcc00'; c.strokeStyle = '#990000'; c.lineWidth = 3;
      c.beginPath(); c.moveTo(0, -14); c.lineTo(10, 11); c.lineTo(0, 5); c.lineTo(-10, 11); c.closePath(); c.fill(); c.stroke();
      c.restore();
    },
    setArea(area) {
      nameEl.textContent = area?.name ?? '';
      subEl.textContent = area?.sub ?? '';
    },
  };
}
