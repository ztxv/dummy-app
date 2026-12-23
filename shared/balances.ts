import type { Debt } from './types.js';

export interface LedgerExpense {
  paidBy: number;
  shares: { userId: number; shareCents: number }[];
}

export interface LedgerPayment {
  fromUserId: number;
  toUserId: number;
  amountCents: number;
}

/**
 * Works out who owes whom, netted between each pair of people. Debts are never
 * rerouted through a third person, so every line traces back to real expenses.
 */
export function computeDebts(expenses: LedgerExpense[], payments: LedgerPayment[]): Debt[] {
  // Keyed "low:high". A positive value means the lower id owes the higher id.
  const pairs = new Map<string, number>();

  const addDebt = (from: number, to: number, cents: number) => {
    if (from === to) return;
    const key = from < to ? `${from}:${to}` : `${to}:${from}`;
    pairs.set(key, (pairs.get(key) ?? 0) + (from < to ? cents : -cents));
  };

  for (const expense of expenses) {
    for (const share of expense.shares) addDebt(share.userId, expense.paidBy, share.shareCents);
  }
  for (const payment of payments) {
    addDebt(payment.fromUserId, payment.toUserId, -payment.amountCents);
  }

  const debts: Debt[] = [];
  for (const [key, cents] of pairs) {
    if (cents === 0) continue;
    const [low, high] = key.split(':').map(Number) as [number, number];
    debts.push(
      cents > 0
        ? { fromUserId: low, toUserId: high, amountCents: cents }
        : { fromUserId: high, toUserId: low, amountCents: -cents },
    );
  }
  return debts.sort((a, b) => b.amountCents - a.amountCents);
}
