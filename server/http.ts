import type { NextFunction, Request, Response } from 'express';
import { z } from 'zod';
import type { User } from '../shared/types.js';
import { hashToken } from './crypto.js';
import type { Db } from './db.js';

export class HttpError extends Error {
  constructor(
    readonly status: number,
    message: string,
  ) {
    super(message);
  }
}

export function parse<T>(schema: z.ZodType<T>, value: unknown): T {
  const result = schema.safeParse(value);
  if (!result.success) throw new HttpError(400, result.error.issues[0]?.message ?? 'Check what you entered.');
  return result.data;
}

export const idParam = (value: unknown): number =>
  parse(z.coerce.number('Not found.').int().positive('Not found.'), value);

export const SESSION_COOKIE = 'tabsplit_session';

export function readSessionToken(req: Request): string | null {
  for (const part of (req.headers.cookie ?? '').split(';')) {
    const [name, ...value] = part.trim().split('=');
    if (name === SESSION_COOKIE) return value.join('=') || null;
  }
  return null;
}

export interface CurrentUser extends User {
  householdId: number | null;
}

export interface UserRow {
  id: number;
  name: string;
  email: string;
  is_admin: number;
  household_id: number | null;
}

export const toCurrentUser = (row: UserRow): CurrentUser => ({
  id: row.id,
  name: row.name,
  email: row.email,
  isAdmin: row.is_admin === 1,
  householdId: row.household_id,
});

/** Rejects the request unless it carries a live session, and records who is asking. */
export function requireUser(db: Db) {
  return (req: Request, res: Response, next: NextFunction) => {
    const token = readSessionToken(req);
    const row =
      token &&
      db
        .prepare(
          `SELECT users.* FROM sessions JOIN users ON users.id = sessions.user_id
           WHERE sessions.token_hash = ? AND sessions.expires_at > ?`,
        )
        .get(hashToken(token), new Date().toISOString());
    if (!row) throw new HttpError(401, 'Log in to continue.');
    res.locals.user = toCurrentUser(row as unknown as UserRow);
    next();
  };
}

export const currentUser = (res: Response): CurrentUser => res.locals.user as CurrentUser;

export function householdOf(res: Response): number {
  const { householdId } = currentUser(res);
  if (householdId === null) throw new HttpError(403, 'Join or create a household first.');
  return householdId;
}
