import Link from 'next/link';
import { myPayments } from '@/server/services/registration';
import { requireActor } from '@/lib/auth';
import { PageHead, Empty, Pill } from '@/components/ui';
import { rs, day } from '@/lib/format';

export const metadata = { title: 'Payments' };
export const dynamic = 'force-dynamic';

export default async function Payments() {
  const a = await requireActor(['delegate']);
  const rows = await myPayments(a);
  return (
    <>
      <PageHead title="Payments" sub="Every payment and its receipt." />
      {rows.length ? (
        <div className="table-wrap"><table className="table">
          <thead><tr><th>Conference</th><th>Date</th><th>Method</th><th>Status</th><th className="r">Amount</th><th /></tr></thead>
          <tbody>{rows.map(({ p, mun }) => (
            <tr key={p.id}><td>{mun}</td><td>{day(p.createdAt)}</td><td>{{ card: 'Card', wallet: 'Wallet', bank_transfer: 'Bank transfer' }[p.method] ?? p.method}</td><td><Pill s={p.status} /></td><td className="r num">{rs(p.amount)}</td><td><Link href={`/pay/${p.id}`}>{p.receiptNo ? 'Receipt' : 'Details'}</Link></td></tr>
          ))}</tbody>
        </table></div>
      ) : <Empty title="No payments yet">Payments for conferences you register for are listed here.</Empty>}
    </>
  );
}
