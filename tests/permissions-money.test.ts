import { afterAll, beforeEach, describe, expect, it } from 'vitest';
import { eq } from 'drizzle-orm';
import { getDb } from '@/server/db';
import * as t from '@/server/db/schema';
import { freshDb, closeDb, mkUser, liveMun, key, seat, munInput } from './helpers';
import { startRegistration, applyPaymentState, checkIn, munDelegates } from '@/server/services/registration';
import { createMun, submitMun, decideMun, updateMun, requestChange, decideChange, addTeamMember, setTeamPerms } from '@/server/services/muns';
import { preparePayout, confirmPayout, munMoney } from '@/server/services/money';
import { adminSearch, upsertStaff } from '@/server/services/admin';
import { markAllRead, unreadCount, notify } from '@/server/services/base';
import { submitCnic, reviewCnic, revealCnic } from '@/server/services/accounts';

beforeEach(async () => { await freshDb(); });
afterAll(async () => { await closeDb(); });

describe('hosts and MUNs', () => {
  it('needs CNIC verified before accept, and one live MUN per host', async () => {
    const host = await mkUser('host', { phoneVerified: true, phone: '03001234567' });
    const admin = await mkUser('admin', {}, { sections: ['muns'] });
    const m1 = await createMun(host, munInput());
    await expect(submitMun(host, m1.id, true)).rejects.toThrow(/CNIC/);
    await submitCnic(host, '35202-1234567-1');
    await submitMun(host, m1.id, true);
    await expect(decideMun(admin, m1.id, 'accept')).rejects.toThrow(/CNIC/);
    const [v] = await getDb().select().from(t.cnicVerifications);
    await reviewCnic(admin, v.id, true);
    await expect(decideMun(admin, m1.id, 'accept')).resolves.toBe('accepted');
    const m2 = await createMun(host, munInput());
    await expect(submitMun(host, m2.id, true)).rejects.toThrow(/one MUN at a time|already have a live MUN/);
    // the database index enforces it too
    await expect(getDb().update(t.muns).set({ status: 'pending' }).where(eq(t.muns.id, m2.id))).rejects.toThrow();
  });

  it('rejection and revision need a reason; non-muns admins cannot decide', async () => {
    const { host } = await liveMun();
    void host;
    const h2 = await mkUser('host', { phoneVerified: true, cnicStatus: 'verified' });
    const m = await createMun(h2, munInput());
    await submitMun(h2, m.id, true);
    const fin = await mkUser('admin', {}, { sections: ['payments'] });
    await expect(decideMun(fin, m.id, 'accept')).rejects.toThrow(/muns/);
    const ops = await mkUser('admin', {}, { sections: ['muns'] });
    await expect(decideMun(ops, m.id, 'reject')).rejects.toThrow(/reason/);
    await decideMun(ops, m.id, 'revision', 'Add a venue map');
    const [row] = await getDb().select().from(t.muns).where(eq(t.muns.id, m.id));
    expect(row.status).toBe('revision');
    expect(row.statusReason).toBe('Add a venue map');
  });

  it('locked fields change only through an approved change request, with audit before/after', async () => {
    const { mun, host, admin } = await liveMun();
    await expect(updateMun(host, mun.id, { fee: 1 })).rejects.toThrow(/locked/);
    await expect(updateMun(host, mun.id, { venue: 'Elsewhere' })).rejects.toThrow(/locked/);
    await updateMun(host, mun.id, { about: 'New about text' });
    const r = await requestChange(host, mun.id, 'fee', '5500', 'Venue cost went up');
    await expect(requestChange(host, mun.id, 'fee', '6000', 'again')).rejects.toThrow(/open request/);
    await decideChange(admin, r.id, true);
    const [row] = await getDb().select().from(t.muns).where(eq(t.muns.id, mun.id));
    expect(row.fee).toBe(5500);
    const [a] = await getDb().select().from(t.auditLog).where(eq(t.auditLog.action, 'Change approved'));
    expect(a.beforeVal).toEqual({ fee: '5000' });
    expect(a.afterVal).toMatchObject({ fee: '5500' });
  });

  it('snapshots fee and ambassador percentages at approval', async () => {
    const amb = await mkUser('ambassador');
    const { mun } = await liveMun({ ambassador: amb });
    expect(Number(mun.feePct)).toBe(8);
    expect(Number(mun.ambPct)).toBe(3);
    await getDb().update(t.settings).set({ value: 20 }).where(eq(t.settings.key, 'platform_pct'));
    const [row] = await getDb().select().from(t.muns).where(eq(t.muns.id, mun.id));
    expect(Number(row.feePct)).toBe(8);
  });
});

