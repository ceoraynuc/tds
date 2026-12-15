import { and, asc, desc, eq, gte, ilike, inArray, or, sql, isNotNull } from 'drizzle-orm';
import { z } from 'zod';
import { getDb, type DbOrTx } from '../db';
import * as t from '../db/schema';
import { fail, forbid, notFound, slugify, todayPk, randomCode, endOfDayPk } from '../lib/core';
import { audit, notify, notifyAdmins, requireAdmin, requireRole, requireMunPerm, getSettings, HOST_PERMS, type Actor } from './base';
import { inviteUser } from './accounts';

export const LIVE_STATUSES = ['awaiting_host', 'pending', 'revision', 'accepted'] as const;
/** Fields that only change through an admin-approved change request once registrations are open. */
export const LOCKED_FIELDS = ['fee', 'startsOn', 'endsOn', 'venue'] as const;
const COLS: Record<string, string> = { fee: 'fee', startsOn: 'starts_on', endsOn: 'ends_on', venue: 'venue' };

const committeeInput = z.object({
  code: z.string().trim().min(2).max(12),
  name: z.string().trim().min(2).max(80),
  topic: z.string().trim().max(200).optional().default(''),
  portfolios: z.array(z.string().trim().min(1).max(60)).min(1, 'Each committee needs at least one portfolio'),
});
export const munInput = z.object({
  name: z.string().trim().min(3, 'Name the MUN').max(80),
  tagline: z.string().trim().max(120).optional().default(''),
  city: z.string().trim().min(2).max(40),
  venue: z.string().trim().min(2).max(120),
  about: z.string().trim().max(2000).optional().default(''),
  startsOn: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
  endsOn: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
  registrationClosesOn: z.string().regex(/^\d{4}-\d{2}-\d{2}$/).optional(),
  fee: z.coerce.number().int().min(0).max(200000),
  modes: z.array(z.enum(['individual', 'delegation'])).min(1),
  delegationMin: z.coerce.number().int().min(2).max(50).default(2),
  delegationMax: z.coerce.number().int().min(2).max(50).default(10),
  contactName: z.string().trim().max(80).optional(),
  contactPhone: z.string().trim().max(20).optional(),
  contactEmail: z.string().trim().max(120).optional(),
  committees: z.array(committeeInput).min(1, 'Add at least one committee'),
  schedule: z.array(z.object({ day: z.coerce.number().int().min(1), startsAt: z.string().optional(), title: z.string().min(1) })).optional().default([]),
});
export type MunInput = z.input<typeof munInput>;

function checkDates(v: { startsOn: string; endsOn: string; registrationClosesOn?: string }) {
  if (v.endsOn < v.startsOn) fail('The MUN must end on or after the day it starts.');
  if (v.startsOn <= todayPk()) fail('Pick a start date in the future.');
  if (v.registrationClosesOn && v.registrationClosesOn > v.startsOn) fail('Registration must close on or before the first day.');
}

async function uniqueSlug(db: DbOrTx, name: string, year: string) {
  const base = slugify(`${name}-${year}`);
  for (let i = 0; i < 50; i++) {
    const s = i ? `${base}-${i + 1}` : base;
    const [x] = await db.select({ id: t.muns.id }).from(t.muns).where(eq(t.muns.slug, s));
    if (!x) return s;
  }
  return `${base}-${randomCode(4).toLowerCase()}`;
}

async function writeCommittees(db: DbOrTx, munId: string, list: z.infer<typeof committeeInput>[]) {
  const codes = new Set<string>();
  for (const [i, c] of list.entries()) {
    const code = c.code.toUpperCase();
    if (codes.has(code)) fail(`Committee code ${code} is used twice.`);
    codes.add(code);
    const uniq = [...new Set(c.portfolios.map((p) => p.trim()))];
    const [row] = await db.insert(t.committees).values({ munId, code, name: c.name, topic: c.topic || null, sort: i }).returning();
    await db.insert(t.portfolios).values(uniq.map((name) => ({ committeeId: row.id, name })));
  }
}

