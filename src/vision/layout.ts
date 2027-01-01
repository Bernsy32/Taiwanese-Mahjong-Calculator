import type { Meld } from '../scoring/score';
import type { Tile } from '../scoring/tiles';
import type { Recognized } from './recognize';

/** One detection from the on-phone model, in image pixels (centre x/y, width, height). */
export interface Box { cls: number; conf: number; x: number; y: number; w: number; h: number }

/** Model classes 0–33 are tile codes (same as src/scoring/tiles.ts); 34–41 are flowers 1–8. */
export const FLOWER_BASE = 34;

export type Layout = Recognized & { confident: boolean };

const median = (xs: number[]) => { const s = [...xs].sort((a, b) => a - b); return s.length ? s[Math.floor(s.length / 2)] : 0; };

/** Split a 明 row (tiles in table order) into chows/pungs/kongs of neighbouring tiles; null if it doesn't split. */
export function splitMelds(row: Tile[]): Meld[] | null {
  if (row.length === 0) return [];
  for (const size of [4, 3]) {
    if (row.length < size) continue;
    const g = row.slice(0, size), rest = splitMelds(row.slice(size));
    if (!rest) continue;
    if (g.every(t => t === g[0])) return [{ kind: size === 4 ? 'minkong' : 'pung', tile: g[0] }, ...rest];
    if (size === 3) {
      const s = [...g].sort((a, b) => a - b);
      if (s[0] < 27 && Math.floor(s[0] / 9) === Math.floor(s[2] / 9) && s[1] === s[0] + 1 && s[2] === s[0] + 2) return [{ kind: 'chow', tile: s[0] }, ...rest];
    }
  }
  return null;
}

/**
 * Work out the hand from where the tiles lie: rows (or columns), the 明 row, the 暗 row and the winning tile.
 * - The winning tile is a lone tile set apart from the rows; the row nearest it is the 暗 row.
 * - With two rows and no lone tile, the 暗 row is the one whose count is 2 more than a multiple of 3 while the other splits into sets.
 * `confident` is false when the layout doesn't settle this; everything is then treated as concealed.
 */
export function layoutHand(boxes: Box[], minConf = 0.5): Layout {
  const flowers = [...new Set(boxes.filter(b => b.cls >= FLOWER_BASE).map(b => b.cls - FLOWER_BASE + 1))].sort();
  const tiles = boxes.filter(b => b.cls < FLOWER_BASE);
  const fallback = (why: string): Layout => ({ melds: [], concealed: tiles.map(b => b.cls), winning: null, flowers, notes: why, confident: false });
  if (tiles.length < 5) return fallback('Too few tiles found.');

  // Rows run along the axis that joins most tiles to their nearest neighbour.
  let alongX = 0;
  for (const a of tiles) {
    let best: Box | null = null, bd = Infinity;
    for (const b of tiles) { if (b === a) continue; const d = (a.x - b.x) ** 2 + (a.y - b.y) ** 2; if (d < bd) { bd = d; best = b; } }
    if (best) alongX += Math.abs(best.x - a.x) >= Math.abs(best.y - a.y) ? 1 : -1;
  }
  const horizontal = alongX >= 0;
  const across = (b: Box) => (horizontal ? b.y : b.x);
  const along = (b: Box) => (horizontal ? b.x : b.y);
  const size = median(tiles.map(b => (horizontal ? b.h : b.w)));

  // Cluster by the across coordinate: a gap of more than half a tile starts a new row.
  const sorted = [...tiles].sort((a, b) => across(a) - across(b));
  const clusters: Box[][] = [[sorted[0]]];
  for (let i = 1; i < sorted.length; i++) {
    if (across(sorted[i]) - across(sorted[i - 1]) > size * 0.5) clusters.push([]);
    clusters[clusters.length - 1].push(sorted[i]);
  }
  const rows = clusters.filter(c => c.length >= 3);
  const loners = clusters.filter(c => c.length < 3).flat();
  const order = (r: Box[]) => [...r].sort((a, b) => along(a) - along(b)).map(b => b.cls);
  const centre = (r: Box[]) => r.reduce((s, b) => s + across(b), 0) / r.length;
  const lowConf = tiles.some(b => b.conf < minConf);

  const win: Box | null = loners.length === 1 ? loners[0] : null;
  if (loners.length > 1 || rows.length === 0 || rows.length > 2) return fallback('Could not tell the rows apart.');

  let hidden: Box[], shown: Box[] = [];
  if (rows.length === 1) hidden = rows[0];
  else if (win) {
    const [a, b] = rows;
    [hidden, shown] = Math.abs(centre(a) - across(win)) <= Math.abs(centre(b) - across(win)) ? [a, b] : [b, a];
  } else {
    const ok = rows.map((r, i) => r.length % 3 === 2 && splitMelds(order(rows[1 - i])) !== null);
    if (ok[0] === ok[1]) return fallback('Could not tell which row is 明.');
    [hidden, shown] = ok[0] ? [rows[0], rows[1]] : [rows[1], rows[0]];
  }

  const melds = splitMelds(order(shown));
  if (!melds) return fallback('The 明 row does not split into sets.');
  const concealed = order(win ? [...hidden, win] : hidden);
  const count = melds.length * 3 + concealed.length;
  // 17 tiles, or more when the 暗 row holds kongs (four of a kind adds one tile each).
  const quads = new Set(concealed.filter(t => concealed.filter(u => u === t).length === 4)).size;
  const confident = !lowConf && win !== null && count >= 17 && count <= 17 + quads;
  return { melds, concealed, winning: win ? win.cls : null, flowers, notes: confident ? '' : 'Some tiles may be wrong.', confident };
}
