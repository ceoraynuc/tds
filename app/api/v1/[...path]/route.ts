import { z } from 'zod';
import { eq } from 'drizzle-orm';
import { getDb } from '@/server/db';
import * as t from '@/server/db/schema';
import { createSession, destroySession } from '@/server/auth/session';
import { verifyPasswordLogin } from '@/server/services/accounts';
import { listPublicMuns, getMunBySlug, toggleSaved, savedMuns, hostMuns, cities } from '@/server/services/muns';
import { startRegistration, myRegistrations, myPayments, getPaymentForViewer, checkIn } from '@/server/services/registration';
import { listThreads, getThread, sendMessage, unreadThreads } from '@/server/services/comms';
import { listNotifications, markAllRead, unreadCount, type Actor } from '@/server/services/base';
import { fail } from '@/server/lib/core';
import { currentActor } from '@/lib/auth';
import { json, apiError, CORS } from '@/lib/api';
import { passPayload } from '@/lib/qr';

export const dynamic = 'force-dynamic';

const STATIC = new Set(['auth', 'login', 'logout', 'me', 'muns', 'save', 'saved', 'registrations', 'passes', 'payments', 'threads', 'messages', 'notifications', 'read', 'checkin', 'host']);
type Ctx = { params: Promise<{ path: string[] }> };
const user = (a: Actor) => ({ id: a.id, name: a.name, role: a.role, email: a.email });
const need = async () => (await currentActor()) ?? fail('Sign in to continue.', 'unauthorized', 401);
const body = async (req: Request) => req.json().catch(() => ({})) as Promise<Record<string, unknown>>;

function slimMun(m: Awaited<ReturnType<typeof listPublicMuns>>[number]) {
  return { id: m.id, slug: m.slug, name: m.name, tagline: m.tagline, city: m.city, venue: m.venue, startsOn: m.startsOn, endsOn: m.endsOn, fee: m.fee, accent: m.accent, modes: m.modes, seatsLeft: m.seatsLeft, seatsTotal: m.seatsTotal, committees: m.committeeCodes, rating: m.rating, registrationClosesAt: m.registrationClosesAt, registrationOpen: m.registrationOpen };
}

