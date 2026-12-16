import { LayoutDashboard, CirclePlus, BadgeCheck, MessageSquare, Settings } from 'lucide-react';
import { Shell } from '@/components/shell';
import { requireActor } from '@/lib/auth';
import { hostMuns } from '@/server/services/muns';

export default async function HostLayout({ children }: { children: React.ReactNode }) {
  const a = await requireActor(['host', 'delegate'], '/host');
  const muns = await hostMuns(a);
  return (
    <Shell title={a.name} sub={a.role === 'host' ? 'Host' : 'Conference team'} items={[
      { href: '/host', label: 'Overview', icon: <LayoutDashboard aria-hidden="true" />, exact: true },
      ...(a.role === 'host' ? [{ href: '/host/new', label: 'New conference', icon: <CirclePlus aria-hidden="true" /> }, { href: '/host/verify', label: 'Verification', icon: <BadgeCheck aria-hidden="true" /> }] : []),
      ...(muns.length ? [{ group: 'Conferences' }, ...muns.map((m) => ({ href: `/host/mun/${m.id}`, label: m.name, icon: <span className="side-plate" data-accent={m.accent}>{m.name.slice(0, 1)}</span> }))] : []),
      { group: 'Account' },
      { href: '/inbox', label: 'Inbox', icon: <MessageSquare aria-hidden="true" /> },
      { href: '/settings', label: 'Settings', icon: <Settings aria-hidden="true" /> },
    ]}>{children}</Shell>
  );
}
