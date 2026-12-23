import { Router } from 'express';
import { z } from 'zod';
import { computeDebts } from '../../shared/balances.js';
import { parseAmount, splitEvenly } from '../../shared/money.js';
import type { Dashboard, Expense, ExpenseDetail, Member, Note, Payment } from '../../shared/types.js';
import { newInviteCode } from '../crypto.js';
import { transaction, type Db } from '../db.js';
import { currentUser, householdOf, HttpError, idParam, parse, requireUser } from '../http.js';
import { describeMe } from './account.js';

const expenseBody = z.object({
  description: z
    .string('Say what the expense was.')
    .trim()
    .min(1, 'Say what the expense was.')
    .max(100, 'Keep the description under 100 characters.'),
  amount: z.string('Enter an amount.').max(20, 'Enter an amount like 24.50.'),
  paidBy: z.number('Choose who paid.').int(),
  splitBetween: z.array(z.number().int(), 'Choose who to split it with.').min(1, 'Choose at least one person to split it with.'),
});

const noteBody = z.object({
  body: z.string('Write a note.').trim().min(1, 'Write a note first.').max(500, 'Keep notes under 500 characters.'),
});

const paymentBody = z.object({
  fromUserId: z.number().int(),
  toUserId: z.number().int(),
  amountCents: z.number().int().positive(),
});

function members(db: Db, householdId: number): Member[] {
  return db
    .prepare('SELECT id, name FROM users WHERE household_id = ? ORDER BY id')
    .all(householdId) as unknown as Member[];
}

/** Every expense in the household, newest first, or just the one asked for. */
function expenses(db: Db, householdId: number, onlyId: number | null = null): Expense[] {
  const rows = db
    .prepare(
      `SELECT id, description, amount_cents AS amountCents, paid_by AS paidBy,
              created_by AS createdBy, created_at AS createdAt,
              (SELECT COUNT(*) FROM notes WHERE notes.expense_id = expenses.id) AS noteCount
       FROM expenses
       WHERE household_id = ? AND (? IS NULL OR id = ?)
       ORDER BY created_at DESC, id DESC`,
    )
    .all(householdId, onlyId, onlyId) as unknown as Omit<Expense, 'shares'>[];

  const shares = db
    .prepare(
      `SELECT expense_id AS expenseId, user_id AS userId, share_cents AS shareCents
       FROM expense_shares JOIN expenses ON expenses.id = expense_shares.expense_id
       WHERE household_id = ? AND (? IS NULL OR expenses.id = ?)
       ORDER BY user_id`,
    )
    .all(householdId, onlyId, onlyId) as unknown as { expenseId: number; userId: number; shareCents: number }[];

  const byExpense = new Map<number, Expense['shares']>();
  for (const { expenseId, userId, shareCents } of shares) {
    const list = byExpense.get(expenseId) ?? [];
    list.push({ userId, shareCents });
    byExpense.set(expenseId, list);
  }
  return rows.map((row) => ({ ...row, shares: byExpense.get(row.id) ?? [] }));
}

function payments(db: Db, householdId: number): Payment[] {
  return db
    .prepare(
      `SELECT id, from_user AS fromUserId, to_user AS toUserId, amount_cents AS amountCents,
              created_at AS createdAt
       FROM payments WHERE household_id = ? ORDER BY created_at DESC, id DESC`,
    )
    .all(householdId) as unknown as Payment[];
}

