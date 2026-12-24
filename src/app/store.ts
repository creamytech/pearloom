// One event, held in memory, saved as you go. Signed out it is written to
// this browser; signed in, to the account. The screens never need to know.
import { useEffect, useReducer } from 'preact/hooks';
import type { Book, Cost, Guest, Kind, Rows, Table, Task, Vendor } from '../lib/book';
import { call, CallError, carries } from '../lib/call';
import { blankSite, title, type Site } from '../lib/site';
import { matches, merge, moveTasks, proven, spread, starterCosts, starterTasks } from '../lib/plan-math';
import { fetchKept, forget, keep } from './drafts';

export interface EventCard { id: string; slug: string; title: string; occasion: string; date: string; look: string; colorway: string; mine: boolean; visibility: Book['visibility'] }
export interface Note { id: number; text: string; act?: [string, () => void]; bad?: boolean }
export interface State {
  book: Book; ready: boolean; missing: string; user: { email: string; name: string } | null; google: boolean; events: EventCard[];
  save: 'idle' | 'saving' | 'saved' | 'offline'; note: Note | null; sign: { why: string; then: () => void } | null; upgrade: { text: string; plan: string; price?: number } | null;
}
export const blankBook = (site: Site = blankSite()): Book => ({ id: '', slug: '', role: 'owner', site, tables: [], total: 0, guests: [], tasks: [], costs: [], vendors: [], visibility: 'draft', password: '', unpublished: false, updatedAt: '' });
export const S: State = { book: blankBook(), ready: false, missing: '', user: null, google: false, events: [], save: 'idle', note: null, sign: null, upgrade: null };
const KINDS: Kind[] = ['guests', 'tasks', 'costs', 'vendors'];
const subs = new Set<() => void>();
export const set = (patch: Partial<State>) => { Object.assign(S, patch); subs.forEach((f) => f()); };
export function useStore(): State { const [, redraw] = useReducer((n: number) => n + 1, 0); useEffect(() => { const f = () => redraw(undefined as never); subs.add(f); return () => { subs.delete(f); }; }, []); return S; }
export const mayEdit = () => S.book.role === 'owner' || S.book.role === 'editor', mayGuests = () => S.book.role !== 'viewer';

let noteTimer = 0, noteDone: (() => void) | undefined;
/** A line at the bottom of the screen. `done` runs once it is gone for good. */
export function tell(text: string, o: { act?: Note['act']; bad?: boolean; done?: () => void; for?: number } = {}) {
  noteDone?.(); clearTimeout(noteTimer); noteDone = o.done;
  set({ note: { id: Date.now(), text, act: o.act && [o.act[0], () => { noteDone = undefined; clearTimeout(noteTimer); set({ note: null }); o.act![1](); }], bad: o.bad } });
  noteTimer = window.setTimeout(() => { set({ note: null }); noteDone?.(); noteDone = undefined; }, o.for ?? (o.act ? 7000 : 4200));
}
/** Show what went wrong in the way that lets someone fix it. */
export function trouble(err: unknown, retry?: () => void) {
  const e = err as CallError;
  if (e.status === 401) { set({ sign: { why: 'Sign in to carry on where you were.', then: retry ?? (() => {}) } }); return; }
  if (e.status === 402) { set({ upgrade: { text: e.message, plan: String(e.data.upgrade ?? 'pro'), price: Number(e.data.price) || undefined } }); return; }
  if (!(err instanceof CallError)) console.error(err);
  tell(e.message || 'Something went wrong. Try again in a moment.', { bad: true });
}

// ── Saving the site itself ────────────────────────────────────────────
let base: Site = S.book.site, dirty = false, busy = false, timer = 0, extra = false, creating: Promise<void> | null = null;
const later = (ms: number) => { clearTimeout(timer); timer = window.setTimeout(push, ms); };
function touch() { dirty = true; set({ save: S.book.id ? 'saving' : S.save }); later(S.book.id ? 700 : 250); }

