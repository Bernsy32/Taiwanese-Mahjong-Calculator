/**
 * Tiles are numbers 0–33:
 *   0–8   萬 1–9
 *   9–17  筒 1–9
 *   18–26 索 1–9
 *   27–30 東 南 西 北
 *   31–33 中 發 白
 * Flowers are 1–8: 1–4 red (numbers 1–4), 5–8 blue (numbers 1–4).
 */
export type Tile = number;
export type Flower = number;

export const TILE_COUNT = 34;
export const SUIT_NAMES = ['萬', '筒', '索'] as const;
export const HONOUR_NAMES = ['東', '南', '西', '北', '中', '發', '白'] as const;
export const WIND_NAMES = ['東', '南', '西', '北'] as const;
const CHINESE_NUMS = ['一', '二', '三', '四', '五', '六', '七', '八', '九'];

export const isHonour = (t: Tile) => t >= 27;
export const isWind = (t: Tile) => t >= 27 && t <= 30;
export const isDragon = (t: Tile) => t >= 31;
export const suitOf = (t: Tile) => (t < 27 ? Math.floor(t / 9) : -1);
export const numOf = (t: Tile) => (t % 9) + 1;
export const isTerminal = (t: Tile) => t < 27 && (numOf(t) === 1 || numOf(t) === 9);
export const isTerminalOrHonour = (t: Tile) => isHonour(t) || isTerminal(t);
export const tileOf = (suit: number, num: number): Tile => suit * 9 + num - 1;

export const flowerNumber = (f: Flower) => ((f - 1) % 4) + 1;
export const isRedFlower = (f: Flower) => f <= 4;

export function tileName(t: Tile): string {
  if (isHonour(t)) return HONOUR_NAMES[t - 27];
  // 萬 tiles are printed with 伍 for five.
  if (suitOf(t) === 0 && numOf(t) === 5) return '伍萬';
  return CHINESE_NUMS[numOf(t) - 1] + SUIT_NAMES[suitOf(t)];
}

/** Red 1–4 = 春夏秋冬 (seasons), blue 1–4 = 梅蘭菊竹 (plants). */
export const FLOWER_CHARS = ['春', '夏', '秋', '冬', '梅', '蘭', '菊', '竹'] as const;
export const FLOWER_ICONS = ['🌱', '☀️', '🍁', '❄️', '🌸', '🌺', '🌼', '🎋'] as const;

export function flowerName(f: Flower): string {
  return `${FLOWER_CHARS[f - 1]}${flowerNumber(f)}`;
}

/** Parse shorthand like "123m 456p 789s 11z": m=萬 p=筒 s=索, z1–7 = 東南西北中發白. */
export function parseTiles(s: string): Tile[] {
  const out: Tile[] = [];
  let digits: number[] = [];
  for (const ch of s.replace(/\s+/g, '')) {
    if (ch >= '0' && ch <= '9') digits.push(Number(ch));
    else {
      const base = { m: 0, p: 9, s: 18, z: 27 }[ch];
      if (base === undefined) throw new Error(`bad suit '${ch}' in "${s}"`);
      for (const d of digits) {
        if (d < 1 || d > (ch === 'z' ? 7 : 9)) throw new Error(`bad tile ${d}${ch}`);
        out.push(base + d - 1);
      }
      digits = [];
    }
  }
  if (digits.length) throw new Error(`digits without suit in "${s}"`);
  return out;
}

export function toCounts(tiles: Tile[]): number[] {
  const c = new Array<number>(TILE_COUNT).fill(0);
  for (const t of tiles) c[t]++;
  return c;
}
