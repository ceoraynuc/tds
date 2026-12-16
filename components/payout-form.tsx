'use client';
import { useActionState } from 'react';
import { preparePayoutAction, confirmPayoutAction } from '@/app/actions/admin';
import { Submit } from './forms';

type Prep = { intentId: string; confirmCode: string; gross: number; fee: number; net: number };
const rs = (n: number) => `Rs ${n.toLocaleString('en-US')}`;

export function PayoutForm({ muns }: { muns: { id: string; name: string; host: number; amb: number }[] }) {
  const [prep, prepAction] = useActionState(preparePayoutAction, null);
  const [done, confirmAction] = useActionState(confirmPayoutAction, null);
  const p = prep?.ok ? (prep.data as Prep) : null;
  if (done?.ok) return <p className="form-ok" role="status">{done.message}</p>;
  if (p) return (
    <form action={confirmAction} className="stack">
      {done?.error && <p className="form-error" role="alert">{done.error}</p>}
      <dl className="kv-list">
        <div><dt>Amount</dt><dd className="num">{rs(p.gross)}</dd></div>
        <div><dt>Bank fee kept</dt><dd className="num">{rs(p.fee)}</dd></div>
        <div><dt>Recipient gets</dt><dd className="num"><b>{rs(p.net)}</b></dd></div>
      </dl>
      <p className="small muted">Type this code to confirm: <b className="num big-code">{p.confirmCode}</b></p>
      <input type="hidden" name="intentId" value={p.intentId} />
      <label className="field"><span>Confirmation code</span><input className="input num" name="code" required autoComplete="off" /></label>
      <Submit>Record payout</Submit>
    </form>
  );
  return (
    <form action={prepAction} className="form-grid">
      {prep?.error && <p className="form-error span-2" role="alert">{prep.error}</p>}
      <label className="field span-2"><span>Conference</span>
        <select className="input" name="munId" required>{muns.map((m) => <option key={m.id} value={m.id}>{m.name} · host {rs(m.host)} · ambassador {rs(m.amb)}</option>)}</select></label>
      <label className="field"><span>Pay to</span><select className="input" name="kind"><option value="host">Host</option><option value="ambassador">Ambassador</option></select></label>
      <label className="field"><span>Method</span><select className="input" name="method"><option value="bank">Bank transfer</option><option value="cheque">Cheque</option><option value="cash">Cash</option></select></label>
      <label className="field"><span>Amount (Rs)</span><input className="input num" type="number" name="gross" min={1} required /></label>
      <label className="field"><span>Reference <small>optional</small></span><input className="input" name="reference" /></label>
      <div className="span-2"><Submit className="btn btn-quiet">Prepare payout</Submit></div>
    </form>
  );
}
