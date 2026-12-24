// The database, over Supabase's REST interface. Row-level security denies
// everyone but the service role, so every caller here must do its own
// access check first (see access.ts).
import { env } from './env';
import { Fail } from './http';

type Query = Record<string, string | number | undefined>;
export const hasDb = () => !!env('NEXT_PUBLIC_SUPABASE_URL') && !!env('SUPABASE_SERVICE_ROLE_KEY');

export class DbError extends Error { constructor(message: string, public code: string, public status: number) { super(message); } }

async function call(method: string, path: string, query: Query, body?: unknown, prefer = ''): Promise<Response> {
  if (!hasDb()) throw new Fail(503, 'Accounts are not switched on here yet.');
  const key = env('SUPABASE_SERVICE_ROLE_KEY');
  const qs = new URLSearchParams(Object.entries(query).filter(([, v]) => v !== undefined).map(([k, v]) => [k, String(v)]));
  const res = await fetch(`${env('NEXT_PUBLIC_SUPABASE_URL')}/rest/v1/${path}?${qs}`, {
    method, headers: { apikey: key, Authorization: `Bearer ${key}`, 'Content-Type': 'application/json', ...(prefer ? { Prefer: prefer } : {}) },
    body: body === undefined ? undefined : JSON.stringify(body), signal: AbortSignal.timeout(15_000),
  });
  if (!res.ok) {
    const err = (await res.json().catch(() => ({}))) as { message?: string; code?: string };
    throw new DbError(`${method} ${path}: ${err.message ?? res.status}`, err.code ?? '', res.status);
  }
  return res;
}
export const db = {
  async list<T>(table: string, query: Query = {}): Promise<T[]> { return (await call('GET', table, { select: '*', ...query })).json(); },
  async one<T>(table: string, query: Query = {}): Promise<T | null> { return (await db.list<T>(table, { ...query, limit: 1 }))[0] ?? null; },
  async count(table: string, query: Query = {}): Promise<number> {
    const res = await call('HEAD', table, { select: '*', ...query }, undefined, 'count=exact');
    return Number(res.headers.get('content-range')?.split('/')[1] ?? 0) || 0;
  },
  async insert<T>(table: string, rows: object | object[]): Promise<T[]> { return (await call('POST', table, {}, rows, 'return=representation')).json(); },
  async upsert<T>(table: string, rows: object | object[], onConflict: string): Promise<T[]> {
    return (await call('POST', table, { on_conflict: onConflict }, rows, 'resolution=merge-duplicates,return=representation')).json();
  },
  async update<T>(table: string, query: Query, changes: object): Promise<T[]> { return (await call('PATCH', table, query, changes, 'return=representation')).json(); },
  async remove(table: string, query: Query): Promise<void> {
    if (!Object.keys(query).length) throw new Error('Refusing to delete without a filter');
    await call('DELETE', table, query, undefined, 'return=minimal');
  },
};
export const eq = (v: string) => `eq.${v}`;
/** Values are quoted, so commas and brackets inside them stay data. */
export const inList = (values: string[]) => `in.(${values.map((v) => `"${v.replace(/["\\]/g, '\\$&')}"`).join(',')})`;
