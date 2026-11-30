import * as THREE from 'three';
import { Parts, box, pyramid, archWall, cylinder, at } from './kit.js';

// USC Village clock tower: tall brick tower with clock faces, open belfry and a tile pyramid roof.
const T = 7, H = 30;
export default {
  id: 'village-clock-tower',
  match: null,
  at: null,
  local: [30, -548],
  face: [28, -525], // towards the Village fountain
  footprint: [[-T / 2, -T / 2], [T / 2, -T / 2], [T / 2, T / 2], [-T / 2, T / 2]],
  build() {
    const p = new Parts();
    p.add(box(T + 1, 2, T + 1), 'stone');
    p.add(box(T, H, T), 'brick');
    p.add(box(T + 0.8, 0.8, T + 0.8, 0, H - 8), 'stone');
    p.add(box(T + 0.8, 0.8, T + 0.8, 0, H), 'stone');
    for (const ry of [0, Math.PI / 2, Math.PI, -Math.PI / 2]) {
      const sx = Math.sin(ry), sz = Math.cos(ry);
      p.add(at(cylinder(2.2, 0.3, 0, 0, 0, 20), { rx: Math.PI / 2, ry, x: sx * (T / 2 + 0.1), y: H - 11, z: sz * (T / 2 + 0.1) }), 'stone');
      p.add(at(new THREE.BoxGeometry(0.15, 1.6, 0.1), { ry, x: sx * (T / 2 + 0.3), y: H - 10.5, z: sz * (T / 2 + 0.3) }), 'dark');
      p.add(archWall(T - 1, 6, 0.4, 2, 2, 5, sx * (T / 2 + 0.2), H - 7, sz * (T / 2 + 0.2), ry), 'stone');
    }
    p.add(box(T - 1.5, 6, T - 1.5, 0, H - 7), 'dark');
    p.add(pyramid(T + 2, T + 2, 8, 0, H + 0.8), 'roof');
    return p.group();
  },
};
