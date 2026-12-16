import Link from 'next/link';
import { inArray } from 'drizzle-orm';
import { getDb } from '@/server/db';
import * as t from '@/server/db/schema';
import { requireActor } from '@/lib/auth';
import { adminPayments } from '@/server/services/admin';
import { munMoney, platformRevenue } from '@/server/services/money';
import { PageHead, Pill, Empty, Stat } from '@/components/ui';
import { ActionForm } from '@/components/forms';
import { PayoutForm } from '@/components/payout-form';
import { paymentDecisionAction } from '@/app/actions/admin';
import { rs, day } from '@/lib/format';

export const dynamic = 'force-dynamic';
const FILTERS = [['all', 'All'], ['pending', 'Bank transfers to confirm'], ['paid', 'Paid'], ['declined', 'Declined']] as const;

export default async function AdminPayments({ searchParams }: { searchParams: Promise<{ status?: string; q?: string }> }) {
  const a = await requireActor(['admin']);
  const { status = 'all', q = '' } = await searchParams;
  const muns = await getDb().select({ id: t.muns.id }).from(t.muns).where(inArray(t.muns.status, ['accepted', 'completed']));
  const [rows, revenue, money] = await Promise.all([adminPayments(a, status, q), platformRevenue(a), Promise.all(muns.map((m) => munMoney(m.id)))]);
  const total = revenue.reduce((s, r) => ({ c: s.c + r.collected, p: s.p + r.platform + r.payoutFees }), { c: 0, p: 0 });
  const owed = money.reduce((s, m) => s + m.availableHost + m.availableAmb, 0);
  return (
    <div className="stack">
      <PageHead title="Money" sub="Payments in, payouts out, and what TDS keeps." />
      <div className="stats">
        <Stat label="Collected" value={rs(total.c)} />
        <Stat label="TDS revenue" value={rs(total.p)} sub="Platform share and payout fees" />
        <Stat label="Still to pay out" value={rs(owed)} sub="Hosts and ambassadors" />
      </div>
      <div className="grid-2">
          <section className="panel stack">
            <h2>Pay out</h2>
            {money.length ? <PayoutForm muns={money.map((m) => ({ id: m.mun.id, name: m.mun.name, host: m.availableHost, amb: m.availableAmb }))} /> : <p className="muted">No live conferences yet.</p>}
          </section>
          <section className="panel stack-sm">
            <h2>Revenue by month</h2>
            {revenue.length ? revenue.map((r) => <div key={r.month} className="row"><span className="grow">{r.month}</span><span className="num">{rs(r.platform + r.payoutFees)}</span></div>) : <p className="muted">No paid registrations yet.</p>}
          </section>
      </div>
        <section className="stack">
          <form className="row" role="search">
            <input className="input grow" name="q" defaultValue={q} placeholder="Search payer, conference or receipt" aria-label="Search payments" />
            <input type="hidden" name="status" value={status} />
            <button className="btn btn-quiet">Search</button>
          </form>
          <nav className="chips" aria-label="Filter payments">{FILTERS.map(([k, l]) => <Link key={k} className="chip" aria-current={status === k ? 'page' : undefined} href={`/admin/payments?status=${k}`}>{l}</Link>)}</nav>
          {rows.length ? <div className="table-wrap"><table className="table">
            <thead><tr><th>Paid by</th><th>Conference</th><th>Method</th><th>Status</th><th>Date</th><th className="r">Amount</th></tr></thead>
            <tbody>{rows.slice(0, 60).map(({ p, payer, mun }) => (
              <tr key={p.id}><td>{payer}<div className="small faint">{p.receiptNo ?? p.gatewayRef}</div></td><td>{mun}</td><td>{p.method.replace('_', ' ')}</td>
                <td>{p.status === 'pending' ? (
                  <ActionForm action={paymentDecisionAction} className="row">
                    <input type="hidden" name="id" value={p.id} /><input type="hidden" name="note" value="Checked against the bank statement" />
                    <button className="btn btn-primary btn-sm" name="decision" value="approve">Confirm</button>
                    <button className="btn btn-quiet btn-sm" name="decision" value="decline">Decline</button>
                  </ActionForm>) : <Pill s={p.status} />}</td>
                <td>{day(p.createdAt)}</td><td className="r num">{rs(p.amount)}</td></tr>
            ))}</tbody></table>{rows.length > 60 && <p className="small muted">Showing the newest 60 of {rows.length}. Search to narrow it down.</p>}</div> : <Empty title="No payments match">Try another filter.</Empty>}
        </section>
    </div>
  );
}
