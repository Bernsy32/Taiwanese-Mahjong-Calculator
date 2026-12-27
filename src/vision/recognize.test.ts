import { expect, it } from 'vitest';
import { toRecognized } from './recognize';
import { parseTiles } from '../scoring/tiles';

it('maps model codes to tiles and melds', () => {
  const r = toRecognized({
    melds: [{ kind: 'chow', tiles: ['3m', '1m', '2m'] }, { kind: 'ankong', tiles: ['C', 'C', 'C', 'C'] }],
    concealed: ['9p', 'E', '1s', 'bogus'],
    winning: 'E',
    flowers: [6, 2, 2, 9],
    notes: '',
  });
  expect(r.melds).toEqual([{ kind: 'chow', tile: parseTiles('1m')[0] }, { kind: 'ankong', tile: parseTiles('5z')[0] }]);
  expect(r.concealed).toEqual(parseTiles('9p 1z 1s')); // left-to-right order kept
  expect(r.flowers).toEqual([2, 6]);
  expect(r.winning).toBe(parseTiles('1z')[0]);
  expect(toRecognized({ concealed: [], winning: '' }).winning).toBeNull();
});
