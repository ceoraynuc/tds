import { eq } from 'drizzle-orm';
import { getDb } from '@/server/db';
import * as t from '@/server/db/schema';
import { munPayments, payoutsFor } from '@/server/services/money';
import { hostMun } from '@/lib/host';
import { Stat, Pill, Empty } from '@/components/ui';
import { ActionForm, Submit } from '@/components/forms';
import { codeAction, toggleCodeAction } from '@/app/actions/host';
import { rs, day } from '@/lib/format';

export const dynamic = 'force-dynamic';

export default async function Payments({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const { a } = await hostMun(id);
  const [pays, { money, payouts }, codes] = await Promise.all([munPayments(a, id), payoutsFor(a, id), getDb().select().from(t.referralCodes).where(eq(t.referralCodes.munId, id))]);
  return (
    <div className="stack">
      <div className="stats">
        <Stat label="Collected" value={rs(money.collected)} />
        <Stat label="Platform share" value={rs(money.platform + money.ambassador)} sub={`${money.feePct + money.ambPct}% of collected`} />
        <Stat label="Your share" value={rs(money.hostShare)} />
        <Stat label="Paid out to you" value={rs(money.paidHost)} sub={`${rs(money.availableHost)} still to come`} />
      </div>
      <section className="stack">
        <h2>Payments</h2>
        {pays.length ? <div className="table-wrap"><table className="table">
          <thead><tr><th>Paid by</th><th>Seats</th><th>Code</th><th>Method</th><th>Status</th><th>Date</th><th className="r">Amount</th></tr></thead>
          <tbody>{pays.map((p) => <tr key={p.id}><td>{p.payer}</td><td>{p.seats}</td><td>{p.code ?? '—'}</td><td>{p.method.replace('_', ' ')}</td><td><Pill s={p.status} /></td><td>{day(p.createdAt)}</td><td className="r num">{rs(p.amount)}</td></tr>)}</tbody>
        </table></div> : <Empty title="No payments yet">Payments appear here as delegates register.</Empty>}
      </section>
      <div className="grid-2">
        <section className="panel stack">
          <h2>Discount codes</h2>
          {codes.map((c) => (
            <div key={c.id} className="row"><b className="num grow">{c.code}</b><span className="small muted">{Number(c.pctOff)}% off · used {c.uses}{c.maxUses ? ` of ${c.maxUses}` : ''}</span>
              <form action={toggleCodeAction.bind(null, c.id, id)}><button className="btn btn-quiet btn-sm">{c.disabled ? 'Turn on' : 'Turn off'}</button></form></div>
          ))}
          <ActionForm action={codeAction} className="form-grid three" resetOnOk>
            <input type="hidden" name="munId" value={id} />
            <label className="field"><span>Code</span><input className="input" name="code" required placeholder="EARLY15" /></label>
            <label className="field"><span>% off</span><input className="input num" type="number" name="pctOff" min={1} max={100} required defaultValue={10} /></label>
            <label className="field"><span>Uses <small>0 = no limit</small></span><input className="input num" type="number" name="maxUses" min={0} defaultValue={0} /></label>
            <Submit className="btn btn-quiet">Create code</Submit>
          </ActionForm>
        </section>
        <section className="panel stack">
          <h2>Payouts to you</h2>
          {payouts.length ? payouts.map((p) => <div key={p.id} className="row"><span className="grow">{day(p.paidAt)} · {p.method}{p.reference && <span className="faint"> · {p.reference}</span>}</span><b className="num">{rs(p.net)}</b></div>)
            : <p className="muted">Payouts reach your bank after the conference ends. Each transfer has a Rs 200 bank fee.</p>}
        </section>
      </div>
    </div>
  );
}
