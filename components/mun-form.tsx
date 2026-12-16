'use client';
import { useState, useTransition } from 'react';
import { Plus, Trash2, LoaderCircle } from 'lucide-react';
import { createMunAction } from '@/app/actions/host';

type C = { code: string; name: string; topic: string; portfolios: string };
type S = { day: number; startsAt: string; title: string };
export type MunFormInit = Partial<{ name: string; tagline: string; city: string; venue: string; about: string; startsOn: string; endsOn: string; fee: number; modes: string[]; delegationMin: number; delegationMax: number; contactPhone: string }>;

const STARTER: C[] = [
  { code: 'UNSC', name: 'Security Council', topic: '', portfolios: 'United States, China, Russia, United Kingdom, France, Pakistan, Japan, Brazil, Kenya, Malta' },
  { code: 'UNHRC', name: 'Human Rights Council', topic: '', portfolios: 'India, Germany, South Africa, Indonesia, Mexico, Qatar, Chile, Nigeria' },
];

export function MunForm({ init, awaitingId }: { init?: MunFormInit; awaitingId?: string }) {
  const [comms, setComms] = useState<C[]>(STARTER);
  const [sched, setSched] = useState<S[]>([{ day: 1, startsAt: '09:00', title: 'Registration and opening ceremony' }]);
  const [modes, setModes] = useState<string[]>(init?.modes ?? ['individual', 'delegation']);
  const [error, setError] = useState('');
  const [pending, start] = useTransition();
  const upd = (i: number, p: Partial<C>) => setComms((c) => c.map((x, j) => (j === i ? { ...x, ...p } : x)));
  const seats = comms.reduce((n, c) => n + c.portfolios.split(/\n|,/).filter((x) => x.trim()).length, 0);

  function submit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault(); setError('');
    const f = new FormData(e.currentTarget);
    const g = (k: string) => String(f.get(k) ?? '').trim();
    start(async () => {
      const r = await createMunAction({
        name: g('name'), tagline: g('tagline'), city: g('city'), venue: g('venue'), about: g('about'), startsOn: g('startsOn'), endsOn: g('endsOn'),
        registrationClosesOn: g('registrationClosesOn') || undefined, fee: Number(g('fee')), modes: modes as ('individual' | 'delegation')[],
        delegationMin: Number(g('delegationMin') || 2), delegationMax: Number(g('delegationMax') || 10), contactPhone: g('contactPhone') || undefined,
        committees: comms.map((c) => ({ code: c.code, name: c.name, topic: c.topic, portfolios: c.portfolios.split(/\n|,/).map((x) => x.trim()).filter(Boolean) })),
        schedule: sched.filter((s) => s.title.trim()),
      }, awaitingId);
      if (r?.error) { setError(r.error); window.scrollTo({ top: 0, behavior: 'smooth' }); }
    });
  }
  const toggleMode = (m: string) => setModes((x) => (x.includes(m) ? x.filter((y) => y !== m) : [...x, m]));

  return (
    <form onSubmit={submit} className="register">
      {error && <p className="form-error" role="alert">{error}</p>}
      <section className="panel stack">
        <h2>The basics</h2>
        <div className="form-grid">
          <label className="field" style={{ gridColumn: '1 / -1' }}><span>Conference name</span><input className="input" name="name" defaultValue={init?.name} required placeholder="Margalla Model United Nations" /></label>
          <label className="field" style={{ gridColumn: '1 / -1' }}><span>One-line description <small>optional</small></span><input className="input" name="tagline" defaultValue={init?.tagline} maxLength={120} /></label>
          <label className="field"><span>City</span><input className="input" name="city" defaultValue={init?.city} required /></label>
          <label className="field"><span>Venue</span><input className="input" name="venue" defaultValue={init?.venue === 'To be confirmed' ? '' : init?.venue} required /></label>
          <label className="field"><span>First day</span><input className="input" type="date" name="startsOn" defaultValue={init?.startsOn} required /></label>
          <label className="field"><span>Last day</span><input className="input" type="date" name="endsOn" defaultValue={init?.endsOn} required /></label>
          <label className="field"><span>Fee per delegate (Rs)</span><input className="input num" type="number" name="fee" min={0} step={100} defaultValue={init?.fee || 5000} required /></label>
          <label className="field"><span>Registration closes <small>defaults to the first day</small></span><input className="input" type="date" name="registrationClosesOn" /></label>
          <label className="field" style={{ gridColumn: '1 / -1' }}><span>About <small>optional</small></span><textarea className="input" name="about" rows={4} defaultValue={init?.about} /></label>
        </div>
      </section>
      <section className="panel stack">
        <h2>Who can register</h2>
        <div className="row">
          <label className="check"><input type="checkbox" checked={modes.includes('individual')} onChange={() => toggleMode('individual')} />Individual delegates</label>
          <label className="check"><input type="checkbox" checked={modes.includes('delegation')} onChange={() => toggleMode('delegation')} />Delegations</label>
        </div>
        {modes.includes('delegation') && <div className="form-grid"><label className="field"><span>Smallest delegation</span><input className="input" type="number" name="delegationMin" min={2} defaultValue={init?.delegationMin ?? 2} /></label><label className="field"><span>Largest delegation</span><input className="input" type="number" name="delegationMax" min={2} defaultValue={init?.delegationMax ?? 10} /></label></div>}
        <label className="field"><span>Contact phone for delegates <small>optional</small></span><input className="input" name="contactPhone" type="tel" defaultValue={init?.contactPhone} /></label>
      </section>
      <section className="panel stack">
        <div className="panel-head"><h2>Committees</h2><span className="small muted">{seats} seats in total</span></div>
        {comms.map((c, i) => (
          <div key={i} className="committee-edit">
            <div className="form-grid three">
              <label className="field"><span>Code</span><input className="input" value={c.code} onChange={(e) => upd(i, { code: e.target.value.toUpperCase() })} required maxLength={12} /></label>
              <label className="field" style={{ gridColumn: 'span 2' }}><span>Name</span><input className="input" value={c.name} onChange={(e) => upd(i, { name: e.target.value })} required /></label>
            </div>
            <label className="field"><span>Agenda <small>optional</small></span><input className="input" value={c.topic} onChange={(e) => upd(i, { topic: e.target.value })} /></label>
            <label className="field"><span>Portfolios, one per line or separated by commas</span><textarea className="input" rows={3} value={c.portfolios} onChange={(e) => upd(i, { portfolios: e.target.value })} required /></label>
            {comms.length > 1 && <button type="button" className="btn btn-quiet btn-sm" onClick={() => setComms((x) => x.filter((_, j) => j !== i))}><Trash2 aria-hidden="true" />Remove committee</button>}
          </div>
        ))}
        <button type="button" className="btn btn-quiet" onClick={() => setComms((x) => [...x, { code: '', name: '', topic: '', portfolios: '' }])}><Plus aria-hidden="true" />Add a committee</button>
      </section>
      <section className="panel stack">
        <h2>Schedule <small className="muted">optional</small></h2>
        {sched.map((s, i) => (
          <div key={i} className="sched-row">
            <span className="select"><select aria-label="Day" value={s.day} onChange={(e) => setSched((x) => x.map((y, j) => (j === i ? { ...y, day: Number(e.target.value) } : y)))}>{[1, 2, 3, 4, 5].map((d) => <option key={d} value={d}>Day {d}</option>)}</select></span>
            <input className="input num" type="time" aria-label="Time" value={s.startsAt} onChange={(e) => setSched((x) => x.map((y, j) => (j === i ? { ...y, startsAt: e.target.value } : y)))} />
            <input className="input" aria-label="What happens" value={s.title} onChange={(e) => setSched((x) => x.map((y, j) => (j === i ? { ...y, title: e.target.value } : y)))} />
            <button type="button" className="btn btn-quiet btn-icon" aria-label="Remove" onClick={() => setSched((x) => x.filter((_, j) => j !== i))}><Trash2 aria-hidden="true" /></button>
          </div>
        ))}
        <button type="button" className="btn btn-quiet" onClick={() => setSched((x) => [...x, { day: x.at(-1)?.day ?? 1, startsAt: '', title: '' }])}><Plus aria-hidden="true" />Add a session</button>
      </section>
      <button className="btn btn-primary btn-lg" disabled={pending}>{pending && <LoaderCircle className="spin" aria-hidden="true" />}{awaitingId ? 'Save details' : 'Save as draft'}</button>
      <p className="small muted">You can review everything and submit it to TDS from the next page.</p>
    </form>
  );
}
