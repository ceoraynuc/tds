import { requireActor } from '@/lib/auth';
import { adminDelegatesOverview } from '@/server/services/admin';
import { PageHead, Empty } from '@/components/ui';

export const dynamic = 'force-dynamic';

export default async function AdminDelegates({ searchParams }: { searchParams: Promise<{ q?: string }> }) {
  const a = await requireActor(['admin']);
  const { q = '' } = await searchParams;
  const rows = await adminDelegatesOverview(a, q);
  return (
    <div className="stack">
      <PageHead title="Delegates" sub="Every confirmed seat across all conferences." />
      <form className="row" role="search"><input className="input grow" name="q" defaultValue={q} placeholder="Search name, school or conference" aria-label="Search delegates" /><button className="btn btn-quiet">Search</button></form>
      {rows.length ? <div className="table-wrap"><table className="table">
        <thead><tr><th>Delegate</th><th>School</th><th>Conference</th><th>Seat</th><th>Contact</th></tr></thead>
        <tbody>{rows.map(({ seat, mun, portfolio, committee }) => (
          <tr key={seat.id}><td>{seat.name}</td><td>{seat.institution ?? '—'}</td><td>{mun}</td><td>{committee ? `${committee} · ${portfolio}` : 'Not allotted'}</td><td className="small">{seat.email ?? '—'}</td></tr>
        ))}</tbody></table></div> : <Empty title="No delegates found">Try another search.</Empty>}
    </div>
  );
}
