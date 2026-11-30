import { Parts, box, pyramid, gable, archWall, windowRow } from './kit.js';

// Mudd Hall of Philosophy: cloister around a courtyard, slender tower with a pyramid roof at a front corner.
export default {
  id: 'mudd',
  match: /^Mudd Hall$/i,
  at: null,
  face: [-60, 185], // towards Trousdale
  build({ size: [L, W] }) {
    const p = new Parts();
    const H = 9, D = 9;
    const wings = [
      [L, D, 0, W / 2 - D / 2, 0], [L, D, 0, -W / 2 + D / 2, 0],
      [W - 2 * D, D, L / 2 - D / 2, 0, Math.PI / 2], [W - 2 * D, D, -L / 2 + D / 2, 0, Math.PI / 2],
    ];
    for (const [len, dep, x, z, ry] of wings) {
      const rot = ry ? [dep, len] : [len, dep];
      p.add(box(rot[0], H, rot[1], x, 0, z), 'brick');
      p.add(gable(len + 1, dep + 1, 3.5, x, H, z, ry), 'roof');
    }
    windowRow(p, L - 6, 3, W / 2 + 0.05, { every: 4, h: 3 });
    // Courtyard arcades on the two long wings.
    p.add(archWall(L - 2 * D, 5, 1, 9, 2.4, 4.2, 0, 0, W / 2 - D - 0.6), 'stone');
    p.add(archWall(L - 2 * D, 5, 1, 9, 2.4, 4.2, 0, 0, -W / 2 + D + 0.6), 'stone');

    // Tower on the front-left corner.
    const T = 7, TH = 36, tx = -L / 2 + T / 2, tz = W / 2 - T / 2;
    p.add(box(T, TH, T, tx, 0, tz), 'brick');
    p.add(box(T + 0.6, 1, T + 0.6, tx, TH - 7, tz), 'stone');
    for (const [dx, dz, ry] of [[0, T / 2 + 0.2, 0], [0, -T / 2 - 0.2, 0], [T / 2 + 0.2, 0, Math.PI / 2], [-T / 2 - 0.2, 0, Math.PI / 2]]) {
      p.add(archWall(T - 1.5, 5, 0.4, 2, 1.6, 4, tx + dx, TH - 6, tz + dz, ry), 'stone');
    }
    p.add(box(T - 2, 5, T - 2, tx, TH - 6, tz), 'dark');
    p.add(pyramid(T + 1.4, T + 1.4, 9, tx, TH, tz), 'roof');
    return p.group();
  },
};
