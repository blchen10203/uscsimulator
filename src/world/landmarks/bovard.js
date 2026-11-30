import { Parts, box, pyramid, archWall, windowRow, cylinder, at } from './kit.js';

// Bovard Auditorium: Romanesque brick hall with a tall central clock tower on the front (+z).
export default {
  id: 'bovard',
  match: /^Bovard Administration Building$/i,
  at: null,
  face: [0, 0], // towards Tommy Trojan
  build({ size: [L, W], height }) {
    const p = new Parts();
    const H = 14;
    p.add(box(L, H, W), 'brick');
    p.add(box(L + 0.4, 1.2, W + 0.4), 'stone');
    p.add(pyramid(L + 2, W + 2, 7, 0, H), 'roof');
    windowRow(p, L - 6, 2.5, W / 2 + 0.05, { every: 4.5, h: 3.2 });
    windowRow(p, L - 6, 8, W / 2 + 0.05, { every: 4.5, h: 3.6 });
    windowRow(p, L - 6, 2.5, -W / 2 - 0.05, { every: 4.5, h: 3.2 });

    const T = 11, top = Math.max(height, 34) - 9;
    const tz = W / 2 - T / 2 + 3;
    p.add(box(T, top, T, 0, 0, tz), 'brick');
    p.add(box(T + 1, 1, T + 1, 0, top - 1, tz), 'stone');
    p.add(pyramid(T + 1.5, T + 1.5, 9, 0, top, tz), 'roof');
    p.add(archWall(T - 2, 9, 0.6, 1, 5, 8, 0, 0, tz + T / 2 + 0.3), 'stone');
    p.add(box(4.6, 7.6, 0.2, 0, 0, tz + T / 2 + 0.05), 'dark');
    for (const [x, z, ry] of [[0, T / 2, 0], [0, -T / 2, Math.PI], [T / 2, 0, Math.PI / 2], [-T / 2, 0, -Math.PI / 2]]) {
      p.add(at(cylinder(1.8, 0.25), { rx: Math.PI / 2, ry, x, y: top - 4, z: tz + z + Math.cos(ry) * 0.1 }), 'stone');
      p.add(archWall(T - 3, 4, 0.4, 2, 2.2, 3.6, x * 1.02, top - 9, tz + z * 1.02, ry), 'stone');
    }
    return p.group();
  },
};
