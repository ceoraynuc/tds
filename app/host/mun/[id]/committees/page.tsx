import { eq, asc } from 'drizzle-orm';
import { getDb } from '@/server/db';
import * as t from '@/server/db/schema';
import { hostMun } from '@/lib/host';
import { ActionForm, Submit } from '@/components/forms';
import { addCommitteeAction, addPortfoliosAction } from '@/app/actions/host';

export const dynamic = 'force-dynamic';

export default async function Committees({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  await hostMun(id);
  const db = getDb();
  const comms = await db.select().from(t.committees).where(eq(t.committees.munId, id)).orderBy(asc(t.committees.sort));
  const ports = await db.select().from(t.portfolios).orderBy(asc(t.portfolios.name));
  return (
    <div className="stack">
      {comms.map((c) => {
        const ps = ports.filter((p) => p.committeeId === c.id);
        return (
          <details key={c.id} className="panel committee">
            <summary><span className="committee-code">{c.code}</span><span className="grow"><b>{c.name}</b><span className="small muted block">{c.topic || 'No agenda yet'}</span></span><span className="small muted">{ps.length} portfolios</span></summary>
            <ul className="portfolio-list">{ps.map((p) => <li key={p.id}>{p.name}</li>)}</ul>
            <ActionForm action={addPortfoliosAction} className="stack" resetOnOk>
              <input type="hidden" name="munId" value={id} /><input type="hidden" name="committeeId" value={c.id} />
              <div className="form-grid"><label className="field"><span>Agenda</span><input className="input" name="topic" defaultValue={c.topic ?? ''} /></label>
                <label className="field"><span>Add portfolios <small>comma separated</small></span><input className="input" name="portfolios" /></label></div>
              <Submit className="btn btn-quiet btn-sm">Save</Submit>
            </ActionForm>
          </details>
        );
      })}
      <ActionForm action={addCommitteeAction} className="panel stack" resetOnOk>
        <h2>Add a committee</h2>
        <input type="hidden" name="munId" value={id} />
        <div className="form-grid three">
          <label className="field"><span>Code</span><input className="input" name="code" required placeholder="WHO" /></label>
          <label className="field" style={{ gridColumn: 'span 2' }}><span>Name</span><input className="input" name="name" required /></label>
        </div>
        <label className="field"><span>Agenda <small>optional</small></span><input className="input" name="topic" /></label>
        <label className="field"><span>Portfolios, comma separated or one per line</span><textarea className="input" name="portfolios" rows={3} required /></label>
        <Submit>Add committee</Submit>
      </ActionForm>
    </div>
  );
}
