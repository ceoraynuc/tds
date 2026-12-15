import { and, eq, inArray, sql } from 'drizzle-orm';
import { getDb, type DbOrTx } from '../db';
import * as t from '../db/schema';
import { forbid, notFound } from '../lib/core';

/** The authenticated caller, loaded fresh from the database on every request. */
export interface Actor {
  id: string;
  role: 'delegate' | 'host' | 'ambassador' | 'admin';
  name: string;
  email: string;
  staff?: { isSuper: boolean; sections: string[]; label: string } | null;
}

// ---------- permissions ----------
export const ADMIN_SECTIONS = ['muns', 'delegates', 'payments', 'ambassadors', 'complaints', 'users'] as const;
export type AdminSection = (typeof ADMIN_SECTIONS)[number];
export const ADMIN_PRESETS: Record<string, AdminSection[]> = {
  finance: ['payments'],
  ops: ['muns', 'delegates'],
  support: ['complaints', 'delegates'],
};
export const HOST_PERMS = ['details', 'delegates', 'committees', 'payments', 'attendance', 'team', 'inbox'] as const;
export type HostPerm = (typeof HOST_PERMS)[number];
export const HOST_PRESETS: Record<string, HostPerm[]> = {
  attendance: ['attendance'],
  support: ['inbox', 'delegates'],
  finance: ['payments'],
  full: [...HOST_PERMS],
};

export function adminCan(a: Actor, section: AdminSection) {
  if (a.role !== 'admin' || !a.staff) return false;
  return a.staff.isSuper || a.staff.sections.includes(section);
}
export function requireAdmin(a: Actor, section: AdminSection) {
  if (!adminCan(a, section)) forbid(`This needs the "${section}" admin permission.`);
}
export function requireRole(a: Actor, ...roles: Actor['role'][]) {
  if (!roles.includes(a.role)) forbid();
}

export async function loadActor(userId: string, db: DbOrTx = getDb()): Promise<Actor | null> {
  const [u] = await db.select().from(t.users).where(eq(t.users.id, userId));
  if (!u || u.status !== 'active') return null;
  let staff: Actor['staff'] = null;
  if (u.role === 'admin') {
    const [s] = await db.select().from(t.staffProfiles).where(eq(t.staffProfiles.userId, u.id));
    staff = s ? { isSuper: s.isSuper, sections: s.sections, label: s.label } : { isSuper: false, sections: [], label: 'Staff' };
  }
  return { id: u.id, role: u.role, name: u.name, email: u.email, staff };
}

/** What the caller may do on a MUN: owner (host) has every permission; team members only their flags. Admins with "muns" can view. */
export async function munAccess(a: Actor, munId: string, db: DbOrTx = getDb()) {
  const [m] = await db.select().from(t.muns).where(eq(t.muns.id, munId));
  if (!m) notFound('MUN');
  if (m!.hostId === a.id) return { mun: m!, owner: true, perms: [...HOST_PERMS] as string[] };
  const [tm] = await db.select().from(t.munTeam).where(and(eq(t.munTeam.munId, munId), eq(t.munTeam.userId, a.id)));
  return { mun: m!, owner: false, perms: tm ? tm.perms : [] };
}
export async function requireMunPerm(a: Actor, munId: string, perm: HostPerm, db: DbOrTx = getDb()) {
  const acc = await munAccess(a, munId, db);
  if (!acc.owner && !acc.perms.includes(perm)) forbid(`You need the "${perm}" permission on this MUN.`);
  return acc;
}

// ---------- audit ----------
export async function audit(db: DbOrTx, e: {
  actorId: string | null; category: string; action: string;
  entityType?: string; entityId?: string | null; before?: unknown; after?: unknown;
}) {
  await db.insert(t.auditLog).values({
    actorId: e.actorId, category: e.category, action: e.action,
    entityType: e.entityType ?? null, entityId: e.entityId ?? null,
    beforeVal: (e.before ?? null) as object | null, afterVal: (e.after ?? null) as object | null,
  });
}

// ---------- notifications ----------
export async function notify(db: DbOrTx, userId: string | null | undefined, n: { kind: string; title: string; body?: string; link?: string }) {
  if (!userId) return;
  await db.insert(t.notifications).values({ userId, kind: n.kind, title: n.title, body: n.body ?? null, link: n.link ?? null });
}
export async function notifyAdmins(db: DbOrTx, section: AdminSection, n: { kind: string; title: string; body?: string; link?: string }) {
  const staff = await db.select({ id: t.users.id, isSuper: t.staffProfiles.isSuper, sections: t.staffProfiles.sections })
    .from(t.staffProfiles).innerJoin(t.users, eq(t.users.id, t.staffProfiles.userId))
    .where(eq(t.users.status, 'active'));
  for (const s of staff) if (s.isSuper || s.sections.includes(section)) await notify(db, s.id, n);
}
export async function listNotifications(a: Actor, limit = 30) {
  return getDb().select().from(t.notifications).where(eq(t.notifications.userId, a.id))
    .orderBy(sql`${t.notifications.createdAt} DESC`).limit(limit);
}
export async function unreadCount(a: Actor) {
  const [r] = await getDb().select({ n: sql<number>`count(*)::int` }).from(t.notifications)
    .where(and(eq(t.notifications.userId, a.id), sql`${t.notifications.readAt} IS NULL`));
  return r?.n ?? 0;
}
/** "Mark all read" is one UPDATE. */
export async function markAllRead(a: Actor) {
  await getDb().update(t.notifications).set({ readAt: new Date() })
    .where(and(eq(t.notifications.userId, a.id), sql`${t.notifications.readAt} IS NULL`));
}
export async function markRead(a: Actor, ids: string[]) {
  if (!ids.length) return;
  await getDb().update(t.notifications).set({ readAt: new Date() })
    .where(and(eq(t.notifications.userId, a.id), inArray(t.notifications.id, ids)));
}

// ---------- settings ----------
export async function getSettings(db: DbOrTx = getDb()) {
  const rows = await db.select().from(t.settings);
  const m = Object.fromEntries(rows.map((r) => [r.key, r.value]));
  return {
    platformPct: Number(m.platform_pct ?? 8),
    ambPct: Number(m.amb_pct ?? 3),
    payoutFee: Number(m.payout_fee ?? 200),
  };
}

// ---------- outbound mail / SMS drivers ----------
export interface MessageDriver { send(to: string, subject: string | null, body: string, db?: DbOrTx): Promise<void> }
const devDriver = (channel: 'email' | 'sms'): MessageDriver => ({
  async send(to, subject, body, db = getDb()) {
    await db.insert(t.devOutbox).values({ channel, toAddr: to, subject, body });
    if (process.env.NODE_ENV !== 'test') console.log(`[dev ${channel}] to=${to} ${subject ?? ''} ${body.slice(0, 120)}`);
  },
});
/** Only the dev drivers exist in this build. Real providers (Resend for email, a Pakistani SMS gateway) plug in here. */
export function emailDriver(): MessageDriver {
  const d = process.env.EMAIL_DRIVER ?? 'dev';
  if (d !== 'dev') throw new Error(`EMAIL_DRIVER=${d} is not implemented yet; use "dev".`);
  return devDriver('email');
}
export function smsDriver(): MessageDriver {
  const d = process.env.SMS_DRIVER ?? 'dev';
  if (d !== 'dev') throw new Error(`SMS_DRIVER=${d} is not implemented yet; use "dev".`);
  return devDriver('sms');
}
