import Link from 'next/link';
import { myRegistrations, myPayments } from '@/server/services/registration';
import { savedMuns, featuredMuns } from '@/server/services/muns';
import { requireActor } from '@/lib/auth';
import { PageHead, Stat, Placard, Empty } from '@/components/ui';
import { Pass } from '@/components/pass';
import { startsIn } from '@/lib/format';

export const dynamic = 'force-dynamic';

export default async function MeHome() {
  const a = await requireActor(['delegate']);
  const [regs, pays, saved, picks] = await Promise.all([myRegistrations(a), myPayments(a), savedMuns(a), featuredMuns(3)]);
  const upcoming = regs.filter((r) => !r.isPast && (r.seat.userId === a.id || r.seat.isHead || regs.filter((x) => x.reg.id === r.reg.id).length === 1));
  const next = upcoming[0];
  return (
    <>
      <PageHead title={`Hi ${a.name.split(' ')[0]}`} sub={next ? `${next.mun.name} ${startsIn(next.mun.startsOn)}.` : 'You have no conferences coming up yet.'} />
      <div className="stats">
        <Stat label="Upcoming conferences" value={new Set(upcoming.map((r) => r.mun.id)).size} />
        <Stat label="Conferences attended" value={new Set(regs.filter((r) => r.isPast && r.seat.checkedInAt).map((r) => r.mun.id)).size} />
        <Stat label="Saved" value={saved.length} />
        <Stat label="Payments waiting" value={pays.filter((p) => p.p.status === 'pending').length} />
      </div>
      {next ? (
        <section className="stack"><div className="section-head"><h2>Your next pass</h2><Link href="/me/passes" className="btn btn-quiet">All passes</Link></div><Pass r={next} /></section>
      ) : (
        <section className="stack"><Empty title="Find your next conference" action={<Link href="/muns" className="btn btn-primary">Browse conferences</Link>}>Your passes and portfolios show up here once you register.</Empty></section>
      )}
      <section className="stack" style={{ marginTop: 40 }}>
        <div className="section-head"><h2>{saved.length ? 'Saved conferences' : 'Open for registration'}</h2></div>
        <div className="placard-grid">{(saved.length ? saved : picks).slice(0, 3).map((m) => <Placard key={m.id} m={m} />)}</div>
      </section>
    </>
  );
}
