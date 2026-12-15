import crypto from 'node:crypto';
import { and, asc, desc, eq, inArray, isNull, sql, lt, or } from 'drizzle-orm';
import { z } from 'zod';
import { getDb, type DbOrTx, type Tx } from '../db';
import * as t from '../db/schema';
import { fail, forbid, notFound, randomCode, sha256, todayPk, addDays, appUrl } from '../lib/core';
import { audit, notify, notifyAdmins, requireAdmin, requireMunPerm, emailDriver, type Actor } from './base';
import { gateway, type GatewayState } from './gateway';

export const HOLD_MINUTES = 30;
export const PAYMENT_METHODS = ['card', 'wallet', 'bank_transfer'] as const;

// ---------- referral codes ----------
export async function createReferralCode(a: Actor, munId: string, v: { code: string; pctOff: number; maxUses: number }) {
  const db = getDb();
  const [m] = await db.select().from(t.muns).where(eq(t.muns.id, munId));
  if (!m) notFound('MUN');
  if (a.role === 'ambassador') {
    if (m.ambassadorId !== a.id) forbid('Ambassadors can only make codes for MUNs they are attached to.');
  } else await requireMunPerm(a, munId, 'payments');
  const code = v.code.trim().toUpperCase();
  if (!/^[A-Z0-9-]{3,20}$/.test(code)) fail('Codes use 3–20 letters, numbers or dashes.');
  if (!(v.pctOff > 0 && v.pctOff <= 50)) fail('Discount must be between 1% and 50%.');
  if (!(v.maxUses >= 0)) fail('Max uses must be 0 (unlimited) or more.');
  const [dup] = await db.select().from(t.referralCodes).where(and(eq(t.referralCodes.munId, munId), eq(t.referralCodes.code, code)));
  if (dup) fail('That code already exists for this MUN.');
  const [r] = await db.insert(t.referralCodes).values({ munId, code, pctOff: String(v.pctOff), maxUses: Math.floor(v.maxUses), ownerId: a.id }).returning();
  await audit(db, { actorId: a.id, category: 'MUNs', action: 'Referral code created', entityType: 'mun', entityId: munId, after: { code, pctOff: v.pctOff, maxUses: v.maxUses } });
  return r;
}
export async function toggleReferralCode(a: Actor, codeId: string) {
  const db = getDb();
  const [r] = await db.select().from(t.referralCodes).where(eq(t.referralCodes.id, codeId));
  if (!r) notFound('Code');
  if (r.ownerId !== a.id) await requireMunPerm(a, r.munId, 'payments');
  await db.update(t.referralCodes).set({ disabled: !r.disabled }).where(eq(t.referralCodes.id, codeId));
  await audit(db, { actorId: a.id, category: 'MUNs', action: r.disabled ? 'Referral code enabled' : 'Referral code disabled', entityType: 'mun', entityId: r.munId, after: { code: r.code } });
}

/** Rules: code belongs to this MUN, enabled, under its use limit, not the payer's own code, and an ambassador code only on the MUN that ambassador is attached to. */
export async function checkReferral(db: DbOrTx, munId: string, code: string, payerId: string) {
  const c = code.trim().toUpperCase();
  const [r] = await db.select().from(t.referralCodes).where(and(eq(t.referralCodes.munId, munId), eq(t.referralCodes.code, c)));
  if (!r || r.disabled) fail('That code is not valid for this MUN.', 'bad_code');
  if (r!.maxUses > 0 && r!.uses >= r!.maxUses) fail('That code has been used up.', 'bad_code');
  if (r!.ownerId === payerId) fail('You cannot use your own referral code.', 'self_referral');
  if (r!.ownerId) {
    const [owner] = await db.select({ role: t.users.role }).from(t.users).where(eq(t.users.id, r!.ownerId));
    if (owner?.role === 'ambassador') {
      const [m] = await db.select({ amb: t.muns.ambassadorId }).from(t.muns).where(eq(t.muns.id, munId));
      if (m.amb !== r!.ownerId) fail('That code is not valid for this MUN.', 'bad_code');
    }
  }
  return r!;
}
export async function previewReferral(a: Actor, munId: string, code: string, seatCount: number) {
  const db = getDb();
  const r = await checkReferral(db, munId, code, a.id);
  const [m] = await db.select({ fee: t.muns.fee }).from(t.muns).where(eq(t.muns.id, munId));
  const gross = m.fee * seatCount;
  const discount = Math.round(gross * Number(r.pctOff) / 100);
  return { code: r.code, pctOff: Number(r.pctOff), discount, total: gross - discount };
}

// ---------- registration ----------
const seatInput = z.object({
  name: z.string().trim().min(2, 'Enter each delegate\'s name').max(80),
  email: z.string().trim().toLowerCase().email('Enter a valid email for each delegate'),
  phone: z.string().trim().max(20).optional().default(''),
  institution: z.string().trim().max(120).optional().default(''),
  prefs: z.array(z.string().uuid()).min(1).max(3),
});
export const registrationInput = z.object({
  munId: z.string().uuid(),
  type: z.enum(['individual', 'delegation']),
  delegationName: z.string().trim().max(80).optional(),
  seats: z.array(seatInput).min(1).max(50),
  referralCode: z.string().trim().max(20).optional(),
  method: z.enum(PAYMENT_METHODS),
  idempotencyKey: z.string().min(16).max(80),
  agree: z.literal(true, { errorMap: () => ({ message: 'Accept the terms to continue' }) }),
});
export type RegistrationInput = z.input<typeof registrationInput>;

