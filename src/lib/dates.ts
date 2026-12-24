/** Event dates are calendar dates, never instants: format them in UTC so
 *  June 12 is June 12 for every guest. */
export function parseDay(iso: string | undefined | null): Date | null {
  const m = /^(\d{4})-(\d{2})-(\d{2})/.exec(iso ?? '');
  if (!m) return null;
  const d = new Date(Date.UTC(+m[1], +m[2] - 1, +m[3]));
  return d.getUTCMonth() === +m[2] - 1 ? d : null;
}
export function fmt(iso: string | undefined | null, opts: Intl.DateTimeFormatOptions = { weekday: 'long', month: 'long', day: 'numeric', year: 'numeric' }) {
  const d = parseDay(iso);
  return d ? new Intl.DateTimeFormat('en-US', { ...opts, timeZone: 'UTC' }).format(d) : '';
}
export function shiftDays(iso: string, days: number) {
  const d = parseDay(iso);
  if (!d) return '';
  d.setUTCDate(d.getUTCDate() + days);
  return d.toISOString().slice(0, 10);
}
export function daysUntil(iso: string | undefined | null, now = new Date()) {
  const d = parseDay(iso);
  if (!d) return null;
  return Math.round((d.getTime() - Date.UTC(now.getFullYear(), now.getMonth(), now.getDate())) / 86400000);
}
/** "16:00" → "4:00 PM", "Sat 20:00" → "Sat 8:00 PM"; anything else as typed. */
export function clock(t: string) {
  return t.replace(/\b([01]?\d|2[0-3]):([0-5]\d)\b(?!\s*[ap]m)/i, (_, h, m) => `${+h % 12 || 12}${m === '00' ? '' : `:${m}`} ${+h < 12 ? 'AM' : 'PM'}`);
}
