import Link from 'next/link';
import { MessageSquare } from 'lucide-react';
import { ago, dateTime } from '@/lib/format';
import { Empty } from './ui';
import { ActionForm, Submit } from './forms';
import { sendMessageAction } from '@/app/actions/me';
import type { listThreads, getThread } from '@/server/services/comms';

type Threads = Awaited<ReturnType<typeof listThreads>>;
type Thread = Awaited<ReturnType<typeof getThread>>;

export function InboxView({ threads, base, active, me }: { threads: Threads; base: string; active?: Thread | null; me: string }) {
  return (
    <div className="inbox" data-open={active ? '1' : undefined}>
      <nav className="inbox-list" aria-label="Conversations">
        {threads.length ? threads.map((th) => (
          <Link key={th.id} href={`${base}/${th.id}`} className={th.unread ? 'unread' : undefined} aria-current={active?.thread.id === th.id ? 'page' : undefined}>
            <span className="row"><b className="grow">{th.title}</b><small className="faint">{ago(th.lastAt)}</small></span>
            <span className="small muted clamp">{th.last ?? 'No messages yet'}</span>
          </Link>
        )) : <Empty title="No conversations" icon={MessageSquare}>Messages with organisers and the TDS team appear here.</Empty>}
      </nav>
      <section className="chat">
        {active ? (
          <>
            <div className="chat-head"><Link href={base} className="btn btn-quiet btn-sm mobile-only">Back</Link><b>{active.thread.title}</b></div>
            <div className="chat-body">
              {active.messages.map((m) => (
                <div key={m.id} className="bubble" data-me={m.senderId === me ? '1' : undefined}>
                  {m.senderId !== me && <small>{m.sender ?? 'TDS'}</small>}
                  <div>{m.body}</div>
                  <small className="faint">{dateTime(m.createdAt)}</small>
                </div>
              ))}
            </div>
            <ActionForm action={sendMessageAction} className="composer" resetOnOk>
              <input type="hidden" name="threadId" value={active.thread.id} />
              <label className="sr-only" htmlFor="reply">Reply</label>
              <textarea id="reply" name="body" rows={2} required placeholder="Write a reply" />
              <Submit>Send</Submit>
            </ActionForm>
          </>
        ) : <div className="empty"><MessageSquare aria-hidden="true" /><h3>Pick a conversation</h3></div>}
      </section>
    </div>
  );
}
