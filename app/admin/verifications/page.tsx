import { requireActor } from '@/lib/auth';
import { adminCnicQueue } from '@/server/services/admin';
import { PageHead, Pill, Empty } from '@/components/ui';
import { ActionForm, Submit } from '@/components/forms';
import { reviewCnicAction, revealCnicAction } from '@/app/actions/admin';
import { ago } from '@/lib/format';
import { IdCard } from 'lucide-react';

export const dynamic = 'force-dynamic';

export default async function Verifications() {
  const a = await requireActor(['admin']);
  const rows = await adminCnicQueue(a);
  const waiting = rows.filter((r) => r.v.status === 'pending');
  const done = rows.filter((r) => r.v.status !== 'pending').slice(0, 20);
  return (
    <div className="stack">
      <PageHead title="CNIC checks" sub="Hosts and ambassadors need a verified CNIC before money can reach them." />
      {waiting.length ? waiting.map((r) => (
        <section key={r.v.id} className="panel stack-sm">
          <div className="row"><h3 className="grow">{r.name}</h3><span className="pill">{r.role === 'host' ? 'Host' : 'Ambassador'}</span></div>
          <p className="small muted">{r.email}{r.phone && ` · ${r.phone}`} · sent {ago(r.v.createdAt)}</p>
          <div className="row"><span className="num big-code">{r.v.cnicNumber}</span>
            {a.staff?.isSuper && <ActionForm action={revealCnicAction} className="row"><input type="hidden" name="id" value={r.v.id} /><Submit className="btn btn-quiet btn-sm">Show full number</Submit></ActionForm>}
          </div>
          <ActionForm action={reviewCnicAction} className="row">
            <input type="hidden" name="id" value={r.v.id} />
            <input className="input input-sm grow" name="reason" placeholder="Reason, needed to reject" aria-label="Reason" />
            <button className="btn btn-primary btn-sm" name="decision" value="approve">Verify</button>
            <button className="btn btn-quiet btn-sm danger" name="decision" value="reject">Reject</button>
          </ActionForm>
        </section>
      )) : <Empty title="No CNICs waiting" icon={IdCard}>New submissions from hosts and ambassadors appear here.</Empty>}
      {done.length > 0 && <section className="panel stack-sm"><h2>Recently checked</h2>
        {done.map((r) => <div key={r.v.id} className="row"><span className="grow">{r.name} <span className="muted small">{r.v.cnicNumber}</span></span><Pill s={r.v.status} /></div>)}
      </section>}
    </div>
  );
}
