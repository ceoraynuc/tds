import { and, eq, gt, lt } from 'drizzle-orm';
import { getDb } from '../db';
import * as t from '../db/schema';
import { randomCode, sha256 } from '../lib/core';
import { loadActor, type Actor } from '../services/base';

/**
 * Server-side sessions. The browser keeps the token in an httpOnly cookie; the phone apps send the
 * same kind of token as "Authorization: Bearer". Only a SHA-256 of the token is stored, so a database
 * leak does not leak live sessions. Signing out deletes the row, which ends the session everywhere it is used.
 */
export const SESSION_COOKIE = 'tds_session';
export const SESSION_DAYS = 30;

export async function createSession(userId: string, userAgent?: string | null) {
  const token = randomCode(40, 'ABCDEFGHJKLMNPQRSTUVWXYZabcdefghijkmnopqrstuvwxyz23456789');
  const expiresAt = new Date(Date.now() + SESSION_DAYS * 864e5);
  const db = getDb();
  await db.insert(t.sessions).values({ userId, tokenHash: sha256(token), userAgent: userAgent?.slice(0, 300) ?? null, expiresAt });
  // Opportunistic cleanup of this user's expired sessions.
  await db.delete(t.sessions).where(and(eq(t.sessions.userId, userId), lt(t.sessions.expiresAt, new Date())));
  return { token, expiresAt };
}

export async function actorFromToken(token: string | null | undefined): Promise<Actor | null> {
  if (!token || token.length < 20 || token.length > 100) return null;
  const db = getDb();
  const [s] = await db.select().from(t.sessions).where(and(eq(t.sessions.tokenHash, sha256(token)), gt(t.sessions.expiresAt, new Date())));
  if (!s) return null;
  return loadActor(s.userId);
}

export async function destroySession(token: string | null | undefined) {
  if (!token) return;
  await getDb().delete(t.sessions).where(eq(t.sessions.tokenHash, sha256(token)));
}

/** Ends every session of a user (after a password change or suspension). */
export async function destroyUserSessions(userId: string, keepToken?: string) {
  const db = getDb();
  const rows = await db.select({ id: t.sessions.id, h: t.sessions.tokenHash }).from(t.sessions).where(eq(t.sessions.userId, userId));
  const keep = keepToken ? sha256(keepToken) : null;
  for (const r of rows) if (r.h !== keep) await db.delete(t.sessions).where(eq(t.sessions.id, r.id));
}
