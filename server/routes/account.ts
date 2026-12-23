import { Router, type Response } from 'express';
import { z } from 'zod';
import type { Household, Me } from '../../shared/types.js';
import { hashPassword, hashToken, newSessionToken, verifyPassword } from '../crypto.js';
import type { Db } from '../db.js';
import {
  currentUser,
  HttpError,
  parse,
  readSessionToken,
  requireUser,
  SESSION_COOKIE,
  toCurrentUser,
  type CurrentUser,
  type UserRow,
} from '../http.js';

const SESSION_DAYS = 30;

const name = z
  .string('Enter your name.')
  .trim()
  .min(1, 'Enter your name.')
  .max(60, 'Keep your name under 60 characters.');

const email = z
  .string('Enter your email.')
  .trim()
  .toLowerCase()
  .pipe(z.email('Enter an email address like name@example.com.').max(200, 'That email is too long.'));

const signupBody = z.object({
  name,
  email,
  password: z
    .string('Choose a password.')
    .min(8, 'Use at least 8 characters for your password.')
    .max(200, 'Keep your password under 200 characters.'),
});

const loginBody = z.object({
  email,
  password: z.string('Enter your password.').max(200, 'That password is too long.'),
});

export function describeMe(db: Db, user: CurrentUser): Me {
  const household =
    user.householdId === null
      ? null
      : (db
          .prepare('SELECT id, name, invite_code AS inviteCode FROM households WHERE id = ?')
          .get(user.householdId) as unknown as Household);
  return {
    user: { id: user.id, name: user.name, email: user.email, isAdmin: user.isAdmin },
    household,
  };
}

function findByEmail(db: Db, address: string) {
  return db.prepare('SELECT * FROM users WHERE email = ?').get(address) as
    | (UserRow & { password_hash: string })
    | undefined;
}

function startSession(db: Db, res: Response, userId: number): void {
  const token = newSessionToken();
  const maxAge = SESSION_DAYS * 24 * 60 * 60 * 1000;
  db.prepare('DELETE FROM sessions WHERE expires_at <= ?').run(new Date().toISOString());
  db.prepare('INSERT INTO sessions (token_hash, user_id, expires_at) VALUES (?, ?, ?)').run(
    hashToken(token),
    userId,
    new Date(Date.now() + maxAge).toISOString(),
  );
  res.cookie(SESSION_COOKIE, token, { httpOnly: true, sameSite: 'strict', path: '/', maxAge });
}

export function accountRoutes(db: Db): Router {
  const router = Router();
  const signedIn = requireUser(db);

  router.post('/auth/signup', (req, res) => {
    const body = parse(signupBody, req.body);
    if (findByEmail(db, body.email)) throw new HttpError(409, 'That email already has an account. Log in instead.');
    const { lastInsertRowid } = db
      .prepare('INSERT INTO users (name, email, password_hash, created_at) VALUES (?, ?, ?, ?)')
      .run(body.name, body.email, hashPassword(body.password), new Date().toISOString());
    startSession(db, res, Number(lastInsertRowid));
    res.status(201).json({ ok: true });
  });

  router.post('/auth/login', (req, res) => {
    const body = parse(loginBody, req.body);
    const row = findByEmail(db, body.email);
    if (!row || !verifyPassword(body.password, row.password_hash)) {
      throw new HttpError(401, 'That email and password do not match.');
    }
    startSession(db, res, row.id);
    res.json(describeMe(db, toCurrentUser(row)));
  });

  router.post('/auth/logout', (req, res) => {
    const token = readSessionToken(req);
    if (token) db.prepare('DELETE FROM sessions WHERE token_hash = ?').run(hashToken(token));
    res.clearCookie(SESSION_COOKIE, { path: '/' });
    res.json({ ok: true });
  });

  router.get('/me', signedIn, (_req, res) => {
    res.json(describeMe(db, currentUser(res)));
  });

  router.patch('/me', signedIn, (req, res) => {
    const body = parse(z.object({ name, email }), req.body);
    const me = currentUser(res);
    const owner = findByEmail(db, body.email);
    if (owner && owner.id !== me.id) throw new HttpError(409, 'Another account already uses that email.');
    db.prepare('UPDATE users SET name = ?, email = ? WHERE id = ?').run(body.name, body.email, me.id);
    res.json(describeMe(db, { ...me, ...body }));
  });

  return router;
}
