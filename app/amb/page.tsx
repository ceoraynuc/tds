import Link from 'next/link';
import { ambassadorOverview } from '@/server/services/money';
import { requireActor } from '@/lib/auth';
import { PageHead, Stat, Pill, Empty } from '@/components/ui';
import { ActionForm, Submit } from '@/components/forms';
import { codeAction, toggleCodeAction } from '@/app/actions/host';
import { rs, dateRange, day, placardCode } from '@/lib/format';

export const metadata = { title: 'Ambassador' };
export const dynamic = 'force-dynamic';

export default async function Amb() {
  const a = await requireActor(['ambassador']);
  const list = await ambassadorOverview(a);
  const earned = list.reduce((s, x) => s + x.money.ambassador, 0), paid = list.reduce((s, x) => s + x.money.paidAmb, 0);
  return (
    <>
      <PageHead title="Your conferences" sub="Conferences you brought to TDS, the codes you share, and what you have earned.">
        <Link href="/amb/register" className="btn btn-primary">Register a conference</Link>
      </PageHead>
      <div className="stats">
        <Stat label="Conferences" value={list.length} />
        <Stat label="Earned" value={rs(earned)} />
        <Stat label="Paid to you" value={rs(paid)} sub={`${rs(earned - paid)} still to come`} />
        <Stat label="Seats from your codes" value={list.reduce((s, x) => s + (x.referrals?.seats ?? 0), 0)} />
      </div>
      {list.length ? list.map(({ mun, money, codes, referrals, payouts }) => (
        <section key={mun.id} className="panel stack" style={{ marginBottom: 16 }}>
          <div className="ws-head placard" data-accent={mun.accent} style={{ margin: 0 }}>
            <div className="placard-plate"><div className="placard-code">{placardCode(mun.name)}</div></div>
            <div className="grow"><b>{mun.name}</b><div className="small muted">{dateRange(mun.startsOn, mun.endsOn)}, {mun.city} · your share {Number(mun.ambPct ?? 0)}%</div></div>
            <Pill s={mun.status} />
          </div>
          <div className="kv-row small"><span>Collected <b>{rs(money.collected)}</b></span><span>Your share <b>{rs(money.ambassador)}</b></span><span>Paid out <b>{rs(money.paidAmb)}</b></span><span>Registrations from your codes <b>{referrals?.n ?? 0}</b></span></div>
          <div className="grid-2">
            <div className="stack">
              <h3>Codes</h3>
              {codes.map((c) => <div key={c.id} className="row"><b className="num grow">{c.code}</b><span className="small muted">{Number(c.pctOff)}% off · used {c.uses}</span><form action={toggleCodeAction.bind(null, c.id, mun.id)}><button className="btn btn-quiet btn-sm">{c.disabled ? 'Turn on' : 'Turn off'}</button></form></div>)}
              {mun.status === 'accepted' && (
                <ActionForm action={codeAction} className="row" resetOnOk>
                  <input type="hidden" name="munId" value={mun.id} /><input type="hidden" name="maxUses" value="0" />
                  <input className="input grow" name="code" placeholder="New code" required aria-label="Code" />
                  <input className="input num" style={{ width: 90 }} type="number" name="pctOff" min={1} max={50} defaultValue={10} aria-label="Percent off" />
                  <Submit className="btn btn-quiet">Add</Submit>
                </ActionForm>
              )}
            </div>
            <div className="stack"><h3>Payouts</h3>{payouts.length ? payouts.map((p) => <div key={p.id} className="row"><span className="grow">{day(p.paidAt)} · {p.method}</span><b className="num">{rs(p.net)}</b></div>) : <p className="muted small">Paid after the conference ends.</p>}</div>
          </div>
        </section>
      )) : <Empty title="Register your first conference" action={<Link href="/amb/register" className="btn btn-primary">Register a conference</Link>}>Bring a school or society&apos;s MUN onto TDS and earn a share of every registration.</Empty>}
    </>
  );
}