/** Host creates a MUN as a draft. It goes nowhere until they submit it. */
export async function createMun(a: Actor, input: MunInput) {
  requireRole(a, 'host');
  const v = munInput.parse(input);
  checkDates(v);
  if (v.delegationMax < v.delegationMin) fail('Largest delegation must be at least the smallest.');
  const db = getDb();
  return db.transaction(async (tx) => {
    const [m] = await tx.insert(t.muns).values({
      slug: await uniqueSlug(tx, v.name, v.startsOn.slice(0, 4)), hostId: a.id, status: 'draft', name: v.name, tagline: v.tagline,
      city: v.city, venue: v.venue, about: v.about, startsOn: v.startsOn, endsOn: v.endsOn, fee: v.fee, modes: v.modes,
      delegationMin: v.delegationMin, delegationMax: v.delegationMax,
      registrationClosesAt: endOfDayPk(v.registrationClosesOn ?? v.startsOn),
      contactName: v.contactName || a.name, contactPhone: v.contactPhone || null, contactEmail: v.contactEmail || a.email,
    }).returning();
    await writeCommittees(tx, m.id, v.committees);
    if (v.schedule.length) await tx.insert(t.munSchedule).values(v.schedule.map((s) => ({ munId: m.id, day: s.day, startsAt: s.startsAt || null, title: s.title })));
    await audit(tx, { actorId: a.id, category: 'MUNs', action: 'MUN created', entityType: 'mun', entityId: m.id, after: { name: m.name } });
    return m;
  });
}

/** Host submits for review. Needs a verified phone, accepted payout terms, and no other live MUN. */
export async function submitMun(a: Actor, munId: string, acceptPayoutTerms: boolean) {
  const db = getDb();
  const [m] = await db.select().from(t.muns).where(eq(t.muns.id, munId));
  if (!m) notFound('MUN');
  if (m.hostId !== a.id) forbid('Only the host can submit this MUN.');
  if (!['draft', 'revision', 'awaiting_host'].includes(m.status)) fail('This MUN has already been submitted.');
  if (!acceptPayoutTerms) fail('Accept the payout terms to continue.');
  const [u] = await db.select().from(t.users).where(eq(t.users.id, a.id));
  if (!u.phoneVerified) fail('Verify your phone number first.', 'phone_unverified');
  if (u.cnicStatus === 'none' || u.cnicStatus === 'rejected') fail('Send your CNIC for verification first.', 'cnic_missing');
  await assertNoOtherLiveMun(db, a.id, m.id);
  try {
    await db.transaction(async (tx) => {
      await tx.update(t.muns).set({ status: 'pending', payoutAccepted: true, submittedAt: new Date(), statusReason: null }).where(eq(t.muns.id, m.id));
      await audit(tx, { actorId: a.id, category: 'MUNs', action: 'MUN submitted for review', entityType: 'mun', entityId: m.id, before: { status: m.status }, after: { status: 'pending' } });
      await notifyAdmins(tx, 'muns', { kind: 'mun', title: `New MUN to review: ${m.name}`, link: '/admin/muns' });
    });
  } catch (e) {
    if (String((e as Error).message + ((e as { cause?: Error }).cause?.message ?? '')).includes('one_live_mun_per_host')) fail('You already have a live MUN. One MUN at a time.', 'one_live');
    throw e;
  }
}

async function assertNoOtherLiveMun(db: DbOrTx, hostId: string, exceptId?: string) {
  const live = await db.select({ id: t.muns.id, name: t.muns.name }).from(t.muns)
    .where(and(eq(t.muns.hostId, hostId), inArray(t.muns.status, [...LIVE_STATUSES])));
  const other = live.find((x) => x.id !== exceptId);
  if (other) fail(`You already have a live MUN (${other.name}). A host runs one MUN at a time.`, 'one_live');
}

/** Admin decision. Accepting needs the host's CNIC verified, and snapshots the platform and ambassador percentages. */
export async function decideMun(admin: Actor, munId: string, decision: 'accept' | 'revision' | 'reject', reason?: string) {
  requireAdmin(admin, 'muns');
  const db = getDb();
  return db.transaction(async (tx) => {
    const [m] = await tx.select().from(t.muns).where(eq(t.muns.id, munId)).for('update');
    if (!m) notFound('MUN');
    if (m.status !== 'pending') fail('Only MUNs waiting for review can be decided.');
    if (decision !== 'accept' && !reason?.trim()) fail('Write a reason so the host knows what to change.');
    const [host] = await tx.select().from(t.users).where(eq(t.users.id, m.hostId));
    const patch: Partial<t.Mun> = { decidedAt: new Date(), statusReason: reason?.trim() || null };
    if (decision === 'accept') {
      if (host.cnicStatus !== 'verified') fail('Verify the host\'s CNIC before accepting this MUN.', 'cnic_unverified');
      const s = await getSettings(tx);
      patch.status = 'accepted';
      patch.feePct = String(m.feePct ?? s.platformPct);
      patch.ambPct = m.ambassadorId ? String(m.ambPct ?? s.ambPct) : '0';
    } else patch.status = decision === 'revision' ? 'revision' : 'rejected';
    await tx.update(t.muns).set(patch).where(eq(t.muns.id, m.id));
    await audit(tx, { actorId: admin.id, category: 'MUNs', action: `MUN ${patch.status}`, entityType: 'mun', entityId: m.id, before: { status: m.status }, after: { status: patch.status, reason: patch.statusReason, feePct: patch.feePct, ambPct: patch.ambPct } });
    const title = decision === 'accept' ? `${m.name} is live` : decision === 'revision' ? `${m.name} needs changes` : `${m.name} was not accepted`;
    await notify(tx, m.hostId, { kind: 'mun', title, body: reason, link: '/host' });
    if (m.ambassadorId) await notify(tx, m.ambassadorId, { kind: 'mun', title, link: '/amb' });
    return patch.status;
  });
}