/** Free capacity = portfolios minus seats held by confirmed registrations and unexpired pending ones. */
async function capacity(tx: DbOrTx, munId: string) {
  const [{ total }] = await tx.select({ total: sql<number>`count(*)::int` }).from(t.portfolios).innerJoin(t.committees, eq(t.committees.id, t.portfolios.committeeId)).where(eq(t.committees.munId, munId));
  const [{ held }] = await tx.select({ held: sql<number>`count(*)::int` }).from(t.seats).innerJoin(t.registrations, eq(t.registrations.id, t.seats.registrationId))
    .where(and(eq(t.seats.munId, munId), sql`(${t.registrations.status} = 'confirmed' OR (${t.registrations.status} = 'pending' AND ${t.registrations.holdExpiresAt} > now()))`));
  return { total, held, free: total - held };
}

/**
 * Starts a registration. In ONE transaction, with the MUN row locked: checks it is open, the deadline, mode and
 * delegation size, three distinct committees per seat, duplicates, seats left, the referral code, and computes
 * the amount on the server. Then creates registration + seats + preferences + a payment with the caller's
 * idempotency key. Re-sending the same key returns the same payment instead of charging twice.
 */
export async function startRegistration(a: Actor, input: RegistrationInput) {
  if (a.role !== 'delegate') forbid('Sign in with a delegate account to register.');
  const v = registrationInput.parse(input);
  const db = getDb();

  const [existing] = await db.select().from(t.payments).where(eq(t.payments.idempotencyKey, v.idempotencyKey));
  if (existing) {
    if (existing.payerId !== a.id) forbid();
    return { paymentId: existing.id, redirectUrl: await redirectFor(existing), duplicate: true };
  }

  const pay = await db.transaction(async (tx) => {
    const [m] = await tx.select().from(t.muns).where(eq(t.muns.id, v.munId)).for('update');
    if (!m) notFound('MUN');
    if (m.status !== 'accepted') fail('Registration is not open for this MUN.', 'closed');
    if (!m.registrationClosesAt || m.registrationClosesAt <= new Date()) fail('Registration for this MUN has closed.', 'closed');
    if (!m.modes.includes(v.type)) fail(`This MUN does not take ${v.type} registrations.`);
    if (v.type === 'individual' && v.seats.length !== 1) fail('An individual registration is for one delegate.');
    if (v.type === 'delegation' && (v.seats.length < m.delegationMin || v.seats.length > m.delegationMax)) fail(`Delegations here are ${m.delegationMin}–${m.delegationMax} delegates.`);
    if (v.type === 'delegation' && !v.delegationName?.trim()) fail('Name your delegation.');

    const comms = await tx.select({ id: t.committees.id }).from(t.committees).where(eq(t.committees.munId, m.id));
    const valid = new Set(comms.map((c) => c.id));
    const need = Math.min(3, comms.length);
    v.seats.forEach((s, i) => {
      if (s.prefs.length !== need) fail(`Pick ${need} different committees for delegate ${i + 1}.`, 'prefs');
      if (new Set(s.prefs).size !== s.prefs.length) fail('The same committee cannot be picked twice.', 'prefs');
      if (!s.prefs.every((p) => valid.has(p))) fail('One of the committees is not part of this MUN.', 'prefs');
    });
    const emails = v.seats.map((s) => s.email);
    if (new Set(emails).size !== emails.length) fail('Each delegate needs a different email.');

    const taken = await tx.select({ email: t.seats.email }).from(t.seats).innerJoin(t.registrations, eq(t.registrations.id, t.seats.registrationId))
      .where(and(eq(t.seats.munId, m.id), inArray(t.seats.email, emails), sql`(${t.registrations.status} = 'confirmed' OR (${t.registrations.status} = 'pending' AND ${t.registrations.holdExpiresAt} > now()))`));
    if (taken.length) fail(`${taken[0].email} is already registered for this MUN.`, 'duplicate');

    const cap = await capacity(tx, m.id);
    if (cap.free < v.seats.length) fail(cap.free <= 0 ? 'This MUN is full.' : `Only ${cap.free} seat${cap.free === 1 ? '' : 's'} left.`, 'sold_out');

    let referral: t.Mun['id'] | null = null, discount = 0;
    const gross = m.fee * v.seats.length;
    if (v.referralCode?.trim()) {
      const r = await checkReferral(tx, m.id, v.referralCode, a.id);
      referral = r.id; discount = Math.round(gross * Number(r.pctOff) / 100);
    }
    const amount = gross - discount;

    let delegationId: string | null = null;
    if (v.type === 'delegation') {
      const [d] = await tx.insert(t.delegations).values({ munId: m.id, name: v.delegationName!.trim(), institution: v.seats[0].institution || null, headId: a.id, headName: a.name, headEmail: a.email }).returning();
      delegationId = d.id;
    }
    const [reg] = await tx.insert(t.registrations).values({
      munId: m.id, type: v.type, delegationId, payerId: a.id, payerName: a.name, payerEmail: a.email, seatCount: v.seats.length,
      amount, referralId: referral, status: 'pending', holdExpiresAt: new Date(Date.now() + HOLD_MINUTES * 60_000),
    }).returning();
    for (const [i, s] of v.seats.entries()) {
      const mine = s.email === a.email.toLowerCase();
      await tx.insert(t.seats).values({ registrationId: reg.id, munId: m.id, seatIndex: i, userId: mine ? a.id : null, name: s.name, email: s.email, phone: s.phone || null, institution: s.institution || null, isHead: v.type === 'delegation' ? mine : true });
      await tx.insert(t.committeePreferences).values(s.prefs.map((c, r) => ({ registrationId: reg.id, seatIndex: i, rank: r + 1, committeeId: c })));
    }
    const [p] = await tx.insert(t.payments).values({ registrationId: reg.id, munId: m.id, payerId: a.id, amount, discount, method: v.method, status: 'initiated', gateway: gateway().name, idempotencyKey: v.idempotencyKey }).returning();
    await tx.delete(t.registrationDrafts).where(and(eq(t.registrationDrafts.userId, a.id), eq(t.registrationDrafts.munId, m.id)));
    return p;
  });

  return { paymentId: pay.id, redirectUrl: await openCheckout(pay), duplicate: false };
}

