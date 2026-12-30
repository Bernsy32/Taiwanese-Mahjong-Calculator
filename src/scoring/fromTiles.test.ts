import { describe, expect, it } from 'vitest';
import { type TilesInput, scoreTiles } from './fromTiles';
import { parseTiles } from './tiles';

const t = (s: string) => parseTiles(s)[0];
const base = (tiles: string, win: string, extra: Partial<TilesInput> = {}): TilesInput => ({
  tiles: parseTiles(tiles), winTile: t(win), open: [], selfDrawn: false, seatWind: 0, roundWind: 0, flowers: [], ...extra,
});
const names = (i: TilesInput) => scoreTiles(i).items.map(x => x.name);

describe('scoreTiles', () => {
  it('finds the sets without being told', () => {
    const r = scoreTiles(base('555z 666z 777z 123m 456m 99m', '9m'));
    expect(r.total).toBe(128);
    expect(r.groups.map(g => g.kind).sort()).toEqual(['chow', 'chow', 'pair', 'pung', 'pung', 'pung']);
  });

  it('an 18th tile makes a set of four a kong (暗槓 by default)', () => {
    const r = scoreTiles(base('2222m 456m 234p 567s 678s 22z', '8s'));
    expect(r.ok).toBe(true);
    expect(r.items.map(x => x.name)).toContain('暗槓');
    expect(r.groups.find(g => g.kind === 'kong')?.concealedKong).toBe(true);
  });

  it('marking the kong 明 makes it 明槓; a kong alone keeps 門清', () => {
    const n = names(base('2222m 456m 234p 567s 678s 22z', '8s', { open: [{ kind: 'kong', tile: t('2m') }] }));
    expect(n).toContain('明槓');
    expect(n).toContain('門清');
  });

  it('對對胡 also counts 對碰 (house rule)', () => {
    const n = names(base('111m 333p 555s 777m 999p 22s', '7m'));
    expect(n).toContain('對對胡');
    expect(n).toContain('對碰');
  });

  it('with 17 tiles four of a kind is not a kong (四歸)', () => {
    const n = names(base('666m 678m 123p 456s 789s 11z', '1z'));
    expect(n.some(x => x.startsWith('四歸二'))).toBe(true);
    expect(n).not.toContain('暗槓');
  });

  it('a 明 pung drops 門清 and counts as exposed', () => {
    const open = { open: [{ kind: 'pung' as const, tile: t('5z') }] };
    const r = scoreTiles(base('555z 666z 777z 123m 456m 99m', '9m', open));
    expect(r.items.map(x => x.name)).not.toContain('門清');
    expect(r.items.map(x => x.name)).toContain('兩暗間');
    expect(r.groups.find(g => g.tile === t('5z'))?.declared).toBe(true);
  });

  it('too few tiles', () => {
    expect(scoreTiles(base('123m', '1m')).ok).toBe(false);
  });

  it('a sequence counts in every combination: 兩相逢 ×2 and 老少上 ×2', () => {
    const r = scoreTiles(base('999p 123m 789m 789m 789s 55m', '7m', { selfDrawn: true, open: [{ kind: 'pung', tile: t('9p') }] }));
    const item = (n: string) => r.items.find(x => x.name === n);
    expect(item('兩相逢')?.count).toBe(2);
    expect(item('老少上')?.count).toBe(2);
    expect(item('二般高')?.count).toBe(1);
  });

  it('大平胡 ignores the wait shape; 獨獨 still adds', () => {
    const r = scoreTiles(base('123s 456s 678m 234p 789s 66p', '6p', { open: [{ kind: 'chow', tile: t('1s') }, { kind: 'chow', tile: t('4s') }] }));
    expect(r.items.map(x => x.name).sort()).toEqual(['大平胡', '明龍', '獨獨'].sort());
    expect(r.total).toBe(27);
  });
});