const withPhotos = (s: Site, f: (u: string) => string): Site => ({ ...s, cover: f(s.cover), gallery: s.gallery.map(f).filter(Boolean), story: s.story.map((x) => ({ ...x, photo: f(x.photo) })) });
const isData = (u: string) => u.startsWith('data:');
async function sendPhotos() {
  const all = new Set<string>(); withPhotos(S.book.site, (u) => { if (isData(u)) all.add(u); return u; });
  for (const u of all) {
    const { url } = await call<{ url: string }>(`/api/book/${S.book.id}/photo`, 'POST', await fetchData(u));
    set({ book: { ...S.book, site: withPhotos(S.book.site, (x) => (x === u ? url : x)) } });
  }
}
/** data: URL to file, without fetch (the page's own rules forbid it). */
export async function fetchData(u: string) { const [head, body] = u.split(','), bin = atob(body), out = new Uint8Array(bin.length); for (let i = 0; i < bin.length; i++) out[i] = bin.charCodeAt(i); return new Blob([out], { type: /data:([^;]+)/.exec(head)![1] }); }

async function push(): Promise<void> {
  if (!dirty && !extra) return;
  if (busy) { later(300); return; }
  if (!S.book.id) {
    dirty = extra = false;
    if (creating) return;
    const ok = await keep('draft', { ...S.book, key: draftKey });
    set({ save: ok ? 'saved' : 'offline' });
    if (!ok) tell('This browser isn’t letting us keep your work. Make an account so you don’t lose it.', { bad: true, for: 9000 });
    return;
  }
  busy = true; dirty = false; const plan = extra; extra = false;
  set({ save: 'saving' });
  try {
    await sendPhotos();
    const sent = S.book.site;
    try {
      const r = await call<{ updatedAt: string }>(`/api/book/${S.book.id}`, 'PUT', { site: sent, updatedAt: S.book.updatedAt, ...(plan ? { tables: S.book.tables, total: S.book.total } : {}) });
      base = sent; set({ book: { ...S.book, updatedAt: r.updatedAt, unpublished: S.book.visibility !== 'draft' || S.book.unpublished }, save: dirty ? 'saving' : 'saved' });
    } catch (err) {
      const e = err as CallError;
      if (e.status !== 409 || !e.data.site) throw err;
      const theirs = e.data.site as Site, both = merge(base, S.book.site, theirs);
      base = theirs; dirty = true; extra = plan; set({ book: { ...S.book, site: both, updatedAt: String(e.data.updatedAt) } });
    }
    busy = false; if (dirty || extra) later(50);
  } catch (err) {
    busy = false; const e = err as CallError;
    if (e.status === 0 || e.status >= 500) { dirty = true; extra ||= plan; set({ save: 'offline' }); later(5000); }
    else { set({ save: 'offline' }); if (e.status === 401) dirty = true; trouble(err, () => later(10)); }
  }
}
addEventListener('online', () => later(10));
/** The page may be going for good, so everything unsaved leaves now, side by
 *  side, in requests that finish without it. Nothing is crossed off: if the
 *  page comes back, sending the same thing twice does no harm. */
function parting() {
  push(); if (!S.book.id) return;
  for (const k of KINDS) for (const q of [sending[k], queue[k]]) {
    if (!q) continue; const send = (method: string, body: unknown) => void call(`/api/book/${S.book.id}/${k}`, method, body).catch(() => {});
    if (q.put.size) send('POST', { rows: [...q.put.values()] });
    q.patch.forEach((p, id) => send('PATCH', { id, ...p.now }));
    if (q.drop.size) send('DELETE', { ids: [...q.drop] });
  }
}
addEventListener('visibilitychange', () => { if (document.visibilityState === 'hidden') parting(); });
// Leaving is also the end of the line for anything that could still be undone.
addEventListener('pagehide', () => { clearTimeout(noteTimer); noteDone?.(); noteDone = undefined; parting(); });
// The one time the browser itself asks: a photo or a very long list that would
// not survive the page closing, or words typed while the last ones were in the air.
addEventListener('beforeunload', (e) => { if (S.book.id && ((busy && (dirty || extra)) || ((dirty || busy) && JSON.stringify(S.book.site).includes('"data:')) || !carries(JSON.stringify(KINDS.map((k) => [...queue[k].put.values()]))))) e.preventDefault(); });