async function openCheckout(p: t.Payment) {
  const { ref, redirectUrl } = await gateway().createCheckout({ paymentId: p.id, amount: p.amount, method: p.method });
  await getDb().update(t.payments).set({ gatewayRef: ref, updatedAt: new Date() }).where(eq(t.payments.id, p.id));
  return redirectUrl;
}
async function redirectFor(p: t.Payment) {
  if (p.status === 'initiated' && p.gatewayRef) return `${appUrl()}/sandbox-gateway/${p.gatewayRef}`;
  if (p.status === 'initiated') return openCheckout(p);
  return `${appUrl()}/pay/${p.id}`;
}

/** After a decline/timeout, pay again for the same registration while its seat hold is still valid. */
export async function retryPayment(a: Actor, registrationId: string, method: (typeof PAYMENT_METHODS)[number], idempotencyKey: string) {
  const db = getDb();
  const [dupe] = await db.select().from(t.payments).where(eq(t.payments.idempotencyKey, idempotencyKey));
  if (dupe) return { paymentId: dupe.id, redirectUrl: await redirectFor(dupe) };
  const p = await db.transaction(async (tx) => {
    const [r] = await tx.select().from(t.registrations).where(eq(t.registrations.id, registrationId)).for('update');
    if (!r || r.payerId !== a.id) notFound('Registration');
    if (r!.status !== 'pending') fail('This registration is not waiting for payment.');
    const pays = await tx.select().from(t.payments).where(eq(t.payments.registrationId, r!.id));
    if (pays.some((x) => x.status === 'paid')) fail('This registration is already paid.');
    if (pays.some((x) => x.status === 'pending' || x.status === 'initiated')) fail('A payment for this registration is still in progress.');
    if (!r!.holdExpiresAt || r!.holdExpiresAt < new Date()) {
      const cap = await capacity(tx, r!.munId);
      if (cap.free < r!.seatCount) fail('Your seat hold expired and the MUN is now full.', 'sold_out');
    }
    await tx.update(t.registrations).set({ holdExpiresAt: new Date(Date.now() + HOLD_MINUTES * 60_000) }).where(eq(t.registrations.id, r!.id));
    const [np] = await tx.insert(t.payments).values({ registrationId: r!.id, munId: r!.munId, payerId: a.id, amount: r!.amount, discount: pays[0]?.discount ?? 0, method, status: 'initiated', gateway: gateway().name, idempotencyKey }).returning();
    return np;
  });
  return { paymentId: p.id, redirectUrl: await openCheckout(p) };
}

// ---------- payment state machine ----------
const FINAL = new Set(['paid', 'declined', 'timeout', 'refunded']);
export type ApplyResult = { changed: boolean; status: t.Payment['status'] };

/**
 * Applies a gateway outcome. Idempotent: a payment that already reached a final state never changes again,
 * so a repeated or late callback cannot double-confirm or re-allot.
 */
