import { listThreads } from '@/server/services/comms';
import { requireActor } from '@/lib/auth';
import { InboxView } from '@/components/inbox';
import { PageHead } from '@/components/ui';
import { ActionForm, Submit } from '@/components/forms';
import { supportAction } from '@/app/actions/me';

export const metadata = { title: 'Inbox' };
export const dynamic = 'force-dynamic';

export default async function Inbox() {
  const a = await requireActor(undefined, '/inbox');
  const threads = await listThreads(a);
  return (
    <div className="wrap" style={{ paddingBlock: '28px 48px' }}>
      <PageHead title="Inbox">
        <details className="menu"><summary className="btn btn-ink">Contact TDS support</summary>
          <div className="menu-pop wide">
            <ActionForm action={supportAction} className="stack">
              <label className="field"><span>Subject</span><input className="input" name="title" required /></label>
              <label className="field"><span>Message</span><textarea className="input" name="body" rows={4} required /></label>
              <Submit>Send to support</Submit>
            </ActionForm>
          </div>
        </details>
      </PageHead>
      <InboxView threads={threads} base="/inbox" me={a.id} />
    </div>
  );
}
