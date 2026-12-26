import { type HandInput, type Meld, type ScoreResult, scoreHand } from './score';
import { type Tile, toCounts } from './tiles';

/** A set the player says was on the table (明). Everything else is treated as concealed (暗). */
export interface OpenGroup { kind: 'chow' | 'pung' | 'kong'; tile: Tile }

export type TilesInput = Omit<HandInput, 'concealed' | 'melds'> & {
  /** Every tile of the hand, winning tile included, flowers excluded. A kong is entered as four tiles. */
  tiles: Tile[];
  open: OpenGroup[];
};

const openTiles = (g: OpenGroup): Tile[] =>
  g.kind === 'chow' ? [g.tile, g.tile + 1, g.tile + 2] : Array(g.kind === 'pung' ? 3 : 4).fill(g.tile);

function combinations<T>(xs: T[], k: number): T[][] {
  if (k === 0) return [[]];
  if (xs.length < k) return [];
  const [head, ...rest] = xs;
  return [...combinations(rest, k - 1).map(c => [head, ...c]), ...combinations(rest, k)];
}

/**
 * Score a hand from its tiles alone. The engine finds the sets itself; the number of tiles
 * above 17 says how many kongs there are. `open` marks which sets were 明.
 */
export function scoreTiles(inp: TilesInput): ScoreResult {
  const { tiles, open, ...rest } = inp;
  const counts = toCounts(tiles);
  const kongCount = tiles.length - 17;
  const fail = (error: string): ScoreResult => ({ ok: false, error, items: [], total: 0, waits: [], groups: [] });
  if (tiles.length < 17) return fail(`Enter at least 17 tiles (now ${tiles.length}).`);
  if (counts.some(n => n > 4)) return fail('More than four copies of one tile.');
  const quads = counts.flatMap((n, t) => (n === 4 ? [t] : []));
  if (kongCount > 5 || kongCount > quads.length) {
    return fail(`${tiles.length} tiles means ${kongCount} kong(s), but there ${quads.length === 1 ? 'is' : 'are'} only ${quads.length} set(s) of four.`);
  }
  if (!tiles.includes(inp.winTile)) return fail('Pick the winning tile.');

  const attempt = (useOpen: boolean): ScoreResult | null => {
    let best: ScoreResult | null = null;
    let firstFail: ScoreResult | null = null;
    for (const kongs of combinations(quads, kongCount)) {
      const melds: Meld[] = kongs.map(t => ({
        kind: useOpen && open.some(g => g.kind === 'kong' && g.tile === t) ? 'minkong' : 'ankong', tile: t,
      }));
      const c = counts.slice();
      for (const t of kongs) c[t] -= 4;
      let possible = true;
      if (useOpen) {
        for (const g of open.filter(g => g.kind !== 'kong')) {
          const need = openTiles(g);
          if (need.some(t => c[t] <= 0) || need.some(t => c[t] < need.filter(x => x === t).length)) { possible = false; break; }
          for (const t of need) c[t]--;
          melds.push({ kind: g.kind as 'chow' | 'pung', tile: g.tile });
        }
      }
      if (!possible) continue;
      const concealed = c.flatMap((n, t) => Array<Tile>(n).fill(t));
      const r = scoreHand({ ...rest, concealed, melds });
      if (r.ok && (!best || r.total > best.total)) best = r;
      if (!r.ok && !firstFail) firstFail = r;
    }
    return best ?? firstFail;
  };

  const withOpen = attempt(true);
  if (withOpen?.ok || open.length === 0) return withOpen ?? fail('Not a winning hand.');
  // The 明 marks no longer fit how the hand groups; score it as all concealed instead.
  return attempt(false) ?? fail('Not a winning hand.');
}
