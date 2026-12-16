import { eq, and, sql, desc, isNotNull } from 'drizzle-orm';
import { getDb } from '@/server/db';
import * as t from '@/server/db/schema';
import { hostMun } from '@/lib/host';
import { Stat } from '@/components/ui';
import { ActionForm, Submit } from '@/components/forms';
import { checkInAction } from '@/app/actions/host';
import { dateTime } from '@/lib/format';

export const dynamic = 'force-dynamic';

export default async function CheckIn({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  await hostMun(id);
  const db = getDb();
  const base = and(eq(t.seats.munId, id), eq(t.registrations.status, 'confirmed'));
  const [{ total, present }] = await db.select({ total: sql<number>`count(*)::int`, present: sql<number>`count(${t.seats.checkedInAt})::int` }).from(t.seats).innerJoin(t.registrations, eq(t.registrations.id, t.seats.registrationId)).where(base);
  const recent = await db.select({ name: t.seats.name, at: t.seats.checkedInAt, committee: t.committees.code }).from(t.seats).innerJoin(t.registrations, eq(t.registrations.id, t.seats.registrationId)).leftJoin(t.portfolios, eq(t.portfolios.id, t.seats.portfolioId)).leftJoin(t.committees, eq(t.committees.id, t.portfolios.committeeId)).where(and(base, isNotNull(t.seats.checkedInAt))).orderBy(desc(t.seats.checkedInAt)).limit(12);
  return (
    <div className="grid-2">
      <div className="stack">
        <div className="stats"><Stat label="Checked in" value={present} /><Stat label="Still to arrive" value={total - present} /></div>
        <ActionForm action={checkInAction} className="panel stack" resetOnOk>
          <h2>Check a delegate in</h2>
          <p className="muted small">Type the code under their QR, or scan it with the TDS phone app, which also works when the venue Wi-Fi drops.</p>
          <input type="hidden" name="munId" value={id} />
          <label className="field"><span>Pass code</span><input className="input num big-code" name="code" autoComplete="off" autoCapitalize="characters" required autoFocus placeholder="K7QF2M" /></label>
          <Submit className="btn btn-primary btn-lg">Check in</Submit>
        </ActionForm>
      </div>
      <section className="panel stack">
        <h2>Latest arrivals</h2>
        {recent.length ? <ul className="arrivals">{recent.map((r, i) => <li key={i}><b className="grow">{r.name}</b><span className="muted small">{r.committee}</span><span className="faint small">{dateTime(r.at!)}</span></li>)}</ul> : <p className="muted">Nobody has checked in yet.</p>}
      </section>
    </div>
  );
}
