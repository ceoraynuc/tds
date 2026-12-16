import Link from 'next/link';
import { ExternalLink } from 'lucide-react';
import { hostMun } from '@/lib/host';
import { Tabs } from '@/components/side-nav';
import { Pill } from '@/components/ui';
import { dateRange, placardCode } from '@/lib/format';

const TABS: [string, string, string | null][] = [['', 'Overview', null], ['/details', 'Details', 'details'], ['/committees', 'Committees', 'committees'], ['/delegates', 'Delegates', 'delegates'], ['/checkin', 'Check-in', 'attendance'], ['/payments', 'Payments', 'payments'], ['/team', 'Team', 'team'], ['/inbox', 'Inbox', 'inbox']];

export default async function MunLayout({ children, params }: { children: React.ReactNode; params: Promise<{ id: string }> }) {
  const { id } = await params;
  const { mun, perms } = await hostMun(id);
  const base = `/host/mun/${id}`;
  return (
    <>
      <div className="ws-head placard" data-accent={mun.accent}>
        <div className="placard-plate"><div className="placard-code">{placardCode(mun.name)}</div></div>
        <div className="grow"><h1>{mun.name}</h1><div className="small muted">{dateRange(mun.startsOn, mun.endsOn)}, {mun.venue === 'To be confirmed' ? mun.city : `${mun.venue}, ${mun.city}`}</div></div>
        <Pill s={mun.status} />
        <Link href={`/muns/${mun.slug}`} className="btn btn-quiet btn-sm"><ExternalLink aria-hidden="true" />Public page</Link>
      </div>
      <Tabs items={TABS.filter(([, , p]) => !p || perms.includes(p)).map(([h, l]) => ({ href: base + h, label: l, exact: h === '' }))} />
      {children}
    </>
  );
}
