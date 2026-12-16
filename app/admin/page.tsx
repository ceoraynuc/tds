import Link from 'next/link';
import { requireActor } from '@/lib/auth';
import { adminOverview } from '@/server/services/admin';
import { PageHead, Stat } from '@/components/ui';
import { rs, plural } from '@/lib/format';

export const dynamic = 'force-dynamic';

export default async function AdminHome() {
  const a = await requireActor(['admin']);
  const o = await adminOverview(a);
  const todo: { n: number; label: string; href: string }[] = [
    { n: o.pendingMuns ?? 0, label: 'conference to review', href: '/admin/muns?status=pending' },
    { n: o.cnicWaiting ?? 0, label: 'CNIC to check', href: '/admin/verifications' },
    { n: o.changeRequests ?? 0, label: 'change request', href: '/admin/muns' },
    { n: o.pendingPayments ?? 0, label: 'bank transfer to confirm', href: '/admin/payments?status=pending' },
    { n: o.openComplaints ?? 0, label: 'open complaint', href: '/admin/complaints' },
  ].filter((x) => x.n > 0);
  return (
    <div className="stack">
      <PageHead title={`Good to see you, ${a.name.split(' ')[0]}`} sub={todo.length ? `${plural(todo.reduce((s, x) => s + x.n, 0), 'item')} wait on the team.` : 'Nothing waits on the team right now.'} />
      {todo.length > 0 && <ul className="checklist">{todo.map((x) => <li key={x.href + x.label}><Link href={x.href}><b className="num">{x.n}</b> {x.n === 1 ? x.label : `${x.label}s`}</Link></li>)}</ul>}
      <div className="stats">
        {o.liveMuns !== undefined && <Stat label="Live conferences" value={o.liveMuns} />}
        {o.collected !== undefined && <Stat label="Collected" value={rs(o.collected)} sub={plural(o.paidCount ?? 0, 'payment')} />}
        {o.delegates !== undefined && <Stat label="Delegate accounts" value={o.delegates} />}
      </div>
    </div>
  );
}
