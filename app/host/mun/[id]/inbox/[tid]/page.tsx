import { listThreads, getThread } from '@/server/services/comms';
import { hostMun } from '@/lib/host';
import { InboxView } from '@/components/inbox';

export const dynamic = 'force-dynamic';

export default async function MunThread({ params }: { params: Promise<{ id: string; tid: string }> }) {
  const { id, tid } = await params;
  const { a } = await hostMun(id);
  const [threads, active] = await Promise.all([listThreads(a, { munId: id }), getThread(a, tid)]);
  return <InboxView threads={threads} base={`/host/mun/${id}/inbox`} active={active} me={a.id} />;
}
