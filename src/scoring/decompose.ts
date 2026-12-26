import { type Tile, TILE_COUNT, numOf } from './tiles';

export type SetKind = 'chow' | 'pung' | 'kong';

/** A set or the pair, from a meld on the table or from the concealed hand. */
export interface Group {
  kind: SetKind | 'pair';
  /** Lowest tile (the tile itself for pung/kong/pair). */
  tile: Tile;
  /** Declared on the table (上 / 碰 / 明槓 / 暗槓). */
  declared: boolean;
  /** 暗槓. */
  concealedKong: boolean;
  /** Contains the winning tile (concealed groups only). */
  hasWin: boolean;
  /** Counts as 明: declared (except 暗槓), or completed by a discarded winning tile. */
  exposed: boolean;
}

export function groupTiles(g: Group): Tile[] {
  switch (g.kind) {
    case 'chow': return [g.tile, g.tile + 1, g.tile + 2];
    case 'pung': return [g.tile, g.tile, g.tile];
    case 'kong': return [g.tile, g.tile, g.tile, g.tile];
    case 'pair': return [g.tile, g.tile];
  }
}

const canChowFrom = (t: Tile) => t < 27 && numOf(t) <= 7;

/** Every way to split `c` into exactly `need` sets (chows/pungs). Mutates and restores `c`. */
function splitSets(c: number[], need: number): { kind: 'chow' | 'pung'; tile: Tile }[][] {
  let i = 0;
  while (i < TILE_COUNT && c[i] === 0) i++;
  if (i === TILE_COUNT) return need === 0 ? [[]] : [];
  if (need === 0) return [];
  const out: { kind: 'chow' | 'pung'; tile: Tile }[][] = [];
  if (c[i] >= 3) {
    c[i] -= 3;
    for (const rest of splitSets(c, need - 1)) out.push([{ kind: 'pung', tile: i }, ...rest]);
    c[i] += 3;
  }
  if (canChowFrom(i) && c[i + 1] > 0 && c[i + 2] > 0) {
    c[i]--; c[i + 1]--; c[i + 2]--;
    for (const rest of splitSets(c, need - 1)) out.push([{ kind: 'chow', tile: i }, ...rest]);
    c[i]++; c[i + 1]++; c[i + 2]++;
  }
  return out;
}

/** Every split of concealed counts into `needSets` sets plus one pair. */
export function standardSplits(counts: number[], needSets: number): { sets: { kind: 'chow' | 'pung'; tile: Tile }[]; pair: Tile }[] {
  const c = counts.slice();
  const out: { sets: { kind: 'chow' | 'pung'; tile: Tile }[]; pair: Tile }[] = [];
  for (let p = 0; p < TILE_COUNT; p++) {
    if (c[p] < 2) continue;
    c[p] -= 2;
    for (const sets of splitSets(c, needSets)) out.push({ sets, pair: p });
    c[p] += 2;
  }
  return out;
}

/** 嚦咕嚦咕: seven pairs + one triplet (four of a kind counts as two pairs), 17 tiles. */
export function isLugu(c: number[]): boolean {
  let triplets = 0, total = 0;
  for (const n of c) {
    total += n;
    if (n === 3) triplets++;
    else if (n !== 0 && n !== 2 && n !== 4) return false;
  }
  return total === 17 && triplets === 1;
}

/** 十六不搭: all seven honours (one doubled) + three mutually unrelated tiles in each suit. */
export function isSixteenUnrelated(c: number[]): boolean {
  let doubled = 0;
  for (let t = 27; t < 34; t++) {
    if (c[t] === 2) doubled++;
    else if (c[t] !== 1) return false;
  }
  if (doubled !== 1) return false;
  for (let s = 0; s < 3; s++) {
    const nums: number[] = [];
    for (let n = 1; n <= 9; n++) {
      const k = c[s * 9 + n - 1];
      if (k > 1) return false;
      if (k === 1) nums.push(n);
    }
    if (nums.length !== 3) return false;
    if (nums[1] - nums[0] < 3 || nums[2] - nums[1] < 3) return false;
  }
  return true;
}

/** The number sets used in each suit of a 十六不搭 hand, e.g. [[1,4,7],[2,5,8],[3,6,9]]. */
export function suitNumbers(c: number[]): number[][] {
  return [0, 1, 2].map(s => {
    const nums: number[] = [];
    for (let n = 1; n <= 9; n++) if (c[s * 9 + n - 1] > 0) nums.push(n);
    return nums;
  });
}

const ORPHANS: Tile[] = [0, 8, 9, 17, 18, 26, 27, 28, 29, 30, 31, 32, 33];

/** 十三么: one of each terminal/honour + a pair of one of them + one more concealed set. */
export function isThirteenOrphans(c: number[]): boolean {
  if (ORPHANS.some(t => c[t] === 0)) return false;
  for (const p of ORPHANS) {
    const r = c.slice();
    for (const t of ORPHANS) r[t]--;
    r[p]--;
    if (r.some(n => n < 0)) continue;
    if (r.reduce((a, b) => a + b, 0) === 3 && splitSets(r, 1).length > 0) return true;
  }
  return false;
}

