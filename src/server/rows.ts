// How each list in a Book sits in the database: which table, which
// columns, and what is allowed into them. Nothing outside these maps can
// be written from the browser.
import { db, eq, inList } from './db';
import { Fail, isEmail, isUuid, text, type Dict } from './http';
import { randomToken } from './token';
import type { Kind } from '../lib/book';

type Field = [column: string, clean: (v: unknown) => unknown, read?: (v: unknown) => unknown];
const str = (column: string, max = 200): Field => [column, (v) => text(v, max) || null, (v) => v ?? ''];
const flag = (column: string): Field => [column, (v) => v === true, (v) => v === true];
const day = (column: string): Field => [column, (v) => (/^\d{4}-\d{2}-\d{2}$/.test(String(v)) && !Number.isNaN(Date.parse(String(v))) ? v : null), (v) => v ?? ''];
const cents = (column: string, empty: number | null = null): Field => [column, (v) => (v === null || v === '' ? empty : typeof v === 'number' && Number.isFinite(v) ? Math.max(0, Math.min(2_000_000_000, Math.round(v * 100))) : empty), (v) => (typeof v === 'number' ? v / 100 : empty)];
const pick = (column: string, options: string[]): Field => [column, (v) => (options.includes(v as string) ? v : options[0])];
const whole = (column: string): Field => [column, (v) => (typeof v === 'number' && Number.isFinite(v) ? Math.trunc(v) % 1e9 : 0), (v) => v ?? 0];
const title = (column: string, what: string): Field => [column, (v) => { const s = text(v, 200); if (!s) throw new Fail(400, `Give ${what} a name.`); return s; }, (v) => v ?? ''];
const email = (column: string): Field => [column, (v) => { const s = text(v).toLowerCase(); if (s && !isEmail(s)) throw new Fail(400, `“${s}” doesn’t look like an email address.`); return s || null; }, (v) => v ?? ''];
const status: Field = ['status', (v) => (['pending', 'attending', 'declined'].includes(v as string) ? v : 'pending'), (v) => (['attending', 'yes', 'accepted'].includes(v as string) ? 'attending' : ['declined', 'no'].includes(v as string) ? 'declined' : 'pending')];
const readOnly = (column: string): Field => [column, () => undefined, (v) => v ?? null];

export const ROWS: Record<Kind, { table: string; order: string; fields: Record<string, Field>; fixed?: Dict }> = {
  guests: { table: 'guests', order: 'name.asc', fields: {
    name: title('name', 'this guest'), email: email('email'), phone: str('phone', 40), party: str('party_label', 80), status,
    plusOk: flag('plus_one_allowed'), plusName: str('plus_one_name', 120), meal: str('meal_preference', 80), diet: str('dietary_restrictions', 300), song: str('song_request'), message: str('message', 1000), notes: str('notes', 1000), table: str('table_name', 60),
    token: readOnly('passport_token'), invitedAt: readOnly('email_sent_at'), repliedAt: readOnly('responded_at'), openedAt: readOnly('invite_opened_at'),
  } },
  tasks: { table: 'event_tasks', order: 'due_on.asc.nullslast,sort_index.asc', fields: {
    title: title('title', 'this to-do'), note: str('detail', 1000), due: day('due_on'), who: str('assignee_email'), sort: whole('sort_index'), done: ['status', (v) => (v === true ? 'done' : 'open'), (v) => v === 'done'],
  } },
  costs: { table: 'budget_lines', order: 'sort_index.asc', fixed: { scope: 'site', kind: 'expense', source_kind: 'manual' }, fields: {
    group: title('category', 'this cost'), label: str('label'), planned: cents('planned_cents', 0), agreed: cents('committed_cents', 0), paid: cents('paid_cents', 0), sort: whole('sort_index'),
  } },
  vendors: { table: 'site_vendors', order: 'created_at.asc', fields: {
    name: title('name', 'this vendor'), kind: ['category', (v) => text(v, 60) || 'Other', (v) => v ?? ''], contact: str('contact_name', 120), email: email('email'), phone: str('phone', 40), website: str('website', 300),
    cost: cents('cost_cents'), deposit: cents('deposit_cents'), depositDue: day('deposit_due'), balanceDue: day('balance_due'), depositPaid: flag('deposit_paid'), balancePaid: flag('balance_paid'),
    status: pick('status', ['considering', 'booked', 'paid']), arrives: str('arrival_time', 40), notes: str('notes', 2000),
  } },
};
export const isKind = (k: string | undefined): k is Kind => !!k && Object.hasOwn(ROWS, k);

