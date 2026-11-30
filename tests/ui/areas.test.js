import { test, expect } from 'vitest';
import { areaAt } from '../../src/ui/areaTitle.js';

const areas = [
  { name: 'Alumni Park', sub: 'USC', ring: [[0, 0], [10, 0], [10, 10], [0, 10]] },
  { name: 'University Park', sub: 'USC', ring: [[-100, -100], [100, -100], [100, 100], [-100, 100]] },
];

test('areaAt finds the first containing area', () => expect(areaAt([5, 5], areas)).toEqual({ name: 'Alumni Park', sub: 'USC' }));
test('areaAt falls through to bigger areas', () => expect(areaAt([50, 50], areas)).toEqual({ name: 'University Park', sub: 'USC' }));
test('areaAt returns null outside all', () => expect(areaAt([500, 500], areas)).toBeNull());
