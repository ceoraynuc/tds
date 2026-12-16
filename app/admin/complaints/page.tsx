import Link from 'next/link';
import { eq } from 'drizzle-orm';
import { getDb } from '@/server/db';
import * as t from '@/server/db/schema';
import { requireActor } from '@/lib/auth';
import { listComplaints } from '@/server/services/comms';
import { PageHead, Pill, Empty } from '@/components/ui';
import { ActionForm, Submit } from '@/components/forms';
import { complaintAction } from '@/app/actions/admin';
import { ago } from '@/lib/format';
import { MessageSquareWarning } from 'lucide-react';

export const dynamic = 'force-dynamic';

export default async function Complaints() {
  const a = await requireActor(['admin']);
  const [rows, staff] = await Promise.all([listComplaints(a), getDb().select({ id: t.users.id, name: t.users.name }).from(t.users).where(eq(t.users.role, 'admin'))]);
  const open = rows.filter((r) => r.c.status === 'queued' || r.c.status === 'investigating');
  const closed = rows.filter((r) => !open.includes(r));
  return (
    <div className="stack">
      <PageHead title="Complaints" sub="Reports from delegates and hosts. Replies go to the reporter's inbox." />
      {open.length ? open.map(({ c, reporter, mun, assignees }) => (
        <section key={c.id} className="panel stack-sm">
          <div className="row"><h3 className="grow">{c.subject}</h3><Pill s={c.status} /></div>
          <p className="small muted">{reporter ?? 'Someone'}{mun && ` about ${mun}`}, {ago(c.createdAt)}{assignees.length > 0 && ` · with ${assignees.map((x) => x.name).join(', ')}`}</p>
          <p>{c.details}</p>
          <ActionForm action={complaintAction} className="stack-sm" resetOnOk>
            <input type="hidden" name="id" value={c.id} />
            <textarea className="input" name="reply" rows={2} placeholder="Reply to the reporter (optional)" aria-label="Reply" />
            <div className="row">
              <select className="input input-sm" name="status" defaultValue="" aria-label="Status">
                <option value="">Keep status</option><option value="investigating">Investigating</option><option value="resolved">Resolved</option><option value="dismissed">Dismissed</option>
              </select>
              <details className="menu"><summary className="btn btn-quiet btn-sm">Assign</summary>
                <div className="menu-pop stack-sm"><input type="hidden" name="assigning" value="1" />
                  {staff.map((s) => <label key={s.id} className="row small"><input type="checkbox" name="assignTo" value={s.id} defaultChecked={assignees.some((x) => x.id === s.id)} />{s.name}</label>)}</div>
              </details>
              <span className="grow" />
              {c.threadId && <Link className="btn btn-quiet btn-sm" href={`/inbox/${c.threadId}`}>Open conversation</Link>}
              <Submit className="btn btn-primary btn-sm">Update</Submit>
            </div>
          </ActionForm>
        </section>
      )) : <Empty title="No open complaints" icon={MessageSquareWarning}>New reports land here.</Empty>}
      {closed.length > 0 && <section className="panel stack-sm"><h2>Closed</h2>{closed.slice(0, 20).map(({ c, reporter }) => <div key={c.id} className="row"><span className="grow">{c.subject} <span className="small muted">{reporter}</span></span><Pill s={c.status} /></div>)}</section>}
    </div>
  );
}
