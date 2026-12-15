import bcrypt from 'bcryptjs';
import { and, eq, gt, isNull, sql, desc } from 'drizzle-orm';
import { z } from 'zod';
import { getDb, type DbOrTx } from '../db';
import * as t from '../db/schema';
import { fail, randomDigits, randomCode, sha256, appUrl, notFound } from '../lib/core';
import { audit, notify, notifyAdmins, requireAdmin, requireRole, smsDriver, emailDriver, type Actor } from './base';

export const PHONE_RE = /^(\+92|0)3\d{9}$/;
export const CNIC_RE = /^\d{5}-\d{7}-\d$/;
const secret = () => process.env.AUTH_SECRET || 'dev-secret-change-me';

export async function hashPassword(p: string) { return bcrypt.hash(p, 10); }
export async function checkPassword(p: string, h: string | null) { return !!h && bcrypt.compare(p, h); }

// ---------- rate limiting ----------
/** Fixed window: at most `max` hits per `windowSec` for a key. Throws when exceeded. */
export async function rateLimit(key: string, max: number, windowSec: number, db: DbOrTx = getDb()) {
  const since = new Date(Date.now() - windowSec * 1000);
  const [r] = await db.select({ n: sql<number>`count(*)::int` }).from(t.rateLimitHits)
    .where(and(eq(t.rateLimitHits.key, key), gt(t.rateLimitHits.at, since)));
  if ((r?.n ?? 0) >= max) fail('Too many attempts. Wait a few minutes and try again.', 'rate_limited', 429);
  await db.insert(t.rateLimitHits).values({ key });
}

// ---------- sign up / sign in ----------
export const signupSchema = z.object({
  role: z.enum(['delegate', 'host']),
  name: z.string().trim().min(2, 'Enter your full name').max(80),
  email: z.string().trim().toLowerCase().email('Enter a valid email'),
  password: z.string().min(8, 'Use at least 8 characters').max(100),
  phone: z.string().trim().regex(PHONE_RE, 'Use a Pakistani mobile number like 03001234567').optional().or(z.literal('')),
  institution: z.string().trim().max(120).optional(),
  city: z.string().trim().max(60).optional(),
});

export async function signup(input: z.input<typeof signupSchema>) {
  const v = signupSchema.parse(input);
  if (v.role === 'host' && !v.phone) fail('Hosts need a mobile number so we can verify it.');
  const db = getDb();
  const [exists] = await db.select({ id: t.users.id }).from(t.users).where(eq(t.users.email, v.email));
  if (exists) fail('An account with this email already exists. Sign in instead.', 'exists', 409);
  const [u] = await db.insert(t.users).values({
    role: v.role, name: v.name, email: v.email, phone: v.phone || null,
    passwordHash: await hashPassword(v.password), institution: v.institution || null, city: v.city || null,
    notifPrefs: { reminders: true, receipts: true, messages: true },
  }).returning();
  await notify(db, u.id, { kind: 'welcome', title: 'Welcome to The Delegate Suite', body: v.role === 'host' ? 'Verify your phone and CNIC, then add your MUN.' : 'Find a MUN and register in a few steps.', link: v.role === 'host' ? '/host' : '/muns' });
  return u;
}

/** Returns the user id when the email/password pair is right; rate-limited per email. */
export async function verifyPasswordLogin(email: string, password: string) {
  const e = email.trim().toLowerCase();
  await rateLimit('login:' + e, 10, 15 * 60);
  const [u] = await getDb().select().from(t.users).where(eq(t.users.email, e));
  if (!u || u.status !== 'active' || !(await checkPassword(password, u.passwordHash))) return null;
  await getDb().update(t.users).set({ lastLoginAt: new Date() }).where(eq(t.users.id, u.id));
  return u;
}

// ---------- OTP ----------
export async function requestOtp(phone: string, purpose: 'login' | 'verify_phone', userId?: string) {
  if (!PHONE_RE.test(phone)) fail('Use a Pakistani mobile number like 03001234567.');
  const db = getDb();
  await rateLimit('otp:' + phone, 3, 15 * 60);
  let uid = userId ?? null;
  if (purpose === 'login') {
    const [u] = await db.select().from(t.users).where(and(eq(t.users.phone, phone), eq(t.users.phoneVerified, true)));
    // Do not reveal whether the number exists: send nothing but return the same response.
    if (!u || u.status !== 'active') return { sent: true };
    uid = u.id;
  }
  const code = randomDigits(6);
  await db.insert(t.otpCodes).values({ userId: uid, target: phone, purpose, codeHash: sha256(secret() + code), expiresAt: new Date(Date.now() + 5 * 60_000) });
  await smsDriver().send(phone, null, `Your Delegate Suite code is ${code}. It expires in 5 minutes.`);
  return { sent: true };
}

