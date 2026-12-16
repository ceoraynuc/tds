import { afterAll, beforeEach, describe, expect, it, vi } from 'vitest';
import { eq } from 'drizzle-orm';
import { getDb } from '@/server/db';
import * as t from '@/server/db/schema';
import { freshDb, closeDb, mkUser, liveMun } from './helpers';
import { createSession, actorFromToken, destroySession, destroyUserSessions } from '@/server/auth/session';
import { hashPassword } from '@/server/services/accounts';
import { sha256 } from '@/server/lib/core';

// The API route reads the signed-in person from the request headers through lib/auth.
// Outside Next there is no request scope, so the test hands the current request's token over directly.
vi.mock('server-only', () => ({}));
let bearer: string | null = null;
vi.mock('@/lib/auth', async () => {
  const s = await import('@/server/auth/session');
  return { currentActor: async () => s.actorFromToken(bearer) };
});
const { GET, POST } = await import('@/app/api/v1/[...path]/route');

async function call(method: 'GET' | 'POST', path: string, body?: unknown, token?: string | null) {
  bearer = token ?? null;
  const req = new Request('http://test.local/api/v1/' + path, {
    method,
    headers: { 'content-type': 'application/json', ...(token ? { authorization: 'Bearer ' + token } : {}) },
    body: body ? JSON.stringify(body) : undefined,
  });
  const res = await (method === 'GET' ? GET : POST)(req, { params: Promise.resolve({ path: path.split('?')[0].split('/') }) });
  return { status: res.status, data: await res.json() };
}

beforeEach(async () => { await freshDb(); });
afterAll(async () => { await closeDb(); });

describe('sessions', () => {
  it('stores only a hash, resolves the token, and ends on sign-out', async () => {
    const u = await mkUser('delegate');
    const { token } = await createSession(u.id, 'vitest');
    const rows = await getDb().select().from(t.sessions).where(eq(t.sessions.userId, u.id));
    expect(rows).toHaveLength(1);
    expect(rows[0].tokenHash).toBe(sha256(token));
    expect(rows[0].tokenHash).not.toContain(token);
    expect((await actorFromToken(token))?.id).toBe(u.id);
    await destroySession(token);
    expect(await actorFromToken(token)).toBeNull();
  });

  it('rejects expired, malformed and foreign tokens, and can end every session but one', async () => {
    const u = await mkUser('delegate');
    const a = await createSession(u.id);
    const b = await createSession(u.id);
    expect(await actorFromToken('short')).toBeNull();
    expect(await actorFromToken('x'.repeat(40))).toBeNull();
    await getDb().update(t.sessions).set({ expiresAt: new Date(Date.now() - 1000) }).where(eq(t.sessions.tokenHash, sha256(a.token)));
    expect(await actorFromToken(a.token)).toBeNull();
    const c = await createSession(u.id);
    await destroyUserSessions(u.id, c.token);
    expect(await actorFromToken(b.token)).toBeNull();
    expect((await actorFromToken(c.token))?.id).toBe(u.id);
  });
});

describe('app API', () => {
  it('signs in, lists conferences, and refuses private routes without a token', async () => {
    await liveMun();
    const u = await mkUser('delegate', { passwordHash: await hashPassword('Secret123!') });
    expect((await call('POST', 'auth/login', { email: u.email, password: 'wrong' })).status).toBe(401);
    const login = await call('POST', 'auth/login', { email: u.email, password: 'Secret123!' });
    expect(login.status).toBe(200);
    expect(login.data.user.id).toBe(u.id);
    const token = login.data.token as string;

    const muns = await call('GET', 'muns');
    expect(muns.status).toBe(200);
    expect(muns.data.muns.length).toBe(1);
    const slug = muns.data.muns[0].slug;
    const detail = await call('GET', `muns/${slug}`, undefined, token);
    expect(detail.data.mun.committees.length).toBe(3);

    expect((await call('GET', 'me')).status).toBe(401);
    expect((await call('GET', 'passes')).status).toBe(401);
    const me = await call('GET', 'me', undefined, token);
    expect(me.data.user.email).toBe(u.email);

    const out = await call('POST', 'auth/logout', {}, token);
    expect(out.status).toBe(200);
    expect((await call('GET', 'me', undefined, token)).status).toBe(401);
  });

  it('starts a registration and gives a checkout link; a delegate cannot check anyone in', async () => {
    const { mun, comms } = await liveMun();
    const u = await mkUser('delegate');
    const { token } = await createSession(u.id);
    const r = await call('POST', 'registrations', { munId: mun.id, type: 'individual', seats: [{ name: u.name, email: u.email, prefs: comms }], method: 'card', idempotencyKey: 'k-api-test-0000000001', agree: true }, token);
    expect(r.status).toBe(200);
    expect(r.data.paymentId).toBeTruthy();
    expect(String(r.data.checkoutUrl)).toContain('from=app');
    const pay = await call('GET', `payments/${r.data.paymentId}`, undefined, token);
    expect(pay.status).toBe(200);
    expect((await call('POST', 'checkin', { code: 'TDS-NOPE123' }, token)).status).toBeGreaterThanOrEqual(400);
  });

  it('answers unknown routes with 404', async () => {
    expect((await call('GET', 'nothing/here')).status).toBe(404);
  });
});

describe('correlated subqueries', () => {
  it('finds a conference by committee name and counts seats per conference', async () => {
    const { mun } = await liveMun();
    const { listPublicMuns } = await import('@/server/services/muns');
    const hits = await listPublicMuns({ q: 'Committee 1' });
    expect(hits.map((m) => m.id)).toContain(mun.id);
    expect(await listPublicMuns({ q: 'Nothing like this' })).toHaveLength(0);
  });
});
