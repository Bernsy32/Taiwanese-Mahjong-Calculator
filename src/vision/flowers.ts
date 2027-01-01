import { type Box, FLOWER_BASE } from './layout';

/**
 * "Teach my flowers": the user photographs their own 8 flower tiles once (春夏秋冬 then 梅蘭竹菊, in a row);
 * each tile becomes a small reference picture kept on the phone. Later, every flower the detector finds is
 * matched against those pictures (any rotation) to decide which flower it is.
 */

const N = 24; // reference pictures are N×N RGB
const STORE = 'flowerRefs.v1';

/** Reference pictures keyed by flower number 1–8: N*N*3 bytes each. */
export type FlowerRefs = Partial<Record<number, Uint8Array>>;

/** Cut a detected tile out of the photo (trimmed 8% to skip the edges) and shrink it to N×N RGB. */
export function cropTile(image: CanvasImageSource, box: Box): Uint8Array {
  const canvas = document.createElement('canvas');
  canvas.width = N; canvas.height = N;
  const ctx = canvas.getContext('2d', { willReadFrequently: true })!;
  const w = box.w * 0.84, h = box.h * 0.84;
  ctx.drawImage(image, box.x - w / 2, box.y - h / 2, w, h, 0, 0, N, N);
  const px = ctx.getImageData(0, 0, N, N).data;
  const out = new Uint8Array(N * N * 3);
  for (let i = 0; i < N * N; i++) { out[i * 3] = px[i * 4]; out[i * 3 + 1] = px[i * 4 + 1]; out[i * 3 + 2] = px[i * 4 + 2]; }
  return out;
}

/** The picture turned a quarter turn clockwise `turns` times. */
function rotate(p: Uint8Array, turns: number): Uint8Array {
  let cur = p;
  for (let k = 0; k < turns; k++) {
    const next = new Uint8Array(cur.length);
    for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) {
      const src = (y * N + x) * 3, dst = (x * N + (N - 1 - y)) * 3;
      next[dst] = cur[src]; next[dst + 1] = cur[src + 1]; next[dst + 2] = cur[src + 2];
    }
    cur = next;
  }
  return cur;
}

/** Normalised cross-correlation of two pictures (1 = identical pattern, 0 = unrelated). */
function ncc(a: Uint8Array, b: Uint8Array): number {
  let ma = 0, mb = 0;
  for (let i = 0; i < a.length; i++) { ma += a[i]; mb += b[i]; }
  ma /= a.length; mb /= b.length;
  let num = 0, da = 0, db = 0;
  for (let i = 0; i < a.length; i++) { const x = a[i] - ma, y = b[i] - mb; num += x * y; da += x * x; db += y * y; }
  return da && db ? num / Math.sqrt(da * db) : 0;
}

/** How alike a tile is to a reference, trying all four rotations. */
export function similarity(tile: Uint8Array, ref: Uint8Array): number {
  let best = -1;
  for (let t = 0; t < 4; t++) best = Math.max(best, ncc(rotate(tile, t), ref));
  return best;
}

/**
 * Relabel the detector's flower boxes using the references: each flower goes to its most similar reference,
 * best matches first, one tile per flower. Weak matches keep the detector's own guess.
 */
export function matchFlowers(boxes: Box[], crops: Map<Box, Uint8Array>, refs: FlowerRefs): Box[] {
  const flowers = Object.keys(refs).map(Number);
  if (flowers.length === 0) return boxes;
  const pairs: { box: Box; flower: number; score: number }[] = [];
  for (const [box, crop] of crops) {
    for (const f of flowers) pairs.push({ box, flower: f, score: similarity(crop, refs[f]!) });
  }
  pairs.sort((a, b) => b.score - a.score);
  const label = new Map<Box, number>(), used = new Set<number>();
  for (const p of pairs) {
    if (label.has(p.box) || used.has(p.flower) || p.score < 0.2) continue;
    label.set(p.box, p.flower); used.add(p.flower);
  }
  return boxes.map(b => (label.has(b) ? { ...b, cls: FLOWER_BASE + label.get(b)! - 1 } : b));
}

/**
 * Pick the 8 flower tiles out of a teaching photo, in table order (left to right, or top to bottom for a column).
 * Returns null unless exactly 8 tiles were found.
 */
export function teachingOrder(boxes: Box[]): Box[] | null {
  const flowers = boxes.filter(b => b.cls >= FLOWER_BASE);
  const pick = flowers.length === 8 ? flowers : boxes.length === 8 ? boxes : null;
  if (!pick) return null;
  const xs = pick.map(b => b.x), ys = pick.map(b => b.y);
  const horizontal = Math.max(...xs) - Math.min(...xs) >= Math.max(...ys) - Math.min(...ys);
  return [...pick].sort((a, b) => (horizontal ? a.x - b.x : a.y - b.y));
}

const toB64 = (u: Uint8Array) => btoa(String.fromCharCode(...u));
const fromB64 = (s: string) => Uint8Array.from(atob(s), c => c.charCodeAt(0));

export function saveFlowerRefs(refs: FlowerRefs) {
  const out: Record<string, string> = {};
  for (const [k, v] of Object.entries(refs)) if (v) out[k] = toB64(v);
  localStorage.setItem(STORE, JSON.stringify(out));
}

export function loadFlowerRefs(): FlowerRefs {
  try {
    const raw = JSON.parse(localStorage.getItem(STORE) ?? '{}') as Record<string, string>;
    const refs: FlowerRefs = {};
    for (const [k, v] of Object.entries(raw)) { const u = fromB64(v); if (u.length === N * N * 3) refs[Number(k)] = u; }
    return refs;
  } catch { return {}; }
}

export function forgetFlowerRefs() { localStorage.removeItem(STORE); }
