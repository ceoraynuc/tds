import { and, desc, eq, ilike, inArray, or, sql, asc } from 'drizzle-orm';
import { getDb } from '../db';
import * as t from '../db/schema';
import { fail, maskEmail, maskPhone, maskCnic, notFound } from '../lib/core';
import { ADMIN_SECTIONS, adminCan, audit, requireAdmin, type Actor, type AdminSection } from './base';
import { inviteUser } from './accounts';
import { decorate } from './muns';

const like = (q: string) => `%${q.replace(/[%_]/g, '')}%`;
const contact = (a: Actor, email: string, phone?: string | null) => a.staff?.isSuper ? { email, phone: phone ?? '' } : { email: maskEmail(email), phone: maskPhone(phone) };

/**
 * Global admin search. Each group runs only if the caller has that section, so results are filtered by
 * permission on the server. Contact details are masked unless the caller is a super admin.
 */
export async function adminSearch(a: Actor, q: string) {
  if (a.role !== 'admin') return { muns: [], users: [], payments: [], complaints: [], sections: [] as string[] };
  const db = getDb();
  const s = q.trim();
  if (s.length < 2) return { muns: [], users: [], payments: [], complaints: [], sections: [] };
  const can = (x: AdminSection) => adminCan(a, x);
  const muns = can('muns') ? await db.select({ id: t.muns.id, name: t.muns.name, city: t.muns.city, status: t.muns.status, slug: t.muns.slug }).from(t.muns).where(or(ilike(t.muns.name, like(s)), ilike(t.muns.city, like(s)))).limit(8) : [];
  const roles: t.User['role'][] = [];
  if (can('delegates')) roles.push('delegate');
  if (can('muns')) roles.push('host');
  if (can('ambassadors')) roles.push('ambassador');
  if (can('users')) roles.push('admin');
  const users = roles.length ? (await db.select().from(t.users).where(and(inArray(t.users.role, roles), or(ilike(t.users.name, like(s)), ilike(t.users.email, like(s)), ilike(t.users.institution, like(s))))).limit(10))
    .map((u) => ({ id: u.id, name: u.name, role: u.role, institution: u.institution, ...contact(a, u.email, u.phone) })) : [];
  const payments = can('payments') ? await db.select({ id: t.payments.id, amount: t.payments.amount, status: t.payments.status, receiptNo: t.payments.receiptNo, payer: t.registrations.payerName, mun: t.muns.name })
    .from(t.payments).innerJoin(t.registrations, eq(t.registrations.id, t.payments.registrationId)).innerJoin(t.muns, eq(t.muns.id, t.payments.munId))
    .where(or(ilike(t.payments.receiptNo, like(s)), ilike(t.payments.gatewayRef, like(s)), ilike(t.registrations.payerName, like(s)), ilike(t.muns.name, like(s)))).limit(8) : [];
  const complaints = can('complaints') ? await db.select({ id: t.complaints.id, subject: t.complaints.subject, status: t.complaints.status }).from(t.complaints).where(or(ilike(t.complaints.subject, like(s)), ilike(t.complaints.details, like(s)))).limit(8) : [];
  return { muns, users, payments, complaints, sections: ADMIN_SECTIONS.filter(can) };
}

export async function adminOverview(a: Actor) {
  const db = getDb();
  const out: Record<string, number> = {};
  if (adminCan(a, 'muns')) {
    out.pendingMuns = (await db.select({ n: sql<number>`count(*)::int` }).from(t.muns).where(eq(t.muns.status, 'pending')))[0].n;
    out.liveMuns = (await db.select({ n: sql<number>`count(*)::int` }).from(t.muns).where(eq(t.muns.status, 'accepted')))[0].n;
    out.cnicWaiting = (await db.select({ n: sql<number>`count(*)::int` }).from(t.cnicVerifications).where(eq(t.cnicVerifications.status, 'pending')))[0].n;
    out.changeRequests = (await db.select({ n: sql<number>`count(*)::int` }).from(t.munChangeRequests).where(eq(t.munChangeRequests.status, 'open')))[0].n;
  }
  if (adminCan(a, 'payments')) {
    const [p] = await db.select({ n: sql<number>`count(*)::int`, sum: sql<number>`coalesce(sum(amount),0)::bigint` }).from(t.payments).where(eq(t.payments.status, 'paid'));
    out.paidCount = p.n; out.collected = Number(p.sum);
    out.pendingPayments = (await db.select({ n: sql<number>`count(*)::int` }).from(t.payments).where(eq(t.payments.status, 'pending')))[0].n;
  }
  if (adminCan(a, 'complaints')) out.openComplaints = (await db.select({ n: sql<number>`count(*)::int` }).from(t.complaints).where(inArray(t.complaints.status, ['queued', 'investigating'])))[0].n;
  if (adminCan(a, 'delegates')) out.delegates = (await db.select({ n: sql<number>`count(*)::int` }).from(t.users).where(eq(t.users.role, 'delegate')))[0].n;
  return out;
}

