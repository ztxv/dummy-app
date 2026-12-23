import { splitEvenly } from '../shared/money.js';
import { hashPassword } from './crypto.js';
import { transaction, type Db } from './db.js';

export const DEMO_PASSWORD = 'password123';

/** Fills an empty database with made-up households, people and bills. */
export function seedIfEmpty(db: Db): boolean {
  const { count } = db.prepare('SELECT COUNT(*) AS count FROM users').get() as { count: number };
  if (count > 0) return false;

  const daysAgo = (days: number) => new Date(Date.now() - days * 24 * 60 * 60 * 1000).toISOString();

  transaction(db, () => {
    const addHousehold = (name: string, code: string, age: number) =>
      Number(
        db
          .prepare('INSERT INTO households (name, invite_code, created_at) VALUES (?, ?, ?)')
          .run(name, code, daysAgo(age)).lastInsertRowid,
      );

    const addUser = (name: string, email: string, householdId: number | null, isAdmin = false) =>
      Number(
        db
          .prepare(
            `INSERT INTO users (name, email, password_hash, is_admin, household_id, created_at)
             VALUES (?, ?, ?, ?, ?, ?)`,
          )
          .run(name, email, hashPassword(DEMO_PASSWORD), isAdmin ? 1 : 0, householdId, daysAgo(60)).lastInsertRowid,
      );

    const addExpense = (
      householdId: number,
      description: string,
      amountCents: number,
      paidBy: number,
      splitBetween: number[],
      age: number,
      notes: [number, string][] = [],
    ) => {
      const id = db
        .prepare(
          `INSERT INTO expenses (household_id, description, amount_cents, paid_by, created_by, created_at)
           VALUES (?, ?, ?, ?, ?, ?)`,
        )
        .run(householdId, description, amountCents, paidBy, paidBy, daysAgo(age)).lastInsertRowid;
      const amounts = splitEvenly(amountCents, splitBetween.length);
      splitBetween.forEach((userId, i) => {
        db.prepare('INSERT INTO expense_shares (expense_id, user_id, share_cents) VALUES (?, ?, ?)').run(
          id,
          userId,
          amounts[i]!,
        );
      });
      notes.forEach(([userId, body], i) => {
        db.prepare('INSERT INTO notes (expense_id, user_id, body, created_at) VALUES (?, ?, ?, ?)').run(
          id,
          userId,
          body,
          daysAgo(age - (i + 1) * 0.1),
        );
      });
    };

    const addPayment = (householdId: number, from: number, to: number, amountCents: number, age: number) => {
      db.prepare(
        'INSERT INTO payments (household_id, from_user, to_user, amount_cents, created_at) VALUES (?, ?, ?, ?, ?)',
      ).run(householdId, from, to, amountCents, daysAgo(age));
    };

    const maple = addHousehold('Maple Street', 'MAPLE234', 60);
    const birch = addHousehold('Birch Avenue', 'BIRCH567', 45);

    addUser('Morgan Admin', 'admin@example.com', null, true);
    const alex = addUser('Alex Rivera', 'alex@example.com', maple);
    const sam = addUser('Sam Okafor', 'sam@example.com', maple);
    const priya = addUser('Priya Shah', 'priya@example.com', maple);
    const jordan = addUser('Jordan Lee', 'jordan@example.com', birch);
    const casey = addUser('Casey Nguyen', 'casey@example.com', birch);
    addUser('Riley Brooks', 'riley@example.com', null);

    const flat = [alex, sam, priya];
    addExpense(maple, 'Secondhand couch', 15000, alex, flat, 24, [
      [priya, 'Worth it. The old one had a spring loose.'],
    ]);
    addExpense(maple, 'Electric bill', 11235, priya, flat, 16, [
      [priya, 'Higher than last month because of the space heater.'],
      [sam, 'That was me. Sorry!'],
    ]);
    addExpense(maple, 'Groceries for the week', 8460, sam, flat, 9);
    addExpense(maple, 'Internet', 6000, alex, flat, 6);
    addExpense(maple, 'Friday pizza', 4200, sam, [alex, sam], 4, [[alex, 'Extra olives were my call.']]);
    addExpense(maple, 'Dish soap and sponges', 1347, alex, flat, 2);
    addPayment(maple, sam, alex, 1000, 12);

    addExpense(birch, 'Water bill', 4820, jordan, [jordan, casey], 14);
    addExpense(birch, 'Cat litter and food', 3699, casey, [jordan, casey], 5, [[casey, 'Biscuit says thanks.']]);
  });
  return true;
}