export async function applyPaymentState(paymentId: string, state: Exclude<GatewayState, 'created'>, source: { actorId?: string | null; reason?: string } = {}): Promise<ApplyResult> {
  const db = getDb();
  return db.transaction(async (tx) => {
    const [p0] = await tx.select().from(t.payments).where(eq(t.payments.id, paymentId));
    if (!p0) notFound('Payment');
    // Lock order everywhere: MUN row first, then the payment. Allotment depends on the MUN lock.
    await tx.select({ id: t.muns.id }).from(t.muns).where(eq(t.muns.id, p0.munId)).for('update');
    const [p] = await tx.select().from(t.payments).where(eq(t.payments.id, paymentId)).for('update');
    if (FINAL.has(p.status)) return { changed: false, status: p.status };
    if (state === 'pending') {
      if (p.status === 'pending') return { changed: false, status: p.status };
      await tx.update(t.payments).set({ status: 'pending', updatedAt: new Date() }).where(eq(t.payments.id, p.id));
      return { changed: true, status: 'pending' as const };
    }
    if (state === 'declined' || state === 'timeout') {
      await tx.update(t.payments).set({ status: state, failureReason: source.reason ?? (state === 'declined' ? 'Declined by the bank' : 'The payment timed out'), updatedAt: new Date() }).where(eq(t.payments.id, p.id));
      await notify(tx, p.payerId, { kind: 'payment', title: state === 'declined' ? 'Payment declined' : 'Payment timed out', body: 'No money was taken. You can try again while your seats are held.', link: `/pay/${p.id}` });
      return { changed: true, status: state };
    }
    // approved
    const receiptNo = `TDS-${new Date().getFullYear()}-${randomCode(6)}`;
    await tx.update(t.payments).set({ status: 'paid', paidAt: new Date(), receiptNo, approvedBy: source.actorId ?? null, updatedAt: new Date() }).where(eq(t.payments.id, p.id));
    const [reg] = await tx.select().from(t.registrations).where(eq(t.registrations.id, p.registrationId));
    await tx.update(t.registrations).set({ status: 'confirmed' }).where(eq(t.registrations.id, reg.id));
    if (reg.referralId) await tx.update(t.referralCodes).set({ uses: sql`${t.referralCodes.uses} + 1` }).where(eq(t.referralCodes.id, reg.referralId));
    await allotRegistration(tx, reg.id);
    await issueInvites(tx, reg.id);
    const [m] = await tx.select({ name: t.muns.name, hostId: t.muns.hostId }).from(t.muns).where(eq(t.muns.id, p.munId));
    await notify(tx, p.payerId, { kind: 'payment', title: `You're in: ${m.name}`, body: `Receipt ${receiptNo}. Your portfolio and QR pass are ready.`, link: '/me/passes' });
    await notify(tx, m.hostId, { kind: 'registration', title: `New registration for ${m.name}`, body: `${reg.payerName}, ${reg.seatCount} seat${reg.seatCount > 1 ? 's' : ''}`, link: `/host/mun/${p.munId}/delegates` });
    if (source.actorId) await audit(tx, { actorId: source.actorId, category: 'Payments', action: 'Payment approved manually', entityType: 'payment', entityId: p.id, before: { status: p.status }, after: { status: 'paid', receiptNo, reason: source.reason } });
    return { changed: true, status: 'paid' as const };
  });
}

/** Webhook entry point. Every callback is stored; only signed ones change anything; the amount must match ours. */
export async function handleGatewayCallback(rawBody: string, signature: string | null) {
  const db = getDb();
  const g = gateway();
  const ok = g.verify(rawBody, signature);
  let body: { ref?: string; state?: GatewayState; amount?: number } = {};
  try { body = JSON.parse(rawBody); } catch { /* stored below as raw */ }
  const [p] = body.ref ? await db.select().from(t.payments).where(eq(t.payments.gatewayRef, body.ref)) : [];
  await db.insert(t.paymentEvents).values({ paymentId: p?.id ?? null, event: String(body.state ?? 'unknown'), payload: body.ref ? body : { raw: rawBody.slice(0, 2000) }, signatureOk: ok });
  if (!ok) return { ok: false as const, status: 401, error: 'bad signature' };
  if (!p) return { ok: false as const, status: 404, error: 'unknown payment' };
  if (!body.state || body.state === 'created') return { ok: false as const, status: 400, error: 'bad state' };
  if (body.state === 'approved' && body.amount !== p.amount) {
    await notifyAdmins(db, 'payments', { kind: 'payment', title: `Amount mismatch on ${p.id.slice(0, 8)}`, body: `Gateway said ${body.amount}, expected ${p.amount}`, link: '/admin/payments' });
    return { ok: false as const, status: 409, error: 'amount mismatch' };
  }
  const r = await applyPaymentState(p.id, body.state);
  return { ok: true as const, status: 200, result: r };
}

/**
 * Background job (cron route): asks the gateway about initiated/pending payments, times out stale ones,
 * and releases seat holds that expired without a paid payment.
 */
export async function reconcilePayments(staleMinutes = HOLD_MINUTES) {
  const db = getDb();
  const open = await db.select().from(t.payments).where(inArray(t.payments.status, ['initiated', 'pending']));
  let changed = 0;
  for (const p of open) {
    if (!p.gatewayRef) continue;
    const q = await gateway().query(p.gatewayRef);
    const old = Date.now() - p.createdAt.getTime() > staleMinutes * 60_000;
    if (q && (q.state === 'approved' || q.state === 'declined' || q.state === 'timeout')) {
      if (q.state === 'approved' && q.amount !== p.amount) continue;
      if ((await applyPaymentState(p.id, q.state)).changed) changed++;
    } else if (old && p.method !== 'bank_transfer') {
      if ((await applyPaymentState(p.id, 'timeout', { reason: 'No answer from the gateway in time' })).changed) changed++;
    }
  }
  const expired = await db.update(t.registrations).set({ status: 'cancelled' })
    .where(and(eq(t.registrations.status, 'pending'), lt(t.registrations.holdExpiresAt, new Date()),
      sql`NOT EXISTS (SELECT 1 FROM payments p WHERE p.registration_id = ${t.registrations.id} AND p.status IN ('paid','pending'))`))
    .returning({ id: t.registrations.id });
  return { changed, expiredHolds: expired.length };
}

