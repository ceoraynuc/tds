import { LayoutDashboard, Ticket, Receipt, Users, Bookmark, Flag, Settings } from 'lucide-react';
import { Shell } from '@/components/shell';
import { requireActor } from '@/lib/auth';

export default async function MeLayout({ children }: { children: React.ReactNode }) {
  const a = await requireActor(['delegate'], '/me');
  return (
    <Shell title={a.name} sub="Delegate" items={[
      { href: '/me', label: 'Overview', icon: <LayoutDashboard aria-hidden="true" />, exact: true },
      { href: '/me/passes', label: 'Passes', icon: <Ticket aria-hidden="true" /> },
      { href: '/me/payments', label: 'Payments', icon: <Receipt aria-hidden="true" /> },
      { href: '/me/delegations', label: 'Delegations', icon: <Users aria-hidden="true" /> },
      { href: '/me/saved', label: 'Saved', icon: <Bookmark aria-hidden="true" /> },
      { href: '/me/complaints', label: 'Report a problem', icon: <Flag aria-hidden="true" /> },
      { href: '/settings', label: 'Settings', icon: <Settings aria-hidden="true" /> },
    ]}>{children}</Shell>
  );
}