export function site(patch: Partial<Site>) {
  const was = S.book.site, now = { ...was, ...patch };
  let { tasks } = S.book;
  set({ book: { ...S.book, site: now } });
  if (patch.date !== undefined && patch.date !== was.date) {
    const moved = moveTasks(tasks, was.date, now);
    if (moved.length) { moved.forEach((t) => change('tasks', t.id, { due: t.due })); tell(was.date ? `The day moved, so ${moved.length} to-dos moved with it.` : `${moved.length} to-dos now have a day of their own.`); }
  }
  touch(); notice();
}
export function plan(patch: { tables?: Table[]; total?: number }) { set({ book: { ...S.book, ...patch } }); extra = true; touch(); notice(); }

// ── A plan that ticks itself off ──────────────────────────────────────
// Book the photographer and “Book a photographer” is done. Only the moment
// it becomes true counts, so anything you untick stays unticked.
let known = new Set<number>(), looking = false;
export function notice() {
  if (looking || !mayEdit()) return; looking = true;
  queueMicrotask(() => {
    looking = false; const now = proven(S.book), news = [...now].filter((i) => !known.has(i)); known = now;
    const done = S.book.tasks.filter((t) => !t.done && news.some((i) => matches(t.title, i))); if (!done.length) return;
    done.forEach((t) => change('tasks', t.id, { done: true }));
    tell(done.length === 1 ? `Ticked off for you: ${done[0].title}.` : `Ticked off ${done.length} to-dos for you.`, { act: ['Undo', () => done.forEach((t) => change('tasks', t.id, { done: false }))] });
  });
}

// ── The lists ─────────────────────────────────────────────────────────
type Any = Guest | Task | Cost | Vendor;
interface Queue { put: Map<string, Any>; patch: Map<string, { now: Partial<Any>; was: Any }>; drop: Set<string> }
const queue: Record<Kind, Queue> = { guests: fresh(), tasks: fresh(), costs: fresh(), vendors: fresh() };
function fresh(): Queue { return { put: new Map(), patch: new Map(), drop: new Set() }; }
/** What is on its way to the server right now. */
const sending: Partial<Record<Kind, Queue>> = {};
const waiting = () => (Object.values(queue) as Queue[]).some((q) => q.put.size || q.patch.size || q.drop.size);
let rowTimer = 0, flushing = false;
const soon = () => { if (!S.book.id) { touch(); return; } set({ save: 'saving' }); clearTimeout(rowTimer); rowTimer = window.setTimeout(flush, 450); };
const list = (k: Kind) => S.book[k] as Any[], write = (k: Kind, rows: Any[]) => set({ book: { ...S.book, [k]: rows } });

