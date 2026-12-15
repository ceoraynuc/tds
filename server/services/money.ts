import { and, desc, eq, inArray, sql } from 'drizzle-orm';
import { getDb, type DbOrTx } from '../db';
import * as t from '../db/schema';
import { fail, forbid, notFound, randomCode } from '../lib/core';
import { audit, notify, requireAdmin, requireMunPerm, getSettings, type Actor } from './base';

export const PAYOUT_METHODS = ['bank', 'cheque', 'cash'] as const;

/**
 * Money for one MUN, from the snapshotted percentages:
 *   collected   = sum of paid payments
 *   platform    = collected x fee_pct
 *   ambassador  = collected x amb_pct
 *   host share  = collected - platform - ambassador
 * Available = share - gross already paid out. Each payout keeps a flat fee: net = gross - fee.
 */
export async function munMoney(munId: string, db: DbOrTx = getDb()) {
  const [m] = await db.select().from(t.muns).where(eq(t.muns.id, munId));
  if (!m) notFound('MUN');
  const [{ collected, count }] = await db.select({ collected: sql<number>`coalesce(sum(${t.payments.amount}),0)::bigint`, count: sql<number>`count(*)::int` }).from(t.payments).where(and(eq(t.payments.munId, munId), eq(t.payments.status, 'paid')));
  const feePct = Number(m.feePct ?? 0), ambPct = Number(m.ambPct ?? 0);
  const c = Number(collected);
  const platform = Math.round(c * feePct / 100), ambassador = Math.round(c * ambPct / 100);
  const hostShare = c - platform - ambassador;
  const paid = await db.select({ kind: t.payouts.kind, gross: sql<number>`coalesce(sum(${t.payouts.gross}),0)::bigint`, fees: sql<number>`coalesce(sum(${t.payouts.fee}),0)::bigint` }).from(t.payouts).where(eq(t.payouts.munId, munId)).groupBy(t.payouts.kind);
  const paidHost = Number(paid.find((p) => p.kind === 'host')?.gross ?? 0), paidAmb = Number(paid.find((p) => p.kind === 'ambassador')?.gross ?? 0);
  const payoutFees = paid.reduce((s, p) => s + Number(p.fees), 0);
  return {
    mun: m, collected: c, payments: count, feePct, ambPct, platform, ambassador, hostShare,
    paidHost, paidAmb, availableHost: hostShare - paidHost, availableAmb: ambassador - paidAmb, payoutFees,
  };
}

/** Step 1 of 2: finance prepares a payout. Nothing moves; a short confirmation code is returned. */
export async function preparePayout(admin: Actor, v: { munId: string; kind: 'host' | 'ambassador'; gross: number; method: string; reference?: string }) {
  requireAdmin(admin, 'payments');
  if (!(PAYOUT_METHODS as readonly string[]).includes(v.method)) fail('Pick bank transfer, cheque or cash.');
  const gross = Math.round(Number(v.gross));
  const s = await getSettings();
  if (!(gross > s.payoutFee)) fail(`A payout must be more than the Rs ${s.payoutFee} payout fee.`);
  const mm = await munMoney(v.munId);
  const avail = v.kind === 'host' ? mm.availableHost : mm.availableAmb;
  if (gross > avail) fail(`Only Rs ${avail.toLocaleString('en-US')} is available for this ${v.kind}.`, 'over_balance');
  const recipientId = v.kind === 'host' ? mm.mun.hostId : mm.mun.ambassadorId;
  if (!recipientId) fail('This MUN has no ambassador.');
  const code = randomCode(6);
  const [i] = await getDb().insert(t.payoutIntents).values({ munId: v.munId, kind: v.kind, recipientId: recipientId!, gross, method: v.method, reference: v.reference?.trim() || null, confirmCode: code, createdBy: admin.id, expiresAt: new Date(Date.now() + 10 * 60_000) }).returning();
  return { intentId: i.id, confirmCode: code, gross, fee: s.payoutFee, net: gross - s.payoutFee, available: avail };
}

/** Step 2 of 2: the same finance user confirms by re-typing the code. Balance is re-checked under a lock. */
export async function confirmPayout(admin: Actor, intentId: string, code: string) {
  requireAdmin(admin, 'payments');
  const db = getDb();
  return db.transaction(async (tx) => {
    const [i] = await tx.select().from(t.payoutIntents).where(eq(t.payoutIntents.id, intentId)).for('update');
    if (!i) notFound('Payout');
    if (i.createdBy !== admin.id) forbid('The person who prepared the payout must confirm it.');
    if (i.usedAt) fail('This payout was already confirmed.', 'used');
    if (i.expiresAt < new Date()) fail('This confirmation expired. Prepare the payout again.', 'expired');
    if (i.confirmCode !== code.trim().toUpperCase()) fail('The confirmation code does not match.', 'bad_code');
    await tx.select({ id: t.muns.id }).from(t.muns).where(eq(t.muns.id, i.munId)).for('update');
    const mm = await munMoney(i.munId, tx);
    const avail = i.kind === 'host' ? mm.availableHost : mm.availableAmb;
    if (i.gross > avail) fail('The balance changed. Prepare the payout again.', 'over_balance');
    const s = await getSettings(tx);
    const [bank] = await tx.select().from(t.bankAccounts).where(and(eq(t.bankAccounts.userId, i.recipientId), eq(t.bankAccounts.isDefault, true)));
    if (i.method === 'bank' && !bank) fail('The recipient has no bank account on file.');
    const [p] = await tx.insert(t.payouts).values({ munId: i.munId, kind: i.kind, recipientId: i.recipientId, bankAccountId: bank?.id ?? null, gross: i.gross, fee: s.payoutFee, net: i.gross - s.payoutFee, method: i.method, reference: i.reference, paidBy: admin.id }).returning();
    await tx.update(t.payoutIntents).set({ usedAt: new Date() }).where(eq(t.payoutIntents.id, i.id));
    await audit(tx, { actorId: admin.id, category: 'Money', action: 'Payout made', entityType: 'mun', entityId: i.munId, before: { available: avail }, after: { payoutId: p.id, kind: i.kind, gross: i.gross, fee: p.fee, net: p.net, method: i.method } });
    await notify(tx, i.recipientId, { kind: 'payout', title: `Payout sent: Rs ${p.net.toLocaleString('en-US')}`, body: `${mm.mun.name}, by ${i.method}. Rs ${p.fee} payout fee deducted.`, link: i.kind === 'host' ? '/host/payouts' : '/amb/earnings' });
    return p;
  });
}

