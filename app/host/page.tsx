import Link from 'next/link';
import { eq } from 'drizzle-orm';
import { CircleCheck, Circle } from 'lucide-react';
import { hostMuns } from '@/server/services/muns';
import { getDb } from '@/server/db';
import * as t from '@/server/db/schema';
import { requireActor } from '@/lib/auth';
import { PageHead, Pill, Empty, Note } from '@/components/ui';
import { dateRange, placardCode } from '@/lib/format';

export const metadata = { title: 'Host dashboard' };
export const dynamic = 'force-dynamic';

export default async function HostHome() {
  const a = await requireActor(['host', 'delegate']);
  const muns = await hostMuns(a);
  if (a.role !== 'host' && !muns.length) return <Empty title="You are not on a conference team yet">When a host adds you to their team, the conference shows up here.</Empty>;
  const [u] = await getDb().select().from(t.users).where(eq(t.users.id, a.id));
  const bank = a.role === 'host' ? await getDb().select().from(t.bankAccounts).where(eq(t.bankAccounts.userId, a.id)) : [];
  const steps = [
    { done: u.phoneVerified, label: 'Verify your phone' },
    { done: u.cnicStatus === 'verified', label: u.cnicStatus === 'pending' ? 'CNIC sent, waiting for review' : 'Send your CNIC' },
    { done: bank.length > 0, label: 'Add the bank account for payouts' },
  ];
  const awaiting = muns.filter((m) => m.status === 'awaiting_host' && m.owner);
  return (
    <>
      <PageHead title="Your conferences">{a.role === 'host' && <Link href="/host/new" className="btn btn-primary">New conference</Link>}</PageHead>
      {awaiting.map((m) => <Note key={m.id} tone="warn">A TDS ambassador registered <b>{m.name}</b> for you. <Link href={`/host/mun/${m.id}/details`}>Fill in the details</Link> to send it for review.</Note>)}
      {a.role === 'host' && steps.some((s) => !s.done) && (
        <section className="panel stack" style={{ marginBottom: 24 }}>
          <div className="panel-head"><h2>Before you can publish</h2><Link href="/host/verify" className="btn btn-quiet btn-sm">Open verification</Link></div>
          <ul className="checklist">{steps.map((s) => <li key={s.label} data-done={s.done ? '1' : undefined}>{s.done ? <CircleCheck aria-hidden="true" /> : <Circle aria-hidden="true" />}{s.label}</li>)}</ul>
        </section>
      )}
      {muns.length ? (
        <div className="mun-rows">
          {muns.map((m) => (
            <Link key={m.id} href={`/host/mun/${m.id}`} className="mun-row placard" data-accent={m.accent}>
              <div className="placard-plate"><div className="placard-code">{placardCode(m.name)}</div></div>
              <div className="grow"><b>{m.name}</b><div className="small muted">{dateRange(m.startsOn, m.endsOn)}, {m.city}{!m.owner && ' · team member'}</div></div>
              <div className="mun-row-num"><b>{m.seatsTotal - m.seatsLeft}</b><small>of {m.seatsTotal} seats</small></div>
              <Pill s={m.status} />
            </Link>
          ))}
        </div>
      ) : <Empty title="Create your first conference" action={<Link href="/host/new" className="btn btn-primary">New conference</Link>}>Add dates, venue, fee and committees. You can save a draft and submit later.</Empty>}
    </>
  );
}
