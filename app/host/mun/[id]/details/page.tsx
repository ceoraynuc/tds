import { eq } from 'drizzle-orm';
import { getDb } from '@/server/db';
import * as t from '@/server/db/schema';
import { hostMun } from '@/lib/host';
import { MunForm } from '@/components/mun-form';
import { ActionForm, Submit } from '@/components/forms';
import { Note, Pill } from '@/components/ui';
import { updateMunAction, changeRequestAction } from '@/app/actions/host';
import { day } from '@/lib/format';

export const dynamic = 'force-dynamic';

export default async function Details({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const { mun, owner } = await hostMun(id);
  if (mun.status === 'awaiting_host' && owner) return <div style={{ maxWidth: 820 }}><MunForm awaitingId={id} init={{ ...mun, contactPhone: mun.contactPhone ?? undefined }} /></div>;
  const locked = mun.status === 'accepted';
  const reqs = await getDb().select().from(t.munChangeRequests).where(eq(t.munChangeRequests.munId, id));
  const L = (k: string) => locked && ['fee', 'startsOn', 'endsOn', 'venue', 'name'].includes(k);
  return (
    <div className="grid-2 wide-left">
      <ActionForm action={updateMunAction} className="panel stack">
        <h2>Conference details</h2>
        {locked && <Note>Name, dates, venue and fee are locked while registration is open. Ask TDS to change them with the form beside this one.</Note>}
        <input type="hidden" name="munId" value={id} />
        <div className="form-grid">
          <label className="field" style={{ gridColumn: '1 / -1' }}><span>Name</span><input className="input" name={L('name') ? undefined : 'name'} defaultValue={mun.name} disabled={L('name')} /></label>
          <label className="field" style={{ gridColumn: '1 / -1' }}><span>One-line description</span><input className="input" name="tagline" defaultValue={mun.tagline} /></label>
          <label className="field"><span>City</span><input className="input" name="city" defaultValue={mun.city} /></label>
          <label className="field"><span>Venue</span><input className="input" name={L('venue') ? undefined : 'venue'} defaultValue={mun.venue} disabled={L('venue')} /></label>
          <label className="field"><span>First day</span><input className="input" type="date" name={L('startsOn') ? undefined : 'startsOn'} defaultValue={mun.startsOn} disabled={L('startsOn')} /></label>
          <label className="field"><span>Last day</span><input className="input" type="date" name={L('endsOn') ? undefined : 'endsOn'} defaultValue={mun.endsOn} disabled={L('endsOn')} /></label>
          <label className="field"><span>Fee (Rs)</span><input className="input num" type="number" name={L('fee') ? undefined : 'fee'} defaultValue={mun.fee} disabled={L('fee')} /></label>
          <label className="field"><span>Contact phone</span><input className="input" name="contactPhone" defaultValue={mun.contactPhone ?? ''} /></label>
          <label className="field" style={{ gridColumn: '1 / -1' }}><span>About</span><textarea className="input" rows={5} name="about" defaultValue={mun.about} /></label>
        </div>
        <Submit>Save changes</Submit>
      </ActionForm>
      {locked && (
        <div className="stack">
          <ActionForm action={changeRequestAction} className="panel stack" resetOnOk>
            <h2>Ask to change a locked field</h2>
            <input type="hidden" name="munId" value={id} />
            <label className="field"><span>Field</span><span className="select"><select name="field"><option value="venue">Venue</option><option value="fee">Fee</option><option value="startsOn">First day</option><option value="endsOn">Last day</option><option value="name">Name</option></select></span></label>
            <label className="field"><span>New value</span><input className="input" name="value" required /></label>
            <label className="field"><span>Why</span><textarea className="input" name="reason" rows={3} required /></label>
            <Submit className="btn btn-quiet">Send request</Submit>
          </ActionForm>
          {reqs.length > 0 && <div className="panel stack"><h3>Requests</h3>{reqs.map((r) => <div key={r.id} className="row small"><span className="grow">{r.field}: {r.newValue}<span className="faint"> · {day(r.createdAt)}</span></span><Pill s={r.status} /></div>)}</div>}
        </div>
      )}
    </div>
  );
}
