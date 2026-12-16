'use client';
import { useActionState } from 'react';
import { phoneCodeAction, phoneVerifyAction } from '@/app/actions/me';

export function PhoneVerify({ phone, verified }: { phone: string; verified: boolean }) {
  const [sent, send, sending] = useActionState(phoneCodeAction, null);
  const [done, verify, verifying] = useActionState(phoneVerifyAction, null);
  if (verified || done?.ok) return <p className="form-ok">{phone} is verified.</p>;
  const to = (sent?.data as { phone?: string } | undefined)?.phone;
  return to ? (
    <form action={verify} className="row">
      <input type="hidden" name="phone" value={to} />
      <label className="field grow"><span>Code sent to {to}</span><input className="input num" name="code" inputMode="numeric" maxLength={6} autoComplete="one-time-code" required /></label>
      <button className="btn btn-primary" style={{ alignSelf: 'end' }} disabled={verifying}>Verify</button>
      {done?.error && <p className="form-error" style={{ width: '100%' }}>{done.error}</p>}
    </form>
  ) : (
    <form action={send} className="row">
      <label className="field grow"><span>Mobile number</span><input className="input" name="phone" type="tel" defaultValue={phone} required /></label>
      <button className="btn btn-quiet" style={{ alignSelf: 'end' }} disabled={sending}>Text me a code</button>
      {sent?.error && <p className="form-error" style={{ width: '100%' }}>{sent.error}</p>}
    </form>
  );
}