export function householdRoutes(db: Db): Router {
  const router = Router();
  router.use(['/households', '/dashboard', '/expenses', '/payments'], requireUser(db));

  const findExpense = (householdId: number, id: number): Expense => {
    const [expense] = expenses(db, householdId, id);
    if (!expense) throw new HttpError(404, 'That expense no longer exists.');
    return expense;
  };

  const assertNoHousehold = (householdId: number | null) => {
    if (householdId !== null) throw new HttpError(409, 'You already belong to a household.');
  };

  router.post('/households', (req, res) => {
    const me = currentUser(res);
    assertNoHousehold(me.householdId);
    const { name } = parse(
      z.object({
        name: z
          .string('Name your household.')
          .trim()
          .min(1, 'Name your household.')
          .max(60, 'Keep the name under 60 characters.'),
      }),
      req.body,
    );
    const householdId = transaction(db, () => {
      const { lastInsertRowid } = db
        .prepare('INSERT INTO households (name, invite_code, created_at) VALUES (?, ?, ?)')
        .run(name, newInviteCode(), new Date().toISOString());
      db.prepare('UPDATE users SET household_id = ? WHERE id = ?').run(lastInsertRowid, me.id);
      return Number(lastInsertRowid);
    });
    res.status(201).json(describeMe(db, { ...me, householdId }));
  });

  router.post('/households/join', (req, res) => {
    const me = currentUser(res);
    assertNoHousehold(me.householdId);
    const { code } = parse(z.object({ code: z.string('Enter the invite code.').max(40) }), req.body);
    const household = db
      .prepare('SELECT id FROM households WHERE invite_code = ?')
      .get(code.replace(/[\s-]/g, '').toUpperCase()) as { id: number } | undefined;
    if (!household) throw new HttpError(404, 'No household has that code. Check it with your roommate.');
    db.prepare('UPDATE users SET household_id = ? WHERE id = ?').run(household.id, me.id);
    res.json(describeMe(db, { ...me, householdId: household.id }));
  });

  router.get('/dashboard', (_req, res) => {
    const householdId = householdOf(res);
    const list = expenses(db, householdId);
    const paid = payments(db, householdId);
    const dashboard: Dashboard = {
      members: members(db, householdId),
      expenses: list,
      payments: paid,
      debts: computeDebts(list, paid),
    };
    res.json(dashboard);
  });

  router.post('/expenses', (req, res) => {
    const householdId = householdOf(res);
    const body = parse(expenseBody, req.body);
    const amountCents = parseAmount(body.amount);
    if (amountCents === null) throw new HttpError(400, 'Enter an amount like 24.50, above zero.');

    const memberIds = new Set(members(db, householdId).map((m) => m.id));
    const splitBetween = [...new Set(body.splitBetween)].sort((a, b) => a - b);
    if (!memberIds.has(body.paidBy) || !splitBetween.every((id) => memberIds.has(id))) {
      throw new HttpError(400, 'Everyone on an expense must be in your household.');
    }

    const id = transaction(db, () => {
      const { lastInsertRowid } = db
        .prepare(
          `INSERT INTO expenses (household_id, description, amount_cents, paid_by, created_by, created_at)
           VALUES (?, ?, ?, ?, ?, ?)`,
        )
        .run(householdId, body.description, amountCents, body.paidBy, currentUser(res).id, new Date().toISOString());
      const insertShare = db.prepare('INSERT INTO expense_shares (expense_id, user_id, share_cents) VALUES (?, ?, ?)');
      const amounts = splitEvenly(amountCents, splitBetween.length);
      splitBetween.forEach((userId, i) => insertShare.run(lastInsertRowid, userId, amounts[i]!));
      return Number(lastInsertRowid);
    });
    res.status(201).json({ id });
  });

  router.get('/expenses/:id', (req, res) => {
    const householdId = householdOf(res);
    const expense = findExpense(householdId, idParam(req.params.id));
    const notes = db
      .prepare(
        `SELECT notes.id, user_id AS userId, users.name AS authorName, body, notes.created_at AS createdAt
         FROM notes JOIN users ON users.id = notes.user_id
         WHERE expense_id = ? ORDER BY notes.created_at, notes.id`,
      )
      .all(expense.id) as unknown as Note[];
    const detail: ExpenseDetail = { expense, notes, members: members(db, householdId) };
    res.json(detail);
  });

  router.delete('/expenses/:id', (req, res) => {
    const expense = findExpense(householdOf(res), idParam(req.params.id));
    const me = currentUser(res).id;
    if (me !== expense.paidBy && me !== expense.createdBy) {
      throw new HttpError(403, 'Only the person who paid or added this expense can delete it.');
    }
    db.prepare('DELETE FROM expenses WHERE id = ?').run(expense.id);
    res.json({ ok: true });
  });

  router.post('/expenses/:id/notes', (req, res) => {
    const expense = findExpense(householdOf(res), idParam(req.params.id));
    const { body } = parse(noteBody, req.body);
    db.prepare('INSERT INTO notes (expense_id, user_id, body, created_at) VALUES (?, ?, ?, ?)').run(
      expense.id,
      currentUser(res).id,
      body,
      new Date().toISOString(),
    );
    res.status(201).json({ ok: true });
  });

  router.post('/payments', (req, res) => {
    const householdId = householdOf(res);
    const body = parse(paymentBody, req.body);
    const me = currentUser(res).id;
    if (me !== body.fromUserId && me !== body.toUserId) {
      throw new HttpError(403, 'Only the two people involved can mark this as paid.');
    }
    // The amount must still match, so a second tap or a stale screen cannot pay twice.
    const owed = computeDebts(expenses(db, householdId), payments(db, householdId)).find(
      (d) => d.fromUserId === body.fromUserId && d.toUserId === body.toUserId,
    );
    if (owed?.amountCents !== body.amountCents) {
      throw new HttpError(409, 'That balance has changed. Check the new amount and try again.');
    }
    db.prepare(
      'INSERT INTO payments (household_id, from_user, to_user, amount_cents, created_at) VALUES (?, ?, ?, ?, ?)',
    ).run(householdId, body.fromUserId, body.toUserId, body.amountCents, new Date().toISOString());
    res.status(201).json({ ok: true });
  });

  router.delete('/payments/:id', (req, res) => {
    const householdId = householdOf(res);
    const id = idParam(req.params.id);
    const payment = payments(db, householdId).find((p) => p.id === id);
    if (!payment) throw new HttpError(404, 'That payment no longer exists.');
    const me = currentUser(res).id;
    if (me !== payment.fromUserId && me !== payment.toUserId) {
      throw new HttpError(403, 'Only the two people involved can undo this payment.');
    }
    db.prepare('DELETE FROM payments WHERE id = ?').run(id);
    res.json({ ok: true });
  });

  return router;
}
