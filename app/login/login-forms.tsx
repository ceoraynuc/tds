'use client';
import { useActionState, useState } from 'react';
import { LoaderCircle } from 'lucide-react';
import { loginAction, otpRequestAction, otpVerifyAction } from '@/app/actions/auth';

export function LoginForms({ next, demo }: { next: string; demo: { label: string; email: string }[] }) {
  const [mode, setMode] = useState<'password' | 'phone'>('password');
  const [pw, pwAction, pwPending] = useActionState(loginAction, null);
  const [otp, otpAction, otpPending] = useActionState(otpRequestAction, null);
  const [ver, verAction, verPending] = useActionState(otpVerifyAction, null);
  const phone = (otp?.data as { phone?: string } | undefined)?.phone;
  return (
    <>
      <div className="seg" role="tablist">
        <label><input type="radio" name="mode" checked={mode === 'password'} onChange={() => setMode('password')} />Email</label>
        <label><input type="radio" name="mode" checked={mode === 'phone'} onChange={() => setMode('phone')} />Phone code</label>
      </div>
      {mode === 'password' ? (
        <form action={pwAction} className="stack">
          <input type="hidden" name="next" value={next} />
          <label className="field"><span>Email</span><input className="input" name="email" type="email" autoComplete="email" required /></label>
          <label className="field"><span>Password</span><input className="input" name="password" type="password" autoComplete="current-password" required /></label>
          {pw?.error && <p className="form-error" role="alert">{pw.error}</p>}
          <button className="btn btn-primary btn-lg btn-block" disabled={pwPending}>{pwPending && <LoaderCircle className="spin" aria-hidden="true" />}Sign in</button>
        </form>
      ) : !phone ? (
        <form action={otpAction} className="stack">
          <label className="field"><span>Mobile number</span><input className="input" name="phone" type="tel" placeholder="03xx xxxxxxx" autoComplete="tel" required /></label>
          {otp?.error && <p className="form-error" role="alert">{otp.error}</p>}
          <button className="btn btn-primary btn-lg btn-block" disabled={otpPending}>{otpPending && <LoaderCircle className="spin" aria-hidden="true" />}Text me a code</button>
        </form>
      ) : (
        <form action={verAction} className="stack">
          <input type="hidden" name="phone" value={phone} /><input type="hidden" name="next" value={next} />
          <p className="small muted">{otp?.message}</p>
          <label className="field"><span>6-digit code</span><input className="input num" name="code" inputMode="numeric" autoComplete="one-time-code" maxLength={6} required /></label>
          {ver?.error && <p className="form-error" role="alert">{ver.error}</p>}
          <button className="btn btn-primary btn-lg btn-block" disabled={verPending}>Sign in</button>
        </form>
      )}
      {demo.length > 0 && (
        <details className="demo-logins">
          <summary>Try a demo account</summary>
          <div className="demo-grid">
            {demo.map((d) => (
              <form key={d.email} action={pwAction}>
                <input type="hidden" name="email" value={d.email} /><input type="hidden" name="password" value="Demo1234!" /><input type="hidden" name="next" value={next} />
                <button className="btn btn-quiet btn-sm btn-block">{d.label}</button>
              </form>
            ))}
          </div>
        </details>
      )}
    </>
  );
}
