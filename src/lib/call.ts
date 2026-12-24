/** Talk to our own server. Failures arrive as sentences a person can read. */
export class CallError extends Error { constructor(message: string, public status: number, public data: Record<string, unknown>) { super(message); } }
export async function call<T = Record<string, unknown>>(url: string, method = 'GET', body?: unknown): Promise<T> {
  const raw = body instanceof Blob;
  let res: Response;
  try { res = await fetch(url, { method, headers: body === undefined || raw ? {} : { 'Content-Type': 'application/json' }, body: raw ? body : body === undefined ? undefined : JSON.stringify(body) }); }
  catch { throw new CallError('You seem to be offline. Check your connection and try again.', 0, {}); }
  const data = await res.json().catch(() => ({}));
  if (!res.ok) throw new CallError(data.error || 'Something went wrong on our side. Try again in a moment.', res.status, data);
  return data as T;
}
export const say = (el: HTMLElement, text: string, kind = '') => { el.textContent = text; el.dataset.kind = kind; };
