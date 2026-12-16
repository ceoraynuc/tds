import Link from 'next/link';
import { savedMuns } from '@/server/services/muns';
import { requireActor } from '@/lib/auth';
import { PageHead, Empty, Placard } from '@/components/ui';

export const metadata = { title: 'Saved conferences' };
export const dynamic = 'force-dynamic';

export default async function Saved() {
  const a = await requireActor(['delegate']);
  const list = await savedMuns(a);
  return (
    <>
      <PageHead title="Saved" sub="Conferences you are keeping an eye on." />
      {list.length ? <div className="placard-grid">{list.map((m) => <Placard key={m.id} m={m} />)}</div>
        : <Empty title="Nothing saved yet" action={<Link href="/muns" className="btn btn-primary">Browse conferences</Link>}>Tap Save on a conference to keep it here.</Empty>}
    </>
  );
}
