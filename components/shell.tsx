import type { ReactNode } from 'react';
import { SideNav, type NavItem } from './side-nav';

export function Shell({ title, sub, items, children }: { title: string; sub?: string; items: NavItem[]; children: ReactNode }) {
  return (
    <div className="shell">
      <aside className="side">
        <div className="side-title">{title}{sub && <small>{sub}</small>}</div>
        <SideNav items={items} />
      </aside>
      <div className="main">{children}</div>
    </div>
  );
}
