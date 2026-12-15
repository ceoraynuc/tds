import { eq } from 'drizzle-orm';
import { createHandle, setHandle, getDb, type DbHandle } from '@/server/db';
import { migrate } from '@/server/db/migrate';
import * as t from '@/server/db/schema';
import { loadActor, type Actor } from '@/server/services/base';
import { createMun, decideMun, type MunInput } from '@/server/services/muns';
import { addDays, todayPk } from '@/server/lib/core';

let h: DbHandle | undefined;
let n = 0;

/** Fresh database per test file: in-memory PGlite, or a real Postgres when TEST_DATABASE_URL is set. */
export async function freshDb() {
  if (h) await h.close();
  if (process.env.TEST_DATABASE_URL) {
    h = createHandle({ url: process.env.TEST_DATABASE_URL });
    await h.exec('DROP SCHEMA IF EXISTS public CASCADE; CREATE SCHEMA public;');
  } else h = createHandle({});
  setHandle(h);
  await migrate(h);
  await getDb().insert(t.settings).values({ key: 'payout_fee', value: 200 }).onConflictDoNothing();
  return h;
}
export async function closeDb() { if (h) await h.close(); h = undefined; setHandle(undefined); }

export async function mkUser(role: t.User['role'], extra: Partial<t.User> = {}, staff?: { sections: string[]; isSuper?: boolean }): Promise<Actor> {
  n++;
  const [u] = await getDb().insert(t.users).values({ role, name: `${role} ${n}`, email: `${role}${n}-${Math.random().toString(36).slice(2, 7)}@test.tds`, notifPrefs: { reminders: true, receipts: true, messages: true }, ...extra }).returning();
  if (role === 'admin') await getDb().insert(t.staffProfiles).values({ userId: u.id, label: 'Test', sections: staff?.sections ?? [], isSuper: !!staff?.isSuper });
  return (await loadActor(u.id))!;
}

export function munInput(over: Partial<MunInput> = {}, seatsPerCommittee = [3, 3, 3]): MunInput {
  return {
    name: 'Test MUN ' + (++n), city: 'Lahore', venue: 'Hall', startsOn: addDays(todayPk(), 1), endsOn: addDays(todayPk(), 2), fee: 5000,
    modes: ['individual', 'delegation'], delegationMin: 2, delegationMax: 5,
    committees: seatsPerCommittee.map((k, i) => ({ code: 'C' + i, name: 'Committee ' + i, topic: '', portfolios: Array.from({ length: k }, (_, j) => `P${i}-${j}`) })),
    ...over,
  };
}

/** A live MUN: verified host, submitted, accepted by a super admin. */
export async function liveMun(opts: { seats?: number[]; fee?: number; ambassador?: Actor; startsIn?: number } = {}) {
  const host = await mkUser('host', { phoneVerified: true, phone: '0300' + String(1000000 + n).slice(-7), cnicStatus: 'verified' });
  const admin = await mkUser('admin', {}, { sections: [], isSuper: true });
  const m = await createMun(host, munInput({ fee: opts.fee ?? 5000, ...(opts.startsIn ? { startsOn: addDays(todayPk(), opts.startsIn), endsOn: addDays(todayPk(), opts.startsIn + 1) } : {}) }, opts.seats));
  if (opts.ambassador) await getDb().update(t.muns).set({ ambassadorId: opts.ambassador.id, ambPct: '3' }).where(eq(t.muns.id, m.id));
  await getDb().update(t.muns).set({ status: 'pending' }).where(eq(t.muns.id, m.id));
  await decideMun(admin, m.id, 'accept');
  const comms = await getDb().select().from(t.committees).where(eq(t.committees.munId, m.id));
  const [mun] = await getDb().select().from(t.muns).where(eq(t.muns.id, m.id));
  return { mun, host, admin, comms: comms.sort((a, b) => a.sort - b.sort).map((c) => c.id) };
}

export const key = () => 'k-' + Math.random().toString(36).slice(2) + Math.random().toString(36).slice(2);
export const seat = (a: Actor, prefs: string[]) => ({ name: a.name, email: a.email, prefs });
