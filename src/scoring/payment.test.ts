import { describe, expect, it } from 'vitest';
import { dealerFan, paymentPerPlayer, settle, winnerTotal } from './payment';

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

describe('莊 / 拉莊', () => {
  const s = { base: 10, perFan: 1 };
  it('dealer fan is 1, then 2n+1 for n continued hands', () => {
    expect(dealerFan(0)).toBe(1); expect(dealerFan(1)).toBe(3); expect(dealerFan(2)).toBe(5);
  });
  it('dealer wins off a discard: the discarder pays the dealer fan', () => {
    expect(settle(s, 20, false, 'me', 0).total).toBe(31);
  });
  it('non-dealer wins off the the dealer discard; off someone else it is plain', () => {
    expect(settle(s, 20, false, 'discarder', 1).total).toBe(33);
    expect(settle(s, 20, false, 'other', 1).total).toBe(30);
  });
  it('self-draw: dealer winner gets it from all three; otherwise only the dealer pays extra', () => {
    expect(settle(s, 20, true, 'me', 0).total).toBe(31 * 3);
    expect(settle(s, 20, true, 'other', 2)).toEqual({ payers: [{ who: 'dealer', count: 1, amount: 35 }, { who: 'each', count: 2, amount: 30 }], total: 95 });
  });
});
