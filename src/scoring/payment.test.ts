import { describe, expect, it } from 'vitest';
import { paymentPerPlayer, winnerTotal } from './payment';

const stakes = { base: 30, perFan: 10 };

describe('payment', () => {
  it('adds base and fan value', () => {
    expect(paymentPerPlayer(stakes, 0)).toBe(30);
    expect(paymentPerPlayer(stakes, 5)).toBe(80);
  });
  it('discard win: one payer; self-draw: three payers', () => {
    expect(winnerTotal(stakes, 5, false)).toBe(80);
    expect(winnerTotal(stakes, 5, true)).toBe(240);
  });
  it('rejects invalid fan', () => {
    expect(() => paymentPerPlayer(stakes, -1)).toThrow();
    expect(() => paymentPerPlayer(stakes, 1.5)).toThrow();
  });
});
