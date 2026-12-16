import Link from 'next/link';
import { myRegistrations } from '@/server/services/registration';
import { requireActor } from '@/lib/auth';
import { PageHead, Empty } from '@/components/ui';
import { Pass } from '@/components/pass';

export const metadata = { title: 'My passes' };
export const dynamic = 'force-dynamic';

export default async function Passes() {
  const a = await requireActor(['delegate']);
  const regs = await myRegistrations(a);
  const up = regs.filter((r) => !r.isPast), past = regs.filter((r) => r.isPast);
  return (
    <>
      <PageHead title="Passes" sub="Show the QR code at the registration desk. It also works offline in the phone app." />
      {up.length ? <div className="pass-list">{up.map((r) => <Pass key={r.seat.id} r={r} />)}</div>
        : <Empty title="No passes yet" action={<Link href="/muns" className="btn btn-primary">Find a conference</Link>}>Register for a conference and your pass appears here after payment.</Empty>}
      {past.length > 0 && <><h2 style={{ marginTop: 40 }}>Past conferences</h2><div className="pass-list">{past.map((r) => <Pass key={r.seat.id} r={r} />)}</div></>}
    </>
  );
}
