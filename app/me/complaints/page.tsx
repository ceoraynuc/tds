import { myComplaints, COMPLAINT_TOPICS } from '@/server/services/comms';
import { myRegistrations } from '@/server/services/registration';
import { requireActor } from '@/lib/auth';
import { PageHead, Pill } from '@/components/ui';
import { ActionForm, Submit } from '@/components/forms';
import { complaintAction } from '@/app/actions/me';
import { day } from '@/lib/format';

export const metadata = { title: 'Report a problem' };
export const dynamic = 'force-dynamic';

export default async function Complaints() {
  const a = await requireActor(['delegate']);
  const [list, regs] = await Promise.all([myComplaints(a), myRegistrations(a)]);
  const muns = [...new Map(regs.map((r) => [r.mun.id, r.mun.name])).entries()];
  return (
    <>
      <PageHead title="Report a problem" sub="Tell the TDS team about a payment, an allotment or someone's conduct. Only our staff can read it." />
      <div className="grid-2">
        <ActionForm action={complaintAction} className="panel stack" resetOnOk>
          <label className="field"><span>Topic</span><span className="select"><select name="subject" required defaultValue=""><option value="" disabled>Pick a topic</option>{COMPLAINT_TOPICS.map((t) => <option key={t}>{t}</option>)}</select></span></label>
          <label className="field"><span>Conference <small>optional</small></span><span className="select"><select name="munId" defaultValue=""><option value="">Not about one conference</option>{muns.map(([id, n]) => <option key={id} value={id}>{n}</option>)}</select></span></label>
          <label className="field"><span>What happened?</span><textarea className="input" name="details" rows={5} required minLength={10} /></label>
          <Submit>Send report</Submit>
        </ActionForm>
        <div className="stack">
          <h2>Your reports</h2>
          {list.length ? list.map((c) => <div key={c.id} className="panel panel-tight"><div className="row"><b className="grow">{c.subject}</b><Pill s={c.status} /></div><p className="small muted">{day(c.createdAt)}</p></div>) : <p className="muted">You have not reported anything.</p>}
        </div>
      </div>
    </>
  );
}
