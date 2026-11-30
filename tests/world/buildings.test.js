import { test, expect } from 'vitest';
import * as THREE from 'three';
import { extrudeFootprint, buildBuildingsMesh } from '../../src/world/buildings.js';
import { scatterInRings } from '../../src/world/trees.js';
import { pointInRing } from '../../src/shared/geometry.js';

const sq = [[0, 0], [10, 0], [10, 10], [0, 10]];

test('extruded 10x10 footprint spans y 0..h and x/z of ring', () => {
  const g = extrudeFootprint(sq, 12);
  g.computeBoundingBox();
  expect(g.boundingBox.min.toArray()).toEqual([0, 0, 0]);
  expect(g.boundingBox.max.toArray()).toEqual([10, 12, 10]);
});

test('walls face outward and the top faces up, for either ring winding', () => {
  for (const ring of [sq, [...sq].reverse()]) {
    const g = extrudeFootprint(ring, 12);
    const pos = g.getAttribute('position');
    const a = new THREE.Vector3(), b = new THREE.Vector3(), c = new THREE.Vector3();
    for (let i = 0; i < pos.count; i += 3) {
      a.fromBufferAttribute(pos, i); b.fromBufferAttribute(pos, i + 1); c.fromBufferAttribute(pos, i + 2);
      const n = new THREE.Vector3().crossVectors(b.clone().sub(a), c.clone().sub(a)).normalize();
      const mid = a.clone().add(b).add(c).divideScalar(3);
      if (Math.abs(n.y) > 0.9) expect(n.y).toBeGreaterThan(0);
      else expect(n.dot(new THREE.Vector3(mid.x - 5, 0, mid.z - 5))).toBeGreaterThan(0);
    }
  }
});

test('skipIds removes those buildings', () => {
  const tall = { h: 30, name: null };
  const one = buildBuildingsMesh([{ id: 'a', ring: sq, ...tall }], { skipIds: new Set() });
  const two = buildBuildingsMesh([{ id: 'a', ring: sq, ...tall }, { id: 'b', ring: sq.map(([x, z]) => [x + 20, z]), ...tall }], { skipIds: new Set(['b']) });
  const count = (g) => g.children.reduce((s, m) => s + m.geometry.getAttribute('position').count, 0);
  expect(count(two)).toBe(count(one));
});

test('scatter is deterministic and stays inside the rings', () => {
  const big = [[0, 0], [100, 0], [100, 100], [0, 100]];
  const a = scatterInRings([big], 1 / 250, 42);
  expect(a).toEqual(scatterInRings([big], 1 / 250, 42));
  expect(a.length).toBeGreaterThan(20);
  expect(a.every((p) => pointInRing(p, big))).toBe(true);
});