/** Admin can set the per-MUN percentages before the MUN is accepted; after that they are a snapshot. */
export async function setMunPercentages(admin: Actor, munId: string, feePct: number, ambPct: number) {
  requireAdmin(admin, 'payments');
  if (feePct < 0 || feePct > 50 || ambPct < 0 || ambPct > 20) fail('Platform fee 0–50% and ambassador share 0–20%.');
  const db = getDb();
  const [m] = await db.select().from(t.muns).where(eq(t.muns.id, munId));
  if (!m) notFound('MUN');
  if (m.status === 'accepted' || m.status === 'completed') fail('Percentages are locked once a MUN is accepted.');
  await db.update(t.muns).set({ feePct: String(feePct), ambPct: String(ambPct) }).where(eq(t.muns.id, munId));
  await audit(db, { actorId: admin.id, category: 'Money', action: 'MUN percentages set', entityType: 'mun', entityId: munId, before: { feePct: m.feePct, ambPct: m.ambPct }, after: { feePct, ambPct } });
}

/** Host edits. Before acceptance anything goes; after, locked fields need a change request. */
export async function updateMun(a: Actor, munId: string, patch: Partial<{ name: string; tagline: string; about: string; city: string; venue: string; fee: number; startsOn: string; endsOn: string; contactName: string; contactPhone: string; contactEmail: string; registrationClosesOn: string }>) {
  const db = getDb();
  const { mun: m } = await requireMunPerm(a, munId, 'details');
  const open = m.status === 'accepted';
  if (['rejected', 'cancelled', 'completed'].includes(m.status)) fail('This MUN can no longer be edited.');
  if (open) {
    const locked = LOCKED_FIELDS.filter((f) => patch[f] !== undefined && String(patch[f]) !== String(m[f]));
    if (locked.length) fail(`${locked.join(', ')} are locked while registrations are open. Send a change request instead.`, 'locked');
    if (patch.name !== undefined && patch.name !== m.name) fail('The name is locked while registrations are open. Send a change request instead.', 'locked');
  }
  const set: Partial<t.Mun> = {};
  for (const k of ['name', 'tagline', 'about', 'city', 'venue', 'contactName', 'contactPhone', 'contactEmail'] as const) if (patch[k] !== undefined) set[k] = String(patch[k]).trim();
  if (patch.fee !== undefined) { if (!(patch.fee >= 0)) fail('Fee must be zero or more.'); set.fee = Math.round(patch.fee); }
  if (patch.startsOn || patch.endsOn) {
    const s = patch.startsOn ?? m.startsOn, e = patch.endsOn ?? m.endsOn;
    checkDates({ startsOn: s, endsOn: e }); set.startsOn = s; set.endsOn = e;
  }
  if (patch.registrationClosesOn) {
    if (patch.registrationClosesOn > (set.startsOn ?? m.startsOn)) fail('Registration must close on or before the first day.');
    set.registrationClosesAt = endOfDayPk(patch.registrationClosesOn);
  }
  if (!Object.keys(set).length) return;
  await db.transaction(async (tx) => {
    await tx.update(t.muns).set(set).where(eq(t.muns.id, munId));
    const before = Object.fromEntries(Object.keys(set).map((k) => [k, (m as Record<string, unknown>)[k]]));
    await audit(tx, { actorId: a.id, category: 'MUNs', action: 'MUN details edited', entityType: 'mun', entityId: munId, before, after: set });
  });
}

