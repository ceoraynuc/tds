'use client';
import { useMemo, useState, useTransition } from 'react';
import { useRouter } from 'next/navigation';
import { Plus, Trash2, CreditCard, Wallet, Landmark, LoaderCircle, Check } from 'lucide-react';
import { registerAction, referralPreviewAction } from '@/app/actions/mun';

type Committee = { id: string; code: string; name: string; free: number };
type Mun = { id: string; slug: string; name: string; fee: number; modes: ('individual' | 'delegation')[]; delegationMin: number; delegationMax: number; seatsLeft: number; accent: string; committees: Committee[] };
type Seat = { name: string; email: string; phone: string; institution: string; prefs: string[] };
const rs = (n: number) => 'Rs ' + Math.round(n).toLocaleString('en-US');

export function RegisterForm({ mun, me }: { mun: Mun; me: { name: string; email: string; phone: string; institution: string } }) {
  const router = useRouter();
  const need = Math.min(3, mun.committees.length);
  const blank = (): Seat => ({ name: '', email: '', phone: '', institution: me.institution, prefs: mun.committees.slice(0, need).map(() => '') });
  const [type, setType] = useState<'individual' | 'delegation'>(mun.modes[0]);
  const [delegationName, setDelegationName] = useState('');
  const [seats, setSeats] = useState<Seat[]>([{ ...blank(), name: me.name, email: me.email, phone: me.phone }]);
  const [method, setMethod] = useState<'card' | 'wallet' | 'bank_transfer'>('card');
  const [code, setCode] = useState('');
  const [promo, setPromo] = useState<{ pctOff: number; discount: number; total: number; code: string } | null>(null);
  const [promoErr, setPromoErr] = useState('');
  const [agree, setAgree] = useState(false);
  const [error, setError] = useState('');
  const [pending, start] = useTransition();
  const [key] = useState(() => crypto.randomUUID());

  const list = type === 'individual' ? seats.slice(0, 1) : seats;
  const gross = mun.fee * list.length;
  const total = promo ? promo.total : gross;
  const maxSeats = Math.min(mun.delegationMax, mun.seatsLeft);

  const setSeat = (i: number, patch: Partial<Seat>) => setSeats((s) => s.map((x, j) => (j === i ? { ...x, ...patch } : x)));
  const switchType = (v: 'individual' | 'delegation') => {
    setType(v); setPromo(null);
    if (v === 'delegation' && seats.length < mun.delegationMin) setSeats((s) => [...s, ...Array.from({ length: mun.delegationMin - s.length }, blank)]);
  };
  const missing = useMemo(() => list.some((s) => !s.name.trim() || !s.email.trim() || s.prefs.some((p) => !p)), [list]);

  async function applyCode() {
    setPromoErr(''); setPromo(null);
    if (!code.trim()) return;
    const r = await referralPreviewAction(mun.id, code, list.length);
    if (r.ok) setPromo(r); else setPromoErr(r.error);
  }
  function submit(e: React.FormEvent) {
    e.preventDefault(); setError('');
    start(async () => {
      const r = await registerAction({ munId: mun.id, type, delegationName: type === 'delegation' ? delegationName : undefined, seats: list, referralCode: promo?.code, method, idempotencyKey: key, agree: agree as true });
      if (r.error) setError(r.error); else if (r.url) router.push(r.url);
    });
  }

  return (
    <form onSubmit={submit} className="register">
      <div className="page-head"><div><h1>Register for {mun.name}</h1><p>{rs(mun.fee)} a seat. Your seats are held for 30 minutes once you continue to payment.</p></div></div>

      {mun.modes.length > 1 && (
        <section className="panel stack">
          <h2>Who is going?</h2>
          <div className="seg" role="radiogroup">
            <label><input type="radio" name="type" checked={type === 'individual'} onChange={() => switchType('individual')} />Just me</label>
            <label><input type="radio" name="type" checked={type === 'delegation'} onChange={() => switchType('delegation')} />A delegation of {mun.delegationMin} to {mun.delegationMax}</label>
          </div>
          {type === 'delegation' && <label className="field"><span>Delegation name</span><input className="input" value={delegationName} onChange={(e) => setDelegationName(e.target.value)} placeholder="For example, Beaconhouse Margalla" required /></label>}
        </section>
      )}

      {list.map((s, i) => (
        <section key={i} className="panel stack">
          <div className="panel-head"><h2>{type === 'individual' ? 'Delegate details' : i === 0 ? 'Head delegate' : `Delegate ${i + 1}`}</h2>
            {type === 'delegation' && i > 0 && seats.length > mun.delegationMin && <button type="button" className="btn btn-quiet btn-sm" onClick={() => setSeats((x) => x.filter((_, j) => j !== i))}><Trash2 aria-hidden="true" />Remove</button>}
          </div>
          <div className="form-grid">
            <label className="field"><span>Full name</span><input className="input" value={s.name} onChange={(e) => setSeat(i, { name: e.target.value })} required autoComplete={i === 0 ? 'name' : 'off'} /></label>
            <label className="field"><span>Email</span><input className="input" type="email" value={s.email} onChange={(e) => setSeat(i, { email: e.target.value })} required /></label>
            <label className="field"><span>Phone <small>optional</small></span><input className="input" type="tel" value={s.phone} onChange={(e) => setSeat(i, { phone: e.target.value })} placeholder="03xx xxxxxxx" /></label>
            <label className="field"><span>School or university <small>optional</small></span><input className="input" value={s.institution} onChange={(e) => setSeat(i, { institution: e.target.value })} /></label>
          </div>
          <fieldset className="prefs">
            <legend>Committee preferences, first choice first</legend>
            <div className="form-grid three">
              {s.prefs.map((p, r) => (
                <label key={r} className="field"><span>Choice {r + 1}</span>
                  <span className="select"><select value={p} required onChange={(e) => setSeat(i, { prefs: s.prefs.map((x, k) => (k === r ? e.target.value : x)) })}>
                    <option value="">Pick a committee</option>
                    {mun.committees.map((c) => <option key={c.id} value={c.id} disabled={s.prefs.includes(c.id) && p !== c.id}>{c.code}: {c.name}{c.free ? '' : ' (full)'}</option>)}
                  </select></span>
                </label>
              ))}
            </div>
          </fieldset>
        </section>
      ))}
      {type === 'delegation' && list.length < maxSeats && <button type="button" className="btn btn-quiet" onClick={() => { setSeats((x) => [...x, blank()]); setPromo(null); }}><Plus aria-hidden="true" />Add a delegate</button>}

      <section className="panel stack">
        <h2>Payment</h2>
        <div className="pay-methods" role="radiogroup" aria-label="Payment method">
          {([['card', CreditCard, 'Debit or credit card'], ['wallet', Wallet, 'JazzCash or Easypaisa'], ['bank_transfer', Landmark, 'Bank transfer']] as const).map(([v, I, l]) => (
            <label key={v} className="pay-method"><input type="radio" name="method" checked={method === v} onChange={() => setMethod(v)} /><I aria-hidden="true" />{l}</label>
          ))}
        </div>
        <div className="row">
          <label className="field grow"><span>Referral or discount code <small>optional</small></span><input className="input" value={code} onChange={(e) => { setCode(e.target.value.toUpperCase()); setPromo(null); }} placeholder="EARLYBIRD" /></label>
          <button type="button" className="btn btn-quiet" style={{ alignSelf: 'end' }} onClick={applyCode} disabled={!code.trim()}>Apply</button>
        </div>
        {promoErr && <p className="form-error">{promoErr}</p>}
        {promo && <p className="form-ok"><Check aria-hidden="true" />{promo.code} takes {promo.pctOff}% off, saving {rs(promo.discount)}.</p>}
        <dl className="totals">
          <div><dt>{list.length} {list.length === 1 ? 'seat' : 'seats'} at {rs(mun.fee)}</dt><dd>{rs(gross)}</dd></div>
          {promo && <div><dt>Discount</dt><dd>-{rs(promo.discount)}</dd></div>}
          <div className="total"><dt>Total</dt><dd>{rs(total)}</dd></div>
        </dl>
        <label className="check"><input type="checkbox" checked={agree} onChange={(e) => setAgree(e.target.checked)} required />I have read the conference rules and the TDS refund policy.</label>
        {error && <p className="form-error" role="alert">{error}</p>}
        <button className="btn btn-primary btn-lg btn-block" disabled={pending || missing || !agree}>{pending ? <><LoaderCircle className="spin" aria-hidden="true" />Holding your seats</> : `Continue to pay ${rs(total)}`}</button>
      </section>
    </form>
  );
}