/** Finance can confirm a bank transfer the gateway reports as pending (money seen in the account). */
export async function adminApprovePayment(admin: Actor, paymentId: string, note: string) {
  requireAdmin(admin, 'payments');
  const [p] = await getDb().select().from(t.payments).where(eq(t.payments.id, paymentId));
  if (!p) notFound('Payment');
  if (p.status !== 'pending') fail('Only pending payments can be approved by hand.');
  if (p.method !== 'bank_transfer') fail('Card and wallet payments are confirmed by the gateway, not by hand.');
  return applyPaymentState(paymentId, 'approved', { actorId: admin.id, reason: note || 'Transfer confirmed by finance' });
}
export async function adminDeclinePayment(admin: Actor, paymentId: string, note: string) {
  requireAdmin(admin, 'payments');
  const [p] = await getDb().select().from(t.payments).where(eq(t.payments.id, paymentId));
  if (!p) notFound('Payment');
  if (p.status !== 'pending') fail('Only pending payments can be declined by hand.');
  const r = await applyPaymentState(paymentId, 'declined', { reason: note || 'Transfer not received' });
  await audit(getDb(), { actorId: admin.id, category: 'Payments', action: 'Payment declined manually', entityType: 'payment', entityId: paymentId, before: { status: 'pending' }, after: { status: 'declined', note } });
  return r;
}

// ---------- allotment ----------
/**
 * Random allotment on the server. Each seat gets a portfolio chosen uniformly at random from the free
 * portfolios in its picked committees. If all three are full it falls back to any free portfolio.
 * The partial unique index one_delegate_per_portfolio makes a double allotment impossible.
 * Callers must hold the MUN row lock.
 */
export async function allotRegistration(tx: Tx, registrationId: string) {
  const seats = await tx.select().from(t.seats).where(and(eq(t.seats.registrationId, registrationId), isNull(t.seats.portfolioId))).orderBy(asc(t.seats.seatIndex));
  const out: { seatId: string; portfolioId: string | null; fallback: boolean }[] = [];
  for (const s of seats) {
    const prefs = await tx.select().from(t.committeePreferences).where(and(eq(t.committeePreferences.registrationId, registrationId), eq(t.committeePreferences.seatIndex, s.seatIndex)));
    const free = (committeeIds: string[] | null) => tx.select({ id: t.portfolios.id }).from(t.portfolios).innerJoin(t.committees, eq(t.committees.id, t.portfolios.committeeId))
      .where(and(eq(t.committees.munId, s.munId), committeeIds ? inArray(t.portfolios.committeeId, committeeIds) : undefined, sql`NOT EXISTS (SELECT 1 FROM seats x WHERE x.portfolio_id = ${t.portfolios.id})`));
    let pool = prefs.length ? await free(prefs.map((p) => p.committeeId)) : [];
    let fallback = false;
    if (!pool.length) { pool = await free(null); fallback = true; }
    if (!pool.length) { out.push({ seatId: s.id, portfolioId: null, fallback }); continue; }
    const pick = pool[crypto.randomInt(0, pool.length)].id;
    await tx.update(t.seats).set({ portfolioId: pick }).where(eq(t.seats.id, s.id));
    await tx.insert(t.passes).values({ seatId: s.id, code: 'TDS-' + randomCode(10) }).onConflictDoNothing();
    out.push({ seatId: s.id, portfolioId: pick, fallback });
  }
  return out;
}

// ---------- delegation invites ----------
async function issueInvites(tx: Tx, registrationId: string) {
  const members = await tx.select().from(t.seats).where(and(eq(t.seats.registrationId, registrationId), isNull(t.seats.userId)));
  for (const s of members) await sendInvite(tx, s);
}
async function sendInvite(tx: DbOrTx, s: t.Seat) {
  if (!s.email) return;
  const token = randomCode(28);
  await tx.update(t.seats).set({ inviteTokenHash: sha256(token), inviteExpiresAt: new Date(Date.now() + 14 * 864e5), inviteState: 'sent', inviteSentCount: s.inviteSentCount + 1 }).where(eq(t.seats.id, s.id));
  await emailDriver().send(s.email, 'Your delegation seat', `You were registered for a MUN by your head delegate. Link your seat to your account: ${appUrl()}/join/${token}`, tx);
}
/** Head delegate resends one member's invite (max 5 sends). The old link stops working. */
export async function resendInvite(a: Actor, seatId: string) {
  const db = getDb();
  const [s] = await db.select().from(t.seats).where(eq(t.seats.id, seatId));
  if (!s) notFound('Seat');
  const [reg] = await db.select().from(t.registrations).where(eq(t.registrations.id, s.registrationId));
  if (reg.payerId !== a.id) forbid('Only the head delegate can resend invites.');
  if (reg.status !== 'confirmed') fail('Invites go out after payment is approved.');
  if (s.userId) fail('This delegate already joined.');
  if (s.inviteSentCount >= 5) fail('This invite was sent 5 times already. Contact support.');
  await sendInvite(db, s);
}
export async function acceptSeatInvite(a: Actor, token: string) {
  const db = getDb();
  const [s] = await db.select().from(t.seats).where(eq(t.seats.inviteTokenHash, sha256(token)));
  if (!s || !s.inviteExpiresAt || s.inviteExpiresAt < new Date()) fail('This invite link has expired. Ask your head delegate to resend it.', 'expired');
  if (s!.userId) fail('This seat is already linked to an account.');
  if (s!.email?.toLowerCase() !== a.email.toLowerCase()) fail(`This invite is for ${s!.email}. Sign in with that email.`);
  await db.update(t.seats).set({ userId: a.id, inviteState: 'accepted', inviteTokenHash: null }).where(eq(t.seats.id, s!.id));
  return s!;
}

