import { eq, asc, sql } from 'drizzle-orm';
import { getDb } from '@/server/db';
import * as t from '@/server/db/schema';
import { munDelegates } from '@/server/services/registration';
import { hostMun } from '@/lib/host';
import { Empty } from '@/components/ui';
import { ActionForm, Submit } from '@/components/forms';
import { AttendanceToggle } from '@/components/attendance-toggle';
import { addDelegateAction, awardAction, messageDelegateAction } from '@/app/actions/host';

export const dynamic = 'force-dynamic';

export default async function Delegates({ params, searchParams }: { params: Promise<{ id: string }>; searchParams: Promise<{ q?: string }> }) {
  const { id } = await params;
  const { q } = await searchParams;
  const { a, perms } = await hostMun(id);
  const rows = await munDelegates(a, id, q);
  const comms = await getDb().select({ id: t.committees.id, code: t.committees.code, name: t.committees.name }).from(t.committees).where(eq(t.committees.munId, id)).orderBy(asc(t.committees.sort));
  void sql;
  return (
    <div className="stack">
      <div className="row">
        <form className="row grow" role="search"><label className="sr-only" htmlFor="dq">Search delegates</label><input id="dq" name="q" className="input" defaultValue={q} placeholder="Search by name or school" /><button className="btn btn-quiet">Search</button></form>
        <details className="menu"><summary className="btn btn-ink">Add a delegate</summary>
          <div className="menu-pop wide">
            <ActionForm action={addDelegateAction} className="stack" resetOnOk>
              <input type="hidden" name="munId" value={id} />
              <label className="field"><span>Name</span><input className="input" name="name" required /></label>
              <label className="field"><span>Email</span><input className="input" type="email" name="email" required /></label>
              <label className="field"><span>School</span><input className="input" name="institution" /></label>
              <label className="field"><span>Committee</span><span className="select"><select name="committeeId"><option value="">Any free portfolio</option>{comms.map((c) => <option key={c.id} value={c.id}>{c.code}</option>)}</select></span></label>
              <label className="field"><span>Paid to you in cash (Rs)</span><input className="input num" type="number" name="amount" min={0} defaultValue={0} /></label>
              <Submit>Add delegate</Submit>
            </ActionForm>
          </div>
        </details>
      </div>
      {rows.length ? (
        <div className="table-wrap"><table className="table">
          <thead><tr><th>Delegate</th><th>Committee</th><th>Portfolio</th><th>Present</th><th>Award</th><th /></tr></thead>
          <tbody>{rows.map((r) => (
            <tr key={r.seat.id}>
              <td><b>{r.seat.name}</b><div className="small muted">{r.seat.institution}{r.delegation && ` · ${r.delegation}`}</div></td>
              <td>{r.committee ?? '—'}</td><td>{r.portfolio ?? 'Allotting'}</td>
              <td>{perms.includes('attendance') ? <AttendanceToggle seatId={r.seat.id} munId={id} present={!!r.seat.checkedInAt} /> : r.seat.checkedInAt ? 'Yes' : 'No'}</td>
              <td><ActionForm action={awardAction} className="row nowrap"><input type="hidden" name="munId" value={id} /><input type="hidden" name="seatId" value={r.seat.id} /><input className="input input-sm" name="award" defaultValue={r.seat.award ?? ''} placeholder="None" aria-label={`Award for ${r.seat.name}`} /><Submit className="btn btn-quiet btn-sm">Save</Submit></ActionForm></td>
              <td>{perms.includes('inbox') && (
                <details className="menu"><summary className="btn btn-quiet btn-sm">Message</summary><div className="menu-pop wide right">
                  <ActionForm action={messageDelegateAction} className="stack" resetOnOk><input type="hidden" name="munId" value={id} /><input type="hidden" name="seatId" value={r.seat.id} /><textarea className="input" name="body" rows={3} required aria-label="Message" /><Submit className="btn btn-primary btn-sm">Send</Submit></ActionForm>
                </div></details>
              )}</td>
            </tr>
          ))}</tbody>
        </table></div>
      ) : <Empty title={q ? 'No delegates match' : 'No confirmed delegates yet'}>Delegates appear here once their payment clears.</Empty>}
    </div>
  );
}