/** Checks a code: at most 5 attempts per code, 5 minute expiry, single use. Returns the user id it belongs to. */
export async function verifyOtp(phone: string, purpose: 'login' | 'verify_phone', code: string) {
  const db = getDb();
  const [o] = await db.select().from(t.otpCodes)
    .where(and(eq(t.otpCodes.target, phone), eq(t.otpCodes.purpose, purpose), isNull(t.otpCodes.usedAt), gt(t.otpCodes.expiresAt, new Date())))
    .orderBy(desc(t.otpCodes.createdAt)).limit(1);
  if (!o) fail('That code has expired. Ask for a new one.', 'otp_expired');
  if (o!.attempts >= 5) fail('Too many wrong codes. Ask for a new one.', 'otp_locked', 429);
  if (o!.codeHash !== sha256(secret() + code.trim())) {
    await db.update(t.otpCodes).set({ attempts: o!.attempts + 1 }).where(eq(t.otpCodes.id, o!.id));
    fail('That code is not right. Check the SMS and try again.', 'otp_wrong');
  }
  await db.update(t.otpCodes).set({ usedAt: new Date() }).where(eq(t.otpCodes.id, o!.id));
  return o!.userId;
}

export async function verifyMyPhone(a: Actor, phone: string, code: string) {
  const uid = await verifyOtp(phone, 'verify_phone', code);
  if (uid !== a.id) fail('That code was sent to a different account.');
  const db = getDb();
  const [clash] = await db.select({ id: t.users.id }).from(t.users).where(and(eq(t.users.phone, phone), eq(t.users.phoneVerified, true)));
  if (clash && clash.id !== a.id) fail('This number is already verified on another account.');
  await db.update(t.users).set({ phone, phoneVerified: true }).where(eq(t.users.id, a.id));
}

// ---------- invitation / claim tokens (stored hashed in otp_codes) ----------
export async function createAccountToken(db: DbOrTx, userId: string, email: string, purpose: 'invite' | 'claim', days = 7) {
  const token = randomCode(32);
  await db.insert(t.otpCodes).values({ userId, target: email, purpose, codeHash: sha256(token), expiresAt: new Date(Date.now() + days * 864e5) });
  return token;
}
export async function readAccountToken(token: string, purpose: 'invite' | 'claim') {
  const [o] = await getDb().select().from(t.otpCodes)
    .where(and(eq(t.otpCodes.codeHash, sha256(token)), eq(t.otpCodes.purpose, purpose), isNull(t.otpCodes.usedAt), gt(t.otpCodes.expiresAt, new Date())));
  return o ?? null;
}

/** An invited user (ambassador, team member, host added by an ambassador) sets a password and becomes active. */
export async function acceptInvite(token: string, password: string, phone?: string) {
  if (password.length < 8) fail('Use at least 8 characters.');
  const o = await readAccountToken(token, 'invite');
  if (!o || !o.userId) fail('This invitation link has expired. Ask for a new one.', 'expired');
  const db = getDb();
  await db.transaction(async (tx) => {
    await tx.update(t.otpCodes).set({ usedAt: new Date() }).where(eq(t.otpCodes.id, o!.id));
    await tx.update(t.users).set({ status: 'active', passwordHash: await hashPassword(password), ...(phone ? { phone } : {}) }).where(eq(t.users.id, o!.userId!));
  });
  const [u] = await db.select().from(t.users).where(eq(t.users.id, o!.userId!));
  return u;
}

/** Creates (or finds) an account for someone invited by email. New accounts stay "invited" until they set a password. */
export async function inviteUser(db: DbOrTx, by: Actor, v: { role: t.User['role']; name: string; email: string; phone?: string | null; reason: string }) {
  const email = v.email.trim().toLowerCase();
  const [u0] = await db.select().from(t.users).where(eq(t.users.email, email));
  if (u0) return { user: u0, token: null as string | null };
  const [u] = await db.insert(t.users).values({ role: v.role, status: 'invited', name: v.name.trim(), email, phone: v.phone || null, notifPrefs: { reminders: true, receipts: true, messages: true } }).returning();
  const token = await createAccountToken(db, u.id, email, 'invite');
  await emailDriver().send(email, 'You are invited to The Delegate Suite', `${by.name} ${v.reason}. Set your password: ${appUrl()}/invite/${token}`, db);
  return { user: u, token };
}

