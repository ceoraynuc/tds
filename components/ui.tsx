import Link from 'next/link';
import type { ReactNode } from 'react';
import { CalendarDays, MapPin, Users, Info, CircleAlert, CircleCheck, TriangleAlert, Inbox } from 'lucide-react';
import { dateRange, placardCode, rs, startsIn } from '@/lib/format';

type MunLike = { slug: string; name: string; city: string; startsOn: string; endsOn: string; fee: number; accent?: string | null; seatsLeft?: number; seatsTotal?: number; tagline?: string | null; registrationOpen?: boolean };

export function Placard({ m, showFee = true }: { m: MunLike; showFee?: boolean }) {
  const total = m.seatsTotal ?? 0, left = m.seatsLeft ?? 0;
  const pct = total ? Math.round(((total - left) / total) * 100) : 0;
  return (
    <Link href={`/muns/${m.slug}`} className="placard" data-accent={m.accent ?? 'jade'}>
      <div className="placard-plate">
        <div className="placard-code" aria-hidden="true">{placardCode(m.name)}</div>
        <div className="placard-city">{m.city}</div>
      </div>
      <div className="placard-body">
        <div className="placard-name">{m.name}</div>
        <div className="placard-meta">
          <span><CalendarDays aria-hidden="true" />{dateRange(m.startsOn, m.endsOn)}</span>
          {showFee && <span>{m.fee ? `${rs(m.fee)} a seat` : 'Free'}</span>}
        </div>
        {total > 0 && (
          <>
            <div className="seatbar" aria-hidden="true"><i style={{ width: pct + '%' }} /></div>
            <div className="small muted">{left > 0 ? `${left} of ${total} seats left` : 'Fully booked'} · {startsIn(m.startsOn)}</div>
          </>
        )}
      </div>
    </Link>
  );
}

export function PlateRow({ m }: { m: MunLike }) {
  return (
    <Link href={`/muns/${m.slug}`} className="plate-row placard" data-accent={m.accent ?? 'jade'}>
      <div className="placard-plate"><div className="placard-code" aria-hidden="true">{placardCode(m.name)}</div></div>
      <div className="placard-body">
        <div className="placard-name">{m.name}</div>
        <div className="placard-meta">
          <span><MapPin aria-hidden="true" />{m.city}</span>
          <span><CalendarDays aria-hidden="true" />{dateRange(m.startsOn, m.endsOn)}</span>
          {m.seatsLeft !== undefined && <span><Users aria-hidden="true" />{m.seatsLeft} left</span>}
        </div>
      </div>
    </Link>
  );
}

const TONES: Record<string, [string, string]> = {
  draft: ['Draft', ''], awaiting_host: ['Waiting for host', 'blue'], pending: ['In review', 'amber'], revision: ['Changes needed', 'red'],
  accepted: ['Live', 'green'], rejected: ['Not accepted', 'red'], cancelled: ['Cancelled', ''], completed: ['Completed', ''],
  initiated: ['Started', ''], paid: ['Paid', 'green'], declined: ['Declined', 'red'], timeout: ['Timed out', 'red'], refunded: ['Refunded', ''],
  none: ['Not sent', ''], verified: ['Verified', 'green'], queued: ['In queue', 'amber'], investigating: ['Investigating', 'blue'], resolved: ['Resolved', 'green'], dismissed: ['Dismissed', ''],
  active: ['Active', 'green'], suspended: ['Suspended', 'red'], invited: ['Invited', 'blue'], open: ['Open', 'amber'], approved: ['Approved', 'green'],
  confirmed: ['Confirmed', 'green'], present: ['Present', 'green'], absent: ['Not checked in', ''],
};
export function Pill({ s, label }: { s: string; label?: string }) {
  const [l, tone] = TONES[s] ?? [s, ''];
  return <span className={`pill ${tone}`}>{label ?? l}</span>;
}

export function PageHead({ title, sub, children }: { title: string; sub?: ReactNode; children?: ReactNode }) {
  return (
    <div className="page-head">
      <div><h1>{title}</h1>{sub && <p>{sub}</p>}</div>
      {children && <div className="row">{children}</div>}
    </div>
  );
}

export function Stat({ label, value, sub }: { label: string; value: ReactNode; sub?: ReactNode }) {
  return <div className="stat"><span>{label}</span><b>{value}</b>{sub && <small>{sub}</small>}</div>;
}

export function Note({ tone = 'info', children }: { tone?: 'info' | 'warn' | 'ok' | 'bad'; children: ReactNode }) {
  const I = tone === 'warn' ? TriangleAlert : tone === 'ok' ? CircleCheck : tone === 'bad' ? CircleAlert : Info;
  return <div className={`note ${tone === 'info' ? '' : tone}`}><I aria-hidden="true" /><div>{children}</div></div>;
}

export function Empty({ title, children, icon: I = Inbox, action }: { title: string; children?: ReactNode; icon?: typeof Inbox; action?: ReactNode }) {
  return <div className="empty"><I aria-hidden="true" /><h3>{title}</h3>{children && <p>{children}</p>}{action}</div>;
}

export function Select({ name, defaultValue, children, label, required, id }: { name: string; defaultValue?: string; children: ReactNode; label?: string; required?: boolean; id?: string }) {
  const sel = <div className="select"><select name={name} id={id} defaultValue={defaultValue} required={required} aria-label={label}>{children}</select></div>;
  return sel;
}
