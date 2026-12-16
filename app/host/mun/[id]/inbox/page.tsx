import { listThreads } from '@/server/services/comms';
import { hostMun } from '@/lib/host';
import { InboxView } from '@/components/inbox';
import { ActionForm, Submit } from '@/components/forms';
import { broadcastAction } from '@/app/actions/host';

export const dynamic = 'force-dynamic';

export default async function MunInbox({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const { a } = await hostMun(id);
  const threads = await listThreads(a, { munId: id });
  return (
    <div className="stack">
      <ActionForm action={broadcastAction} className="panel row" resetOnOk>
        <input type="hidden" name="munId" value={id} />
        <label className="field grow"><span>Announcement to every confirmed delegate</span><input className="input" name="body" required placeholder="Committee sessions start at 9:30 tomorrow" /></label>
        <Submit className="btn btn-ink">Send to all</Submit>
      </ActionForm>
      <InboxView threads={threads} base={`/host/mun/${id}/inbox`} me={a.id} />
    </div>
  );
}
