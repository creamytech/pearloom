import type { APIContext, APIRoute } from 'astro';

/** An error the person can read. Anything else becomes a generic 500. */
export class Fail extends Error {
  constructor(public status: number, message: string, public extra: Record<string, unknown> = {}) { super(message); }
}
export const json = (body: unknown, status = 200, headers: Record<string, string> = {}) =>
  new Response(JSON.stringify(body), { status, headers: { 'Content-Type': 'application/json', 'Cache-Control': 'private, no-store', ...headers } });

export const route = (fn: (ctx: APIContext) => unknown): APIRoute => async (ctx) => {
  try {
    const out = await fn(ctx);
    return out instanceof Response ? out : json(out ?? { ok: true });
  } catch (err) {
    if (err instanceof Fail) return json({ error: err.message, ...err.extra }, err.status);
    console.error(`[${ctx.request.method} ${ctx.url.pathname}]`, err);
    return json({ error: 'Something went wrong on our side. Try again in a moment.' }, 500);
  }
};

export type Dict = Record<string, unknown>;
export async function readBody(request: Request, maxBytes = 1_500_000): Promise<Dict> {
  const text = await request.text();
  if (text.length > maxBytes) throw new Fail(413, 'That is too much to save at once.');
  try {
    const value: unknown = JSON.parse(text || '{}');
    if (value && typeof value === 'object' && !Array.isArray(value)) return value as Dict;
  } catch { /* falls through */ }
  throw new Fail(400, 'That request could not be read.');
}
export const text = (v: unknown, max = 200) => (typeof v === 'string' ? v.trim().slice(0, max) : '');
export const isEmail = (v: string) => v.length <= 200 && /^[^\s@,;<>"]+@[^\s@,;<>"]+\.[^\s@,;<>"]{2,}$/.test(v);
export const asEmail = (v: unknown) => text(v, 200).toLowerCase();
export const isUuid = (v: unknown): v is string => typeof v === 'string' && /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(v);
/** Only ever send people to a path on this site. */
export const safeNext = (v: unknown, fallback = '/plan') => (typeof v === 'string' && /^\/(?![/\\])[^\s\\]*$/.test(v) ? v : fallback);
