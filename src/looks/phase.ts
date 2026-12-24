// A site knows what day it is: before, during and after are three pages in one.
export type Phase = 'before' | 'day' | 'after';
/** "4:00 PM" or "Sat 4:00 PM" → minutes past midnight, or null. */
export function minutes(t: string): number | null {
  const m = /(\d{1,2})(?::(\d{2}))?\s*([ap])\.?m/i.exec(t) ?? /(\d{1,2}):(\d{2})()/.exec(t);
  if (!m) return null;
  const h = m[3] ? (+m[1] % 12) + (m[3].toLowerCase() === 'p' ? 12 : 0) : +m[1];
  return h < 24 ? h * 60 + +(m[2] ?? 0) : null;
}
/** The day runs until 4 AM the next morning: nobody is "after" at midnight. */
export function phaseOf(date: string, now: Date): Phase {
  const m = /^(\d{4})-(\d{2})-(\d{2})/.exec(date);
  if (!m) return 'before';
  const start = new Date(+m[1], +m[2] - 1, +m[3]), end = new Date(+m[1], +m[2] - 1, +m[3] + 1, 4);
  return now < start ? 'before' : now < end ? 'day' : 'after';
}
/** Which row of the running order is on now, and which is next (-1 = none). */
export function rowsNow(times: (number | null)[], at: number) {
  let now = -1, next = -1;
  times.forEach((t, i) => { if (t === null) return; if (t <= at) now = i; else if (next < 0) next = i; });
  return { now, next };
}
export const daysAway = (n: number) => (n === 1 ? 'Tomorrow' : n < 0 ? '' : n < 60 ? `${n} days from now` : `${Math.round(n / 30.44)} months from now`);