export function add<K extends Kind>(k: K, rows: Rows[K][]) { write(k, [...list(k), ...(rows as Any[])]); if (S.book.id) rows.forEach((r) => queue[k].put.set(r.id, r as Any)); soon(); if (k !== 'tasks') notice(); }
export function change<K extends Kind>(k: K, id: string, patch: Partial<Rows[K]>) {
  const was = list(k).find((r) => r.id === id); if (!was) return;
  const now = { ...was, ...patch } as Any; write(k, list(k).map((r) => (r.id === id ? now : r)));
  if (S.book.id) { const q = queue[k]; if (q.put.has(id)) q.put.set(id, now); else { const p = q.patch.get(id); q.patch.set(id, { now: { ...p?.now, ...patch } as Partial<Any>, was: p?.was ?? was }); } }
  soon(); if (k !== 'tasks') notice();
}
/** Gone from the screen now, gone for good once the Undo has passed. */
export function remove<K extends Kind>(k: K, ids: string[], text: string) {
  const gone = list(k).filter((r) => ids.includes(r.id)), old = list(k); if (!gone.length) return;
  write(k, old.filter((r) => !ids.includes(r.id)));
  if (!S.book.id) touch();
  tell(text, { act: ['Undo', () => { const have = new Set(list(k).map((r) => r.id)); write(k, [...list(k), ...gone.filter((g) => !have.has(g.id))]); if (!S.book.id) touch(); }], done: () => { if (S.book.id) { gone.forEach((g) => { queue[k].patch.delete(g.id); if (!queue[k].put.delete(g.id)) queue[k].drop.add(g.id); }); soon(); } } });
}
async function flush(): Promise<void> {
  if (flushing || !S.book.id || !waiting()) return;
  flushing = true; const url = `/api/book/${S.book.id}`;
  for (const k of KINDS) {
    const q = sending[k] = queue[k]; queue[k] = fresh();
    const back = (rows: Any[]) => write(k, list(k).map((r) => { const s = rows.find((x) => x.id === r.id); return s && !queue[k].patch.has(r.id) && !queue[k].put.has(r.id) ? s : r; }));
    try {
      const puts = [...q.put.values()];
      for (let i = 0; i < puts.length; i += 400) { const part = puts.slice(i, i + 400); back((await call<{ rows: Any[] }>(`${url}/${k}`, 'POST', { rows: part })).rows); part.forEach((p) => q.put.delete(p.id)); }
      for (const [id, p] of q.patch) { back([(await call<{ row: Any }>(`${url}/${k}`, 'PATCH', { id, ...p.now })).row]); q.patch.delete(id); }
      if (q.drop.size) { await call(`${url}/${k}`, 'DELETE', { ids: [...q.drop] }); q.drop.clear(); }
    } catch (err) {
      const e = err as CallError;
      if (e.status === 0 || e.status >= 500 || e.status === 401) {
        // Not refused, only not delivered: put it back in the queue, newest wins.
        const n = queue[k]; q.put.forEach((v, id) => { if (!n.put.has(id)) n.put.set(id, v); }); q.patch.forEach((v, id) => { const have = n.patch.get(id); n.patch.set(id, { now: { ...v.now, ...have?.now } as Partial<Any>, was: v.was }); }); q.drop.forEach((id) => n.drop.add(id));
        set({ save: 'offline' }); flushing = false; delete sending[k];
        if (e.status === 401) trouble(err, soon); else rowTimer = window.setTimeout(flush, 5000);
        return;
      }
      // Refused: put the screen back to what is really saved.
      const [first] = q.patch.keys();
      write(k, list(k).filter((r) => !q.put.has(r.id)).map((r) => (r.id === first ? q.patch.get(first)!.was : r)));
      q.patch.delete(first); q.patch.forEach((v, id) => queue[k].patch.set(id, v)); trouble(err);
    }
    delete sending[k];
  }
  flushing = false;
  if (waiting()) soon(); else set({ save: dirty || busy ? 'saving' : 'saved' });
}

// ── Opening, starting, keeping ────────────────────────────────────────
let draftKey: string = crypto.randomUUID();
function load(book: Book) { base = book.site; known = proven(book); dirty = extra = false; set({ book, save: 'idle', ready: true }); try { localStorage.setItem('pl-last', book.id); } catch { /* private window */ } }
export const at = (path: string) => (S.book.id ? `${path}${path.includes('?') ? '&' : '?'}e=${S.book.id}` : path);
const mark = () => { const u = new URL(location.href); ['a', 'b', 'for', 'look', 'color', 'keep', 'new'].forEach((k) => u.searchParams.delete(k)); u.searchParams.set('e', S.book.id); history.replaceState(null, '', u); };

/** Fill the planner the moment an event has a name. */
export function seed(total = S.book.total) {
  const b = S.book; if (b.role !== 'owner') return;
  if (!b.tasks.length) { known = proven({ ...b, total }); add('tasks', starterTasks(b.site).map((t) => ({ ...t, done: [...known].some((i) => matches(t.title, i)) }))); }
  if (!b.costs.length) add('costs', starterCosts(b.site, total));
  if (total && total !== b.total) plan({ total });
}
export function setTotal(total: number) {
  const { costs } = S.book;
  if (costs.length) spread(costs, total).forEach((c) => { if (c.planned !== costs.find((x) => x.id === c.id)!.planned) change('costs', c.id, { planned: c.planned }); }); else add('costs', starterCosts(S.book.site, total));
  plan({ total });
}

