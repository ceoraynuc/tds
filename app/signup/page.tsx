import Link from 'next/link';
import { signupAction } from '@/app/actions/auth';
import { ActionForm, Submit } from '@/components/forms';

export const metadata = { title: 'Create an account' };

export default async function Signup({ searchParams }: { searchParams: Promise<{ role?: string; next?: string }> }) {
  const { role, next = '' } = await searchParams;
  return (
    <div className="auth">
      <div className="auth-card stack">
        <h1>Create an account</h1>
        <ActionForm action={signupAction} className="stack">
          <input type="hidden" name="next" value={next} />
          <div className="seg" role="radiogroup" aria-label="I want to">
            <label><input type="radio" name="role" value="delegate" defaultChecked={role !== 'host'} />Attend MUNs</label>
            <label><input type="radio" name="role" value="host" defaultChecked={role === 'host'} />Host a MUN</label>
          </div>
          <div className="form-grid">
            <label className="field"><span>Full name</span><input className="input" name="name" autoComplete="name" required /></label>
            <label className="field"><span>Mobile</span><input className="input" name="phone" type="tel" placeholder="03xx xxxxxxx" autoComplete="tel" required /></label>
            <label className="field"><span>Email</span><input className="input" name="email" type="email" autoComplete="email" required /></label>
            <label className="field"><span>Password</span><input className="input" name="password" type="password" minLength={8} autoComplete="new-password" required /></label>
            <label className="field"><span>School or university</span><input className="input" name="institution" /></label>
            <label className="field"><span>City</span><input className="input" name="city" autoComplete="address-level2" /></label>
          </div>
          <Submit className="btn btn-primary btn-lg btn-block">Create account</Submit>
          <p className="small faint">By creating an account you agree to the TDS terms and privacy policy.</p>
        </ActionForm>
        <p className="small muted">Already have an account? <Link href={`/login${next ? `?next=${encodeURIComponent(next)}` : ''}`}>Sign in</Link></p>
      </div>
    </div>
  );
}
