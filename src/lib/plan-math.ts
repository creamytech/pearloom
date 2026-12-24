// The planner's arithmetic, kept away from the screens so it can be tested.
import type { Book, Cost, Guest, Table, Task, Vendor } from './book';
import { heads, newCost, newTask } from './book';
import { daysUntil, fmt, parseDay, shiftDays } from './dates';
import { occasion } from './occasions';
import type { Site } from './site';

const iso = (d: Date) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
export const todayIso = (now = new Date()) => iso(now);

/** The usual to-dos, each on a real day. When there is less time than the
 *  list expects, the early ones share out the first few weeks. */
export function starterTasks(site: Site, now = new Date()): Task[] {
  const all = occasion(site.occasion).tasks, today = todayIso(now), left = daysUntil(site.date, now);
  const late = all.filter(([w]) => left !== null && w * 7 > left).length, first = all[late]?.[0] ?? 0;
  const room = Math.max(1, Math.min(28, (left ?? 0) - first * 7));
  return all.map(([w, title], i) => {
    let due = '';
    if (left !== null && left >= 0) due = w * 7 <= left ? shiftDays(site.date, -w * 7) : shiftDays(today, Math.round(((i + 1) / (late + 1)) * room));
    return newTask({ title, due, sort: i });
  });
}
/** The event moved: open to-dos move with it, and undated ones get days. */
export function moveTasks(tasks: Task[], from: string, site: Site, now = new Date()): Task[] {
  if (!parseDay(site.date) || from === site.date) return [];
  if (!parseDay(from)) { const fresh = new Map(starterTasks(site, now).map((t) => [t.title, t.due])); return tasks.filter((t) => !t.done && !t.due && fresh.get(t.title)).map((t) => ({ ...t, due: fresh.get(t.title)! })); }
  const by = Math.round((parseDay(site.date)!.getTime() - parseDay(from)!.getTime()) / 86400000), today = todayIso(now);
  return tasks.filter((t) => !t.done && t.due).map((t) => { const d = shiftDays(t.due, by); return { ...t, due: d < today ? today : d }; });
}

export function starterCosts(site: Site, total: number): Cost[] {
  return occasion(site.occasion).budget.map(([group, share], i) => newCost({ group, label: group, planned: Math.round((total * share) / 100), sort: i }));
}
/** A new total stretches every plan by the same amount and adds up exactly. */
export function spread(costs: Cost[], total: number): Cost[] {
  const was = costs.reduce((n, c) => n + c.planned, 0);
  if (!costs.length) return [];
  const next = costs.map((c) => ({ ...c, planned: Math.round(was ? (c.planned / was) * total : total / costs.length) }));
  const big = next.reduce((a, b) => (b.planned > a.planned ? b : a)); big.planned += total - next.reduce((n, c) => n + c.planned, 0);
  return next;
}
export const vendorPaid = (v: Vendor) => { const cost = v.cost ?? 0, dep = Math.min(v.deposit ?? 0, cost || Infinity); return v.balancePaid ? cost : v.depositPaid ? dep : 0; };
export interface Line { cost: Cost; vendors: Vendor[]; agreed: number; paid: number }
/** A booked vendor counts toward the part of the budget it belongs to. */
export function lines(b: Pick<Book, 'costs' | 'vendors'>): Line[] {
  const booked = b.vendors.filter((v) => v.status !== 'considering');
  return b.costs.map((cost) => { const vendors = booked.filter((v) => v.kind === cost.label); return { cost, vendors, agreed: cost.agreed + vendors.reduce((n, v) => n + (v.cost ?? 0), 0), paid: cost.paid + vendors.reduce((n, v) => n + vendorPaid(v), 0) }; });
}
export function money(b: Pick<Book, 'costs' | 'vendors' | 'total'>) {
  const l = lines(b), known = new Set(b.costs.map((c) => c.label)), loose = b.vendors.filter((v) => v.status !== 'considering' && !known.has(v.kind));
  const agreed = l.reduce((n, x) => n + x.agreed, 0) + loose.reduce((n, v) => n + (v.cost ?? 0), 0), paid = l.reduce((n, x) => n + x.paid, 0) + loose.reduce((n, v) => n + vendorPaid(v), 0);
  return { planned: b.costs.reduce((n, c) => n + c.planned, 0), agreed, paid, left: b.total - agreed };
}
export interface Payment { vendor: Vendor; what: 'deposit' | 'balance'; due: string; amount: number }
export const payments = (vendors: Vendor[]): Payment[] => vendors.filter((v) => v.status !== 'considering').flatMap((v) => [
  ...(v.depositDue && !v.depositPaid && !v.balancePaid ? [{ vendor: v, what: 'deposit' as const, due: v.depositDue, amount: v.deposit ?? 0 }] : []),
  ...(v.balanceDue && !v.balancePaid ? [{ vendor: v, what: 'balance' as const, due: v.balanceDue, amount: Math.max(0, (v.cost ?? 0) - (v.deposit ?? 0)) }] : []),
]).sort((a, b) => a.due.localeCompare(b.due));