export async function requestChange(a: Actor, munId: string, field: (typeof LOCKED_FIELDS)[number] | 'name', newValue: string, reason: string) {
  const { mun: m } = await requireMunPerm(a, munId, 'details');
  if (![...LOCKED_FIELDS, 'name'].includes(field)) fail('That field can be edited directly.');
  if (!reason.trim()) fail('Say why the change is needed.');
  if (field === 'fee' && !(Number(newValue) >= 0)) fail('Enter a valid fee.');
  if ((field === 'startsOn' || field === 'endsOn') && !/^\d{4}-\d{2}-\d{2}$/.test(newValue)) fail('Enter a date.');
  const db = getDb();
  try {
    const [r] = await db.insert(t.munChangeRequests).values({ munId, requestedBy: a.id, field, oldValue: String(m[field]), newValue: newValue.trim(), reason: reason.trim() }).returning();
    await audit(db, { actorId: a.id, category: 'MUNs', action: 'Change requested', entityType: 'mun', entityId: munId, after: { field, from: m[field], to: newValue } });
    await notifyAdmins(db, 'muns', { kind: 'change', title: `Change request: ${m.name} (${field})`, link: '/admin/muns' });
    return r;
  } catch (e) {
    if (String(e).includes('one_open_change_per_field') || String((e as { cause?: unknown }).cause).includes('one_open_change_per_field')) fail('There is already an open request for this field.');
    throw e;
  }
}

export async function decideChange(admin: Actor, requestId: string, approve: boolean, note?: string) {
  requireAdmin(admin, 'muns');
  const db = getDb();
  await db.transaction(async (tx) => {
    const [r] = await tx.select().from(t.munChangeRequests).where(eq(t.munChangeRequests.id, requestId)).for('update');
    if (!r) notFound('Change request');
    if (r.status !== 'open') fail('This request was already decided.');
    const [m] = await tx.select().from(t.muns).where(eq(t.muns.id, r.munId)).for('update');
    if (approve) {
      const set: Partial<t.Mun> = {};
      if (r.field === 'fee') set.fee = Math.round(Number(r.newValue));
      else if (r.field === 'startsOn' || r.field === 'endsOn' || r.field === 'venue' || r.field === 'name') (set as Record<string, string>)[r.field] = r.newValue!;
      const s = set.startsOn ?? m.startsOn, e = set.endsOn ?? m.endsOn;
      if (e < s) fail('That change would make the MUN end before it starts.');
      await tx.update(t.muns).set(set).where(eq(t.muns.id, m.id));
      void COLS;
    }
    await tx.update(t.munChangeRequests).set({ status: approve ? 'approved' : 'rejected', decidedBy: admin.id, decidedAt: new Date() }).where(eq(t.munChangeRequests.id, r.id));
    await audit(tx, { actorId: admin.id, category: 'MUNs', action: approve ? 'Change approved' : 'Change rejected', entityType: 'mun', entityId: m.id, before: { [r.field]: r.oldValue }, after: { [r.field]: approve ? r.newValue : r.oldValue, note } });
    await notify(tx, r.requestedBy, { kind: 'change', title: `Your ${r.field} change was ${approve ? 'approved' : 'rejected'}`, body: note, link: '/host' });
  });
}

