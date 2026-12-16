import Link from 'next/link';
import { requireActor } from '@/lib/auth';
import { adminMuns } from '@/server/services/admin';
import { getSettings } from '@/server/services/base';
import { PageHead, Pill, Empty, Note } from '@/components/ui';
import { ActionForm, Submit } from '@/components/forms';
import { decideMunAction, percentagesAction, decideChangeAction } from '@/app/actions/admin';
import { dateRange, rs, ago, placardCode } from '@/lib/format';

export const dynamic = 'force-dynamic';
const FILTERS = [['pending', 'In review'], ['accepted', 'Live'], ['revision', 'Changes needed'], ['awaiting_host', 'Waiting for host'], ['draft', 'Draft'], ['rejected', 'Not accepted'], ['completed', 'Completed'], ['all', 'All']] as const;

export default async function AdminMuns({ searchParams }: { searchParams: Promise<{ status?: string }> }) {
  const a = await requireActor(['admin']);
  const status = (await searchParams).status ?? 'pending';
  const [{ muns, changes, counts }, s] = await Promise.all([adminMuns(a, status), getSettings()]);
  return (
    <div className="stack">
      <PageHead title="Conferences" sub="Review new conferences, set their fees and answer change requests." />
      <nav className="chips" aria-label="Filter by status">
        {FILTERS.map(([k, l]) => <Link key={k} href={`/admin/muns?status=${k}`} className="chip" aria-current={status === k ? 'page' : undefined}>{l}{k !== 'all' && counts[k] ? <b className="num"> {counts[k]}</b> : null}</Link>)}
      </nav>
      {changes.length > 0 && (
        <section className="panel stack">
          <h2>Change requests</h2>
          {changes.map(({ c, mun, by }) => (
            <div key={c.id} className="stack-sm">
              <div className="row"><b className="grow">{mun}: {c.field}</b><span className="small muted">{by}, {ago(c.createdAt)}</span></div>
              <p className="small"><span className="muted">From</span> {c.oldValue || '—'} <span className="muted">to</span> <b>{c.newValue}</b>{c.reason && <span className="muted"> because {c.reason}</span>}</p>
              <ActionForm action={decideChangeAction} className="row">
                <input type="hidden" name="id" value={c.id} />
                <input className="input input-sm grow" name="note" placeholder="Note to the host (optional)" aria-label="Note to the host" />
                <button className="btn btn-primary btn-sm" name="decision" value="approve">Approve</button>
                <button className="btn btn-quiet btn-sm" name="decision" value="deny">Decline</button>
              </ActionForm>
            </div>
          ))}
        </section>
      )}
      {muns.length ? (
        <div className="mun-rows">
          {muns.map((m) => (
            <article key={m.id} className="mun-row panel admin-mun" data-accent={m.accent ?? 'jade'}>
              <div className="placard-plate"><span className="placard-code">{placardCode(m.name)}</span></div>
              <div className="grow stack-sm admin-mun-body">
                <div className="row"><h3 className="grow"><Link href={`/muns/${m.slug}`}>{m.name}</Link></h3><Pill s={m.status} /></div>
                <p className="small muted">{m.city} · {dateRange(m.startsOn, m.endsOn)} · {rs(m.fee)} a seat · {m.seatsTotal} seats · host {m.host?.name}{' '}
                  {m.host?.cnicStatus === 'verified' ? <span className="ok-text">CNIC verified</span> : <span className="warn-text">CNIC not verified</span>}</p>
                {m.statusReason && <p className="small">Last note: {m.statusReason}</p>}
                {m.status === 'pending' && m.host?.cnicStatus !== 'verified' && <Note tone="warn">Verify the host&apos;s CNIC before you accept this conference.</Note>}
                <div className="row">
                  {m.status !== 'accepted' && m.status !== 'completed' && (
                    <details className="menu">
                      <summary className="btn btn-quiet btn-sm">Fees: {m.feePct ?? s.platformPct}% platform, {m.ambassadorId ? `${m.ambPct ?? s.ambPct}%` : 'no'} ambassador</summary>
                      <div className="menu-pop wide"><ActionForm action={percentagesAction} className="stack-sm">
                        <input type="hidden" name="munId" value={m.id} />
                        <label className="field"><span>Platform %</span><input className="input num" type="number" step="0.5" name="feePct" defaultValue={m.feePct ?? s.platformPct} /></label>
                        <label className="field"><span>Ambassador %</span><input className="input num" type="number" step="0.5" name="ambPct" defaultValue={m.ambPct ?? (m.ambassadorId ? s.ambPct : 0)} /></label>
                        <Submit className="btn btn-primary btn-sm">Save fees</Submit>
                      </ActionForm></div>
                    </details>
                  )}
                  {m.status === 'pending' && (
                    <ActionForm action={decideMunAction} className="row grow">
                      <input type="hidden" name="munId" value={m.id} />
                      <input className="input input-sm grow" name="reason" placeholder="Reason, needed to send back or reject" aria-label="Reason" />
                      <button className="btn btn-primary btn-sm" name="decision" value="accept">Accept</button>
                      <button className="btn btn-quiet btn-sm" name="decision" value="revision">Send back</button>
                      <button className="btn btn-quiet btn-sm danger" name="decision" value="reject">Reject</button>
                    </ActionForm>
                  )}
                </div>
              </div>
            </article>
          ))}
        </div>
      ) : <Empty title="Nothing here">No conferences have this status.</Empty>}
    </div>
  );
}
