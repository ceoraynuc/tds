'use client';
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import type { ReactNode } from 'react';

export type NavItem = { href: string; label: string; icon: ReactNode; count?: number; exact?: boolean } | { group: string };

export function SideNav({ items }: { items: NavItem[] }) {
  const path = usePathname();
  return (
    <nav aria-label="Section">
      {items.map((it, i) => 'group' in it ? <div key={i} className="group">{it.group}</div> : (
        <Link key={it.href} href={it.href} aria-current={(it.exact ? path === it.href : path === it.href || path.startsWith(it.href + '/')) ? 'page' : undefined}>
          {it.icon}<span>{it.label}</span>{it.count ? <span className="count">{it.count}</span> : null}
        </Link>
      ))}
    </nav>
  );
}

export function Tabs({ items }: { items: { href: string; label: string; exact?: boolean }[] }) {
  const path = usePathname();
  return (
    <nav className="tabs" aria-label="Tabs">
      {items.map((it) => <Link key={it.href} href={it.href} aria-current={(it.exact ? path === it.href : path.startsWith(it.href)) ? 'page' : undefined}>{it.label}</Link>)}
    </nav>
  );
}