/** Move a draft from this browser into the account. */
export function create(): Promise<void> {
  if (S.book.id || !S.book.site.a) return Promise.resolve();
  return (creating ??= (async () => {
    clearTimeout(timer); set({ save: 'saving' });
    const b = S.book, bare = withPhotos(b.site, (u) => (isData(u) ? '' : u));
    const { id, slug } = await call<{ id: string; slug: string }>('/api/book', 'POST', { key: draftKey, site: bare, guests: b.guests, tasks: b.tasks, costs: b.costs, vendors: b.vendors, tables: b.tables, total: b.total });
    // Read it back for the parts only the server knows, but keep any
    // typing (and photos) that happened while it was on its way.
    const saved = await call<Book>(`/api/book/${id}`), typed = S.book;
    base = saved.site; set({ book: { ...saved, slug, site: { ...saved.site, ...typed.site } }, save: 'saving' });
    try { localStorage.setItem('pl-last', id); } catch { /* private window */ }
    await forget('draft'); draftKey = crypto.randomUUID(); mark(); dirty = true;
  })().finally(() => { creating = null; if (S.book.id) later(10); }));
}
/** Run something that needs an account, asking for one first if needed. */
export async function signedIn(why: string, then: () => unknown) {
  const go = async () => { try { if (!S.book.id && S.book.site.a) await create(); await then(); } catch (err) { trouble(err, () => signedIn(why, then)); } };
  if (S.user) await go(); else set({ sign: { why, then: go } });
}
/** Make sure what is on screen has reached the server. */
export async function settle() { for (let i = 0; i < 100 && (dirty || busy || extra || flushing || waiting()); i++) { if (!busy) await push(); await flush(); await new Promise((r) => setTimeout(r, 60)); } }

export async function open(want: 'site' | 'plan') {
  const q = new URLSearchParams(location.search), id = q.get('e');
  const me = await call<{ user: State['user']; google: boolean }>('/api/auth/me').catch(() => ({ user: null, google: false }));
  set({ user: me.user, google: me.google });
  try {
    if (id) {
      if (!me.user) { location.replace(`/login?next=${encodeURIComponent(location.pathname + location.search)}`); return; }
      load(await call<Book>(`/api/book/${encodeURIComponent(id)}`)); void events(); return;
    }
    const kept = await fetchKept<Book & { key?: string }>('draft');
    if (kept?.site?.a && !(want === 'site' && q.has('new'))) {
      if (kept.key) draftKey = kept.key;
      set({ book: { ...blankBook(), ...kept, id: '' }, ready: true }); known = proven(S.book);
      if (me.user) await create().catch(trouble);
      void events(); return;
    }
    if (me.user) {
      await events();
      if (want === 'plan' && S.events.length) {
        let last = ''; try { last = localStorage.getItem('pl-last') ?? ''; } catch { /* private window */ }
        load(await call<Book>(`/api/book/${(S.events.find((e) => e.id === last) ?? S.events[0]).id}`)); mark(); return;
      }
    }
    set({ ready: true });
  } catch (err) { const e = err as CallError; set({ ready: true, missing: e.message }); }
}
export async function events() { if (S.user) await call<{ events: EventCard[] }>('/api/book').then((r) => set({ events: r.events }), () => {}); }
/** Begin again, setting any unsaved draft aside rather than losing it. */
export async function begin(s: Site, total = 0, people = 0) {
  const old = S.book;
  if (!old.id && old.site.a && title(old.site) !== title(s)) { const key = draftKey; await keep('before', { ...old, key }); tell(`Your earlier draft, ${title(old.site)}, is still here.`, { act: ['Go back to it', () => { draftKey = key; set({ book: old }); touch(); }], for: 9000 }); }
  draftKey = crypto.randomUUID(); base = s; const tables = people >= 12 ? Array.from({ length: Math.min(60, Math.ceil(people / 10)) }, (_, i) => ({ id: crypto.randomUUID(), name: `Table ${i + 1}`, seats: 10 })) : [];
  set({ book: { ...blankBook(s), total, tables } }); seed(total); touch(); later(0);
  if (S.user && s.a) create().catch(trouble);
}
