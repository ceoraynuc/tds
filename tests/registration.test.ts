import { afterAll, beforeEach, describe, expect, it } from 'vitest';
import { eq, sql } from 'drizzle-orm';
import { getDb } from '@/server/db';
import * as t from '@/server/db/schema';
import { freshDb, closeDb, mkUser, liveMun, key, seat } from './helpers';
import { startRegistration, applyPaymentState, handleGatewayCallback, reconcilePayments, adminApprovePayment, retryPayment, createReferralCode, checkIn, addReview, changeAllotment } from '@/server/services/registration';
import { sandboxSign } from '@/server/services/gateway';

beforeEach(async () => { await freshDb(); });
afterAll(async () => { await closeDb(); });

const reg = async (d: Awaited<ReturnType<typeof mkUser>>, munId: string, prefs: string[], extra: Record<string, unknown> = {}) =>
  startRegistration(d, { munId, type: 'individual', seats: [seat(d, prefs)], method: 'card', idempotencyKey: key(), agree: true, ...extra } as never);

describe('seat overselling', () => {
  it('never sells more seats than portfolios, even with parallel requests', async () => {
    const { mun, comms } = await liveMun({ seats: [1, 1, 1] }); // 3 seats in total
    const ds = await Promise.all(Array.from({ length: 8 }, () => mkUser('delegate')));
    const results = await Promise.allSettled(ds.map((d) => reg(d, mun.id, comms)));
    const ok = results.filter((r) => r.status === 'fulfilled');
    expect(ok.length).toBe(3);
    const failed = results.filter((r) => r.status === 'rejected') as PromiseRejectedResult[];
    expect(failed.every((f) => /full|left/.test(String(f.reason.message)))).toBe(true);
  });

  it('frees seats when a hold expires, and pending holds count against capacity until then', async () => {
    const { mun, comms } = await liveMun({ seats: [1, 0, 0].map((x) => x || 1).slice(0, 1) });
    const [a, b] = [await mkUser('delegate'), await mkUser('delegate')];
    await reg(a, mun.id, comms);
    await expect(reg(b, mun.id, comms)).rejects.toThrow(/full/);
    await getDb().update(t.registrations).set({ holdExpiresAt: new Date(Date.now() - 1000) });
    await reconcilePayments(0);
    await expect(reg(b, mun.id, comms)).resolves.toBeTruthy();
  });

  it('rejects the same committee twice, wrong committee count and closed registration', async () => {
    const { mun, comms } = await liveMun();
    const d = await mkUser('delegate');
    await expect(reg(d, mun.id, [comms[0], comms[0], comms[1]])).rejects.toThrow(/twice/);
    await expect(reg(d, mun.id, comms.slice(0, 2))).rejects.toThrow(/Pick 3/);
    await getDb().update(t.muns).set({ registrationClosesAt: new Date(Date.now() - 1000) }).where(eq(t.muns.id, mun.id));
    await expect(reg(d, mun.id, comms)).rejects.toThrow(/closed/);
  });

  it('enforces delegation size limits and unique emails', async () => {
    const { mun, comms } = await liveMun();
    const d = await mkUser('delegate');
    const s = (i: number) => ({ name: 'M ' + i, email: `m${i}@x.tds`, prefs: comms });
    await expect(startRegistration(d, { munId: mun.id, type: 'delegation', delegationName: 'D', seats: [s(1)], method: 'card', idempotencyKey: key(), agree: true })).rejects.toThrow(/Delegations here are 2–5/);
    await expect(startRegistration(d, { munId: mun.id, type: 'delegation', delegationName: 'D', seats: [s(1), s(1)], method: 'card', idempotencyKey: key(), agree: true })).rejects.toThrow(/different email/);
    const ok = await startRegistration(d, { munId: mun.id, type: 'delegation', delegationName: 'D', seats: [seat(d, comms), s(2), s(3)], method: 'card', idempotencyKey: key(), agree: true });
    const [p] = await getDb().select().from(t.payments).where(eq(t.payments.id, ok.paymentId));
    expect(p.amount).toBe(15000); // server computes 3 x fee
  });
});

