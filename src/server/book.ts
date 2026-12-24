import { drawing, focal, fromManifest, opening, siteSlug, toManifest, type Site, spot } from '../lib/site';
import type { Book, Table } from '../lib/book';
import { db, eq } from './db';
import type { Role, SiteRow } from './access';
import { Fail, text, type Dict } from './http';
import { listRows } from './rows';
import { passwordOf, visibilityOf } from './visibility';

const obj = (v: unknown): Dict => (v && typeof v === 'object' && !Array.isArray(v) ? (v as Dict) : {});

export const siteOf = (row: SiteRow): Site => fromManifest(row.ai_manifest, obj(row.site_config).names);
const cleanTables = (v: unknown): Table[] => (Array.isArray(v) ? v : []).map(obj).map((t) => ({ id: text(t.id, 40), name: text(t.name, 60), seats: Math.max(1, Math.min(40, Math.trunc(Number(t.seats)) || 8)) })).filter((t) => t.id && t.name).slice(0, 200);

/** What changes the page a guest sees; bookkeeping fields are ignored. */
const face = (m: Dict) => JSON.stringify(fromManifest(m));

export async function readBook(row: SiteRow, role: Role): Promise<Book> {
  const v2 = obj(row.ai_manifest.v2);
  const [guests, tasks, costs, vendors] = await Promise.all([
    listRows('guests', row.id), role === 'guest-manager' ? [] : listRows('tasks', row.id), role === 'guest-manager' ? [] : listRows('costs', row.id), role === 'guest-manager' ? [] : listRows('vendors', row.id),
  ]);
  return {
    id: row.id, slug: row.subdomain, role, site: siteOf(row), tables: cleanTables(v2.tables), total: Number(v2.total) || 0,
    guests, tasks, costs, vendors, visibility: visibilityOf(row.ai_manifest), password: role === 'viewer' ? '' : passwordOf(row.ai_manifest),
    unpublished: !!row.published_manifest && face(row.published_manifest) !== face(row.ai_manifest), updatedAt: row.updated_at,
  } as unknown as Book;
}

/** Accept a Site from the browser: right types, sane sizes, nothing extra. */
export function cleanSite(raw: unknown): Site {
  const json = JSON.stringify(raw ?? null);
  if (json.length > 1_200_000) throw new Fail(413, 'Photos need to finish uploading before saving.');
  const s = obj(raw);
  if (typeof s.occasion !== 'string') throw new Fail(400, 'That event could not be read.');
  if (/data:image\//.test(json)) throw new Fail(400, 'A photo hasn’t finished uploading yet.');
  // Through the manifest and back: the same reader every site uses.
  const list = (v: unknown, max: number) => (Array.isArray(v) ? v.map(obj).slice(0, max) : []);
  const words = (v: unknown, max = 40) => (Array.isArray(v) ? v.filter((x): x is string => typeof x === 'string') : []).map((x) => x.slice(0, 600)).slice(0, max);
  const T = (k: string, max = 200) => text(s[k], max);
  const row = <K extends string>(r: Dict, keys: Record<K, number>) => Object.fromEntries(Object.entries<number>(keys).map(([k, max]) => [k, text(r[k], max)])) as Record<K, string>;
  const draft: Site = {
    occasion: T('occasion', 40), a: T('a', 80), b: T('b', 80), date: /^\d{4}-\d{2}-\d{2}$/.test(T('date')) ? T('date') : '', time: T('time', 30), venue: T('venue'), address: T('address', 300), city: T('city', 120),
    tagline: T('tagline', 280), kicker: T('kicker', 120), dress: T('dress'), travelNote: T('travelNote', 2000), registryNote: T('registryNote', 2000), cover: T('cover', 600), rsvpBy: T('rsvpBy', 10), look: T('look', 30), colorway: T('colorway', 30),
    story: list(s.story, 30).map((r) => row(r, { id: 60, title: 160, when: 60, body: 4000, photo: 600 })),
    events: list(s.events, 60).map((r) => row(r, { id: 60, time: 40, name: 160, note: 1000, place: 200 })),
    hotels: list(s.hotels, 30).map((r) => row(r, { id: 60, name: 160, note: 600, url: 600 })),
    gifts: list(s.gifts, 40).map((r) => row(r, { id: 60, name: 160, url: 600 })),
    faqs: list(s.faqs, 60).map((r) => row(r, { id: 60, q: 300, a: 3000 })),
    gallery: words(s.gallery, 500), meals: words(s.meals, 20).map((m) => m.slice(0, 80)), plusOnes: s.plusOnes === true, songs: s.songs === true, hidden: words(s.hidden, 20) as Site['hidden'],
    // The rest is checked piece by piece on the way back out.
    say: T('say', 300), place: obj(s.place), map: spot(s.map), face: T('face', 20), open: opening(s.open), draw: drawing(s.draw), focus: focal(s.focus), stills: obj(s.stills) as Site['stills'],
  };
  return fromManifest(toManifest(draft));
}

export async function freeSlug(site: Site, wanted = '') {
  const base = (wanted || siteSlug(site)).slice(0, 48);
  const taken = async (s: string) => !!(await db.one('sites', { subdomain: eq(s), select: 'id' })) || !!(await db.one('site_redirects', { old_subdomain: eq(s), select: 'old_subdomain' }));
  if (!(await taken(base))) return base;
  if (wanted) throw new Fail(409, 'Someone already has that address. Try another.');
  const year = site.date.slice(0, 4);
  if (year && !(await taken(`${base}-${year}`))) return `${base}-${year}`;
  for (let i = 2; i < 60; i++) if (!(await taken(`${base}-${i}`))) return `${base}-${i}`;
  return `${base}-${Date.now().toString(36)}`;
}

/** Write to the site only if nobody else has since `base`. */
export async function saveManifest(row: SiteRow, manifest: Dict, extra: Dict = {}, base = row.updated_at): Promise<SiteRow | null> {
  const names = Array.isArray(manifest.names) ? manifest.names : ['', ''];
  const [saved] = await db.update<SiteRow>('sites', { id: eq(row.id), updated_at: eq(base) }, { ai_manifest: manifest, site_config: { ...obj(row.site_config), names }, ...extra });
  return saved ?? null;
}
export const withPlan = (manifest: Dict, body: Dict): Dict => ({
  ...manifest, v2: { ...obj(manifest.v2), ...(body.tables !== undefined ? { tables: cleanTables(body.tables) } : {}), ...(typeof body.total === 'number' && body.total >= 0 && body.total < 1e8 ? { total: body.total } : {}) },
});
