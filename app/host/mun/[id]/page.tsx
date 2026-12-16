import Link from 'next/link';
import { eq, and, sql } from 'drizzle-orm';
import { getDb } from '@/server/db';
import * as t from '@/server/db/schema';
import { decorate } from '@/server/services/muns';
import { munMoney } from '@/server/services/money';
import { hostMun } from '@/lib/host';
import { Stat, Note } from '@/components/ui';
import { ActionForm, Submit } from '@/components/forms';
import { submitMunAction, declineAwaitingAction } from '@/app/actions/host';
import { rs, startsIn, ago } from '@/lib/format';

export const dynamic = 'force-dynamic';

export default async function MunOverview({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const { mun, owner, perms } = await hostMun(id);
  const db = getDb();
  const [d] = await decorate([mun]);
  const [{ present }] = await db.select({ present: sql<number>`count(*)::int` }).from(t.seats).innerJoin(t.registrations, eq(t.registrations.id, t.seats.registrationId)).where(and(eq(t.seats.munId, id), eq(t.registrations.status, 'confirmed'), sql`${t.seats.checkedInAt} IS NOT NULL`));
  const money = perms.includes('payments') ? await munMoney(id) : null;
  const comms = await db.select({ code: t.committees.code, name: t.committees.name, seats: sql<number>`(SELECT count(*)::int FROM portfolios p WHERE p.committee_id = ${t.committees.id})`, taken: sql<number>`(SELECT count(*)::int FROM portfolios p JOIN seats s ON s.portfolio_id = p.id JOIN registrations r ON r.id = s.registration_id AND r.status = 'confirmed' WHERE p.committee_id = ${t.committees.id})` }).from(t.committees).where(eq(t.committees.munId, id)).orderBy(t.committees.sort);
  const sold = d.seatsTotal - d.seatsLeft;
  const canSubmit = owner && ['draft', 'revision'].includes(mun.status);
  return (
    <div className="stack">
      {mun.status === 'revision' && <Note tone="warn">TDS asked for changes: {mun.statusReason}</Note>}
      {mun.status === 'rejected' && <Note tone="bad">This conference was not accepted: {mun.statusReason}</Note>}
      {mun.status === 'pending' && <Note>Submitted {mun.submittedAt ? ago(mun.submittedAt) : ''}. The TDS team reviews conferences within a working day.</Note>}
      {mun.status === 'awaiting_host' && owner && (
        <div className="panel stack"><h2>An ambassador registered this conference for you</h2><p className="muted">Fill in the venue, fee and committees, then submit it for review. If this is not yours, decline it.</p>
          <div className="row"><Link className="btn btn-primary" href={`/host/mun/${id}/details`}>Fill in details</Link>
            <ActionForm action={declineAwaitingAction} className="row"><input type="hidden" name="munId" value={id} /><input className="input" name="reason" placeholder="Reason" /><Submit className="btn btn-quiet">Decline</Submit></ActionForm></div></div>
      )}
      <div className="stats">
        <Stat label="Seats filled" value={`${sold} / ${d.seatsTotal}`} sub={d.seatsTotal ? `${Math.round((sold / d.seatsTotal) * 100)}% full` : undefined} />
        <Stat label="Checked in" value={present} sub={startsIn(mun.startsOn)} />
        {money && <Stat label="Collected" value={rs(money.collected)} sub={`${money.payments} payments`} />}
        {money && <Stat label="Your share" value={rs(money.hostShare)} sub={money.feePct ? `after ${money.feePct}% platform fee` : 'Platform fee set on acceptance'} />}
      </div>
      {canSubmit && (
        <ActionForm action={submitMunAction} className="panel stack">
          <h2>Ready to go live?</h2>
          <p className="muted">TDS checks the details and your verification, then publishes it. Fees collected reach your bank after the conference, minus the platform share.</p>
          <input type="hidden" name="munId" value={id} />
          <label className="check"><input type="checkbox" name="terms" required />I accept the TDS payout terms.</label>
          <Submit>Submit for review</Submit>
        </ActionForm>
      )}
      <section className="panel stack">
        <div className="panel-head"><h2>Committees</h2>{perms.includes('committees') && <Link className="btn btn-quiet btn-sm" href={`/host/mun/${id}/committees`}>Manage</Link>}</div>
        <div className="bars">{comms.map((c) => (
          <div key={c.code} className="bar-row"><b className="committee-code">{c.code}</b><span className="grow"><span className="seatbar"><i style={{ width: `${c.seats ? (c.taken / c.seats) * 100 : 0}%` }} /></span></span><span className="small muted num">{c.taken}/{c.seats}</span></div>
        ))}</div>
      </section>
    </div>
  );
}
