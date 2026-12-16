import Link from 'next/link';
import { currentActor } from '@/lib/auth';
import { joinSeatAction } from '@/app/actions/auth';
import { ActionForm, Submit } from '@/components/forms';

export const metadata = { title: 'Join your delegation' };

export default async function Join({ params }: { params: Promise<{ token: string }> }) {
  const { token } = await params;
  const a = await currentActor();
  return (
    <div className="auth"><div className="auth-card stack">
      <h1>Join your delegation</h1>
      <p className="muted">Your head delegate registered a seat for you. Link it to your account to see your portfolio and entry pass.</p>
      {a ? (
        <ActionForm action={joinSeatAction} className="stack"><input type="hidden" name="token" value={token} /><Submit className="btn btn-primary btn-lg btn-block">Link the seat to {a.email}</Submit></ActionForm>
      ) : (
        <div className="stack"><Link className="btn btn-primary btn-lg btn-block" href={`/signup?next=/join/${token}`}>Create an account</Link><Link className="btn btn-quiet btn-block" href={`/login?next=/join/${token}`}>I already have one</Link></div>
      )}
    </div></div>
  );
}
