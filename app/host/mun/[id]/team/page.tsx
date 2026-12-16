import { eq } from 'drizzle-orm';
import { getDb } from '@/server/db';
import * as t from '@/server/db/schema';
import { HOST_PERMS } from '@/server/services/base';
import { hostMun } from '@/lib/host';
import { ActionForm, Submit } from '@/components/forms';
import { teamAddAction, teamRemoveAction } from '@/app/actions/host';

export const dynamic = 'force-dynamic';
const LABEL: Record<string, string> = { details: 'Details', delegates: 'Delegates', committees: 'Committees', payments: 'Payments', attendance: 'Check-in', team: 'Team', inbox: 'Inbox' };

export default async function Team({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  await hostMun(id);
  const team = await getDb().select({ m: t.munTeam, name: t.users.name, email: t.users.email, status: t.users.status }).from(t.munTeam).innerJoin(t.users, eq(t.users.id, t.munTeam.userId)).where(eq(t.munTeam.munId, id));
  return (
    <div className="grid-2 wide-left">
      <section className="stack">
        <h2>Secretariat</h2>
        {team.length ? <div className="table-wrap"><table className="table"><thead><tr><th>Member</th><th>Can see</th><th /></tr></thead>
          <tbody>{team.map((r) => <tr key={r.m.id}><td><b>{r.name}</b><div className="small muted">{r.m.title}{r.status === 'invited' && ' · invite pending'}</div></td><td className="small">{r.m.perms.map((p) => LABEL[p] ?? p).join(', ')}</td>
            <td><form action={teamRemoveAction.bind(null, r.m.id, id)}><button className="btn btn-quiet btn-sm">Remove</button></form></td></tr>)}</tbody></table></div>
          : <p className="muted">Add your USG, director of delegate affairs or registration desk so they can help run the day.</p>}
      </section>
      <ActionForm action={teamAddAction} className="panel stack" resetOnOk>
        <h2>Add a team member</h2>
        <input type="hidden" name="munId" value={id} />
        <label className="field"><span>Name</span><input className="input" name="name" required /></label>
        <label className="field"><span>Email</span><input className="input" type="email" name="email" required /></label>
        <label className="field"><span>Role</span><input className="input" name="title" placeholder="Director of delegate affairs" /></label>
        <fieldset className="prefs"><legend>They can see</legend><div className="chips">{HOST_PERMS.map((p) => <label key={p} className="chip"><input type="checkbox" name="perms" value={p} defaultChecked={p === 'attendance'} />{LABEL[p]}</label>)}</div></fieldset>
        <Submit>Send invite</Submit>
      </ActionForm>
    </div>
  );
}