// ---------- host side: delegates ----------
export async function munDelegates(a: Actor, munId: string, q?: string) {
  await requireMunPerm(a, munId, 'delegates');
  const db = getDb();
  const rows = await db.select({
    seat: t.seats, regType: t.registrations.type, regStatus: t.registrations.status, delegation: t.delegations.name,
    portfolio: t.portfolios.name, committee: t.committees.code, committeeName: t.committees.name, pass: t.passes.code,
  }).from(t.seats)
    .innerJoin(t.registrations, eq(t.registrations.id, t.seats.registrationId))
    .leftJoin(t.delegations, eq(t.delegations.id, t.registrations.delegationId))
    .leftJoin(t.portfolios, eq(t.portfolios.id, t.seats.portfolioId))
    .leftJoin(t.committees, eq(t.committees.id, t.portfolios.committeeId))
    .leftJoin(t.passes, eq(t.passes.seatId, t.seats.id))
    .where(and(eq(t.seats.munId, munId), eq(t.registrations.status, 'confirmed'), q ? or(sql`${t.seats.name} ILIKE ${'%' + q + '%'}`, sql`${t.seats.institution} ILIKE ${'%' + q + '%'}`) : undefined))
    .orderBy(asc(t.committees.code), asc(t.seats.name));
  // Organisers see names, committees and attendance, never contact details (privacy rule).
  return rows.map((r) => ({ ...r, seat: { ...r.seat, email: null, phone: null, inviteTokenHash: null } }));
}

/** Host moves a delegate to another free portfolio. The unique index stops two people sharing one. */
export async function changeAllotment(a: Actor, seatId: string, portfolioId: string) {
  const db = getDb();
  const [s] = await db.select().from(t.seats).where(eq(t.seats.id, seatId));
  if (!s) notFound('Seat');
  await requireMunPerm(a, s.munId, 'delegates');
  await db.transaction(async (tx) => {
    await tx.select({ id: t.muns.id }).from(t.muns).where(eq(t.muns.id, s.munId)).for('update');
    const [p] = await tx.select({ id: t.portfolios.id, name: t.portfolios.name, munId: t.committees.munId }).from(t.portfolios).innerJoin(t.committees, eq(t.committees.id, t.portfolios.committeeId)).where(eq(t.portfolios.id, portfolioId));
    if (!p || p.munId !== s.munId) fail('That portfolio is not part of this MUN.');
    const [busy] = await tx.select({ id: t.seats.id }).from(t.seats).where(eq(t.seats.portfolioId, portfolioId));
    if (busy) fail('That portfolio is already taken.');
    await tx.update(t.seats).set({ portfolioId }).where(eq(t.seats.id, s.id));
    await tx.insert(t.passes).values({ seatId: s.id, code: 'TDS-' + randomCode(10) }).onConflictDoNothing();
    await audit(tx, { actorId: a.id, category: 'Delegates', action: 'Allotment changed', entityType: 'seat', entityId: s.id, before: { portfolioId: s.portfolioId }, after: { portfolioId, portfolio: p.name } });
    const [reg] = await tx.select().from(t.registrations).where(eq(t.registrations.id, s.registrationId));
    await notify(tx, reg.payerId, { kind: 'allotment', title: 'Your allotment changed', body: `${s.name} is now ${p.name}.`, link: '/me/passes' });
  });
}

/** Host adds a delegate by hand (e.g. paid in cash at the desk) with a custom amount. Allowed after registration closes. */
export async function hostAddDelegate(a: Actor, munId: string, v: { name: string; email: string; institution?: string; committeeId?: string; amount: number }) {
  await requireMunPerm(a, munId, 'delegates');
  const db = getDb();
  const email = z.string().trim().toLowerCase().email('Enter a valid email').parse(v.email);
  if (!(v.amount >= 0)) fail('Amount must be zero or more.');
  return db.transaction(async (tx) => {
    const [m] = await tx.select().from(t.muns).where(eq(t.muns.id, munId)).for('update');
    if (m.status !== 'accepted') fail('Delegates can only be added to a live MUN.');
    const cap = await capacity(tx, munId);
    if (cap.free < 1) fail('There are no free portfolios left. Add seats in Committees first.', 'sold_out');
    const [dup] = await tx.select({ id: t.seats.id }).from(t.seats).innerJoin(t.registrations, eq(t.registrations.id, t.seats.registrationId)).where(and(eq(t.seats.munId, munId), eq(t.seats.email, email), eq(t.registrations.status, 'confirmed')));
    if (dup) fail('This email is already registered for this MUN.');
    const [u] = await tx.select().from(t.users).where(eq(t.users.email, email));
    const [reg] = await tx.insert(t.registrations).values({ munId, type: 'individual', payerId: u?.id ?? null, payerName: v.name.trim(), payerEmail: email, seatCount: 1, amount: Math.round(v.amount), status: 'confirmed' }).returning();
    const [seat] = await tx.insert(t.seats).values({ registrationId: reg.id, munId, userId: u?.id ?? null, name: v.name.trim(), email, institution: v.institution || null, isHead: true }).returning();
    if (v.committeeId) await tx.insert(t.committeePreferences).values({ registrationId: reg.id, seatIndex: 0, rank: 1, committeeId: v.committeeId });
    await tx.insert(t.payments).values({ registrationId: reg.id, munId, payerId: u?.id ?? null, amount: Math.round(v.amount), method: 'manual', status: 'paid', gateway: 'manual', idempotencyKey: 'manual-' + reg.id, receiptNo: `TDS-${new Date().getFullYear()}-${randomCode(6)}`, paidAt: new Date(), approvedBy: a.id });
    await allotRegistration(tx, reg.id);
    await audit(tx, { actorId: a.id, category: 'Delegates', action: 'Delegate added by hand', entityType: 'seat', entityId: seat.id, after: { name: v.name, amount: v.amount } });
    if (u) await notify(tx, u.id, { kind: 'registration', title: `You were added to ${m.name}`, link: '/me/passes' });
    return seat;
  });
}

