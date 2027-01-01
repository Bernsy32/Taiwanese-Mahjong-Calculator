import { describe, expect, it } from 'vitest';
import { parseTiles } from '../scoring/tiles';
import boxes from './fixtures/realBoxes.json';
import { type Box, layoutHand, splitMelds } from './layout';

// Detections from the on-phone model on six real photos (ml/dump_boxes.py).
const photo = (name: keyof typeof boxes) => layoutHand(boxes[name].boxes as Box[]);
const sortT = (ts: number[]) => [...ts].sort((a, b) => a - b);
const t = (s: string) => sortT(parseTiles(s));

describe('splitMelds', () => {
  it('splits neighbouring tiles into kongs, pungs and chows in any order', () => {
    expect(splitMelds(parseTiles('5555m 354s'))).toEqual([{ kind: 'minkong', tile: 4 }, { kind: 'chow', tile: 20 }]);
    expect(splitMelds(parseTiles('222p 897m'))).toEqual([{ kind: 'pung', tile: 10 }, { kind: 'chow', tile: 6 }]);
    expect(splitMelds(parseTiles('12m'))).toBeNull();
  });
});

describe('layoutHand on real photos', () => {
  it('one row plus a lone tile: all concealed, the lone tile wins', () => {
    const r = photo('30a592cb-image');
    expect(r.melds).toEqual([]);
    expect(sortT(r.concealed)).toEqual(t('33456678m 12367p 123s 8p'));
    expect(r.winning).toBe(parseTiles('8p')[0]);
    expect(r.confident).toBe(true);
  });

  it('two columns: the column nearest the lone tile is 暗, the other splits into sets', () => {
    const r = photo('5cce40e1-image');
    expect(r.melds).toEqual([{ kind: 'pung', tile: parseTiles('2p')[0] }, { kind: 'chow', tile: parseTiles('7m')[0] }]);
    expect(sortT(r.concealed)).toEqual(t('123555m 66789p'));
    expect(r.winning).toBe(parseTiles('1m')[0]);
    expect(r.flowers).toEqual([2, 6]);
    expect(r.confident).toBe(true);
  });

  it('a 明 row with a kong', () => {
    const r = photo('7a05ab7a-image');
    expect(r.melds).toEqual([{ kind: 'pung', tile: parseTiles('5s')[0] }, { kind: 'minkong', tile: parseTiles('9s')[0] }]);
    expect(sortT(r.concealed)).toEqual(sortT([...parseTiles('678m 567p 234s'), 31, 31]));
    expect(r.winning).toBe(parseTiles('6p')[0]);
    expect(r.confident).toBe(true);
  });

  it('flowers inside the 明 row are set aside', () => {
    const r = photo('913ba6dc-image');
    expect(r.melds).toEqual([{ kind: 'pung', tile: parseTiles('8m')[0] }, { kind: 'chow', tile: parseTiles('1m')[0] }]);
    expect(sortT(r.concealed)).toEqual(t('11789p 567789s'));
    expect(r.winning).toBe(parseTiles('7s')[0]);
    expect(r.confident).toBe(true);
  });

  it('tall photo: kong and chow in the 明 column', () => {
    const r = photo('a3822ca1-image');
    expect(r.melds).toEqual([{ kind: 'minkong', tile: parseTiles('5m')[0] }, { kind: 'chow', tile: parseTiles('3s')[0] }]);
    expect(sortT(r.concealed)).toEqual(t('678m 45677788s'));
    expect(r.confident).toBe(true);
  });

  it('no lone tile and neither column fits: not confident, everything concealed', () => {
    const r = photo('92c5147b-image');
    expect(r.confident).toBe(false);
    expect(r.melds).toEqual([]);
    expect(r.concealed).toHaveLength(17);
  });
});
