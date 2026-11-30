import * as THREE from 'three';
import { Parts, box, archWall, cylinder, at } from './kit.js';

// LA Memorial Coliseum, as low-detail backdrop beyond the south edge: oval bowl plus the peristyle arches and torch.
export default {
  id: 'coliseum',
  match: null,
  at: [-118.2879, 34.0141],
  face: [0, 0], // peristyle turned towards campus
  build() {
    const p = new Parts();
    const RX = 150, RZ = 100, H = 24;
    const bowl = new THREE.CylinderGeometry(1, 1.12, H, 40, 1, true);
    p.add(at(bowl, { y: H / 2, sx: RZ, sz: RX }), 'stone');
    p.add(at(new THREE.TorusGeometry(1, 0.03, 4, 40), { y: H, rx: Math.PI / 2, sx: RZ, sy: RX }), 'stone');
    // Peristyle on the end facing campus (+z after placement).
    const W = 90, PH = 26, z = RX - 8;
    p.add(archWall(W, PH, 4, 13, 4.6, 19, 0, 0, z), 'stone');
    p.add(box(W + 4, 3, 6, 0, PH, z), 'stone');
    p.add(archWall(26, 14, 4, 1, 14, 13, 0, PH + 3, z), 'stone');
    p.add(cylinder(1.6, 3, 0, PH + 17, z, 10), 'bronze');
    p.add(at(new THREE.ConeGeometry(1.5, 3, 8), { y: PH + 21.5, z }), '#f0a040');
    return p.group();
  },
};
