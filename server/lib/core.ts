import crypto from 'node:crypto';

export class AppError extends Error {
  constructor(message: string, public code: string = 'bad_request', public status = 400) { super(message); }
}
export const fail = (message: string, code = 'bad_request', status = 400): never => { throw new AppError(message, code, status); };
export const forbid = (message = 'You do not have permission to do that.'): never => { throw new AppError(message, 'forbidden', 403); };
export const notFound = (what = 'That item'): never => { throw new AppError(`${what} was not found.`, 'not_found', 404); };

/** Pakistan time: dates on the platform are PKT calendar dates. */
export const TZ = 'Asia/Karachi';
export function todayPk(d = new Date()): string {
  return new Intl.DateTimeFormat('en-CA', { timeZone: TZ, year: 'numeric', month: '2-digit', day: '2-digit' }).format(d);
}
export function addDays(iso: string, n: number): string {
  const d = new Date(iso + 'T00:00:00Z'); d.setUTCDate(d.getUTCDate() + n); return d.toISOString().slice(0, 10);
}
/** End of a PKT calendar day as an instant (23:59:59 PKT = 18:59:59Z). */
export function endOfDayPk(iso: string): Date { return new Date(iso + 'T18:59:59.999Z'); }

export function money(v: number) { return 'Rs ' + Math.round(v || 0).toLocaleString('en-US'); }

export function randomCode(len = 10, alphabet = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789') {
  const bytes = crypto.randomBytes(len);
  let s = '';
  for (let i = 0; i < len; i++) s += alphabet[bytes[i] % alphabet.length];
  return s;
}
export function randomDigits(len = 6) {
  let s = '';
  for (let i = 0; i < len; i++) s += crypto.randomInt(0, 10).toString();
  return s;
}
export function sha256(s: string) { return crypto.createHash('sha256').update(s).digest('hex'); }
export function hmac(secret: string, body: string) { return crypto.createHmac('sha256', secret).update(body).digest('hex'); }
export function safeEqual(a: string, b: string) {
  const x = Buffer.from(a), y = Buffer.from(b);
  return x.length === y.length && crypto.timingSafeEqual(x, y);
}
export function slugify(s: string) {
  return s.toLowerCase().normalize('NFKD').replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '').slice(0, 60) || 'mun';
}
export function maskEmail(e: string) {
  const [u, d] = e.split('@'); if (!d) return '•••';
  return u.slice(0, 1) + '•••@' + d;
}
export function maskPhone(p?: string | null) { return p ? p.slice(0, 4) + '•••••' + p.slice(-2) : ''; }
export function maskCnic(c: string) { return c.slice(0, 5) + '-•••••••-' + c.slice(-1); }
export function appUrl() { return (process.env.APP_URL || process.env.AUTH_URL || 'http://localhost:3000').replace(/\/$/, ''); }
