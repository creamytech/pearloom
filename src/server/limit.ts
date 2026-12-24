import { env } from './env';
import { Fail } from './http';

const hits = new Map<string, { n: number; until: number }>();

async function bump(key: string, seconds: number): Promise<number> {
  const url = env('UPSTASH_REDIS_REST_URL'), token = env('UPSTASH_REDIS_REST_TOKEN');
  if (url && token) {
    try {
      const k = `pl:${key}:${Math.floor(Date.now() / 1000 / seconds)}`;
      const res = await fetch(`${url}/pipeline`, { method: 'POST', headers: { Authorization: `Bearer ${token}` }, body: JSON.stringify([['INCR', k], ['EXPIRE', k, seconds]]), signal: AbortSignal.timeout(1500) });
      const out = (await res.json()) as { result: number }[];
      if (typeof out[0]?.result === 'number') return out[0].result;
    } catch (err) { console.warn('[limit] redis unavailable, using memory', err); }
  }
  const now = Date.now();
  if (hits.size > 20_000) for (const [k, v] of hits) if (v.until < now) hits.delete(k);
  const hit = hits.get(key);
  if (!hit || hit.until < now) { hits.set(key, { n: 1, until: now + seconds * 1000 }); return 1; }
  return ++hit.n;
}
export async function limit(key: string, max: number, seconds: number, message = 'That is a lot of tries. Wait a minute and try again.') {
  if ((await bump(key, seconds)) > max) throw new Fail(429, message);
}
/** Vercel sets x-real-ip itself; a client cannot forge it there. */
export const ipOf = (request: Request) => request.headers.get('x-real-ip') ?? request.headers.get('x-forwarded-for')?.split(',')[0].trim() ?? 'local';
