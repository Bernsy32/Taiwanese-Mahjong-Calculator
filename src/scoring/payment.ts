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
