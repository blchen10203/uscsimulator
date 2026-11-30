import * as THREE from 'three';
import { Parts, cylinder, at, box } from './kit.js';

// Round stone fountain with tiered bowls; optionally a statue on a column in the middle.
function makeFountain({ id, local, radius, statue = false }) {
  return {
    id, match: null, at: null, local, face: null,
    footprint: Array.from({ length: 8 }, (_, i) => [Math.cos((i * Math.PI) / 4) * (radius + 0.3), Math.sin((i * Math.PI) / 4) * (radius + 0.3)]),
    build() {
      const p = new Parts();
      p.add(at(new THREE.CylinderGeometry(radius + 0.4, radius + 0.6, 0.6, 24, 1, true), { y: 0.3 }), 'stone');
      p.add(at(new THREE.TorusGeometry(radius + 0.4, 0.35, 4, 24), { y: 0.6, rx: Math.PI / 2 }), 'stone');
      p.add(cylinder(radius, 0.05, 0, 0.42, 0, 24), '#5aa0c8');
      if (statue) {
        p.add(cylinder(0.8, 4, 0, 0, 0, 10), 'stone');
        p.add(box(0.7, 2.2, 0.5, 0, 4), 'bronze');
        p.add(at(new THREE.SphereGeometry(0.28, 8, 6), { y: 6.5 }), 'bronze');
        p.add(at(new THREE.BoxGeometry(0.18, 1.6, 0.18), { x: 0.45, y: 6.6, rz: -0.3 }), 'bronze');
      } else {
        p.add(cylinder(0.5, 2.2, 0, 0, 0, 10), 'stone');
        p.add(at(new THREE.CylinderGeometry(radius * 0.45, 0.4, 0.5, 16), { y: 2.3 }), 'stone');
        p.add(cylinder(0.25, 1.2, 0, 2.5, 0, 8), 'stone');
        p.add(at(new THREE.CylinderGeometry(radius * 0.22, 0.2, 0.35, 12), { y: 3.8 }), 'stone');
        p.add(at(new THREE.ConeGeometry(0.5, 1.6, 8), { y: 4.6 }), '#bcd8ee');
      }
      return p.group();
    },
  };
}

// Doheny (Prentiss) Fountain on Trousdale, and the USC Village fountain with its statue.
export const dohenyFountain = makeFountain({ id: 'doheny-fountain', local: [80, 5], radius: 6 });
export const villageFountain = makeFountain({ id: 'village-fountain', local: [28, -525], radius: 7, statue: true });
