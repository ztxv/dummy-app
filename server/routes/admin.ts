import { Router } from 'express';
import type { AdminOverview } from '../../shared/types.js';
import type { Db } from '../db.js';
import { currentUser, HttpError, requireUser } from '../http.js';

export function adminRoutes(db: Db): Router {
  const router = Router();

  router.get('/admin', requireUser(db), (_req, res) => {
    if (!currentUser(res).isAdmin) throw new HttpError(403, 'Only admins can see this page.');

    // Columns are listed one by one so password hashes can never slip into the reply.
    const users = db
      .prepare(
        `SELECT users.id, users.name, email, is_admin AS isAdmin, households.name AS householdName,
                users.created_at AS createdAt
         FROM users LEFT JOIN households ON households.id = users.household_id
         ORDER BY users.id`,
      )
      .all() as unknown as AdminOverview['users'];

    const households = db
      .prepare(
        `SELECT id, name, invite_code AS inviteCode, created_at AS createdAt,
                (SELECT COUNT(*) FROM expenses WHERE household_id = households.id) AS expenseCount
         FROM households ORDER BY id`,
      )
      .all() as unknown as Omit<AdminOverview['households'][number], 'memberNames'>[];

    const memberNames = db.prepare('SELECT name FROM users WHERE household_id = ? ORDER BY id');
    const overview: AdminOverview = {
      users: users.map((u) => ({ ...u, isAdmin: Boolean(u.isAdmin) })),
      households: households.map((h) => ({
        ...h,
        memberNames: (memberNames.all(h.id) as { name: string }[]).map((m) => m.name),
      })),
    };
    res.json(overview);
  });

  return router;
}
