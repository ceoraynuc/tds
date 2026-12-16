import { eq } from 'drizzle-orm';
import { getDb } from '@/server/db';
import * as t from '@/server/db/schema';
import { requireActor } from '@/lib/auth';
import { PageHead } from '@/components/ui';
import { ActionForm, Submit } from '@/components/forms';
import { PhoneVerify } from '@/components/phone-verify';
import { profileAction, passwordAction } from '@/app/actions/me';

export const metadata = { title: 'Settings' };
export const dynamic = 'force-dynamic';

export default async function Settings() {
  const a = await requireActor(undefined, '/settings');
  const [u] = await getDb().select().from(t.users).where(eq(t.users.id, a.id));
  return (
    <div className="wrap narrow" style={{ paddingBlock: '28px 64px' }}>
      <PageHead title="Settings" sub={`Signed in as ${u.email}. Email cannot be changed; contact support if you need to.`} />
      <div className="stack">
        <ActionForm action={profileAction} className="panel stack">
          <h2>Profile</h2>
          <div className="form-grid">
            <label className="field"><span>Full name</span><input className="input" name="name" defaultValue={u.name} required /></label>
            <label className="field"><span>City</span><input className="input" name="city" defaultValue={u.city ?? ''} /></label>
            <label className="field" style={{ gridColumn: '1 / -1' }}><span>School or university</span><input className="input" name="institution" defaultValue={u.institution ?? ''} /></label>
          </div>
          <fieldset className="prefs"><legend>Email me about</legend>
            <label className="check"><input type="checkbox" name="reminders" defaultChecked={u.notifPrefs.reminders} />Reminders before a conference</label>
            <label className="check"><input type="checkbox" name="receipts" defaultChecked={u.notifPrefs.receipts} />Payment receipts</label>
            <label className="check"><input type="checkbox" name="messages" defaultChecked={u.notifPrefs.messages} />New messages</label>
          </fieldset>
          <Submit>Save profile</Submit>
        </ActionForm>
        <section className="panel stack"><h2>Phone</h2><PhoneVerify phone={u.phone ?? ''} verified={u.phoneVerified} /></section>
        <ActionForm action={passwordAction} className="panel stack" resetOnOk>
          <h2>Password</h2>
          <div className="form-grid">
            <label className="field"><span>Current password</span><input className="input" type="password" name="current" autoComplete="current-password" required /></label>
            <label className="field"><span>New password</span><input className="input" type="password" name="next" minLength={8} autoComplete="new-password" required /></label>
          </div>
          <Submit className="btn btn-quiet">Change password</Submit>
        </ActionForm>
      </div>
    </div>
  );
}