// ---------- committees ----------
export async function addCommittee(a: Actor, munId: string, c: z.input<typeof committeeInput>) {
  await requireMunPerm(a, munId, 'committees');
  const db = getDb();
  const v = committeeInput.parse(c);
  const [{ n }] = await db.select({ n: sql<number>`count(*)::int` }).from(t.committees).where(eq(t.committees.munId, munId));
  await db.transaction(async (tx) => {
    const [dup] = await tx.select().from(t.committees).where(and(eq(t.committees.munId, munId), eq(t.committees.code, v.code.toUpperCase())));
    if (dup) fail('A committee with this code already exists.');
    const [row] = await tx.insert(t.committees).values({ munId, code: v.code.toUpperCase(), name: v.name, topic: v.topic || null, sort: n }).returning();
    await tx.insert(t.portfolios).values([...new Set(v.portfolios)].map((name) => ({ committeeId: row.id, name })));
    await audit(tx, { actorId: a.id, category: 'MUNs', action: 'Committee added', entityType: 'mun', entityId: munId, after: { code: row.code, seats: v.portfolios.length } });
  });
}
export async function editCommittee(a: Actor, committeeId: string, v: { name?: string; topic?: string; addPortfolios?: string[] }) {
  const db = getDb();
  const [c] = await db.select().from(t.committees).where(eq(t.committees.id, committeeId));
  if (!c) notFound('Committee');
  await requireMunPerm(a, c.munId, 'committees');
  await db.transaction(async (tx) => {
    const set: Partial<typeof t.committees.$inferInsert> = {};
    if (v.name?.trim()) set.name = v.name.trim();
    if (v.topic !== undefined) set.topic = v.topic.trim() || null;
    if (Object.keys(set).length) await tx.update(t.committees).set(set).where(eq(t.committees.id, c.id));
    const add = [...new Set((v.addPortfolios ?? []).map((s) => s.trim()).filter(Boolean))];
    if (add.length) {
      const existing = new Set((await tx.select({ name: t.portfolios.name }).from(t.portfolios).where(eq(t.portfolios.committeeId, c.id))).map((p) => p.name));
      const fresh = add.filter((x) => !existing.has(x));
      if (fresh.length) await tx.insert(t.portfolios).values(fresh.map((name) => ({ committeeId: c.id, name })));
    }
    await audit(tx, { actorId: a.id, category: 'MUNs', action: 'Committee edited', entityType: 'mun', entityId: c.munId, before: { name: c.name, topic: c.topic }, after: { ...set, added: add } });
  });
}
export async function removePortfolio(a: Actor, portfolioId: string) {
  const db = getDb();
  const [p] = await db.select({ p: t.portfolios, munId: t.committees.munId }).from(t.portfolios).innerJoin(t.committees, eq(t.committees.id, t.portfolios.committeeId)).where(eq(t.portfolios.id, portfolioId));
  if (!p) notFound('Portfolio');
  await requireMunPerm(a, p.munId, 'committees');
  const [used] = await db.select({ id: t.seats.id }).from(t.seats).where(eq(t.seats.portfolioId, portfolioId));
  if (used) fail('This portfolio is allotted to a delegate. Change their allotment first.');
  await db.delete(t.portfolios).where(eq(t.portfolios.id, portfolioId));
  await audit(db, { actorId: a.id, category: 'MUNs', action: 'Portfolio removed', entityType: 'mun', entityId: p.munId, before: { portfolio: p.p.name } });
}

// ---------- ambassador registers a MUN for a host ----------
export const ambMunInput = z.object({
  munName: z.string().trim().min(3).max(80),
  city: z.string().trim().min(2).max(40),
  startsOn: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
  endsOn: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
  hostName: z.string().trim().min(2).max(80),
  hostEmail: z.string().trim().toLowerCase().email(),
  hostPhone: z.string().trim().max(20).optional(),
  ambPct: z.coerce.number().min(0).max(20).default(3),
});
export async function ambassadorRegisterMun(a: Actor, input: z.input<typeof ambMunInput>) {
  requireRole(a, 'ambassador');
  const v = ambMunInput.parse(input);
  checkDates(v);
  const db = getDb();
  const [me] = await db.select().from(t.users).where(eq(t.users.id, a.id));
  if (me.cnicStatus !== 'verified') fail('Your CNIC must be verified before you register MUNs.', 'cnic_unverified');
  return db.transaction(async (tx) => {
    const { user: host, token } = await inviteUser(tx, a, { role: 'host', name: v.hostName, email: v.hostEmail, phone: v.hostPhone, reason: `registered your MUN "${v.munName}" on The Delegate Suite` });
    if (host.role !== 'host') fail('That email belongs to an account that is not a host.');
    await assertNoOtherLiveMun(tx, host.id);
    const [m] = await tx.insert(t.muns).values({
      slug: await uniqueSlug(tx, v.munName, v.startsOn.slice(0, 4)), hostId: host.id, ambassadorId: a.id, source: 'ambassador', status: 'awaiting_host',
      name: v.munName, city: v.city, venue: 'To be confirmed', startsOn: v.startsOn, endsOn: v.endsOn, fee: 0, modes: ['individual', 'delegation'],
      delegationMin: 2, delegationMax: 10, ambPct: String(v.ambPct), registrationClosesAt: endOfDayPk(v.startsOn),
    }).returning();
    await audit(tx, { actorId: a.id, category: 'MUNs', action: 'MUN registered by ambassador', entityType: 'mun', entityId: m.id, after: { name: m.name, host: v.hostEmail, ambPct: v.ambPct } });
    await notify(tx, host.id, { kind: 'mun', title: `${a.name} registered ${m.name} for you`, body: 'Fill in the details and confirm.', link: `/host/mun/${m.id}/details` });
    return { mun: m, hostInviteToken: token };
  });
}

