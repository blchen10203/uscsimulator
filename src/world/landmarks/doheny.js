import * as THREE from 'three';
import { Parts, box, pyramid, gable, archWall, windowRow, at } from './kit.js';

// Doheny Library: brick and stone Italian Romanesque block, three tall entry arches, octagonal tile-roofed tower.
export default {
  id: 'doheny',
  match: /Doheny/i,
  at: null,
  face: [80, 5], // towards Doheny (Prentiss) Fountain
  build({ size: [L, W] }) {
    const p = new Parts();
    const H = 16;
    p.add(box(L, 2.5, W), 'stone');
    p.add(box(L - 0.2, H - 2.5, W - 0.2, 0, 2.5), 'brick');
    p.add(box(L + 0.6, 0.8, W + 0.6, 0, H - 0.8), 'stone');
    p.add(pyramid(L + 2, W + 2, 6, 0, H), 'roof');
    for (const z of [W / 2 + 0.05, -W / 2 - 0.05]) {
      windowRow(p, L - 8, 3.5, z, { every: 5, h: 4 });
      windowRow(p, L - 8, 10, z, { every: 5, h: 3.5 });
    }

    // Entry pavilion with three tall arches.
    const EW = 24, ED = 6, EH = 19, ez = W / 2 + ED / 2 - 1;
    p.add(archWall(EW, EH, ED, 3, 5, 12, 0, 0, ez), 'stone');
    p.add(box(EW - 2, 13, 0.3, 0, 0, ez - ED / 2 + 0.5), 'dark');
    p.add(gable(EW + 1, ED + 1, 5, 0, EH, ez), 'roof');
    p.add(at(new THREE.CylinderGeometry(2.2, 2.2, 0.3, 16), { rx: Math.PI / 2, y: 15.5, z: ez + ED / 2 + 0.1 }), 'dark');

    // Octagonal tower behind the entry.
    const tz = W / 2 - 9;
    p.add(at(new THREE.CylinderGeometry(5.2, 5.6, 18, 8), { y: H + 9 - 4, z: tz }), 'brick');
    p.add(at(new THREE.CylinderGeometry(5.9, 5.9, 1, 8), { y: H + 14.5, z: tz }), 'stone');
    p.add(at(new THREE.ConeGeometry(6.4, 7, 8), { y: H + 18.5, z: tz }), 'roof');
    return p.group();
  },
};
