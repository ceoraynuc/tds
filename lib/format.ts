const TZ = 'Asia/Karachi';
export const rs = (n: number | null | undefined) => 'Rs ' + Math.round(Number(n) || 0).toLocaleString('en-US');

const d = (iso: string) => new Date(iso.length === 10 ? iso + 'T12:00:00+05:00' : iso);
export function day(iso: string | Date, opts: Intl.DateTimeFormatOptions = { day: 'numeric', month: 'short', year: 'numeric' }) {
  return new Intl.DateTimeFormat('en-GB', { timeZone: TZ, ...opts }).format(typeof iso === 'string' ? d(iso) : iso);
}
export function dateRange(a: string, b: string) {
  if (a === b) return day(a);
  const A = d(a), B = d(b);
  const sameMonth = A.getUTCMonth() === B.getUTCMonth() && A.getUTCFullYear() === B.getUTCFullYear();
  if (sameMonth) return `${day(a, { day: 'numeric' })}–${day(b, { day: 'numeric', month: 'short', year: 'numeric' })}`;
  return `${day(a, { day: 'numeric', month: 'short' })} – ${day(b)}`;
}
export function dateTime(x: Date | string) {
  return new Intl.DateTimeFormat('en-GB', { timeZone: TZ, day: 'numeric', month: 'short', hour: 'numeric', minute: '2-digit', hour12: true }).format(new Date(x));
}
export function ago(x: Date | string) {
  const s = (Date.now() - new Date(x).getTime()) / 1000;
  if (s < 60) return 'just now';
  if (s < 3600) return `${Math.floor(s / 60)} min ago`;
  if (s < 86400) return `${Math.floor(s / 3600)} h ago`;
  if (s < 86400 * 7) return `${Math.floor(s / 86400)} d ago`;
  return day(new Date(x));
}
export function daysUntil(iso: string) {
  const today = new Intl.DateTimeFormat('en-CA', { timeZone: TZ }).format(new Date());
  return Math.round((d(iso).getTime() - d(today).getTime()) / 864e5);
}
export function startsIn(iso: string) {
  const n = daysUntil(iso);
  return n < 0 ? 'Started' : n === 0 ? 'Starts today' : n === 1 ? 'Starts tomorrow' : `Starts in ${n} days`;
}
/** A short placard code for a MUN, e.g. "Margalla Model United Nations" -> "MMUN". */
export function placardCode(name: string) {
  const words = name.replace(/[^A-Za-z0-9 ]/g, ' ').split(/\s+/).filter(Boolean);
  const stop = new Set(['the', 'of', 'and', 'by', 'for', 'a', 'an']);
  const w = words.filter((x) => !stop.has(x.toLowerCase()));
  const joined = w.join(' ').toLowerCase();
  let code = '';
  if (/model united nations/.test(joined)) {
    const pre = w.filter((x) => !/^(model|united|nations)$/i.test(x));
    code = pre.map((x) => x[0]).join('') + 'MUN';
  } else code = w.map((x) => (/^mun$/i.test(x) ? 'MUN' : x[0])).join('');
  return code.toUpperCase().slice(0, 6) || 'MUN';
}
export const initials = (n: string) => n.split(/\s+/).filter(Boolean).slice(0, 2).map((x) => x[0]).join('').toUpperCase();
export const plural = (n: number, w: string, p = w + 's') => `${n.toLocaleString('en-US')} ${n === 1 ? w : p}`;
