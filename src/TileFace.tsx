import { numOf, suitOf, type Tile } from './scoring/tiles';

/** Drawn faces for 筒 (dots) and 索 (bamboo), in a 30×40 box. */

const BLUE = '#1d4ed8', GREEN = '#15803d', RED = '#c0262d';

type P = [number, number, string?];

// Dot positions per number; the optional third value is a colour override.
const DOTS: Record<number, P[]> = {
  2: [[15, 11, GREEN], [15, 29, BLUE]],
  3: [[7, 8, BLUE], [15, 20, RED], [23, 32, GREEN]],
  4: [[8, 11, BLUE], [22, 11, GREEN], [8, 29, GREEN], [22, 29, BLUE]],
  5: [[8, 9, BLUE], [22, 9, GREEN], [15, 20, RED], [8, 31, GREEN], [22, 31, BLUE]],
  6: [[9, 7, GREEN], [21, 7, GREEN], [9, 21, RED], [21, 21, RED], [9, 33, RED], [21, 33, RED]],
  7: [[6, 5, GREEN], [15, 9, GREEN], [24, 13, GREEN], [9, 24, RED], [21, 24, RED], [9, 34, RED], [21, 34, RED]],
  8: [[9, 5], [21, 5], [9, 15], [21, 15], [9, 25], [21, 25], [9, 35], [21, 35]],
  9: [[6, 7, BLUE], [15, 7, BLUE], [24, 7, BLUE], [6, 20, RED], [15, 20, RED], [24, 20, RED], [6, 33, GREEN], [15, 33, GREEN], [24, 33, GREEN]],
};

function Dot({ x, y, r, color }: { x: number; y: number; r: number; color: string }) {
  return (
    <g>
      <circle cx={x} cy={y} r={r} fill="none" stroke={color} strokeWidth={r * 0.35} />
      <circle cx={x} cy={y} r={r * 0.35} fill={color} />
    </g>
  );
}

// Bamboo stick centres per number (each stick is drawn vertically).
const STICKS: Record<number, P[]> = {
  2: [[15, 11], [15, 29]],
  3: [[15, 11], [9, 29], [21, 29]],
  4: [[9, 11], [21, 11], [9, 29], [21, 29]],
  5: [[7, 11], [23, 11], [15, 20, RED], [7, 29], [23, 29]],
  6: [[6, 11], [15, 11], [24, 11], [6, 29], [15, 29], [24, 29]],
  7: [[15, 6, RED], [6, 20], [15, 20], [24, 20], [6, 33], [15, 33], [24, 33]],
  9: [[6, 7], [15, 7, RED], [24, 7], [6, 20], [15, 20, RED], [24, 20], [6, 33], [15, 33, RED], [24, 33]],
};

function Stick({ x, y, h, color, angle = 0 }: { x: number; y: number; h: number; color: string; angle?: number }) {
  const w = 4;
  return (
    <g transform={angle ? `rotate(${angle} ${x} ${y})` : undefined}>
      <rect x={x - w / 2} y={y - h / 2} width={w} height={h} rx={1.6} fill={color} />
      <line x1={x - w / 2} x2={x + w / 2} y1={y} y2={y} stroke="#fff" strokeWidth={0.8} />
      <line x1={x} x2={x} y1={y - h / 2 + 1} y2={y + h / 2 - 1} stroke="#fff" strokeWidth={0.5} opacity={0.6} />
    </g>
  );
}

/** 八索: outer sticks upright, inner pair as ∧ on top and ∨ below. */
const EIGHT: [number, number, number][] = [
  [5, 11, 0], [12.2, 11, 22], [17.8, 11, -22], [25, 11, 0],
  [5, 29, 0], [12.2, 29, -22], [17.8, 29, 22], [25, 29, 0],
];

function Bird() {
  return (
    <g>
      <path d="M8 30 Q4 22 9 15 Q12 11 17 12 Q24 13 24 21 Q24 29 15 31 Z" fill={GREEN} />
      <path d="M8 30 L3 37 L11 33 Z" fill={RED} />
      <path d="M13 31 L10 37 M17 31 L18 37" stroke={RED} strokeWidth={1.4} />
      <circle cx={19} cy={11} r={4.5} fill={BLUE} />
      <circle cx={20.2} cy={10} r={1} fill="#fff" />
      <path d="M23 10 L28 11.5 L23 13 Z" fill={RED} />
      <path d="M11 20 Q15 17 20 21 Q15 25 11 22" fill="none" stroke="#fff" strokeWidth={1} />
    </g>
  );
}

export function TileFace({ t }: { t: Tile }) {
  const n = numOf(t);
  const suit = suitOf(t);
  return (
    <svg viewBox="0 0 30 40" className="face" role="img">
      {suit === 1 && (n === 1
        ? <g><Dot x={15} y={20} r={10} color={BLUE} /><circle cx={15} cy={20} r={5.5} fill="none" stroke={RED} strokeWidth={1.5} /></g>
        : DOTS[n].map(([x, y, c], i) => <Dot key={i} x={x} y={y} r={n >= 7 ? 3.6 : n >= 5 ? 4.2 : 5} color={c ?? BLUE} />))}
      {suit === 2 && (n === 1
        ? <Bird />
        : n === 8 ? EIGHT.map(([x, y, a], i) => <Stick key={i} x={x} y={y} h={15} angle={a} color={GREEN} />)
        : STICKS[n].map(([x, y, c], i) => <Stick key={i} x={x} y={y} h={n >= 7 ? 11 : 15} color={c ?? GREEN} />))}
    </svg>
  );
}
