export const rs = (n: number | null | undefined) => 'Rs ' + Math.round(Number(n) || 0).toLocaleString('en-US');
const MON = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
const parts = (iso: string) => { const [y, m, d] = iso.slice(0, 10).split('-').map(Number); return { y, m, d }; };
export function dateRange(a: string, b: string) {
  const x = parts(a), y = parts(b);
  if (x.y === y.y && x.m === y.m) return x.d === y.d ? `${x.d} ${MON[x.m - 1]} ${x.y}` : `${x.d}–${y.d} ${MON[x.m - 1]} ${x.y}`;
  return `${x.d} ${MON[x.m - 1]} – ${y.d} ${MON[y.m - 1]} ${y.y}`;
}
export const shortDate = (iso: string) => { const x = parts(iso); return `${x.d} ${MON[x.m - 1]}`; };
export function ago(x: string | Date) {
  const s = (Date.now() - new Date(x).getTime()) / 1000;
  if (s < 60) return 'now';
  if (s < 3600) return `${Math.floor(s / 60)}m`;
  if (s < 86400) return `${Math.floor(s / 3600)}h`;
  if (s < 86400 * 7) return `${Math.floor(s / 86400)}d`;
  const d = new Date(x); return `${d.getDate()} ${MON[d.getMonth()]}`;
}
export function daysUntil(iso: string) {
  const t = new Date(); t.setHours(0, 0, 0, 0);
  const x = parts(iso); return Math.round((new Date(x.y, x.m - 1, x.d).getTime() - t.getTime()) / 86400000);
}
export function startsIn(iso: string) {
  const d = daysUntil(iso);
  return d < 0 ? 'Under way' : d === 0 ? 'Starts today' : d === 1 ? 'Starts tomorrow' : d < 30 ? `In ${d} days` : null;
}
export function placardCode(name: string) {
  const words = name.replace(/[^A-Za-z0-9 ]/g, ' ').split(/\s+/).filter(Boolean);
  const stop = new Set(['the', 'of', 'and', 'by', 'for', 'a', 'an']);
  const w = words.filter((x) => !stop.has(x.toLowerCase()));
  let code = '';
  if (/model united nations/.test(w.join(' ').toLowerCase())) code = w.filter((x) => !/^(model|united|nations)$/i.test(x)).map((x) => x[0]).join('') + 'MUN';
  else code = w.map((x) => (/^mun$/i.test(x) ? 'MUN' : x[0])).join('');
  return code.toUpperCase().slice(0, 6) || 'MUN';
}
export const initials = (n: string) => n.split(/\s+/).filter(Boolean).slice(0, 2).map((x) => x[0]).join('').toUpperCase();

/** Placard codes run 2–6 letters; shrink long ones so they never truncate. */
export const codeSize = (code: string, base: number) => Math.round(base * Math.min(1, 4 / Math.max(code.length, 1)) ** 0.85);
