import Link from 'next/link';
import { requireActor } from '@/lib/auth';
import { adminAudit } from '@/server/services/admin';
import { PageHead, Empty } from '@/components/ui';
import { dateTime } from '@/lib/format';

export const dynamic = 'force-dynamic';
const CATS = ['MUNs', 'Money', 'Accounts', 'Staff', 'Complaints', 'Registrations'];

export default async function Audit({ searchParams }: { searchParams: Promise<{ c?: string }> }) {
  const a = await requireActor(['admin']);
  const { c } = await searchParams;
  const rows = await adminAudit(a, c);
  return (
    <div className="stack">
      <PageHead title="Audit log" sub="Every decision, payout and permission change, newest first." />
      <nav className="chips" aria-label="Filter by area">
        <Link className="chip" href="/admin/audit" aria-current={!c ? 'page' : undefined}>Everything</Link>
        {CATS.map((x) => <Link key={x} className="chip" href={`/admin/audit?c=${x}`} aria-current={c === x ? 'page' : undefined}>{x === 'MUNs' ? 'Conferences' : x}</Link>)}
      </nav>
      {rows.length ? <section className="panel">{rows.map(({ e, actor }) => (
        <div key={e.id} className="audit-row"><span className="small muted">{dateTime(e.createdAt)}</span><span><b>{e.action}</b> <span className="muted">by {actor ?? 'the system'}</span></span><span className="small faint">{e.category}</span></div>
      ))}</section> : <Empty title="Nothing logged yet" />}
    </div>
  );
}