export async function payoutsFor(a: Actor, munId: string) {
  const db = getDb();
  const [m] = await db.select().from(t.muns).where(eq(t.muns.id, munId));
  if (!m) notFound('MUN');
  if (a.role === 'admin') requireAdmin(a, 'payments');
  else if (a.role === 'ambassador') { if (m.ambassadorId !== a.id) forbid(); }
  else await requireMunPerm(a, munId, 'payments');
  const rows = await db.select().from(t.payouts).where(and(eq(t.payouts.munId, munId), a.role === 'ambassador' ? eq(t.payouts.kind, 'ambassador') : a.role === 'admin' ? undefined : eq(t.payouts.kind, 'host'))).orderBy(desc(t.payouts.paidAt));
  return { money: await munMoney(munId), payouts: rows };
}

export async function munPayments(a: Actor, munId: string) {
  await requireMunPerm(a, munId, 'payments');
  return getDb().select({ id: t.payments.id, amount: t.payments.amount, discount: t.payments.discount, status: t.payments.status, method: t.payments.method, receiptNo: t.payments.receiptNo, paidAt: t.payments.paidAt, createdAt: t.payments.createdAt, payer: t.registrations.payerName, seats: t.registrations.seatCount, code: t.referralCodes.code })
    .from(t.payments).innerJoin(t.registrations, eq(t.registrations.id, t.payments.registrationId)).leftJoin(t.referralCodes, eq(t.referralCodes.id, t.registrations.referralId))
    .where(eq(t.payments.munId, munId)).orderBy(desc(t.payments.createdAt));
}

/** Ambassador view: each attached MUN, registrations that used the ambassador's codes, earnings and transfers. */
export async function ambassadorOverview(a: Actor) {
  const db = getDb();
  const muns = await db.select().from(t.muns).where(eq(t.muns.ambassadorId, a.id)).orderBy(desc(t.muns.createdAt));
  const out = [];
  for (const m of muns) {
    const money = await munMoney(m.id);
    const codes = await db.select().from(t.referralCodes).where(and(eq(t.referralCodes.munId, m.id), eq(t.referralCodes.ownerId, a.id)));
    const viaCodes = codes.length ? await db.select({ n: sql<number>`count(*)::int`, seats: sql<number>`coalesce(sum(${t.registrations.seatCount}),0)::int` }).from(t.registrations).where(and(inArray(t.registrations.referralId, codes.map((c) => c.id)), eq(t.registrations.status, 'confirmed'))) : [{ n: 0, seats: 0 }];
    const payouts = await db.select().from(t.payouts).where(and(eq(t.payouts.munId, m.id), eq(t.payouts.kind, 'ambassador'))).orderBy(desc(t.payouts.paidAt));
    out.push({ mun: m, money, codes, referrals: viaCodes[0], payouts });
  }
  return out;
}

/** Platform revenue per month: platform share of collected money plus payout fees kept. */
export async function platformRevenue(admin: Actor) {
  requireAdmin(admin, 'payments');
  const db = getDb();
  const rows = await db.select({
    month: sql<string>`to_char(${t.payments.paidAt} AT TIME ZONE 'Asia/Karachi', 'YYYY-MM')`,
    collected: sql<number>`sum(${t.payments.amount})::bigint`,
    platform: sql<number>`sum(round(${t.payments.amount} * coalesce(${t.muns.feePct},0) / 100))::bigint`,
    ambassador: sql<number>`sum(round(${t.payments.amount} * coalesce(${t.muns.ambPct},0) / 100))::bigint`,
    n: sql<number>`count(*)::int`,
  }).from(t.payments).innerJoin(t.muns, eq(t.muns.id, t.payments.munId)).where(eq(t.payments.status, 'paid')).groupBy(sql`1`).orderBy(sql`1 DESC`);
  const fees = await db.select({ month: sql<string>`to_char(${t.payouts.paidAt} AT TIME ZONE 'Asia/Karachi', 'YYYY-MM')`, fees: sql<number>`sum(${t.payouts.fee})::bigint` }).from(t.payouts).groupBy(sql`1`);
  return rows.map((r) => ({ ...r, collected: Number(r.collected), platform: Number(r.platform), ambassador: Number(r.ambassador), payoutFees: Number(fees.find((f) => f.month === r.month)?.fees ?? 0) }));
}
