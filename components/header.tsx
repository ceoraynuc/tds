import Link from 'next/link';
import { Bell, MessageSquare, LayoutDashboard, Ticket, Settings, LogOut, Menu, Search, Megaphone, CircleHelp, Bookmark } from 'lucide-react';
import { currentActor, homeFor } from '@/lib/auth';
import { unreadCount } from '@/server/services/base';
import { unreadThreads } from '@/server/services/comms';
import { initials } from '@/lib/format';
import { logoutAction } from '@/app/actions/auth';

export function Brand() {
  return (
    <Link href="/" className="brand" aria-label="The Delegate Suite home">
      <span className="brand-mark" aria-hidden="true">TDS</span>
      <span className="brand-name">The Delegate Suite</span>
    </Link>
  );
}

export async function Header() {
  const a = await currentActor();
  const [notes, msgs] = a ? await Promise.all([unreadCount(a), unreadThreads(a)]) : [0, 0];
  const roleLabel = a ? { delegate: 'Delegate', host: 'Host', ambassador: 'TDS ambassador', admin: a.staff?.label ?? 'Staff' }[a.role] : '';
  return (
    <header className="site-header">
      <a className="skip" href="#main">Skip to content</a>
      <div className="wrap">
        <Brand />
        <nav className="nav" aria-label="Main">
          <Link href="/muns">Find a MUN</Link>
          <Link href="/hosting">Host a MUN</Link>
          <Link href="/help">Help</Link>
        </nav>
        <div className="header-end">
          {a ? (
            <>
              <Link href="/inbox" className="btn btn-quiet btn-icon dot-badge" data-n={msgs || undefined} aria-label={`Inbox${msgs ? `, ${msgs} unread` : ''}`}><MessageSquare aria-hidden="true" /></Link>
              <Link href="/notifications" className="btn btn-quiet btn-icon dot-badge" data-n={notes || undefined} aria-label={`Notifications${notes ? `, ${notes} new` : ''}`}><Bell aria-hidden="true" /></Link>
              <details className="menu">
                <summary className="avatar" aria-label="Account menu">{initials(a.name)}</summary>
                <div className="menu-pop">
                  <div className="menu-head"><b>{a.name}</b><div className="small faint">{roleLabel}</div></div>
                  <hr />
                  <Link href={homeFor(a)}><LayoutDashboard aria-hidden="true" />Dashboard</Link>
                  {a.role === 'delegate' && <Link href="/me/passes"><Ticket aria-hidden="true" />My passes</Link>}
                  {a.role === 'delegate' && <Link href="/me/saved"><Bookmark aria-hidden="true" />Saved MUNs</Link>}
                  <Link href="/muns" className="mobile-only"><Search aria-hidden="true" />Find a MUN</Link>
                  <Link href="/settings"><Settings aria-hidden="true" />Settings</Link>
                  <hr />
                  <form action={logoutAction}><button type="submit"><LogOut aria-hidden="true" />Sign out</button></form>
                </div>
              </details>
            </>
          ) : (
            <>
              <Link href="/login" className="btn btn-quiet desk-only">Sign in</Link>
              <Link href="/signup" className="btn btn-ink desk-only">Create account</Link>
              <details className="menu mobile-only">
                <summary className="btn btn-quiet btn-icon" aria-label="Menu"><Menu aria-hidden="true" /></summary>
                <div className="menu-pop">
                  <Link href="/muns"><Search aria-hidden="true" />Find a MUN</Link>
                  <Link href="/hosting"><Megaphone aria-hidden="true" />Host a MUN</Link>
                  <Link href="/help"><CircleHelp aria-hidden="true" />Help</Link>
                  <hr />
                  <Link href="/login">Sign in</Link>
                  <Link href="/signup">Create account</Link>
                </div>
              </details>
            </>
          )}
        </div>
      </div>
    </header>
  );
}

export function Footer() {
  return (
    <footer className="site-footer">
      <div className="wrap">
        <div><Brand /><p className="small" style={{ marginTop: 10, maxWidth: '40ch' }}>Find, register for and run Model UN conferences across Pakistan.</p></div>
        <nav aria-label="Footer">
          <Link href="/muns">Find a MUN</Link><Link href="/hosting">Host a MUN</Link><Link href="/help">Help and policies</Link><Link href="/apps">Phone apps</Link>
        </nav>
      </div>
    </footer>
  );
}
