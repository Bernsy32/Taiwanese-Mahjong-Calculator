import { describe, expect, it } from 'vitest';
import { type HandInput, scoreHand } from './score';
import { parseTiles } from './tiles';

const t = (s: string) => parseTiles(s)[0];

function hand(concealed: string, win: string, extra: Partial<HandInput> = {}): HandInput {
  return { concealed: parseTiles(concealed), melds: [], winTile: t(win), selfDrawn: false, seatWind: 0, roundWind: 0, flowers: [], ...extra };
}

const names = (h: HandInput) => scoreHand(h).items.map(i => i.name);

describe('scoreHand', () => {
  it('大平胡 replaces 無字花; 門清 and 將眼 still count', () => {
    const r = scoreHand(hand('123m 456m 234p 678p 345s 55s', '6p'));
    expect(r.ok).toBe(true);
    expect(r.waits.length).toBe(2);
    expect(r.items.map(i => i.name).sort()).toEqual(['大平胡', '將眼', '門清'].sort());
    expect(r.total).toBe(21);
  });

  it('間間胡 replaces 對對胡, 門清一摸五, 自摸 and 暗間', () => {
    const r = scoreHand(hand('111m 999p 222s 555s 111z 77z', '7z', { selfDrawn: true }));
    expect(r.items.map(i => i.name).sort()).toEqual(['間間胡', '雙番字', '無花', '獨獨', '小五門齊'].sort());
    expect(r.total).toBe(133);
  });

  it('大三元 replaces 三元牌', () => {
    const r = scoreHand(hand('555z 666z 777z 123m 456m 99m', '9m'));
    expect(r.items.map(i => i.name)).not.toContain('三元牌');
    expect(r.total).toBe(60 + 30 + 5 + 1 + 30 + 2); // 大三元 混一色 門清 無花 三暗間 獨獨
  });

  it('嚦咕嚦咕 with 八飛, no 門清', () => {
    const r = scoreHand(hand('11m 22m 33p 44p 55s 66s 77s 111z', '1z'));
    expect(r.items.map(i => i.name).sort()).toEqual(['嚦咕嚦咕', '八飛嚦咕', '無花'].sort());
    expect(r.total).toBe(51);
  });

  it('十三么', () => {
    const r = scoreHand(hand('19m 19p 19s 1234567z 1z 234m', '2m'));
    expect(r.items.map(i => i.name).sort()).toEqual(['十三么', '無花'].sort());
  });

  it('小雞胡 keeps flower fan', () => {
    const r = scoreHand(hand('456m 234p 567s 678s 22z', '8s', { melds: [{ kind: 'chow', tile: t('1m') }], flowers: [2] }));
    expect(r.items).toEqual([{ name: '小雞胡', fan: 10, count: 1 }, { name: '不正花', fan: 1, count: 1 }]);
    expect(r.total).toBe(11);
  });

  it('大雞胡 when nothing scores and no flowers', () => {
    const r = scoreHand(hand('456m 234p 555s 678s 22z', '8s', { melds: [{ kind: 'chow', tile: t('1m') }] }));
    expect(r.items).toEqual([{ name: '大雞胡', fan: 15, count: 1 }]);
  });

  it('缺一門 and 門清 both count', () => {
    const n = names(hand('123m 456m 789m 234p 678p 55p', '8p'));
    expect(n).toContain('缺一門');
    expect(n).toContain('門清');
    expect(n).toContain('暗龍');
  });

  it('缺一門 does not count with any 番字 (honour pung/kong), but an honour pair is fine', () => {
    expect(names(hand('123m 456m 234p 678p 555z 99p', '9p'))).not.toContain('缺一門');
    expect(names(hand('123m 456m 234p 678p 777z 99p', '9p'))).not.toContain('缺一門');
    expect(names(hand('123m 456m 789m 234p 678p 11z', '1z'))).toContain('缺一門');
  });

  it('四絕: last copy of a single wait, won on a discard', () => {
    const base = hand('456m 234p 555s 678s 22z 789m', '2z', {});
    expect(names(base)).not.toContain('四絕');
    expect(names({ ...base, seen: { [t('2z')]: 2 } })).toContain('四絕');
    expect(names({ ...base, seen: { [t('2z')]: 2 }, selfDrawn: true })).not.toContain('四絕');
  });

  it('rejects a hand of the wrong size or not complete', () => {
    expect(scoreHand(hand('123m', '1m')).ok).toBe(false);
    expect(scoreHand(hand('123m 456m 789m 234p 678p 59p', '9p')).ok).toBe(false);
  });

  it('八仙過海 ignores the hand', () => {
    const r = scoreHand(hand('1m', '1m', { flowers: [1, 2, 3, 4, 5, 6, 7, 8] }));
    expect(r.total).toBe(40);
  });
});
