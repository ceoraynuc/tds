'use server';
import { cookies, headers } from 'next/headers';
import { redirect } from 'next/navigation';
import { createSession, destroySession, SESSION_COOKIE } from '@/server/auth/session';
import { signup, verifyPasswordLogin, requestOtp, verifyOtp, acceptInvite, readAccountToken } from '@/server/services/accounts';
import { acceptSeatInvite } from '@/server/services/registration';
import { loadActor } from '@/server/services/base';
import { fail } from '@/server/lib/core';
import { currentActor, homeFor } from '@/lib/auth';
import { run, str, type ActionState } from '@/lib/action';

async function startSession(userId: string) {
  const ua = (await headers()).get('user-agent');
  const { token, expiresAt } = await createSession(userId, ua);
  (await cookies()).set(SESSION_COOKIE, token, { httpOnly: true, sameSite: 'lax', secure: process.env.NODE_ENV === 'production', path: '/', expires: expiresAt });
}
const safeNext = (n: string) => (n.startsWith('/') && !n.startsWith('//') ? n : '');

export async function loginAction(_: ActionState, f: FormData): Promise<ActionState> {
  let dest = '';
  const r = await run(async () => {
    const u = await verifyPasswordLogin(str(f, 'email'), String(f.get('password') ?? ''));
    if (!u) fail('That email and password do not match an active account.');
    await startSession(u!.id);
    dest = safeNext(str(f, 'next')) || homeFor(u!);
  });
  if (r?.error) return r;
  redirect(dest);
}

export async function signupAction(_: ActionState, f: FormData): Promise<ActionState> {
  let dest = '';
  const r = await run(async () => {
    const role = str(f, 'role') === 'host' ? 'host' : 'delegate';
    const u = await signup({ role, name: str(f, 'name'), email: str(f, 'email'), password: String(f.get('password') ?? ''), phone: str(f, 'phone'), institution: str(f, 'institution'), city: str(f, 'city') });
    await startSession(u.id);
    dest = safeNext(str(f, 'next')) || (role === 'host' ? '/host/verify' : '/muns');
  });
  if (r?.error) return r;
  redirect(dest);
}

export async function otpRequestAction(_: ActionState, f: FormData): Promise<ActionState> {
  return run(async () => {
    const phone = str(f, 'phone');
    await requestOtp(phone, 'login');
    return { ok: true, data: { phone }, message: 'If this number belongs to an account, a 6-digit code is on its way. In this demo build codes are written to the server log.' };
  });
}

export async function otpVerifyAction(_: ActionState, f: FormData): Promise<ActionState> {
  let dest = '';
  const r = await run(async () => {
    const uid = await verifyOtp(str(f, 'phone'), 'login', str(f, 'code'));
    const a = uid ? await loadActor(uid) : null;
    if (!a) fail('That code did not sign you in. Ask for a new one.');
    await startSession(a!.id);
    dest = safeNext(str(f, 'next')) || homeFor(a!);
  });
  if (r?.error) return r;
  redirect(dest);
}

export async function logoutAction() {
  const jar = await cookies();
  await destroySession(jar.get(SESSION_COOKIE)?.value);
  jar.delete(SESSION_COOKIE);
  redirect('/');
}

export async function acceptInviteAction(_: ActionState, f: FormData): Promise<ActionState> {
  let dest = '';
  const r = await run(async () => {
    if (String(f.get('password')) !== String(f.get('confirm'))) fail('The two passwords are different.');
    const u = await acceptInvite(str(f, 'token'), String(f.get('password') ?? ''), str(f, 'phone') || undefined);
    await startSession(u.id);
    dest = homeFor(u);
  });
  if (r?.error) return r;
  redirect(dest);
}

export async function inviteInfo(token: string) {
  const o = await readAccountToken(token, 'invite');
  return o ? { email: o.target } : null;
}

export async function joinSeatAction(_: ActionState, f: FormData): Promise<ActionState> {
  const r = await run(async () => {
    const a = await currentActor();
    if (!a) fail('Sign in first.');
    await acceptSeatInvite(a!, str(f, 'token'));
  });
  if (r?.error) return r;
  redirect('/me/passes');
}
