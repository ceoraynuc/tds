import Link from 'next/link';
import { Bell } from 'lucide-react';
import { listNotifications } from '@/server/services/base';
import { requireActor } from '@/lib/auth';
import { PageHead, Empty } from '@/components/ui';
import { markAllReadAction } from '@/app/actions/me';
import { ago } from '@/lib/format';

export const metadata = { title: 'Notifications' };
export const dynamic = 'force-dynamic';

export default async function Notes() {
  const a = await requireActor(undefined, '/notifications');
  const list = await listNotifications(a, 60);
  return (
    <div className="wrap narrow" style={{ paddingBlock: '28px 64px' }}>
      <PageHead title="Notifications">{list.some((n) => !n.readAt) && <form action={markAllReadAction}><button className="btn btn-quiet">Mark all read</button></form>}</PageHead>
      {list.length ? (
        <ul className="notes">{list.map((n) => {
          const body = <><span className="row"><b className="grow">{n.title}</b><small className="faint">{ago(n.createdAt)}</small></span>{n.body && <span className="small muted">{n.body}</span>}</>;
          return <li key={n.id} data-unread={n.readAt ? undefined : '1'}>{n.link?.startsWith('/') ? <Link href={n.link}>{body}</Link> : <div>{body}</div>}</li>;
        })}</ul>
      ) : <Empty title="You are all caught up" icon={Bell}>Payment receipts, allotments and messages show up here.</Empty>}
    </div>
  );
}
