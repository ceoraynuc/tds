import { notFound } from 'next/navigation';
import { eq } from 'drizzle-orm';
import { Lock } from 'lucide-react';
import { getDb } from '@/server/db';
import * as t from '@/server/db/schema';
import { rs } from '@/lib/format';
import { sandboxDecide } from '@/app/actions/sandbox';

export const metadata = { title: 'Sandbox payment' };
export const dynamic = 'force-dynamic';

export default async function Sandbox({ params, searchParams }: { params: Promise<{ ref: string }>; searchParams: Promise<{ from?: string }> }) {
  const { ref } = await params;
  const { from } = await searchParams;
  const [x] = await getDb().select({ tx: t.sandboxGatewayTxns, mun: t.muns.name }).from(t.sandboxGatewayTxns)
    .innerJoin(t.payments, eq(t.payments.id, t.sandboxGatewayTxns.paymentId)).innerJoin(t.muns, eq(t.muns.id, t.payments.munId))
    .where(eq(t.sandboxGatewayTxns.ref, ref));
  if (!x) notFound();
  const label = { card: 'Card', wallet: 'Mobile wallet', bank_transfer: 'Bank transfer' }[x.tx.method] ?? x.tx.method;
  const act = (s: 'approved' | 'declined' | 'pending') => sandboxDecide.bind(null, ref, s, from);
  return (
    <div className="gateway">
      <div className="gateway-card panel stack">
        <div className="gateway-top"><Lock aria-hidden="true" /><b>Sandbox checkout</b><span className="pill amber">Test mode</span></div>
        <p className="muted small">No money moves here. This page stands in for the bank until a live payment gateway is connected.</p>
        <dl className="kv"><dt>Paying</dt><dd>{x.mun}</dd><dt>Method</dt><dd>{label}</dd><dt>Amount</dt><dd><b>{rs(x.tx.amount)}</b></dd><dt>Reference</dt><dd className="num">{ref}</dd></dl>
        {x.tx.state === 'created' ? (
          <div className="stack">
            <form action={act('approved')}><button className="btn btn-primary btn-lg btn-block">Approve payment</button></form>
            {x.tx.method === 'bank_transfer' && <form action={act('pending')}><button className="btn btn-quiet btn-block">Mark as sent, waiting for the bank</button></form>}
            <form action={act('declined')}><button className="btn btn-quiet btn-block">Decline</button></form>
          </div>
        ) : <p>This checkout is already {x.tx.state}.</p>}
      </div>
    </div>
  );
}