/** Browser shape to columns. `partial` keeps only what was sent. */
export function toColumns(kind: Kind, row: Dict, partial = false): Dict {
  const out: Dict = {};
  for (const [key, [column, clean]] of Object.entries(ROWS[kind].fields)) {
    if (partial && !(key in row)) continue;
    const v = clean(row[key]);
    if (v !== undefined) out[column] = v;
  }
  return out;
}
export function fromColumns(kind: Kind, row: Dict): Dict {
  const out: Dict = { id: row.id };
  for (const [key, [column, , read]] of Object.entries(ROWS[kind].fields)) out[key] = read ? read(row[column]) : row[column];
  return out;
}
export const listRows = async (kind: Kind, siteId: string) => (await db.list<Dict>(ROWS[kind].table, { site_id: eq(siteId), order: ROWS[kind].order, limit: 5000 })).map((r) => fromColumns(kind, r));

/** Add or replace whole rows. Ids come from the browser, so any id that
 *  already belongs to another event is refused before writing. */
export async function putRows(kind: Kind, siteId: string, rows: Dict[]) {
  const { table, fixed } = ROWS[kind];
  if (rows.length > 1000) throw new Fail(400, 'Add up to 1,000 at a time.');
  if (!rows.every((r) => isUuid(r.id))) throw new Fail(400, 'That could not be saved.');
  const ids = [...new Set(rows.map((r) => r.id as string))], people = kind === 'guests', tokens = new Map<string, string>();
  for (let i = 0; i < ids.length; i += 150) {
    const taken = await db.list<{ id: string; site_id: string; passport_token?: string }>(table, { id: inList(ids.slice(i, i + 150)), select: people ? 'id,site_id,passport_token' : 'id,site_id' });
    if (taken.some((t) => t.site_id !== siteId)) throw new Fail(403, 'That could not be saved.');
    for (const t of taken) if (t.passport_token) tokens.set(t.id, t.passport_token);
  }
  if (people) refuseTwins(rows);
  // Every guest gets a link of their own the moment they are on the list.
  const link = (id: string) => (people ? { passport_token: tokens.get(id) ?? randomToken() } : {});
  const saved = await db.upsert<Dict>(table, rows.map((r) => ({ id: r.id, site_id: siteId, ...fixed, ...toColumns(kind, r), ...link(r.id as string) })), 'id').catch(explain);
  return saved.map((r) => fromColumns(kind, r));
}
export async function patchRow(kind: Kind, siteId: string, row: Dict) {
  if (!isUuid(row.id)) throw new Fail(400, 'That could not be saved.');
  const changes = toColumns(kind, row, true);
  if (!Object.keys(changes).length) throw new Fail(400, 'Nothing to save.');
  const [saved] = await db.update<Dict>(ROWS[kind].table, { id: eq(row.id), site_id: eq(siteId) }, changes).catch(explain);
  if (!saved) throw new Fail(404, 'That was removed somewhere else.');
  return fromColumns(kind, saved);
}
export async function dropRows(kind: Kind, siteId: string, ids: unknown) {
  const good = (Array.isArray(ids) ? ids : []).filter(isUuid).slice(0, 500);
  for (let i = 0; i < good.length; i += 150) await db.remove(ROWS[kind].table, { id: inList(good.slice(i, i + 150)), site_id: eq(siteId) });
}
function refuseTwins(rows: Dict[]) {
  const seen = new Set<string>();
  for (const r of rows) {
    const e = text(r.email).toLowerCase();
    if (e && seen.has(e)) throw new Fail(409, `${e} is in there twice. Couples who share an address: keep it on one of them.`);
    seen.add(e);
  }
}
function explain(err: unknown): never {
  if ((err as { code?: string }).code === '23505') throw new Fail(409, 'Someone on the list already uses that email address.');
  throw err;
}
