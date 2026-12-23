import assert from 'node:assert/strict';
import { request as httpRequest } from 'node:http';
import type { AddressInfo } from 'node:net';
import { after, before, test } from 'node:test';
import type { AdminOverview, Dashboard, ExpenseDetail, Me } from '../shared/types.js';
import { createApp } from '../server/app.js';
import { openDatabase } from '../server/db.js';
import { DEMO_PASSWORD, seedIfEmpty } from '../server/seed.js';

const db = openDatabase(':memory:');
seedIfEmpty(db);
const server = createApp(db, 'no-client-needed').listen(0, '127.0.0.1');
let base = '';

before(() => new Promise<void>((resolve) => server.once('listening', () => {
  base = `http://127.0.0.1:${(server.address() as AddressInfo).port}`;
  resolve();
})));
after(() => {
  server.close();
  db.close();
});

/** A browser stand-in that remembers its session cookie. */
function client() {
  let cookie = '';
  return async <T = { error: string }>(method: string, path: string, body?: unknown, origin?: string) => {
    const res = await fetch(`${base}/api${path}`, {
      method,
      headers: {
        cookie,
        ...(body ? { 'content-type': 'application/json' } : {}),
        ...(origin ? { origin } : {}),
      },
      body: body ? JSON.stringify(body) : undefined,
    });
    cookie = res.headers.get('set-cookie')?.split(';')[0] ?? cookie;
    return { status: res.status, data: (await res.json()) as T };
  };
}

async function loggedIn(email: string) {
  const call = client();
  assert.equal((await call('POST', '/auth/login', { email, password: DEMO_PASSWORD })).status, 200);
  const { data: me } = await call<Me>('GET', '/me');
  return { call, me };
}

test('sign up, create a household, invite a roommate, split a bill and settle it', async () => {
  const ana = client();
  const ben = client();
  assert.equal((await ana('POST', '/auth/signup', { name: 'Ana', email: 'Ana@Example.com', password: 'longenough' })).status, 201);
  assert.equal((await ben('POST', '/auth/signup', { name: 'Ben', email: 'ben@example.com', password: 'longenough' })).status, 201);

  const { data: home } = await ana<Me>('POST', '/households', { name: 'Flat 2' });
  const code = home.household!.inviteCode;
  // Codes are accepted however they are typed.
  const typed = `${code.slice(0, 4)}-${code.slice(4)}`.toLowerCase();
  const { data: joined } = await ben<Me>('POST', '/households/join', { code: typed });
  assert.equal(joined.household!.name, 'Flat 2');

  const anaId = home.user.id;
  const benId = joined.user.id;
  const added = await ana<{ id: number }>('POST', '/expenses', {
    description: 'Milk',
    amount: '5.01',
    paidBy: anaId,
    splitBetween: [anaId, benId],
  });
  assert.equal(added.status, 201);
  assert.equal((await ben('POST', `/expenses/${added.data.id}/notes`, { body: 'Oat, please' })).status, 201);

  const { data: detail } = await ana<ExpenseDetail>('GET', `/expenses/${added.data.id}`);
  assert.deepEqual(detail.notes.map((n) => [n.authorName, n.body]), [['Ben', 'Oat, please']]);
  assert.deepEqual(detail.expense.shares.map((s) => s.shareCents), [251, 250]);

  const { data: before } = await ben<Dashboard>('GET', '/dashboard');
  assert.deepEqual(before.debts, [{ fromUserId: benId, toUserId: anaId, amountCents: 250 }]);

  const payment = { fromUserId: benId, toUserId: anaId, amountCents: 250 };
  assert.equal((await ben('POST', '/payments', payment)).status, 201);
  assert.equal((await ben('POST', '/payments', payment)).status, 409, 'a second tap must not pay twice');

  const { data: settled } = await ana<Dashboard>('GET', '/dashboard');
  assert.deepEqual(settled.debts, []);
  assert.equal((await ana('DELETE', `/payments/${settled.payments[0]!.id}`)).status, 200);
  assert.equal((await ana<Dashboard>('GET', '/dashboard')).data.debts.length, 1);
});

test('one household cannot see or touch another', async () => {
  const alex = await loggedIn('alex@example.com');
  const jordan = await loggedIn('jordan@example.com');
  const { data } = await alex.call<Dashboard>('GET', '/dashboard');
  const id = data.expenses[0]!.id;

  assert.equal((await jordan.call('GET', `/expenses/${id}`)).status, 404);
  assert.equal((await jordan.call('DELETE', `/expenses/${id}`)).status, 404);
  assert.equal((await jordan.call('POST', `/expenses/${id}/notes`, { body: 'hi' })).status, 404);
  const outsider = await jordan.call('POST', '/expenses', {
    description: 'Sneaky',
    amount: '10',
    paidBy: alex.me.user.id,
    splitBetween: [jordan.me.user.id],
  });
  assert.equal(outsider.status, 400);
  const notMine = await jordan.call('POST', '/payments', { ...data.debts[0]! });
  assert.equal(notMine.status, 403);
});

test('settings change name and email, but not to someone else’s email', async () => {
  const casey = await loggedIn('casey@example.com');
  assert.equal((await casey.call('PATCH', '/me', { name: 'Casey', email: 'alex@example.com' })).status, 409);
  const saved = await casey.call<Me>('PATCH', '/me', { name: 'Casey N.', email: 'casey.n@example.com' });
  assert.equal(saved.data.user.name, 'Casey N.');
  await loggedIn('casey.n@example.com');
});

test('the admin page is for admins and never includes passwords', async () => {
  const sam = await loggedIn('sam@example.com');
  assert.equal((await sam.call('GET', '/admin')).status, 403);
  const admin = await loggedIn('admin@example.com');
  const { status, data } = await admin.call<AdminOverview>('GET', '/admin');
  assert.equal(status, 200);
  assert.ok(data.users.length >= 7);
  assert.ok(data.households.some((h) => h.name === 'Maple Street' && h.memberNames.length === 3));
  assert.doesNotMatch(JSON.stringify(data), /password|hash/i);
});

test('logging out ends the session, and bad logins are refused', async () => {
  const sam = await loggedIn('sam@example.com');
  await sam.call('POST', '/auth/logout');
  assert.equal((await sam.call('GET', '/me')).status, 401);
  assert.equal((await client()('POST', '/auth/login', { email: 'sam@example.com', password: 'wrong' })).status, 401);
});

test('requests from other websites are refused', async () => {
  const sam = await loggedIn('sam@example.com');
  assert.equal((await sam.call('POST', '/auth/logout', undefined, 'http://evil.example')).status, 403);

  // fetch() will not let us set Host, so use the lower-level client.
  const status = await new Promise<number | undefined>((resolve, reject) => {
    httpRequest(`${base}/api/me`, { headers: { host: 'evil.example' } }, (res) => {
      res.resume();
      resolve(res.statusCode);
    }).on('error', reject).end();
  });
  assert.equal(status, 403);
});
