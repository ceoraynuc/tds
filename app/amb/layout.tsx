import { LayoutDashboard, CirclePlus, BadgeCheck, MessageSquare, Settings } from 'lucide-react';
import { Shell } from '@/components/shell';
import { requireActor } from '@/lib/auth';

export default async function AmbLayout({ children }: { children: React.ReactNode }) {
  const a = await requireActor(['ambassador'], '/amb');
  return (
    <Shell title={a.name} sub="TDS ambassador" items={[
      { href: '/amb', label: 'Overview', icon: <LayoutDashboard aria-hidden="true" />, exact: true },
      { href: '/amb/register', label: 'Register a conference', icon: <CirclePlus aria-hidden="true" /> },
      { href: '/amb/verify', label: 'Verification', icon: <BadgeCheck aria-hidden="true" /> },
      { group: 'Account' },
      { href: '/inbox', label: 'Inbox', icon: <MessageSquare aria-hidden="true" /> },
      { href: '/settings', label: 'Settings', icon: <Settings aria-hidden="true" /> },
    ]}>{children}</Shell>
  );
}
