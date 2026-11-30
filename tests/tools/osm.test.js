import { test, expect } from 'vitest';
import { parseOsm } from '../../tools/lib/osm.js';
import { toLocal } from '../../src/shared/project.js';

const sq = (lon, lat, d = 0.0002) => [
  { lon, lat }, { lon: lon + d, lat }, { lon: lon + d, lat: lat + d }, { lon, lat: lat + d }, { lon, lat },
];
const way = (id, tags, geometry) => ({ type: 'way', id, tags, geometry });
const osm = (...elements) => ({ elements });

test('building way becomes local ring without closing point', () => {
  const { buildings } = parseOsm(osm(way(1, { building: 'yes', name: 'Hall' }, sq(-118.285, 34.02))));
  expect(buildings).toHaveLength(1);
  expect(buildings[0]).toMatchObject({ id: 'w1', name: 'Hall', kind: 'yes' });
  expect(buildings[0].ring).toHaveLength(4);
  const [x, z] = toLocal(-118.285, 34.02);
  expect(buildings[0].ring[0][0]).toBeCloseTo(x, 1);
  expect(buildings[0].ring[0][1]).toBeCloseTo(z, 1);
});

test('multipolygon building uses outer ring only (stitched from member ways)', () => {
  const g = sq(-118.285, 34.02, 0.0004);
  const rel = {
    type: 'relation', id: 7, tags: { building: 'university', name: 'Mudd Hall' },
    members: [
      { type: 'way', role: 'outer', geometry: g.slice(0, 3) },
      { type: 'way', role: 'outer', geometry: g.slice(2) },
      { type: 'way', role: 'inner', geometry: sq(-118.2849, 34.0201, 0.0001) },
    ],
  };
  const { buildings } = parseOsm(osm(rel));
  expect(buildings).toHaveLength(1);
  expect(buildings[0].id).toBe('r7');
  expect(buildings[0].ring).toHaveLength(4);
});

test('footway goes to paths with w=3, residential road to roads with w=10', () => {
  const line = [{ lon: -118.285, lat: 34.02 }, { lon: -118.284, lat: 34.02 }];
  const r = parseOsm(osm(way(1, { highway: 'footway' }, line), way(2, { highway: 'residential' }, line), way(3, { highway: 'corridor' }, line)));
  expect(r.paths).toHaveLength(1); expect(r.paths[0].w).toBe(3); expect(r.paths[0].pts).toHaveLength(2);
  expect(r.roads).toHaveLength(1); expect(r.roads[0].w).toBe(10);
});

test('tree, lamp and bench nodes become point lists', () => {
  const r = parseOsm(osm(
    { type: 'node', id: 1, lat: 34.02058, lon: -118.28543, tags: { natural: 'tree' } },
    { type: 'node', id: 2, lat: 34.02058, lon: -118.28543, tags: { highway: 'street_lamp' } },
    { type: 'node', id: 3, lat: 34.02058, lon: -118.28543, tags: { amenity: 'bench', direction: '90' } },
  ));
  expect(r.trees).toEqual([[0, 0]]);
  expect(r.lamps).toEqual([[0, 0]]);
  expect(r.benches[0][2]).toBeCloseTo(Math.PI / 2);
});

test('slivers under 4 m² are dropped', () => {
  const { buildings } = parseOsm(osm(way(1, { building: 'yes' }, sq(-118.285, 34.02, 0.00001))));
  expect(buildings).toHaveLength(0);
});

test('parks, grass and pitches go to grass; pedestrian areas to plazas; fountain to water', () => {
  const r = parseOsm(osm(
    way(1, { leisure: 'park' }, sq(-118.285, 34.02)),
    way(2, { landuse: 'grass' }, sq(-118.285, 34.02)),
    way(3, { highway: 'pedestrian', area: 'yes' }, sq(-118.285, 34.02)),
    way(4, { amenity: 'fountain' }, sq(-118.285, 34.02)),
    { type: 'node', id: 5, lat: 34.02, lon: -118.285, tags: { amenity: 'fountain' } },
  ));
  expect(r.grass).toHaveLength(2);
  expect(r.plazas).toHaveLength(1);
  expect(r.paths).toHaveLength(0);
  expect(r.water).toHaveLength(2);
});
