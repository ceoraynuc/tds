import Link from 'next/link';
import { requireActor } from '@/lib/auth';
import { adminUsers } from '@/server/services/admin';
import { adminCan, ADMIN_SECTIONS, type AdminSection } from '@/server/services/base';
import { PageHead, Pill, Empty } from '@/components/ui';
import { ActionForm, Submit } from '@/components/forms';
import { userStatusAction, staffAction, inviteAmbassadorAction } from '@/app/actions/admin';
import { ago } from '@/lib/format';

export const dynamic = 'force-dynamic';
const ROLES = [['delegate', 'Delegates', 'delegates'], ['host', 'Hosts', 'muns'], ['ambassador', 'Ambassadors', 'ambassadors'], ['admin', 'Staff', 'users']] as const;
const SECTION_LABEL: Record<AdminSection, string> = { muns: 'Conferences', delegates: 'Delegates', payments: 'Money', ambassadors: 'Ambassadors', complaints: 'Complaints', users: 'Staff' };

export default async function People({ searchParams }: { searchParams: Promise<{ role?: string; q?: string }> }) {
  const a = await requireActor(['admin']);
  const sp = await searchParams;
  const allowed = ROLES.filter((r) => adminCan(a, r[2]));
  const role = (allowed.find((r) => r[0] === sp.role) ?? allowed[0])?.[0];
  if (!role) return <Empty title="Nothing to show">Your staff role has no people lists.</Empty>;
  const q = sp.q ?? '';
  const users = await adminUsers(a, role, q);
  return (
    <div className="stack">
      <PageHead title="People" sub="Find accounts, suspend misuse and manage staff." />
      <nav className="chips" aria-label="Kind of account">{allowed.map(([k, l]) => <Link key={k} className="chip" href={`/admin/users?role=${k}`} aria-current={role === k ? 'page' : undefined}>{l}</Link>)}</nav>
      <form className="row" role="search"><input type="hidden" name="role" value={role} /><input className="input grow" name="q" defaultValue={q} placeholder="Search name, email or school" aria-label="Search people" /><button className="btn btn-quiet">Search</button></form>
      {role === 'ambassador' && (
        <details className="panel"><summary className="btn btn-quiet btn-sm">Invite an ambassador</summary>
          <ActionForm action={inviteAmbassadorAction} className="form-grid three" resetOnOk>
            <label className="field"><span>Name</span><input className="input" name="name" required /></label>
            <label className="field"><span>Email</span><input className="input" type="email" name="email" required /></label>
            <label className="field"><span>Phone <small>optional</small></span><input className="input" name="phone" /></label>
            <div className="span-2"><Submit>Send invite</Submit></div>
          </ActionForm></details>
      )}
      {role === 'admin' && (
        <details className="panel"><summary className="btn btn-quiet btn-sm">Add a staff member</summary>
          <ActionForm action={staffAction} className="form-grid three" resetOnOk>
            <label className="field"><span>Name</span><input className="input" name="name" required /></label>
            <label className="field"><span>Email</span><input className="input" type="email" name="email" required /></label>
            <label className="field"><span>Job title</span><input className="input" name="label" placeholder="Finance" /></label>
            <fieldset className="span-2 perm-grid"><legend className="small muted">Can work on</legend>
              {ADMIN_SECTIONS.map((s) => <label key={s} className="chip"><input type="checkbox" name="sections" value={s} />{SECTION_LABEL[s]}</label>)}</fieldset>
            <div className="span-2"><Submit>Add staff member</Submit></div>
          </ActionForm></details>
      )}
      {users.length ? <div className="table-wrap"><table className="table">
        <thead><tr><th>Name</th><th>Contact</th><th>{role === 'admin' ? 'Can work on' : 'School or city'}</th><th>Last seen</th><th>Status</th><th /></tr></thead>
        <tbody>{users.map((u) => (
          <tr key={u.id}>
            <td>{u.name}{role !== 'delegate' && role !== 'admin' && <div><Pill s={u.cnicStatus} label={`CNIC ${u.cnicStatus === 'verified' ? 'verified' : u.cnicStatus === 'pending' ? 'in review' : 'not verified'}`} /></div>}</td>
            <td className="small">{u.email}<div className="faint">{u.phone}</div></td>
            <td className="small">{role === 'admin' ? (u.staff ? (u.staff.isSuper ? 'Everything (super admin)' : u.staff.sections.map((s: string) => SECTION_LABEL[s as AdminSection] ?? s).join(', ') || 'Nothing yet') : '—') : [u.institution, u.city].filter(Boolean).join(', ') || '—'}</td>
            <td className="small muted">{u.lastLoginAt ? ago(u.lastLoginAt) : 'Never'}</td>
            <td><Pill s={u.status} /></td>
            <td className="r">{u.id !== a.id && u.status !== 'invited' && (
              <ActionForm action={userStatusAction} confirm={u.status === 'active' ? `Suspend ${u.name}? They will be signed out.` : undefined}>
                <input type="hidden" name="id" value={u.id} /><input type="hidden" name="status" value={u.status === 'active' ? 'suspended' : 'active'} />
                <Submit className={`btn btn-quiet btn-sm${u.status === 'active' ? ' danger' : ''}`}>{u.status === 'active' ? 'Suspend' : 'Reactivate'}</Submit>
              </ActionForm>)}</td>
          </tr>
        ))}</tbody></table></div> : <Empty title="No one found">Try another search.</Empty>}
    </div>
  );
}