export async function adminMuns(a: Actor, status?: string) {
  requireAdmin(a, 'muns');
  const db = getDb();
  const rows = await db.select().from(t.muns).where(status && status !== 'all' ? eq(t.muns.status, status as t.Mun['status']) : undefined).orderBy(desc(t.muns.submittedAt), desc(t.muns.createdAt));
  const dec = await decorate(rows);
  const hosts = rows.length ? await db.select({ id: t.users.id, name: t.users.name, cnicStatus: t.users.cnicStatus }).from(t.users).where(inArray(t.users.id, rows.map((r) => r.hostId))) : [];
  const changes = await db.select({ c: t.munChangeRequests, mun: t.muns.name, by: t.users.name }).from(t.munChangeRequests).innerJoin(t.muns, eq(t.muns.id, t.munChangeRequests.munId)).innerJoin(t.users, eq(t.users.id, t.munChangeRequests.requestedBy)).where(eq(t.munChangeRequests.status, 'open')).orderBy(asc(t.munChangeRequests.createdAt));
  const counts = await db.select({ status: t.muns.status, n: sql<number>`count(*)::int` }).from(t.muns).groupBy(t.muns.status);
  return { muns: dec.map((m) => ({ ...m, host: hosts.find((h) => h.id === m.hostId) })), changes, counts: Object.fromEntries(counts.map((c) => [c.status, c.n])) };
}

export async function adminCnicQueue(a: Actor) {
  if (!adminCan(a, 'muns') && !adminCan(a, 'ambassadors')) fail('This needs the "muns" or "ambassadors" admin permission.', 'forbidden', 403);
  const roles: t.User['role'][] = [];
  if (adminCan(a, 'muns')) roles.push('host');
  if (adminCan(a, 'ambassadors')) roles.push('ambassador');
  const rows = await getDb().select({ v: t.cnicVerifications, name: t.users.name, role: t.users.role, email: t.users.email, phone: t.users.phone }).from(t.cnicVerifications).innerJoin(t.users, eq(t.users.id, t.cnicVerifications.userId)).where(inArray(t.users.role, roles)).orderBy(desc(t.cnicVerifications.createdAt));
  return rows.map((r) => ({ ...r, v: { ...r.v, cnicNumber: maskCnic(r.v.cnicNumber) }, ...contact(a, r.email, r.phone) }));
}

export async function adminUsers(a: Actor, role: t.User['role'], q?: string) {
  const need: Record<string, AdminSection> = { delegate: 'delegates', host: 'muns', ambassador: 'ambassadors', admin: 'users' };
  requireAdmin(a, need[role]);
  const db = getDb();
  const rows = await db.select().from(t.users).where(and(eq(t.users.role, role), q ? or(ilike(t.users.name, like(q)), ilike(t.users.email, like(q)), ilike(t.users.institution, like(q))) : undefined)).orderBy(desc(t.users.createdAt)).limit(200);
  const staff = role === 'admin' ? await db.select().from(t.staffProfiles) : [];
  return rows.map((u) => ({ id: u.id, name: u.name, role: u.role, status: u.status, institution: u.institution, city: u.city, cnicStatus: u.cnicStatus, createdAt: u.createdAt, lastLoginAt: u.lastLoginAt, ...contact(a, u.email, u.phone), staff: staff.find((s) => s.userId === u.id) ?? null }));
}

export async function setUserStatus(a: Actor, userId: string, status: 'active' | 'suspended') {
  const db = getDb();
  const [u] = await db.select().from(t.users).where(eq(t.users.id, userId));
  if (!u) notFound('User');
  const need: Record<string, AdminSection> = { delegate: 'delegates', host: 'muns', ambassador: 'ambassadors', admin: 'users' };
  requireAdmin(a, need[u.role]);
  if (u.id === a.id) fail('You cannot suspend yourself.');
  await db.update(t.users).set({ status }).where(eq(t.users.id, userId));
  await audit(db, { actorId: a.id, category: 'Accounts', action: status === 'suspended' ? 'User suspended' : 'User reactivated', entityType: 'user', entityId: userId, before: { status: u.status }, after: { status } });
}

/** Staff accounts and their section flags. Only super admins can grant super, and nobody edits their own flags. */
export async function upsertStaff(a: Actor, v: { userId?: string; name?: string; email?: string; label: string; sections: string[]; isSuper?: boolean }) {
  requireAdmin(a, 'users');
  const sections = v.sections.filter((s) => (ADMIN_SECTIONS as readonly string[]).includes(s));
  if (v.isSuper && !a.staff?.isSuper) fail('Only a super admin can make another super admin.', 'forbidden', 403);
  const db = getDb();
  return db.transaction(async (tx) => {
    let userId = v.userId;
    if (!userId) {
      if (!v.email || !v.name) fail('Enter a name and email.');
      const { user } = await inviteUser(tx, a, { role: 'admin', name: v.name!, email: v.email!, reason: 'added you as staff' });
      if (user.role !== 'admin') fail('That email belongs to a non-staff account.');
      userId = user.id;
    }
    if (userId === a.id) fail('You cannot change your own permissions.');
    const [before] = await tx.select().from(t.staffProfiles).where(eq(t.staffProfiles.userId, userId!));
    if (before?.isSuper && !a.staff?.isSuper) fail('Only a super admin can edit another super admin.', 'forbidden', 403);
    await tx.insert(t.staffProfiles).values({ userId: userId!, label: v.label || 'Staff', sections, isSuper: !!v.isSuper })
      .onConflictDoUpdate({ target: t.staffProfiles.userId, set: { label: v.label || 'Staff', sections, isSuper: !!v.isSuper } });
    await audit(tx, { actorId: a.id, category: 'Staff', action: before ? 'Staff permissions changed' : 'Staff added', entityType: 'user', entityId: userId!, before: before ? { sections: before.sections, isSuper: before.isSuper } : null, after: { sections, isSuper: !!v.isSuper, label: v.label } });
    return userId!;
  });
}