describe('host team permissions', () => {
  it('team member sees only their sections', async () => {
    const { mun, comms, host } = await liveMun();
    const d = await mkUser('delegate');
    await applyPaymentState((await startRegistration(d, { munId: mun.id, type: 'individual', seats: [seat(d, comms)], method: 'card', idempotencyKey: key(), agree: true })).paymentId, 'approved');
    const deskUser = await mkUser('delegate');
    await addTeamMember(host, mun.id, { name: deskUser.name, email: deskUser.email, title: 'Desk', perms: ['attendance'] });
    await expect(munDelegates(deskUser, mun.id)).rejects.toThrow(/delegates/);
    const [pass] = await getDb().select().from(t.passes);
    await expect(checkIn(deskUser, pass.code)).resolves.toMatchObject({ already: false });
    const [tm] = await getDb().select().from(t.munTeam);
    await expect(setTeamPerms(deskUser, tm.id, ['attendance', 'team'])).rejects.toThrow(/team/);
    await setTeamPerms(host, tm.id, ['attendance', 'delegates']);
    const rows = await munDelegates(deskUser, mun.id);
    expect(rows.length).toBe(1);
    expect(rows[0].seat.email).toBeNull(); // organisers never get contact details
  });
});

describe('admin permissions and search', () => {
  it('search returns only the groups the caller may see; contacts masked unless super', async () => {
    const { mun, comms } = await liveMun();
    const d = await mkUser('delegate', { name: 'Zubair Searchable' });
    await applyPaymentState((await startRegistration(d, { munId: mun.id, type: 'individual', seats: [seat(d, comms)], method: 'card', idempotencyKey: key(), agree: true })).paymentId, 'approved');
    const fin = await mkUser('admin', {}, { sections: ['payments'] });
    const r1 = await adminSearch(fin, 'Zubair');
    expect(r1.users.length).toBe(0);
    expect(r1.payments.length).toBe(1);
    const sup = await mkUser('admin', {}, { sections: ['delegates'] });
    const r2 = await adminSearch(sup, 'Zubair');
    expect(r2.users.length).toBe(1);
    expect(r2.payments.length).toBe(0);
    expect(r2.users[0].email).toContain('•••');
    const boss = await mkUser('admin', {}, { sections: [], isSuper: true });
    const r3 = await adminSearch(boss, 'Zubair');
    expect(r3.users[0].email).toBe(d.email);
  });

  it('only super admins grant super; nobody edits their own flags; CNIC reveal is audited', async () => {
    const users = await mkUser('admin', {}, { sections: ['users'] });
    const boss = await mkUser('admin', {}, { sections: [], isSuper: true });
    await expect(upsertStaff(users, { name: 'X', email: 'x@t.tds', label: 'X', sections: ['muns'], isSuper: true })).rejects.toThrow(/super/);
    await expect(upsertStaff(users, { userId: users.id, label: 'me', sections: ['users', 'payments'] })).rejects.toThrow(/own/);
    const id = await upsertStaff(users, { name: 'New Staff', email: 'new@t.tds', label: 'Ops', sections: ['muns'] });
    expect(id).toBeTruthy();
    const host = await mkUser('host');
    await submitCnic(host, '35202-7654321-3');
    const [v] = await getDb().select().from(t.cnicVerifications);
    await expect(revealCnic(users, v.id)).rejects.toThrow(/super/);
    expect(await revealCnic(boss, v.id)).toBe('35202-7654321-3');
    const logs = await getDb().select().from(t.auditLog).where(eq(t.auditLog.action, 'CNIC viewed'));
    expect(logs.length).toBe(1);
  });

  it('mark all read clears every unread notification in one update', async () => {
    const d = await mkUser('delegate');
    for (let i = 0; i < 5; i++) await notify(getDb(), d.id, { kind: 'x', title: 'n' + i });
    expect(await unreadCount(d)).toBe(5);
    await markAllRead(d);
    expect(await unreadCount(d)).toBe(0);
  });
});