describe('payments', () => {
  it('same idempotency key returns the same payment, never a second one', async () => {
    const { mun, comms } = await liveMun();
    const d = await mkUser('delegate');
    const k = key();
    const a = await reg(d, mun.id, comms, { idempotencyKey: k });
    const b = await reg(d, mun.id, comms, { idempotencyKey: k });
    expect(b.paymentId).toBe(a.paymentId);
    expect(b.duplicate).toBe(true);
    const [{ n }] = await getDb().select({ n: sql<number>`count(*)::int` }).from(t.payments);
    expect(n).toBe(1);
  });

  it('approved is final and idempotent: repeated callbacks do not re-allot', async () => {
    const { mun, comms } = await liveMun();
    const d = await mkUser('delegate');
    const r = await reg(d, mun.id, comms);
    expect((await applyPaymentState(r.paymentId, 'approved')).changed).toBe(true);
    const [s1] = await getDb().select().from(t.seats);
    expect((await applyPaymentState(r.paymentId, 'approved')).changed).toBe(false);
    expect((await applyPaymentState(r.paymentId, 'declined')).changed).toBe(false);
    const [s2] = await getDb().select().from(t.seats);
    expect(s2.portfolioId).toBe(s1.portfolioId);
    const [p] = await getDb().select().from(t.payments);
    expect(p.status).toBe('paid');
    expect(p.receiptNo).toMatch(/^TDS-/);
  });

  it('webhook: bad signature is stored and rejected; amount mismatch is rejected; signed callback is applied', async () => {
    const { mun, comms } = await liveMun();
    const d = await mkUser('delegate');
    const r = await reg(d, mun.id, comms);
    const [p] = await getDb().select().from(t.payments).where(eq(t.payments.id, r.paymentId));
    const body = JSON.stringify({ ref: p.gatewayRef, state: 'approved', amount: p.amount });
    expect((await handleGatewayCallback(body, 'deadbeef')).status).toBe(401);
    const wrong = JSON.stringify({ ref: p.gatewayRef, state: 'approved', amount: 1 });
    expect((await handleGatewayCallback(wrong, sandboxSign(wrong))).status).toBe(409);
    expect((await handleGatewayCallback(body, sandboxSign(body))).status).toBe(200);
    const ev = await getDb().select().from(t.paymentEvents);
    expect(ev.length).toBe(3);
    expect(ev.filter((e) => !e.signatureOk).length).toBe(1);
    const [p2] = await getDb().select().from(t.payments).where(eq(t.payments.id, r.paymentId));
    expect(p2.status).toBe('paid');
  });

  it('declined then retry on the same registration; timeout via reconcile', async () => {
    const { mun, comms } = await liveMun();
    const d = await mkUser('delegate');
    const r = await reg(d, mun.id, comms);
    await applyPaymentState(r.paymentId, 'declined');
    const [regRow] = await getDb().select().from(t.registrations);
    const again = await retryPayment(d, regRow.id, 'wallet', key());
    expect(again.paymentId).not.toBe(r.paymentId);
    // gateway never answers -> timeout
    await getDb().update(t.payments).set({ createdAt: new Date(Date.now() - 3600_000) }).where(eq(t.payments.id, again.paymentId));
    await reconcilePayments(30);
    const [p] = await getDb().select().from(t.payments).where(eq(t.payments.id, again.paymentId));
    expect(p.status).toBe('timeout');
  });

  it('pending bank transfer: reconcile picks up a later gateway approval; manual approval only for bank transfers with permission', async () => {
    const { mun, comms } = await liveMun();
    const d = await mkUser('delegate');
    const r = await reg(d, mun.id, comms, { method: 'bank_transfer' });
    await applyPaymentState(r.paymentId, 'pending');
    const support = await mkUser('admin', {}, { sections: ['complaints'] });
    await expect(adminApprovePayment(support, r.paymentId, 'x')).rejects.toThrow(/payments/);
    const fin = await mkUser('admin', {}, { sections: ['payments'] });
    await adminApprovePayment(fin, r.paymentId, 'Seen in bank statement');
    const [p] = await getDb().select().from(t.payments).where(eq(t.payments.id, r.paymentId));
    expect(p.status).toBe('paid');
    expect(p.approvedBy).toBe(fin.id);
    const aud = await getDb().select().from(t.auditLog).where(eq(t.auditLog.action, 'Payment approved manually'));
    expect(aud.length).toBe(1);

    const d2 = await mkUser('delegate');
    const r2 = await reg(d2, mun.id, comms, { method: 'card' });
    await applyPaymentState(r2.paymentId, 'pending');
    await expect(adminApprovePayment(fin, r2.paymentId, 'x')).rejects.toThrow(/gateway/);
    const [p2] = await getDb().select().from(t.payments).where(eq(t.payments.id, r2.paymentId));
    await getDb().update(t.sandboxGatewayTxns).set({ state: 'approved' }).where(eq(t.sandboxGatewayTxns.ref, p2.gatewayRef!));
    await reconcilePayments();
    const [p3] = await getDb().select().from(t.payments).where(eq(t.payments.id, r2.paymentId));
    expect(p3.status).toBe('paid');
  });
});