/** Host fills in an ambassador-registered MUN (status awaiting_host): full details and committees. */
export async function completeAwaitingMun(a: Actor, munId: string, input: MunInput) {
  const db = getDb();
  const [m] = await db.select().from(t.muns).where(eq(t.muns.id, munId));
  if (!m) notFound('MUN');
  if (m.hostId !== a.id) forbid();
  if (m.status !== 'awaiting_host' && m.status !== 'draft' && m.status !== 'revision') fail('This MUN is not waiting for details.');
  const v = munInput.parse(input);
  checkDates(v);
  await db.transaction(async (tx) => {
    const regs = await tx.select({ id: t.registrations.id }).from(t.registrations).where(eq(t.registrations.munId, munId)).limit(1);
    if (regs.length) fail('This MUN already has registrations.');
    await tx.update(t.muns).set({
      name: v.name, tagline: v.tagline, city: v.city, venue: v.venue, about: v.about, startsOn: v.startsOn, endsOn: v.endsOn, fee: v.fee, modes: v.modes,
      delegationMin: v.delegationMin, delegationMax: v.delegationMax, registrationClosesAt: endOfDayPk(v.registrationClosesOn ?? v.startsOn),
      contactName: v.contactName || a.name, contactPhone: v.contactPhone || null, contactEmail: v.contactEmail || a.email,
    }).where(eq(t.muns.id, munId));
    await tx.delete(t.committees).where(eq(t.committees.munId, munId));
    await writeCommittees(tx, munId, v.committees);
    await audit(tx, { actorId: a.id, category: 'MUNs', action: 'MUN details completed', entityType: 'mun', entityId: munId });
  });
}

export async function hostDeclineAwaiting(a: Actor, munId: string, reason: string) {
  const db = getDb();
  const [m] = await db.select().from(t.muns).where(eq(t.muns.id, munId));
  if (!m || m.hostId !== a.id) forbid();
  if (m.status !== 'awaiting_host') fail('Only MUNs waiting for you can be declined.');
  await db.update(t.muns).set({ status: 'cancelled', statusReason: reason || 'Declined by host' }).where(eq(t.muns.id, munId));
  await audit(db, { actorId: a.id, category: 'MUNs', action: 'Host declined MUN', entityType: 'mun', entityId: munId, after: { reason } });
  await notify(db, m.ambassadorId, { kind: 'mun', title: `${m.name} was declined by the host`, body: reason, link: '/amb' });
}

// ---------- team ----------
export async function addTeamMember(a: Actor, munId: string, v: { name: string; email: string; title: string; perms: string[] }) {
  const { mun } = await requireMunPerm(a, munId, 'team');
  const perms = v.perms.filter((p) => (HOST_PERMS as readonly string[]).includes(p));
  if (!perms.length) fail('Choose at least one section they can see.');
  const db = getDb();
  await db.transaction(async (tx) => {
    const { user } = await inviteUser(tx, a, { role: 'delegate', name: v.name, email: v.email, reason: `added you to the ${mun.name} team` });
    if (user.id === mun.hostId) fail('The host already has every permission.');
    const [ex] = await tx.select().from(t.munTeam).where(and(eq(t.munTeam.munId, munId), eq(t.munTeam.userId, user.id)));
    if (ex) fail('This person is already on the team.');
    await tx.insert(t.munTeam).values({ munId, userId: user.id, title: v.title.trim() || 'Team', perms });
    await audit(tx, { actorId: a.id, category: 'Staff', action: 'Team member added', entityType: 'mun', entityId: munId, after: { email: user.email, perms } });
    await notify(tx, user.id, { kind: 'team', title: `You joined the ${mun.name} team`, link: '/host' });
  });
}
export async function setTeamPerms(a: Actor, memberId: string, perms: string[]) {
  const db = getDb();
  const [tm] = await db.select().from(t.munTeam).where(eq(t.munTeam.id, memberId));
  if (!tm) notFound('Team member');
  await requireMunPerm(a, tm.munId, 'team');
  if (tm.userId === a.id) fail('You cannot change your own permissions.');
  const clean = perms.filter((p) => (HOST_PERMS as readonly string[]).includes(p));
  await db.update(t.munTeam).set({ perms: clean }).where(eq(t.munTeam.id, memberId));
  await audit(db, { actorId: a.id, category: 'Staff', action: 'Team permissions changed', entityType: 'mun', entityId: tm.munId, before: { perms: tm.perms }, after: { perms: clean } });
}
export async function removeTeamMember(a: Actor, memberId: string) {
  const db = getDb();
  const [tm] = await db.select().from(t.munTeam).where(eq(t.munTeam.id, memberId));
  if (!tm) notFound('Team member');
  await requireMunPerm(a, tm.munId, 'team');
  await db.delete(t.munTeam).where(eq(t.munTeam.id, memberId));
  await audit(db, { actorId: a.id, category: 'Staff', action: 'Team member removed', entityType: 'mun', entityId: tm.munId, before: { userId: tm.userId, perms: tm.perms } });
}