// ---------- delegate side ----------
export async function myRegistrations(a: Actor) {
  const db = getDb();
  const rows = await db.select({
    seat: t.seats, mun: t.muns, reg: t.registrations, portfolio: t.portfolios.name, committee: t.committees.code, committeeName: t.committees.name, pass: t.passes.code, delegation: t.delegations.name,
  }).from(t.seats)
    .innerJoin(t.registrations, eq(t.registrations.id, t.seats.registrationId))
    .innerJoin(t.muns, eq(t.muns.id, t.seats.munId))
    .leftJoin(t.portfolios, eq(t.portfolios.id, t.seats.portfolioId))
    .leftJoin(t.committees, eq(t.committees.id, t.portfolios.committeeId))
    .leftJoin(t.passes, eq(t.passes.seatId, t.seats.id))
    .leftJoin(t.delegations, eq(t.delegations.id, t.registrations.delegationId))
    // Passes and allotments for a delegation go to the head delegate; members see their own linked seat.
    .where(and(or(eq(t.registrations.payerId, a.id), eq(t.seats.userId, a.id)), eq(t.registrations.status, 'confirmed')))
    .orderBy(asc(t.muns.startsOn), asc(t.seats.seatIndex));
  const today = todayPk();
  return rows.map((r) => ({ ...r, isPast: r.mun.endsOn < today, mineToManage: r.reg.payerId === a.id }));
}
export async function myPayments(a: Actor) {
  return getDb().select({ p: t.payments, mun: t.muns.name, slug: t.muns.slug }).from(t.payments).innerJoin(t.muns, eq(t.muns.id, t.payments.munId))
    .where(eq(t.payments.payerId, a.id)).orderBy(desc(t.payments.createdAt));
}
export async function myDelegations(a: Actor) {
  const db = getDb();
  const ds = await db.select({ d: t.delegations, mun: t.muns.name, reg: t.registrations }).from(t.delegations).innerJoin(t.muns, eq(t.muns.id, t.delegations.munId)).innerJoin(t.registrations, eq(t.registrations.delegationId, t.delegations.id))
    .where(and(eq(t.delegations.headId, a.id), eq(t.registrations.status, 'confirmed')));
  const out = [];
  for (const d of ds) {
    const members = await db.select({ id: t.seats.id, name: t.seats.name, email: t.seats.email, userId: t.seats.userId, inviteState: t.seats.inviteState, sent: t.seats.inviteSentCount, isHead: t.seats.isHead }).from(t.seats).where(eq(t.seats.registrationId, d.reg.id)).orderBy(asc(t.seats.seatIndex));
    out.push({ ...d, members });
  }
  return out;
}
export async function getPaymentForViewer(a: Actor, paymentId: string) {
  const db = getDb();
  const [r] = await db.select({ p: t.payments, mun: t.muns, reg: t.registrations }).from(t.payments).innerJoin(t.muns, eq(t.muns.id, t.payments.munId)).innerJoin(t.registrations, eq(t.registrations.id, t.payments.registrationId)).where(eq(t.payments.id, paymentId));
  if (!r) return null;
  if (r.p.payerId !== a.id && !(a.role === 'admin' && (a.staff?.isSuper || a.staff?.sections.includes('payments')))) return null;
  const seats = await db.select({ name: t.seats.name, portfolio: t.portfolios.name, committee: t.committees.code, pass: t.passes.code }).from(t.seats)
    .leftJoin(t.portfolios, eq(t.portfolios.id, t.seats.portfolioId)).leftJoin(t.committees, eq(t.committees.id, t.portfolios.committeeId)).leftJoin(t.passes, eq(t.passes.seatId, t.seats.id))
    .where(eq(t.seats.registrationId, r.reg.id)).orderBy(asc(t.seats.seatIndex));
  return { ...r, seats };
}