describe('allotment', () => {
  it('allots only from the three picked committees, randomly, one delegate per portfolio', async () => {
    const { mun, comms } = await liveMun({ seats: [4, 4, 4, 4] });
    const picks = comms.slice(1, 4);
    const ports = await getDb().select({ id: t.portfolios.id, c: t.portfolios.committeeId }).from(t.portfolios);
    const seen = new Set<string>();
    for (let i = 0; i < 12; i++) {
      const d = await mkUser('delegate');
      const r = await reg(d, mun.id, picks);
      await applyPaymentState(r.paymentId, 'approved');
      const [s] = await getDb().select().from(t.seats).where(eq(t.seats.userId, d.id));
      expect(s.portfolioId).toBeTruthy();
      expect(picks).toContain(ports.find((p) => p.id === s.portfolioId)!.c);
      expect(seen.has(s.portfolioId!)).toBe(false);
      seen.add(s.portfolioId!);
    }
    // the 13th delegate with the same picks falls back to the only free committee
    const d = await mkUser('delegate');
    const r = await reg(d, mun.id, picks);
    await applyPaymentState(r.paymentId, 'approved');
    const [s] = await getDb().select().from(t.seats).where(eq(t.seats.userId, d.id));
    expect(ports.find((p) => p.id === s.portfolioId)!.c).toBe(comms[0]);
    const passes = await getDb().select().from(t.passes);
    expect(passes.length).toBe(13);
  });

  it('database refuses two delegates on one portfolio; host cannot move someone onto a taken portfolio', async () => {
    const { mun, comms, host } = await liveMun({ seats: [2, 1, 1] });
    const [a, b] = [await mkUser('delegate'), await mkUser('delegate')];
    for (const d of [a, b]) await applyPaymentState((await reg(d, mun.id, comms)).paymentId, 'approved');
    const seats = await getDb().select().from(t.seats);
    await expect(getDb().update(t.seats).set({ portfolioId: seats[0].portfolioId }).where(eq(t.seats.id, seats[1].id))).rejects.toThrow();
    await expect(changeAllotment(host, seats[1].id, seats[0].portfolioId!)).rejects.toThrow(/taken/);
  });
});

describe('referrals', () => {
  it('applies discount on the server, blocks self-referral, enforces max uses and ambassador MUN scope', async () => {
    const amb = await mkUser('ambassador', { cnicStatus: 'verified' });
    const { mun, comms, host } = await liveMun({ ambassador: amb });
    const other = await liveMun();
    await createReferralCode(amb, mun.id, { code: 'AMB10', pctOff: 10, maxUses: 1 });
    await expect(createReferralCode(amb, other.mun.id, { code: 'NOPE', pctOff: 10, maxUses: 0 })).rejects.toThrow(/attached/);
    const d = await mkUser('delegate');
    const r = await reg(d, mun.id, comms, { referralCode: 'amb10' });
    const [p] = await getDb().select().from(t.payments).where(eq(t.payments.id, r.paymentId));
    expect(p.amount).toBe(4500);
    expect(p.discount).toBe(500);
    await applyPaymentState(r.paymentId, 'approved');
    const d2 = await mkUser('delegate');
    await expect(reg(d2, mun.id, comms, { referralCode: 'AMB10' })).rejects.toThrow(/used up/);
    await expect(reg(d2, other.mun.id, other.comms, { referralCode: 'AMB10' })).rejects.toThrow(/not valid/);
    // host code: the host is not a delegate, so test self-referral with a delegate-owned code row
    await getDb().insert(t.referralCodes).values({ munId: mun.id, code: 'MINE', pctOff: '5', ownerId: d2.id });
    await expect(reg(d2, mun.id, comms, { referralCode: 'MINE' })).rejects.toThrow(/own referral/);
    void host;
  });
});

describe('check-in and reviews', () => {
  it('pass checks in once, only for staff with attendance permission, then the delegate can review once', async () => {
    const { mun, comms, host } = await liveMun();
    const d = await mkUser('delegate');
    await applyPaymentState((await reg(d, mun.id, comms)).paymentId, 'approved');
    const [pass] = await getDb().select().from(t.passes);
    await expect(addReview(d, mun.id, 5, 'x')).rejects.toThrow(/attended/);
    const stranger = await mkUser('host');
    await expect(checkIn(stranger, pass.code)).rejects.toThrow(/attendance/);
    const first = await checkIn(host, 'TDS1:' + pass.code);
    expect(first.already).toBe(false);
    const second = await checkIn(host, pass.code);
    expect(second.already).toBe(true);
    await addReview(d, mun.id, 4, 'Great committees');
    await expect(addReview(d, mun.id, 5, 'again')).rejects.toThrow(/already/);
  });

  it('check-in is refused outside the event window', async () => {
    const { mun, comms, host } = await liveMun({ startsIn: 10 });
    const d = await mkUser('delegate');
    await applyPaymentState((await reg(d, mun.id, comms)).paymentId, 'approved');
    const [pass] = await getDb().select().from(t.passes);
    await expect(checkIn(host, pass.code)).rejects.toThrow(/Check-in is open from/);
  });
});
