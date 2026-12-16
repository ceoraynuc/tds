import { LayoutDashboard, Landmark, IdCard, Wallet, Users, UserCog, MessageSquareWarning, ScrollText, Settings, MessageSquare } from 'lucide-react';
import { Shell } from '@/components/shell';
import type { NavItem } from '@/components/side-nav';
import { requireActor } from '@/lib/auth';
import { adminCan } from '@/server/services/base';
import { adminOverview } from '@/server/services/admin';

export default async function AdminLayout({ children }: { children: React.ReactNode }) {
  const a = await requireActor(['admin'], '/admin');
  const o = await adminOverview(a);
  const can = (s: Parameters<typeof adminCan>[1]) => adminCan(a, s);
  const i = (I: typeof Users) => <I aria-hidden="true" />;
  const items: NavItem[] = [{ href: '/admin', label: 'Overview', icon: i(LayoutDashboard), exact: true }];
  if (can('muns')) items.push({ href: '/admin/muns', label: 'Conferences', icon: i(Landmark), count: (o.pendingMuns ?? 0) + (o.changeRequests ?? 0) });
  if (can('muns') || can('ambassadors')) items.push({ href: '/admin/verifications', label: 'CNIC checks', icon: i(IdCard), count: o.cnicWaiting });
  if (can('payments')) items.push({ href: '/admin/payments', label: 'Money', icon: i(Wallet), count: o.pendingPayments });
  if (can('delegates')) items.push({ href: '/admin/delegates', label: 'Delegates', icon: i(Users) });
  if (can('complaints')) items.push({ href: '/admin/complaints', label: 'Complaints', icon: i(MessageSquareWarning), count: o.openComplaints });
  items.push({ group: 'Platform' });
  if (can('users') || can('ambassadors') || can('delegates') || can('muns')) items.push({ href: '/admin/users', label: 'People', icon: i(UserCog) });
  if (a.staff?.isSuper || can('users')) items.push({ href: '/admin/audit', label: 'Audit log', icon: i(ScrollText) });
  if (a.staff?.isSuper) items.push({ href: '/admin/settings', label: 'Platform fees', icon: i(Settings) });
  items.push({ href: '/inbox', label: 'Inbox', icon: i(MessageSquare) });
  return <Shell title="TDS admin" sub={a.staff?.label ?? 'Staff'} items={items}>{children}</Shell>;
}