// ---------- check-in ----------
/** Scanner: a pass works from the day before the MUN (badge pick-up) to its last day, once. */
export async function checkIn(a: Actor, code: string, munId?: string) {
  const db = getDb();
  const clean = code.trim().replace(/^TDS1:/, '').toUpperCase();
  const [r] = await db.select({ pass: t.passes, seat: t.seats, mun: t.muns, portfolio: t.portfolios.name, committee: t.committees.code, regStatus: t.registrations.status })
    .from(t.passes).innerJoin(t.seats, eq(t.seats.id, t.passes.seatId)).innerJoin(t.muns, eq(t.muns.id, t.seats.munId)).innerJoin(t.registrations, eq(t.registrations.id, t.seats.registrationId))
    .leftJoin(t.portfolios, eq(t.portfolios.id, t.seats.portfolioId)).leftJoin(t.committees, eq(t.committees.id, t.portfolios.committeeId))
    .where(eq(t.passes.code, clean));
  if (!r) fail('No pass with this code.', 'unknown_pass', 404);
  if (munId && r!.mun.id !== munId) fail(`This pass is for ${r!.mun.name}, not this MUN.`, 'wrong_mun');
  await requireMunPerm(a, r!.mun.id, 'attendance');
  if (r!.regStatus !== 'confirmed') fail('This registration is not confirmed.', 'not_confirmed');
  const today = todayPk();
  if (today < addDays(r!.mun.startsOn, -1) || today > r!.mun.endsOn) fail(`Check-in is open from ${addDays(r!.mun.startsOn, -1)} to ${r!.mun.endsOn}.`, 'not_today');
  const info = { name: r!.seat.name, institution: r!.seat.institution, committee: r!.committee, portfolio: r!.portfolio, mun: r!.mun.name };
  if (r!.seat.checkedInAt) return { already: true, at: r!.seat.checkedInAt, ...info };
  const [upd] = await db.update(t.seats).set({ checkedInAt: new Date(), checkedInBy: a.id }).where(and(eq(t.seats.id, r!.seat.id), isNull(t.seats.checkedInAt))).returning();
  if (!upd) return { already: true, at: new Date(), ...info };
  await audit(db, { actorId: a.id, category: 'Delegates', action: 'Checked in', entityType: 'seat', entityId: r!.seat.id });
  return { already: false, at: upd.checkedInAt!, ...info };
}
export async function setAttendance(a: Actor, seatId: string, present: boolean) {
  const db = getDb();
  const [s] = await db.select().from(t.seats).where(eq(t.seats.id, seatId));
  if (!s) notFound('Seat');
  await requireMunPerm(a, s.munId, 'attendance');
  await db.update(t.seats).set({ checkedInAt: present ? (s.checkedInAt ?? new Date()) : null, checkedInBy: present ? a.id : null }).where(eq(t.seats.id, seatId));
  await audit(db, { actorId: a.id, category: 'Delegates', action: present ? 'Marked present' : 'Marked absent', entityType: 'seat', entityId: seatId, before: { checkedIn: !!s.checkedInAt }, after: { checkedIn: present } });
}
export async function setAward(a: Actor, seatId: string, award: string) {
  const db = getDb();
  const [s] = await db.select().from(t.seats).where(eq(t.seats.id, seatId));
  if (!s) notFound('Seat');
  await requireMunPerm(a, s.munId, 'delegates');
  await db.update(t.seats).set({ award: award.trim() || null }).where(eq(t.seats.id, seatId));
  await audit(db, { actorId: a.id, category: 'Delegates', action: 'Award set', entityType: 'seat', entityId: seatId, before: { award: s.award }, after: { award } });
}

// ---------- reviews ----------
/** Only delegates who were checked in can review, once per MUN (unique index backs this). */
export async function addReview(a: Actor, munId: string, stars: number, body: string) {
  const db = getDb();
  if (!(Number.isInteger(stars) && stars >= 1 && stars <= 5)) fail('Pick 1 to 5 stars.');
  const [att] = await db.select({ id: t.seats.id }).from(t.seats).where(and(eq(t.seats.munId, munId), eq(t.seats.userId, a.id), sql`${t.seats.checkedInAt} IS NOT NULL`));
  if (!att) fail('Only delegates who attended can review this MUN.', 'not_attendee', 403);
  const [m] = await db.select().from(t.muns).where(eq(t.muns.id, munId));
  const [ex] = await db.select({ id: t.reviews.id }).from(t.reviews).where(and(eq(t.reviews.munId, munId), eq(t.reviews.userId, a.id)));
  if (ex) fail('You have already reviewed this MUN.', 'duplicate');
  await db.insert(t.reviews).values({ munId, hostId: m.hostId, userId: a.id, stars, body: body.trim().slice(0, 1000) || null });
  await notify(db, m.hostId, { kind: 'review', title: `New ${stars}-star review for ${m.name}`, link: `/muns/${m.slug}` });
}
export async function canReview(a: Actor | null, munId: string) {
  if (!a) return false;
  const db = getDb();
  const [att] = await db.select({ id: t.seats.id }).from(t.seats).where(and(eq(t.seats.munId, munId), eq(t.seats.userId, a.id), sql`${t.seats.checkedInAt} IS NOT NULL`));
  if (!att) return false;
  const [ex] = await db.select({ id: t.reviews.id }).from(t.reviews).where(and(eq(t.reviews.munId, munId), eq(t.reviews.userId, a.id)));
  return !ex;
}

// ---------- drafts ----------
export async function saveDraft(a: Actor, munId: string, data: unknown) {
  await getDb().insert(t.registrationDrafts).values({ userId: a.id, munId, data: data as object }).onConflictDoUpdate({ target: [t.registrationDrafts.userId, t.registrationDrafts.munId], set: { data: data as object, updatedAt: new Date() } });
}
export async function loadDraft(a: Actor, munId: string) {
  const [d] = await getDb().select().from(t.registrationDrafts).where(and(eq(t.registrationDrafts.userId, a.id), eq(t.registrationDrafts.munId, munId)));
  return d?.data ?? null;
}
