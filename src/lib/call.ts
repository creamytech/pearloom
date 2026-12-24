/** Talk to our own server. Failures arrive as sentences a person can read. */
export class CallError extends Error { constructor(message: string, public status: number, public data: Record<string, unknown>) { super(message); } }
// A browser lets a closing page finish about 64 KB of what it was sending.
// Saving uses that, so the last change made before leaving still arrives.
const ROOM = 60_000; let aloft = 0;
const bytes = (s: string) => new TextEncoder().encode(s).length;
export const carries = (s: string) => aloft + bytes(s) < ROOM;
export async function call<T = Record<string, unknown>>(url: string, method = 'GET', body?: unknown): Promise<T> {
  const raw = body instanceof Blob, sent = raw || body === undefined ? body : JSON.stringify(body);
  const size = method !== 'GET' && typeof sent === 'string' && carries(sent) ? bytes(sent) : 0;
  let res: Response; aloft += size;
  try { res = await fetch(url, { method, headers: typeof sent === 'string' ? { 'Content-Type': 'application/json' } : {}, body: sent, keepalive: size > 0 }); }
  catch { throw new CallError('You seem to be offline. Check your connection and try again.', 0, {}); }
  finally { aloft -= size; }
  const data = await res.json().catch(() => ({}));
  if (!res.ok) throw new CallError(data.error || 'Something went wrong on our side. Try again in a moment.', res.status, data);
  return data as T;
}
export const say = (el: HTMLElement, text: string, kind = '') => { el.textContent = text; el.dataset.kind = kind; };
