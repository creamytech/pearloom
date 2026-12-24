/** What someone makes before they have an account stays in their browser.
 *  IndexedDB, because photos are bigger than localStorage allows. */
const open = () => new Promise<IDBDatabase>((ok, no) => { const r = indexedDB.open('pearloom', 1); r.onupgradeneeded = () => r.result.createObjectStore('kv'); r.onsuccess = () => ok(r.result); r.onerror = () => no(r.error); });
const run = async <T>(mode: IDBTransactionMode, fn: (s: IDBObjectStore) => IDBRequest<T>) => { const db = await open(); try { return await new Promise<T>((ok, no) => { const q = fn(db.transaction('kv', mode).objectStore('kv')); q.onsuccess = () => ok(q.result); q.onerror = () => no(q.error); }); } finally { db.close(); } };
export const keep = (k: string, v: unknown) => run('readwrite', (s) => s.put(v, k)).then(() => true, () => false);
export const fetchKept = <T>(k: string) => run<T | undefined>('readonly', (s) => s.get(k)).catch(() => undefined);
export const forget = (k: string) => run('readwrite', (s) => s.delete(k)).catch(() => {});
