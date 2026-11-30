import { test, expect } from 'vitest';
import { assignHeights } from '../../tools/lib/heights.js';
import { toLonLat } from '../../src/shared/project.js';

const ring = [[0, 0], [20, 0], [20, 20], [0, 20]];
const b = (extra) => ({ id: 'w1', name: null, levels: null, height: null, ring, ...extra });
// An LA feature whose centroid is at local (10, 10).
const la = (feet) => {
  const pts = [[5, 5], [15, 5], [15, 15], [5, 15], [5, 5]].map(([x, z]) => toLonLat(x, z));
  return { type: 'Feature', geometry: { type: 'Polygon', coordinates: [pts] }, properties: { CODE: 'Building', HEIGHT: feet } };
};

test('building with OSM height=20 keeps h=20', () => expect(assignHeights([b({ height: 20 })], [la(100)])[0].h).toBe(20));
test('LA height (feet) used when its centroid falls inside the footprint', () =>
  expect(assignHeights([b()], [la(60)])[0].h).toBeCloseTo(18.3, 1));
test('building with levels=4 and no LA match gets h=14', () => expect(assignHeights([b({ levels: 4 })], [])[0].h).toBe(14));
test('building with no height info and no LA match gets h=8', () => expect(assignHeights([b()], [])[0].h).toBe(8));
test('LA courtyards and zero heights are ignored', () => expect(assignHeights([b()], [la(0)])[0].h).toBe(8));
test('output keeps only id, name, h, ring', () =>
  expect(Object.keys(assignHeights([b()], [])[0]).sort()).toEqual(['h', 'id', 'name', 'ring']));