export const tally = (guests: Guest[]) => ({
  coming: heads(guests), yes: guests.filter((g) => g.status === 'attending').length, waiting: guests.filter((g) => g.status === 'pending').length, no: guests.filter((g) => g.status === 'declined').length,
});
/** Everyone who needs a chair, plus-ones beside whoever brought them. */
export const seats = (guests: Guest[], table: string) => guests.filter((g) => g.table === table && g.status !== 'declined').reduce((n, g) => n + 1 + (g.plusName ? 1 : 0), 0);
/** Keep parties whole; the biggest go first, each to the fullest table that still fits. */
export function seatEveryone(guests: Guest[], tables: Table[]): { id: string; table: string }[] {
  const free = new Map(tables.map((t) => [t.name, t.seats - seats(guests, t.name)]));
  const todo = guests.filter((g) => g.status === 'attending' && !tables.some((t) => t.name === g.table));
  const groups = new Map<string, Guest[]>(); for (const g of todo) { const k = g.party || g.id; groups.set(k, [...(groups.get(k) ?? []), g]); }
  const size = (gs: Guest[]) => gs.reduce((n, g) => n + 1 + (g.plusName ? 1 : 0), 0), out: { id: string; table: string }[] = [];
  const put = (gs: Guest[]) => { const need = size(gs), spot = [...free].filter(([, n]) => n >= need).sort((a, b) => a[1] - b[1])[0]; if (!spot) return false; free.set(spot[0], spot[1] - need); gs.forEach((g) => out.push({ id: g.id, table: spot[0] })); return true; };
  for (const gs of [...groups.values()].sort((a, b) => size(b) - size(a))) if (!put(gs)) gs.forEach((g) => put([g]));
  return out;
}

export function whenWords(due: string, now = new Date()) {
  const n = daysUntil(due, now);
  if (n === null) return '';
  if (n < -1) return `${-n} days late`; if (n === -1) return 'Yesterday'; if (n === 0) return 'Today'; if (n === 1) return 'Tomorrow';
  if (n < 7) return fmt(due, { weekday: 'long' });
  return fmt(due, { month: 'short', day: 'numeric', ...(parseDay(due)!.getUTCFullYear() === now.getFullYear() ? {} : { year: 'numeric' }) });
}
export type Bucket = 'Late' | 'This week' | 'This month' | 'Later' | 'No date yet';
export function bucket(due: string, now = new Date()): Bucket { const n = daysUntil(due, now); return n === null ? 'No date yet' : n < 0 ? 'Late' : n < 7 ? 'This week' : n < 31 ? 'This month' : 'Later'; }

/** Three-way merge for when two people save at once. Each field keeps
 *  whichever side changed it; lists merge row by row. */
export function merge<T extends object>(base: T, mine: T, theirs: T): T {
  const same = (a: unknown, b: unknown) => JSON.stringify(a) === JSON.stringify(b), rows = (v: unknown): v is { id: string }[] => Array.isArray(v) && v.every((x) => x && typeof x === 'object' && 'id' in x);
  const out = { ...theirs } as Record<string, unknown>;
  for (const k of Object.keys(mine) as (keyof T & string)[]) {
    const [b, m, t] = [base[k], mine[k], theirs[k]];
    if (same(m, b)) continue;
    if (same(t, b) || !rows(b) || !rows(m) || !rows(t) || !(m.length + t.length)) { out[k] = m; continue; }
    const was = new Map(b.map((r) => [r.id, r])), ours = new Map(m.map((r) => [r.id, r]));
    const kept = t.filter((r) => ours.has(r.id) || !was.has(r.id)).map((r) => { const o = ours.get(r.id); return o && !same(o, was.get(r.id)) ? merge((was.get(r.id) ?? {}) as object, o, r) : r; });
    const have = new Set(t.map((r) => r.id));
    out[k] = [...kept, ...m.filter((r) => !have.has(r.id) && (!was.has(r.id) || !same(r, was.get(r.id))))];
  }
  return out as T;
}