// ---------- profile ----------
export async function updateProfile(a: Actor, v: { name?: string; institution?: string; city?: string; notifPrefs?: { reminders: boolean; receipts: boolean; messages: boolean } }) {
  // Email and phone are fixed once registered (see Privacy); only these fields change here.
  const patch: Partial<t.User> = {};
  if (v.name !== undefined) { if (v.name.trim().length < 2) fail('Enter your full name.'); patch.name = v.name.trim(); }
  if (v.institution !== undefined) patch.institution = v.institution.trim() || null;
  if (v.city !== undefined) patch.city = v.city.trim() || null;
  if (v.notifPrefs) patch.notifPrefs = v.notifPrefs;
  await getDb().update(t.users).set(patch).where(eq(t.users.id, a.id));
}
export async function changePassword(a: Actor, current: string, next: string) {
  const [u] = await getDb().select().from(t.users).where(eq(t.users.id, a.id));
  if (!(await checkPassword(current, u.passwordHash))) fail('Your current password is not right.');
  if (next.length < 8) fail('Use at least 8 characters.');
  await getDb().update(t.users).set({ passwordHash: await hashPassword(next) }).where(eq(t.users.id, a.id));
}

// ---------- CNIC ----------
export async function submitCnic(a: Actor, cnicNumber: string) {
  requireRole(a, 'host', 'ambassador');
  const n = cnicNumber.trim();
  if (!CNIC_RE.test(n)) fail('Enter the CNIC as 12345-1234567-1.');
  const db = getDb();
  const [u] = await db.select().from(t.users).where(eq(t.users.id, a.id));
  if (u.cnicStatus === 'verified') fail('Your CNIC is already verified.');
  if (u.cnicStatus === 'pending') fail('Your CNIC is already waiting for review.');
  await db.transaction(async (tx) => {
    await tx.insert(t.cnicVerifications).values({ userId: a.id, cnicNumber: n, status: 'pending' });
    await tx.update(t.users).set({ cnicStatus: 'pending' }).where(eq(t.users.id, a.id));
    await notifyAdmins(tx, a.role === 'ambassador' ? 'ambassadors' : 'muns', { kind: 'cnic', title: `CNIC to review: ${a.name}`, link: '/admin/hosts' });
  });
}

export async function reviewCnic(admin: Actor, verificationId: string, approve: boolean, reason?: string) {
  const db = getDb();
  const [v] = await db.select().from(t.cnicVerifications).where(eq(t.cnicVerifications.id, verificationId));
  if (!v) notFound('CNIC submission');
  const [u] = await db.select().from(t.users).where(eq(t.users.id, v!.userId));
  requireAdmin(admin, u.role === 'ambassador' ? 'ambassadors' : 'muns');
  if (v!.status !== 'pending') fail('This CNIC has already been reviewed.');
  if (!approve && !reason?.trim()) fail('Give a reason so the host knows what to fix.');
  const status = approve ? 'verified' as const : 'rejected' as const;
  await db.transaction(async (tx) => {
    await tx.update(t.cnicVerifications).set({ status, reason: reason ?? null, reviewedBy: admin.id, reviewedAt: new Date() }).where(eq(t.cnicVerifications.id, v!.id));
    await tx.update(t.users).set({ cnicStatus: status }).where(eq(t.users.id, u.id));
    await audit(tx, { actorId: admin.id, category: 'Accounts', action: approve ? 'CNIC verified' : 'CNIC rejected', entityType: 'user', entityId: u.id, before: { cnic: 'pending' }, after: { cnic: status, reason } });
    await notify(tx, u.id, { kind: 'cnic', title: approve ? 'Your CNIC is verified' : 'Your CNIC needs another look', body: approve ? 'Your MUN can now be approved.' : reason, link: u.role === 'host' ? '/host/verify' : '/amb/verify' });
  });
}

/** Full CNIC numbers are only for super admins, and every reveal is written to the audit log. */
export async function revealCnic(admin: Actor, verificationId: string) {
  if (!admin.staff?.isSuper) fail('Only super admins can see full CNIC numbers.', 'forbidden', 403);
  const db = getDb();
  const [v] = await db.select().from(t.cnicVerifications).where(eq(t.cnicVerifications.id, verificationId));
  if (!v) notFound('CNIC');
  await audit(db, { actorId: admin.id, category: 'Accounts', action: 'CNIC viewed', entityType: 'user', entityId: v!.userId });
  return v!.cnicNumber;
}

export async function addBankAccount(a: Actor, v: { bankName: string; title: string; iban: string }) {
  requireRole(a, 'host', 'ambassador');
  const iban = v.iban.replace(/\s+/g, '').toUpperCase();
  if (!/^PK\d{2}[A-Z]{4}\d{16}$/.test(iban)) fail('Enter a Pakistani IBAN like PK36SCBL0000001123456702.');
  const db = getDb();
  await db.transaction(async (tx) => {
    await tx.update(t.bankAccounts).set({ isDefault: false }).where(eq(t.bankAccounts.userId, a.id));
    await tx.insert(t.bankAccounts).values({ userId: a.id, bankName: v.bankName.trim(), title: v.title.trim(), iban, isDefault: true });
    await audit(tx, { actorId: a.id, category: 'Accounts', action: 'Bank account added', entityType: 'user', entityId: a.id, after: { bank: v.bankName, iban: iban.slice(0, 4) + '…' + iban.slice(-4) } });
  });
}
