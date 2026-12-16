import Link from 'next/link';
import { notFound } from 'next/navigation';
import { CircleCheck, Clock, CircleX } from 'lucide-react';
import { getPaymentForViewer } from '@/server/services/registration';
import { requireActor } from '@/lib/auth';
import { rs, dateTime } from '@/lib/format';
import { ActionForm, Submit } from '@/components/forms';
import { retryPaymentAction } from '@/app/actions/mun';

export const metadata = { title: 'Payment' };
export const dynamic = 'force-dynamic';

export default async function Pay({ params, searchParams }: { params: Promise<{ id: string }>; searchParams: Promise<{ from?: string }> }) {
  const { id } = await params;
  const { from } = await searchParams;
  const a = await requireActor(undefined, `/pay/${id}`);
  const r = await getPaymentForViewer(a, id);
  if (!r) notFound();
  const { p, mun, reg, seats } = r;
  const paid = p.status === 'paid', waiting = p.status === 'pending' || p.status === 'initiated';
  const holdOk = reg.status === 'pending' && reg.holdExpiresAt && reg.holdExpiresAt > new Date();
  return (
    <div className="wrap narrow" style={{ paddingBlock: '48px 80px' }}>
      <div className="panel stack result" data-state={paid ? 'ok' : waiting ? 'wait' : 'bad'}>
        {paid ? <CircleCheck aria-hidden="true" className="result-icon" /> : waiting ? <Clock aria-hidden="true" className="result-icon" /> : <CircleX aria-hidden="true" className="result-icon" />}
        <h1>{paid ? `You're going to ${mun.name}` : waiting ? 'Waiting for your payment to clear' : 'The payment did not go through'}</h1>
        <p className="muted">{paid ? `Receipt ${p.receiptNo} for ${rs(p.amount)}, paid ${dateTime(p.paidAt!)}.` : waiting ? 'Bank transfers are confirmed by our finance team, usually within a working day. Your seats stay held meanwhile.' : p.failureReason ?? 'Your bank declined it. Nothing was charged.'}</p>
        {paid && (
          <div className="table-wrap"><table className="table"><thead><tr><th>Delegate</th><th>Committee</th><th>Portfolio</th></tr></thead>
            <tbody>{seats.map((s, i) => <tr key={i}><td>{s.name}</td><td>{s.committee ?? 'Allotting'}</td><td>{s.portfolio ?? 'Allotting'}</td></tr>)}</tbody></table></div>
        )}
        {!paid && !waiting && holdOk && (
          <ActionForm action={retryPaymentAction} className="stack">
            <input type="hidden" name="registrationId" value={reg.id} />
            <span className="select"><select name="method" defaultValue={p.method} aria-label="Payment method"><option value="card">Debit or credit card</option><option value="wallet">JazzCash or Easypaisa</option><option value="bank_transfer">Bank transfer</option></select></span>
            <Submit className="btn btn-primary btn-lg">Try again</Submit>
          </ActionForm>
        )}
        <div className="row">
          {from === 'app' ? <a className="btn btn-primary" href="tds://passes">Back to the app</a> : paid ? <Link href="/me/passes" className="btn btn-primary">See my passes</Link> : <Link href={`/muns/${mun.slug}`} className="btn btn-quiet">Back to {mun.name}</Link>}
        </div>
      </div>
    </div>
  );
}