// ---------- reads ----------
export async function seatStats(db: DbOrTx, munIds: string[]) {
  if (!munIds.length) return new Map<string, { total: number; held: number }>();
  const total = await db.select({ munId: t.committees.munId, n: sql<number>`count(${t.portfolios.id})::int` })
    .from(t.committees).leftJoin(t.portfolios, eq(t.portfolios.committeeId, t.committees.id))
    .where(inArray(t.committees.munId, munIds)).groupBy(t.committees.munId);
  const held = await db.select({ munId: t.seats.munId, n: sql<number>`count(*)::int` })
    .from(t.seats).innerJoin(t.registrations, eq(t.registrations.id, t.seats.registrationId))
    .where(and(inArray(t.seats.munId, munIds), sql`(${t.registrations.status} = 'confirmed' OR (${t.registrations.status} = 'pending' AND ${t.registrations.holdExpiresAt} > now()))`))
    .groupBy(t.seats.munId);
  const out = new Map<string, { total: number; held: number }>();
  for (const id of munIds) out.set(id, { total: total.find((x) => x.munId === id)?.n ?? 0, held: held.find((x) => x.munId === id)?.n ?? 0 });
  return out;
}

export interface MunFilters { q?: string; city?: string; month?: string; mode?: 'individual' | 'delegation'; maxFee?: number; sort?: 'soon' | 'fee' | 'new'; open?: boolean }

export async function listPublicMuns(f: MunFilters = {}) {
  const db = getDb();
  const today = todayPk();
  const conds = [eq(t.muns.status, 'accepted'), gte(t.muns.endsOn, today)];
  if (f.q?.trim()) {
    const q = `%${f.q.trim()}%`;
    conds.push(or(ilike(t.muns.name, q), ilike(t.muns.city, q), ilike(t.muns.venue, q),
      sql`EXISTS (SELECT 1 FROM committees c WHERE c.mun_id = ${t.muns.id} AND (c.name ILIKE ${q} OR c.code ILIKE ${q}))`)!);
  }
  if (f.city) conds.push(eq(t.muns.city, f.city));
  if (f.month && /^\d{4}-\d{2}$/.test(f.month)) conds.push(sql`to_char(${t.muns.startsOn}, 'YYYY-MM') = ${f.month}`);
  if (f.mode) conds.push(sql`${f.mode}::reg_type = ANY(${t.muns.modes})`);
  if (f.maxFee !== undefined && !Number.isNaN(f.maxFee)) conds.push(sql`${t.muns.fee} <= ${f.maxFee}`);
  if (f.open) conds.push(sql`${t.muns.registrationClosesAt} > now()`);
  const order = f.sort === 'fee' ? [asc(t.muns.fee)] : f.sort === 'new' ? [desc(t.muns.decidedAt)] : [asc(t.muns.startsOn)];
  const rows = await db.select().from(t.muns).where(and(...conds)).orderBy(...order);
  return decorate(rows);
}

export async function decorate(rows: t.Mun[]) {
  const db = getDb();
  const ids = rows.map((r) => r.id);
  const stats = await seatStats(db, ids);
  const comms = ids.length ? await db.select({ munId: t.committees.munId, code: t.committees.code }).from(t.committees).where(inArray(t.committees.munId, ids)).orderBy(asc(t.committees.sort)) : [];
  const rating = ids.length ? await db.select({ munId: t.reviews.munId, avg: sql<number>`round(avg(${t.reviews.stars})::numeric,1)::float`, n: sql<number>`count(*)::int` }).from(t.reviews).where(inArray(t.reviews.munId, ids)).groupBy(t.reviews.munId) : [];
  return rows.map((m) => {
    const s = stats.get(m.id)!;
    return {
      ...m,
      seatsTotal: s.total, seatsLeft: Math.max(0, s.total - s.held),
      committeeCodes: comms.filter((c) => c.munId === m.id).map((c) => c.code),
      rating: rating.find((r) => r.munId === m.id) ?? null,
      registrationOpen: !!m.registrationClosesAt && m.registrationClosesAt > new Date() && m.status === 'accepted' && s.total - s.held > 0,
    };
  });
}

