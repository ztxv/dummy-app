import assert from 'node:assert/strict';
import { test } from 'node:test';
import { computeDebts } from '../shared/balances.js';
import { formatCents, parseAmount, splitEvenly } from '../shared/money.js';

test('parseAmount reads ordinary ways of typing money', () => {
  assert.equal(parseAmount('12'), 1200);
  assert.equal(parseAmount('12.5'), 1250);
  assert.equal(parseAmount(' $1,234.50 '), 123450);
  assert.equal(parseAmount('.75'), 75);
  assert.equal(parseAmount('19.99'), 1999);
});

test('parseAmount refuses anything ambiguous or out of range', () => {
  for (const bad of ['', '0', '-5', '12,50', '1.234', 'abc', '1e3', '1000000.01', '12.']) {
    assert.equal(parseAmount(bad), null, `expected ${JSON.stringify(bad)} to be refused`);
  }
});

test('splitEvenly never loses or invents a cent', () => {
  assert.deepEqual(splitEvenly(1000, 3), [334, 333, 333]);
  for (const [total, count] of [[1, 3], [9999, 7], [15000, 3]] as const) {
    assert.equal(splitEvenly(total, count).reduce((a, b) => a + b, 0), total);
  }
});

test('formatCents shows dollars', () => {
  assert.equal(formatCents(123450), '$1,234.50');
});

test('debts are netted between each pair and reduced by payments', () => {
  const expenses = [
    { paidBy: 1, shares: [{ userId: 1, shareCents: 500 }, { userId: 2, shareCents: 500 }] },
    { paidBy: 2, shares: [{ userId: 1, shareCents: 200 }, { userId: 2, shareCents: 200 }] },
  ];
  assert.deepEqual(computeDebts(expenses, []), [{ fromUserId: 2, toUserId: 1, amountCents: 300 }]);
  assert.deepEqual(computeDebts(expenses, [{ fromUserId: 2, toUserId: 1, amountCents: 300 }]), []);
  // Paying more than was owed flips who owes whom.
  assert.deepEqual(computeDebts(expenses, [{ fromUserId: 2, toUserId: 1, amountCents: 400 }]), [
    { fromUserId: 1, toUserId: 2, amountCents: 100 },
  ]);
});
