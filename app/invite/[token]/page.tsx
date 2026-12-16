import { inviteInfo, acceptInviteAction } from '@/app/actions/auth';
import { ActionForm, Submit } from '@/components/forms';
import { Empty } from '@/components/ui';

export const metadata = { title: 'Accept your invitation' };
export const dynamic = 'force-dynamic';

export default async function Invite({ params }: { params: Promise<{ token: string }> }) {
  const { token } = await params;
  const info = await inviteInfo(token);
  if (!info) return <div className="wrap narrow"><Empty title="This invitation has expired or was already used">Ask whoever invited you to send a new one.</Empty></div>;
  return (
    <div className="auth"><div className="auth-card stack">
      <h1>Set up your account</h1>
      <p className="muted">You were invited as {info.email}. Choose a password to finish.</p>
      <ActionForm action={acceptInviteAction} className="stack">
        <input type="hidden" name="token" value={token} />
        <label className="field"><span>Password</span><input className="input" name="password" type="password" minLength={8} autoComplete="new-password" required /></label>
        <label className="field"><span>Repeat password</span><input className="input" name="confirm" type="password" minLength={8} autoComplete="new-password" required /></label>
        <label className="field"><span>Mobile <small>optional</small></span><input className="input" name="phone" type="tel" placeholder="03xx xxxxxxx" /></label>
        <Submit className="btn btn-primary btn-lg btn-block">Finish setup</Submit>
      </ActionForm>
    </div></div>
  );
}
