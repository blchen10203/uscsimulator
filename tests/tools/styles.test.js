import { test, expect } from 'vitest';
import { readFileSync } from 'node:fs';
import { resolveStyle, buildStyles } from '../../tools/lib/styles.js';

const base = {
  wall: '#a5543d', wallTop: '#a5543d', base: { h: 0.8, color: '#d8c3a0' }, cornice: { h: 0.5, color: '#d8c3a0' },
  windows: { type: 'punched', w: 1.2, h: 2, spacing: 3.5, sill: 0.9, glass: '#3f4656', frame: '#d8c3a0', ground: 'same' },
  arcade: null, roof: { shape: 'hip', color: '#b5603b', pitch: 25, overhang: 0.6 },
};
const src = {
  archetypes: { uscBrick: base, craftsmanHouse: { ...base, wall: '#c9b99a' }, parkingStructure: base, stuccoApartment: base, villageGothic: base },
  buildings: [
    { match: 'Bovard Administration Building', archetype: 'craftsmanHouse' },
    { match: '/^School of Cinematic Arts/', archetype: 'stuccoApartment' },
    { match: 'Ronald Tutor Campus Center', archetype: 'uscBrick', overrides: { arcade: { span: 4, pier: 0.8, spring: 3, depth: 3.5, where: 'long' }, windows: { type: 'arched' } } },
  ],
  zones: { campus: 'uscBrick', village: 'villageGothic' },
  kinds: { house: 'craftsmanHouse', parking: 'parkingStructure', apartments: 'stuccoApartment', yes: 'stuccoApartment' },
  generic: ['yes', 'university', 'apartments'], // test fixture only
  default: 'uscBrick',
};

test('exact name match gives that archetype', () =>
  expect(resolveStyle({ id: 'w1', name: 'Bovard Administration Building', kind: 'university' }, src)).toBe('craftsmanHouse'));

test('/regex/ name match', () =>
  expect(resolveStyle({ id: 'w2', name: 'School of Cinematic Arts - SCB', kind: 'university' }, src)).toBe('stuccoApartment'));

test('overrides give a per-id key whose style deep-merges over the archetype', () => {
  const b = { id: 'w3', name: 'Ronald Tutor Campus Center', kind: 'university' };
  expect(resolveStyle(b, src)).toBe('w3');
  const { styles, keys } = buildStyles([b], src);
  expect(keys).toEqual(['w3']);
  expect(styles.w3.windows).toEqual({ ...base.windows, type: 'arched' });
  expect(styles.w3.arcade.where).toBe('long');
  expect(styles.w3.wall).toBe(base.wall);
});

test('kind defaults: house → craftsmanHouse, parking → parkingStructure, unknown → default', () => {
  expect(resolveStyle({ id: 'a', name: null, kind: 'house' }, src)).toBe('craftsmanHouse');
  expect(resolveStyle({ id: 'b', name: null, kind: 'parking' }, src)).toBe('parkingStructure');
  expect(resolveStyle({ id: 'c', name: null, kind: 'hangar' }, src)).toBe('uscBrick');
});

test('generic kinds take the zone style; specific kinds keep theirs', () => {
  expect(resolveStyle({ id: 'a', name: null, kind: 'yes', zone: 'campus' }, src)).toBe('uscBrick');
  expect(resolveStyle({ id: 'b', name: null, kind: 'apartments', zone: 'village' }, src)).toBe('villageGothic');
  expect(resolveStyle({ id: 'c', name: null, kind: 'yes', zone: null }, src)).toBe('stuccoApartment');
  expect(resolveStyle({ id: 'd', name: null, kind: 'parking', zone: 'village' }, src)).toBe('parkingStructure');
});

test('buildStyles only ships styles that are used', () => {
  const { styles } = buildStyles([{ id: 'a', name: null, kind: 'house' }], src);
  expect(Object.keys(styles)).toEqual(['craftsmanHouse']);
});

test('every archetype in the real styles.src.json has every field, and every reference resolves', () => {
  const real = JSON.parse(readFileSync(new URL('../../tools/styles.src.json', import.meta.url), 'utf8'));
  const fields = ['wall', 'wallTop', 'base', 'cornice', 'windows', 'arcade', 'roof'];
  for (const [name, s] of Object.entries(real.archetypes)) {
    for (const f of fields) expect(s, `${name}.${f}`).toHaveProperty(f);
    for (const f of ['type', 'w', 'h', 'spacing', 'sill', 'glass', 'frame', 'ground']) expect(s.windows, `${name}.windows.${f}`).toHaveProperty(f);
    for (const f of ['shape', 'color', 'pitch', 'overhang']) expect(s.roof, `${name}.roof.${f}`).toHaveProperty(f);
    for (const c of [s.wall, s.wallTop, s.base.color, s.windows.glass, s.windows.frame, s.roof.color]) expect(c).toMatch(/^#[0-9a-f]{6}$/i);
  }
  const names = [...real.buildings.map((b) => b.archetype), ...Object.values(real.zones), ...Object.values(real.kinds), real.default];
  for (const n of names) expect(real.archetypes, n).toHaveProperty(n);
});
