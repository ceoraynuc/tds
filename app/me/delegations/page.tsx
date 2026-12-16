import { myDelegations } from '@/server/services/registration';
import { requireActor } from '@/lib/auth';
import { PageHead, Empty, Pill } from '@/components/ui';
import { ActionForm, Submit } from '@/components/forms';
import { resendInviteAction } from '@/app/actions/me';

export const metadata = { title: 'Delegations' };
export const dynamic = 'force-dynamic';

export default async function Delegations() {
  const a = await requireActor(['delegate']);
  const ds = await myDelegations(a);
  return (
    <>
      <PageHead title="Delegations" sub="Delegations you lead. Members get an email invite to link their seat after payment." />
      {ds.length ? ds.map((d) => (
        <section key={d.d.id} className="panel stack" style={{ marginBottom: 16 }}>
          <div className="panel-head"><div><h2>{d.d.name}</h2><p className="small muted">{d.mun}</p></div></div>
          <div className="table-wrap"><table className="table"><thead><tr><th>Delegate</th><th>Email</th><th>Status</th><th /></tr></thead>
            <tbody>{d.members.map((m) => (
              <tr key={m.id}><td>{m.name}{m.isHead && <span className="small muted"> (you)</span>}</td><td>{m.email}</td>
                <td>{m.userId ? <Pill s="active" label="Joined" /> : <Pill s="invited" label={m.sent ? `Invited ${m.sent}×` : 'Not invited'} />}</td>
                <td>{!m.userId && !m.isHead && <ActionForm action={resendInviteAction}><input type="hidden" name="seatId" value={m.id} /><Submit className="btn btn-quiet btn-sm">Send invite again</Submit></ActionForm>}</td></tr>
            ))}</tbody></table></div>
        </section>
      )) : <Empty title="You are not leading a delegation">Register a group from any conference that takes delegations.</Empty>}
    </>
  );
}
