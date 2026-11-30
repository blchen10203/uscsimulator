import * as THREE from 'three';
import { Parts, box, cylinder, at } from './kit.js';

// Bronze Trojan warrior on a granite pedestal. Built facing +z.
export default {
  id: 'tommy-trojan',
  match: null,
  at: [-118.28543, 34.02058],
  face: null,
  footprint: [[-2.5, -2.5], [2.5, -2.5], [2.5, 2.5], [-2.5, 2.5]],
  build() {
    const p = new Parts();
    p.add(box(5, 0.35, 5), 'granite').add(box(4, 0.35, 4, 0, 0.35), 'granite').add(box(3, 0.35, 3, 0, 0.7), 'granite');
    p.add(cylinder(0.95, 2.4, 0, 1.05, 0, 12), 'granite');
    p.add(box(1.9, 0.25, 1.9, 0, 3.45), 'granite');
    const base = 3.7;
    // Legs, torso, skirt
    p.add(at(new THREE.BoxGeometry(0.3, 1.2, 0.32), { x: -0.22, y: base + 0.6, z: 0.08, rx: -0.12 }), 'bronze');
    p.add(at(new THREE.BoxGeometry(0.3, 1.2, 0.32), { x: 0.22, y: base + 0.6, z: -0.1, rx: 0.12 }), 'bronze');
    p.add(at(new THREE.CylinderGeometry(0.42, 0.55, 0.45, 8), { y: base + 1.25 }), 'bronze');
    p.add(box(0.8, 0.85, 0.45, 0, base + 1.45), 'bronze');
    // Head, helmet, crest
    p.add(at(new THREE.SphereGeometry(0.24, 10, 8), { y: base + 2.55 }), 'bronze');
    p.add(at(new THREE.SphereGeometry(0.27, 10, 6, 0, Math.PI * 2, 0, Math.PI / 2), { y: base + 2.6 }), 'bronze');
    p.add(box(0.08, 0.35, 0.7, 0, base + 2.75), 'bronze');
    // Raised sword arm (right), sword
    p.add(at(new THREE.BoxGeometry(0.2, 0.95, 0.22), { x: 0.55, y: base + 2.55, z: 0.05, rz: -0.35 }), 'bronze');
    p.add(at(new THREE.BoxGeometry(0.07, 1.3, 0.14), { x: 0.82, y: base + 3.55, z: 0.05, rz: -0.25 }), 'bronze');
    // Shield arm (left), shield
    p.add(at(new THREE.BoxGeometry(0.2, 0.75, 0.22), { x: -0.52, y: base + 1.85, z: 0.12, rz: 0.25 }), 'bronze');
    p.add(at(new THREE.CylinderGeometry(0.55, 0.55, 0.08, 14), { x: -0.7, y: base + 1.7, z: 0.15, rz: Math.PI / 2 }), 'bronze');
    return p.group();
  },
};