export async function getMunBySlug(slug: string, viewer?: Actor | null) {
  const db = getDb();
  const [m] = await db.select().from(t.muns).where(eq(t.muns.slug, slug));
  if (!m) return null;
  const isPublic = m.status === 'accepted' || m.status === 'completed';
  if (!isPublic) {
    // Only the host team and admins can preview an unlisted MUN.
    if (!viewer) return null;
    const team = viewer.id === m.hostId || (await db.select().from(t.munTeam).where(and(eq(t.munTeam.munId, m.id), eq(t.munTeam.userId, viewer.id)))).length > 0;
    if (!team && viewer.role !== 'admin') return null;
  }
  const [d] = await decorate([m]);
  const comms = await db.select().from(t.committees).where(eq(t.committees.munId, m.id)).orderBy(asc(t.committees.sort));
  const ports = comms.length ? await db.select({ id: t.portfolios.id, committeeId: t.portfolios.committeeId, name: t.portfolios.name, taken: sql<boolean>`EXISTS (SELECT 1 FROM seats s WHERE s.portfolio_id = ${t.portfolios.id})` }).from(t.portfolios).where(inArray(t.portfolios.committeeId, comms.map((c) => c.id))) : [];
  const schedule = await db.select().from(t.munSchedule).where(eq(t.munSchedule.munId, m.id)).orderBy(asc(t.munSchedule.day), asc(t.munSchedule.startsAt));
  const [host] = await db.select({ name: t.users.name, institution: t.users.institution, cnicStatus: t.users.cnicStatus }).from(t.users).where(eq(t.users.id, m.hostId));
  const reviews = await db.select({ id: t.reviews.id, stars: t.reviews.stars, body: t.reviews.body, createdAt: t.reviews.createdAt, name: t.users.name }).from(t.reviews).innerJoin(t.users, eq(t.users.id, t.reviews.userId)).where(eq(t.reviews.munId, m.id)).orderBy(desc(t.reviews.createdAt)).limit(20);
  return {
    ...d, host,
    committees: comms.map((c) => {
      const p = ports.filter((x) => x.committeeId === c.id);
      return { ...c, seats: p.length, free: p.filter((x) => !x.taken).length, portfolios: p.map((x) => x.name) };
    }),
    schedule, reviews,
  };
}

export async function featuredMuns(limit = 4) {
  const all = await listPublicMuns({ sort: 'soon' });
  return [...all.filter((m) => m.featured), ...all.filter((m) => !m.featured)].slice(0, limit);
}
export async function cities() {
  const r = await getDb().selectDistinct({ city: t.muns.city }).from(t.muns).where(eq(t.muns.status, 'accepted')).orderBy(asc(t.muns.city));
  return r.map((x) => x.city);
}

export async function hostMuns(a: Actor) {
  const db = getDb();
  const own = await db.select().from(t.muns).where(eq(t.muns.hostId, a.id)).orderBy(desc(t.muns.createdAt));
  const teamRows = await db.select({ m: t.muns, perms: t.munTeam.perms }).from(t.munTeam).innerJoin(t.muns, eq(t.muns.id, t.munTeam.munId)).where(eq(t.munTeam.userId, a.id));
  const dec = await decorate([...own, ...teamRows.map((r) => r.m)]);
  return dec.map((m) => ({ ...m, owner: m.hostId === a.id, perms: m.hostId === a.id ? [...HOST_PERMS] as string[] : teamRows.find((r) => r.m.id === m.id)!.perms }));
}

/** Accepted MUNs whose last day has passed become completed, which frees the host for the next one. */
export async function rolloverCompleted() {
  const db = getDb();
  const r = await db.update(t.muns).set({ status: 'completed' }).where(and(eq(t.muns.status, 'accepted'), sql`${t.muns.endsOn} < ${todayPk()}::date`)).returning({ id: t.muns.id });
  return r.length;
}

export async function toggleSaved(a: Actor, munId: string) {
  const db = getDb();
  const [ex] = await db.select().from(t.savedMuns).where(and(eq(t.savedMuns.userId, a.id), eq(t.savedMuns.munId, munId)));
  if (ex) { await db.delete(t.savedMuns).where(and(eq(t.savedMuns.userId, a.id), eq(t.savedMuns.munId, munId))); return false; }
  await db.insert(t.savedMuns).values({ userId: a.id, munId });
  return true;
}
export async function savedMuns(a: Actor) {
  const db = getDb();
  const rows = await db.select({ m: t.muns }).from(t.savedMuns).innerJoin(t.muns, eq(t.muns.id, t.savedMuns.munId)).where(and(eq(t.savedMuns.userId, a.id), isNotNull(t.muns.id)));
  return decorate(rows.map((r) => r.m));
}
export async function subscribeNewsletter(email: string) {
  const e = z.string().trim().toLowerCase().email('Enter a valid email').parse(email);
  await getDb().insert(t.newsletterSubscribers).values({ email: e }).onConflictDoNothing();
}
