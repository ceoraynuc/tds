import { listThreads, getThread } from '@/server/services/comms';
import { requireActor } from '@/lib/auth';
import { InboxView } from '@/components/inbox';
import { PageHead } from '@/components/ui';

export const metadata = { title: 'Inbox' };
export const dynamic = 'force-dynamic';

export default async function Thread({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const a = await requireActor(undefined, `/inbox/${id}`);
  const active = await getThread(a, id);
  const threads = await listThreads(a);
  return (
    <div className="wrap" style={{ paddingBlock: '28px 48px' }}>
      <PageHead title="Inbox" />
      <InboxView threads={threads} base="/inbox" active={active} me={a.id} />
    </div>
  );
}