describe('payouts', () => {
  it('two-step, fee deducted, cannot exceed balance, cannot be confirmed twice or by someone else', async () => {
    const amb = await mkUser('ambassador');
    const { mun, comms } = await liveMun({ ambassador: amb, fee: 10000 });
    for (let i = 0; i < 3; i++) {
      const d = await mkUser('delegate');
      await applyPaymentState((await startRegistration(d, { munId: mun.id, type: 'individual', seats: [seat(d, comms)], method: 'card', idempotencyKey: key(), agree: true })).paymentId, 'approved');
    }
    const m = await munMoney(mun.id);
    expect(m.collected).toBe(30000);
    expect(m.platform).toBe(2400); // 8%
    expect(m.ambassador).toBe(900); // 3%
    expect(m.availableHost).toBe(26700);
    const support = await mkUser('admin', {}, { sections: ['complaints'] });
    await expect(preparePayout(support, { munId: mun.id, kind: 'host', gross: 1000, method: 'cash' })).rejects.toThrow(/payments/);
    const fin = await mkUser('admin', {}, { sections: ['payments'] });
    await expect(preparePayout(fin, { munId: mun.id, kind: 'host', gross: 26701, method: 'cash' })).rejects.toThrow(/available/);
    await expect(preparePayout(fin, { munId: mun.id, kind: 'host', gross: 150, method: 'cash' })).rejects.toThrow(/payout fee/);
    const i = await preparePayout(fin, { munId: mun.id, kind: 'host', gross: 20000, method: 'cash' });
    expect(i.net).toBe(19800);
    const fin2 = await mkUser('admin', {}, { sections: ['payments'] });
    await expect(confirmPayout(fin2, i.intentId, i.confirmCode)).rejects.toThrow(/prepared/);
    await expect(confirmPayout(fin, i.intentId, 'WRONG1')).rejects.toThrow(/match/);
    const p = await confirmPayout(fin, i.intentId, i.confirmCode);
    expect(p.net).toBe(19800);
    await expect(confirmPayout(fin, i.intentId, i.confirmCode)).rejects.toThrow(/already/);
    expect((await munMoney(mun.id)).availableHost).toBe(6700);
    const ia = await preparePayout(fin, { munId: mun.id, kind: 'ambassador', gross: 900, method: 'cash' });
    await confirmPayout(fin, ia.intentId, ia.confirmCode);
    expect((await munMoney(mun.id)).availableAmb).toBe(0);
    const logs = await getDb().select().from(t.auditLog).where(eq(t.auditLog.action, 'Payout made'));
    expect(logs.length).toBe(2);
  });

  it('two prepared payouts cannot both drain the same balance', async () => {
    const { mun, comms } = await liveMun({ fee: 10000 });
    const d = await mkUser('delegate');
    await applyPaymentState((await startRegistration(d, { munId: mun.id, type: 'individual', seats: [seat(d, comms)], method: 'card', idempotencyKey: key(), agree: true })).paymentId, 'approved');
    const fin = await mkUser('admin', {}, { sections: ['payments'] });
    const a = await preparePayout(fin, { munId: mun.id, kind: 'host', gross: 9000, method: 'cash' });
    const b = await preparePayout(fin, { munId: mun.id, kind: 'host', gross: 9000, method: 'cash' });
    await confirmPayout(fin, a.intentId, a.confirmCode);
    await expect(confirmPayout(fin, b.intentId, b.confirmCode)).rejects.toThrow(/balance changed/);
  });
});
