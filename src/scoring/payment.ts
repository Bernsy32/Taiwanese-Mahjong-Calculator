/** Stakes for a table: a fixed base (底) plus a value per fan (番). */
export interface Stakes {
  base: number;
  perFan: number;
}

/** What one paying player owes the winner for a hand worth `fan`. */
export function paymentPerPlayer(stakes: Stakes, fan: number): number {
  if (!Number.isInteger(fan) || fan < 0) throw new Error(`fan must be a non-negative integer, got ${fan}`);
  return stakes.base + stakes.perFan * fan;
}

/** Winner's total: the discarder pays alone; on self-draw (自摸) all three opponents pay. */
export function winnerTotal(stakes: Stakes, fan: number, selfDrawn: boolean): number {
  return paymentPerPlayer(stakes, fan) * (selfDrawn ? 3 : 1);
}

/** Who is the dealer (莊家) for this hand. */
export type Dealer = 'me' | 'discarder' | 'other';

/** 莊 adds 1 fan to every payment involving the dealer; 拉莊 (dealer has continued n times) adds 2n+1 instead. */
export const dealerFan = (streak: number) => 2 * Math.max(0, Math.floor(streak)) + 1;

export interface Payer { who: 'discarder' | 'dealer' | 'each'; count: number; amount: number }

/**
 * Who pays the winner and how much. The discarder pays alone; on self-draw all three pay.
 * A payment between the winner and the dealer carries the dealer fan on top.
 */
export function settle(stakes: Stakes, fan: number, selfDrawn: boolean, dealer: Dealer, streak: number): { payers: Payer[]; total: number } {
  const plain = paymentPerPlayer(stakes, fan);
  const withDealer = paymentPerPlayer(stakes, fan + dealerFan(streak));
  let payers: Payer[];
  if (!selfDrawn) {
    payers = [{ who: 'discarder', count: 1, amount: dealer === 'other' ? plain : withDealer }];
  } else if (dealer === 'me') {
    payers = [{ who: 'each', count: 3, amount: withDealer }];
  } else {
    payers = [{ who: 'dealer', count: 1, amount: withDealer }, { who: 'each', count: 2, amount: plain }];
  }
  return { payers, total: payers.reduce((a, x) => a + x.amount * x.count, 0) };
}