async function handle(req: Request, path: string[]) {
  const [a0, a1, a2] = path;
  const route = `${req.method} ${path.map((p) => (STATIC.has(p) ? p : ':')).join('/')}`;
  const url = new URL(req.url);
  switch (route) {
    case 'POST auth/login': {
      const b = z.object({ email: z.string(), password: z.string() }).parse(await body(req));
      const u = await verifyPasswordLogin(b.email, b.password);
      if (!u) fail('That email and password do not match an active account.', 'bad_login', 401);
      const { token } = await createSession(u!.id, req.headers.get('user-agent'));
      return { token, user: { id: u!.id, name: u!.name, role: u!.role, email: u!.email } };
    }
    case 'POST auth/logout': {
      await destroySession(req.headers.get('authorization')?.replace(/^Bearer\s+/i, ''));
      return { ok: true };
    }
    case 'GET me': {
      const a = await need();
      const [n, threads, [u]] = await Promise.all([unreadCount(a), unreadThreads(a), getDb().select({ phone: t.users.phone, institution: t.users.institution, city: t.users.city }).from(t.users).where(eq(t.users.id, a.id))]);
      return { user: { ...user(a), ...u }, unread: { notifications: n, messages: threads }, isTeam: a.role === 'host' || (await hostMuns(a)).length > 0 };
    }
    case 'GET muns': {
      const sort = url.searchParams.get('sort');
      const rows = await listPublicMuns({ q: url.searchParams.get('q') ?? undefined, city: url.searchParams.get('city') ?? undefined, sort: sort === 'fee' || sort === 'new' ? sort : 'soon', open: url.searchParams.get('open') === '1' || undefined });
      return { muns: rows.map(slimMun), cities: await cities() };
    }
    case 'GET muns/:': {
      const m = await getMunBySlug(a1, await currentActor());
      if (!m) fail('Conference not found.', 'not_found', 404);
      return { mun: { ...slimMun(m!), about: m!.about, host: m!.host?.name, committees: m!.committees.map((c) => ({ id: c.id, code: c.code, name: c.name, topic: c.topic, seats: c.seats, free: c.free })), schedule: m!.schedule, reviews: m!.reviews.slice(0, 5), delegationMin: m!.delegationMin, delegationMax: m!.delegationMax, saved: 'saved' in m! ? m!.saved : false } };
    }
    case 'POST muns/:/save': return { saved: await toggleSaved(await need(), a1) };
    case 'GET saved': return { muns: (await savedMuns(await need())).map(slimMun) };
    case 'POST registrations': {
      const a = await need();
      const b = await body(req);
      const r = await startRegistration(a, { ...(b as object), agree: b.agree === true } as Parameters<typeof startRegistration>[1]);
      return { paymentId: r.paymentId, checkoutUrl: r.redirectUrl + (r.redirectUrl.includes('/sandbox-gateway/') ? '?from=app' : '') };
    }
    case 'GET passes': {
      const regs = await myRegistrations(await need());
      return {
        passes: regs.map((r) => ({
          id: r.seat.id, code: r.pass, qr: r.pass ? passPayload(r.pass) : null, name: r.seat.name, committee: r.committee, committeeName: r.committeeName, portfolio: r.portfolio,
          delegation: r.delegation, checkedInAt: r.seat.checkedInAt, isPast: r.isPast,
          mun: { id: r.mun.id, slug: r.mun.slug, name: r.mun.name, city: r.mun.city, venue: r.mun.venue, startsOn: r.mun.startsOn, endsOn: r.mun.endsOn, accent: r.mun.accent },
        })),
      };
    }
    case 'GET payments': return { payments: (await myPayments(await need())).map(({ p, mun, slug }) => ({ id: p.id, mun, slug, amount: p.amount, status: p.status, method: p.method, receiptNo: p.receiptNo, createdAt: p.createdAt })) };
    case 'GET payments/:': {
      const p = await getPaymentForViewer(await need(), a1);
      if (!p) fail('Payment not found.', 'not_found', 404);
      return { payment: { id: p!.p.id, status: p!.p.status, amount: p!.p.amount, receiptNo: p!.p.receiptNo, mun: p!.mun.name, seats: p!.seats } };
    }
    case 'GET threads': return { threads: await listThreads(await need()) };
    case 'GET threads/:': {
      const a = await need();
      const r = await getThread(a, a1);
      return { thread: r.thread, messages: r.messages.map((m) => ({ ...m, mine: m.senderId === a.id })) };
    }
    case 'POST threads/:/messages': {
      const b = z.object({ body: z.string().trim().min(1).max(2000) }).parse(await body(req));
      await sendMessage(await need(), a1, b.body);
      return { ok: true };
    }
    case 'GET notifications': return { notifications: await listNotifications(await need(), 50) };
    case 'POST notifications/read': await markAllRead(await need()); return { ok: true };
    case 'POST checkin': {
      const b = z.object({ code: z.string().min(4), munId: z.string().uuid().optional() }).parse(await body(req));
      return { result: await checkIn(await need(), b.code, b.munId) };
    }
    case 'GET host/muns': {
      const rows = await hostMuns(await need());
      return { muns: rows.map((m) => ({ ...slimMun(m), status: m.status, owner: m.owner, canScan: m.perms.includes('attendance') })) };
    }
  }
  void a0; void a2;
  fail('No such endpoint.', 'not_found', 404);
}

async function serve(req: Request, ctx: Ctx) {
  try { return json(await handle(req, (await ctx.params).path)); } catch (e) { return apiError(e); }
}
export { serve as GET, serve as POST };
export function OPTIONS() { return new Response(null, { status: 204, headers: CORS }); }