export async function inviteAmbassador(a: Actor, v: { name: string; email: string; phone?: string }) {
  requireAdmin(a, 'ambassadors');
  const db = getDb();
  return db.transaction(async (tx) => {
    const { user, token } = await inviteUser(tx, a, { role: 'ambassador', name: v.name, email: v.email, phone: v.phone, reason: 'invited you to be a TDS ambassador' });
    if (user.role !== 'ambassador') fail('That email already belongs to a different kind of account.');
    await audit(tx, { actorId: a.id, category: 'Accounts', action: 'Ambassador invited', entityType: 'user', entityId: user.id, after: { email: user.email } });
    return { user, token };
  });
}

export async function updateSettings(a: Actor, v: { platformPct: number; ambPct: number; payoutFee: number }) {
  if (!a.staff?.isSuper) fail('Only a super admin can change platform defaults.', 'forbidden', 403);
  if (!(v.platformPct >= 0 && v.platformPct <= 50 && v.ambPct >= 0 && v.ambPct <= 20 && v.payoutFee >= 0 && v.payoutFee <= 5000)) fail('Check the numbers: fee 0–50%, ambassador 0–20%, payout fee Rs 0–5000.');
  const db = getDb();
  const before = await db.select().from(t.settings);
  for (const [k, val] of [['platform_pct', v.platformPct], ['amb_pct', v.ambPct], ['payout_fee', v.payoutFee]] as const) {
    await db.insert(t.settings).values({ key: k, value: val, updatedBy: a.id }).onConflictDoUpdate({ target: t.settings.key, set: { value: val, updatedBy: a.id, updatedAt: new Date() } });
  }
  await audit(db, { actorId: a.id, category: 'Money', action: 'Platform defaults changed', before: Object.fromEntries(before.map((r) => [r.key, r.value])), after: v });
}

export async function adminPayments(a: Actor, status?: string, q?: string) {
  requireAdmin(a, 'payments');
  return getDb().select({ p: t.payments, payer: t.registrations.payerName, mun: t.muns.name, seats: t.registrations.seatCount })
    .from(t.payments).innerJoin(t.registrations, eq(t.registrations.id, t.payments.registrationId)).innerJoin(t.muns, eq(t.muns.id, t.payments.munId))
    .where(and(status && status !== 'all' ? eq(t.payments.status, status as t.Payment['status']) : undefined, q ? or(ilike(t.registrations.payerName, like(q)), ilike(t.muns.name, like(q)), ilike(t.payments.receiptNo, like(q)), ilike(t.payments.gatewayRef, like(q))) : undefined))
    .orderBy(desc(t.payments.createdAt)).limit(300);
}

export async function adminAudit(a: Actor, category?: string) {
  if (!a.staff?.isSuper && !adminCan(a, 'users')) fail('The audit log needs the "users" permission.', 'forbidden', 403);
  return getDb().select({ e: t.auditLog, actor: t.users.name }).from(t.auditLog).leftJoin(t.users, eq(t.users.id, t.auditLog.actorId))
    .where(category ? eq(t.auditLog.category, category) : undefined).orderBy(desc(t.auditLog.id)).limit(300);
}

export async function adminDelegatesOverview(a: Actor, q?: string) {
  requireAdmin(a, 'delegates');
  const db = getDb();
  const rows = await db.select({ seat: t.seats, mun: t.muns.name, portfolio: t.portfolios.name, committee: t.committees.code })
    .from(t.seats).innerJoin(t.registrations, eq(t.registrations.id, t.seats.registrationId)).innerJoin(t.muns, eq(t.muns.id, t.seats.munId))
    .leftJoin(t.portfolios, eq(t.portfolios.id, t.seats.portfolioId)).leftJoin(t.committees, eq(t.committees.id, t.portfolios.committeeId))
    .where(and(eq(t.registrations.status, 'confirmed'), q ? or(ilike(t.seats.name, like(q)), ilike(t.seats.institution, like(q)), ilike(t.muns.name, like(q))) : undefined))
    .orderBy(desc(t.seats.createdAt)).limit(300);
  return rows.map((r) => ({ ...r, seat: { ...r.seat, ...(r.seat.email ? contact(a, r.seat.email, r.seat.phone) : {}) } }));
}
