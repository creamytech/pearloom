/**
 * Finds a venue on the map and brings back what a model of it needs. Three
 * places are asked, all of them open: OpenStreetMap for where the address is,
 * OpenFreeMap for what stands there, and the public elevation tiles for the
 * hills. Only the address is ever sent, never who is asking, and what comes back
 * is saved with the site so the map is asked once.
 */
import sharp from 'sharp';
import { atHome } from '../lib/site';
import { boil } from './engine';
import { env } from './env';
import { Fail } from './http';

/** They ask to be told what is calling. */
const agent = () => env('MAP_AGENT') || 'event-site-builder/1.0';
/** Theirs is free, slows busy callers down, and asks that we can leave without a new release. `MAP_FINDER` is the web address of any search that answers the same way, key and all, or `off`. */
const OSM = 'https://nominatim.openstreetmap.org/search', finder = () => env('MAP_FINDER') || OSM;
const asked = (q: string) => { const u = new URL(finder()); for (const [k, v] of Object.entries({ format: finder() === OSM ? 'jsonv2' : 'json', limit: '6', addressdetails: '1', q })) u.searchParams.set(k, v); return u.href; };
const REACH = 340, GRID = 25, ROUND = 40_075_016.686;
const get = (url: string, ms = 9000) => fetch(url, { headers: { 'User-Agent': agent(), 'Accept-Language': 'en' }, signal: AbortSignal.timeout(ms) });

/** A few answers kept warm: one person tries the same address several times in a row. */
function keep<T>(most: number, make: (key: string) => Promise<T>) {
  const kept = new Map<string, Promise<T>>();
  return (key: string) => {
    let v = kept.get(key);
    if (!v) { v = make(key); kept.set(key, v); v.catch(() => kept.delete(key)); if (kept.size > most) kept.delete(kept.keys().next().value!); }
    return v;
  };
}

export interface Found { lat: number; lng: number; name: string; /** How far from the pin the building may be, in metres. */ slack: number; /** The whole address, as the map has it. */ full?: string }
let next = 0;
/** One question a second is what they allow. */
const turn = async () => { const now = Date.now(), at = Math.max(now, next); next = at + 1100; if (at - now > 6000) throw new Fail(503, 'The map is busy. Try again in a moment.'); if (at > now) await new Promise((r) => setTimeout(r, at - now)); };
const plain = (x = '') => x.toLowerCase().replace(/^(city|town|village|borough) of /, '');
/** The key is the question, a line break, and the town the answer should be in. */
const find = keep<Found | null>(300, async (key) => {
  const [q, town = ''] = key.split('\n');
  try {
    await turn(); const res = await get(asked(q));
    if (res.ok) {
      // A street isn't a venue, and there's a Fifth Avenue in every other town.
      const all = ((await res.json()) as { lat: string; lon: string; name?: string; display_name: string; category?: string; class?: string; boundingbox?: string[]; address?: Record<string, string> }[]).map((x) => ({ ...x, category: x.category ?? x.class ?? '' })).filter((x) => x.category !== 'highway');
      const x = all.find((x) => town && ['city', 'town', 'village', 'suburb', 'hamlet', 'municipality', 'city_district', 'borough'].some((k) => plain(x.address?.[k]) === town)) ?? all[0];
      if (!x) return await second(q);
      const [s, n, w, e] = (x.boundingbox ?? []).map(Number), lat = +x.lat, half = n > s ? Math.hypot((n - s) * 111_320, (e - w) * 111_320 * Math.cos((lat * Math.PI) / 180)) / 2 : 0;
      // Nor is a whole town, and any building in it would be a guess.
      if (['boundary', 'place'].includes(x.category) && half > 250) return null;
      return { lat, lng: +x.lon, name: x.name || x.display_name.replace(/^(\d+[^,]*),/, '$1').split(',')[0], slack: x.category === 'building' ? 0 : Math.min(260, half * .8), full: x.display_name };
    }
    // Some say so when there is no such place, instead of sending an empty list.
    if (res.status === 404) return await second(q);
    console.warn('[map] first finder', res.status);
  } catch (err) { if (err instanceof Fail) throw err; console.warn('[map] first finder', err); }
  const out = await second(q); if (out) return out; throw new Error('no finder answered');
});
/** Another finder over the same map, better with names that aren't quite right and too eager to please, so most of the words have to be in its answer. */
async function second(q: string): Promise<Found | null> {
  const res = await get(`https://photon.komoot.io/api/?${new URLSearchParams({ limit: '1', q })}`, 5000).catch(() => null); if (!res?.ok) return null;
  const f = ((await res.json()) as { features?: { geometry: { coordinates: [number, number] }; properties: Record<string, string> }[] }).features?.[0]; if (!f || ['place', 'highway', 'boundary'].includes(f.properties.osm_key)) return null;
  const said = Object.values(f.properties).filter((x) => typeof x === 'string').join(' ').toLowerCase(), words = q.split(/[^\p{L}\d]+/u).filter((w) => w.length > 2 && w !== 'the');
  return words.filter((w) => said.includes(w)).length >= words.length * .75 ? { lat: f.geometry.coordinates[1], lng: f.geometry.coordinates[0], name: f.properties.name || f.properties.street || '', slack: 60 } : null;
}

const source = keep<string>(1, async () => { const res = await get('https://tiles.openfreemap.org/planet'); const t = ((await res.json()) as { tiles: string[] }).tiles[0]; if (!t.startsWith('https://tiles.openfreemap.org/')) throw new Error('map moved'); return t; });
const tile = keep<Uint8Array>(24, async (key) => { const [x, y] = key.split('/'), res = await get((await source(new Date().toISOString().slice(0, 10))).replace('{z}', '14').replace('{x}', x).replace('{y}', y)); if (!res.ok) throw new Error(`tile ${res.status}`); return new Uint8Array(await res.arrayBuffer()); });
const hills = keep<Uint8Array>(24, async (key) => { const res = await get(`https://s3.amazonaws.com/elevation-tiles-prod/terrarium/14/${key}.png`); if (!res.ok) throw new Error(`hills ${res.status}`); const img = await sharp(await res.arrayBuffer()).removeAlpha().raw().toBuffer({ resolveWithObject: true }); if (img.info.width !== 256 || img.info.channels !== 3) throw new Error('hills shape'); return img.data; });

const N = 2 ** 14;
const across = (lng: number) => ((lng + 180) / 360) * N, down = (lat: number) => ((1 - Math.asinh(Math.tan((lat * Math.PI) / 180)) / Math.PI) / 2) * N;

/** The map round a spot, whole: heights first, then the tiles. */
async function around(lat: number, lng: number): Promise<Uint8Array> {
  const cx = across(lng), cy = down(lat), r = REACH / ((ROUND * Math.cos((lat * Math.PI) / 180)) / N), list: [number, number][] = [];
  for (let x = Math.floor(cx - r); x <= Math.floor(cx + r); x++) for (let y = Math.floor(cy - r); y <= Math.floor(cy + r); y++) list.push([((x % N) + N) % N, y]);
  const [maps, highs] = await Promise.all([Promise.all(list.map(([x, y]) => tile(`${x}/${y}`))), Promise.all(list.map(([x, y]) => hills(`${x}/${y}`).catch(() => null)))]);
  const size = GRID * GRID * 2, out = new Uint8Array(size + maps.reduce((n, m) => n + 12 + m.length, 0)), v = new DataView(out.buffer);
  // Rows run from north to south, and each point is read between the four round it.
  const px = (x: number, y: number) => { const i = list.findIndex(([a, b]) => a === Math.floor(x / 256) && b === Math.floor(y / 256)), d = i < 0 ? null : highs[i]; if (!d) return 0; const k = ((Math.floor(y) % 256) * 256 + (Math.floor(x) % 256)) * 3; return d[k] * 256 + d[k + 1] + d[k + 2] / 256 - 32768; };
  for (let j = 0; j < GRID; j++) for (let i = 0; i < GRID; i++) {
    const x = (cx + ((i / (GRID - 1)) * 2 - 1) * r) * 256 - .5, y = (cy + ((j / (GRID - 1)) * 2 - 1) * r) * 256 - .5, a = x - Math.floor(x), b = y - Math.floor(y);
    const h = (px(x, y) * (1 - a) + px(x + 1, y) * a) * (1 - b) + (px(x, y + 1) * (1 - a) + px(x + 1, y + 1) * a) * b;
    v.setInt16((j * GRID + i) * 2, Math.round(Math.max(-3000, Math.min(3200, h)) * 10), true);
  }
  let at = size; maps.forEach((m, i) => { v.setUint32(at, list[i][0], true); v.setUint32(at + 4, list[i][1], true); v.setUint32(at + 8, m.length, true); out.set(m, at + 12); at += 12 + m.length; });
  return out;
}

/** Where the venue's middle is, in metres from the pin: the outlines marked as theirs come first. */
function middle(b: Uint8Array): [number, number] | null {
  const v = new DataView(b.buffer, b.byteOffset), box = [1e9, 1e9, -1e9, -1e9]; let i = GRID * GRID * 2;
  while (i + 7 <= b.length) { const n = v.getUint16(i + 5, true); if (b[i] === 1) for (let k = 0; k < n; k++) { const x = v.getInt16(i + 7 + k * 4, true) / 10, y = v.getInt16(i + 9 + k * 4, true) / 10; box[0] = Math.min(box[0], x); box[1] = Math.min(box[1], y); box[2] = Math.max(box[2], x); box[3] = Math.max(box[3], y); } i += 7 + n * 4; }
  return box[2] < box[0] ? null : [(box[0] + box[2]) / 2, (box[1] + box[3]) / 2];
}

/** "Fifth Avenue" is "5th Avenue" on the map. */
const ORDER = ['first', 'second', 'third', 'fourth', 'fifth', 'sixth', 'seventh', 'eighth', 'ninth', 'tenth', 'eleventh', 'twelfth'], NTH = new RegExp(`\\b(${ORDER.join('|')})(?= (ave|avenue|st|street)\\b)`, 'g');
export interface Drawn { data: string; name: string; lat: number; lng: number; /** Whether a building was found there, or only the land. */ built: boolean }
/** From an address to something the engine can build. `nth` asks for the next building along. */
export async function groundOf(p: { venue: string; address: string; city: string }, nth = 0): Promise<Drawn | null> {
  if (finder() === 'off') return null;
  const has = (a: string, b: string) => a.toLowerCase().includes(b.toLowerCase()), town = p.city && !has(p.address, p.city) ? p.city : '', all = (...x: string[]) => x.filter(Boolean).join(', ');
  // A street address is surest when there's a number in it; a name does better for a park or a villa.
  const street = p.address && all(p.address, town), named = p.venue && !atHome(p.venue) && (p.city || p.address) ? all(p.venue, p.city || p.address) : '';
  const place = plain((p.city || p.address.split(',')[1] || '').split(',')[0].trim()), look = async (q: string) => (q ? await find(`${q.toLowerCase().replace(/\s+/g, ' ').replace(NTH, (w) => `${ORDER.indexOf(w) + 1}${['st', 'nd', 'rd'][ORDER.indexOf(w)] ?? 'th'}`)}\n${place}`) : null), words = (x: string) => x.toLowerCase().split(/[^\p{L}\d]+/u).filter((w) => w.length > 2 && w !== 'the');
  // A big place often gives its office as the address, so when the map knows it by the very same name, the name wins.
  const byName = await look(named), same = byName && words(p.venue).length > 0 && words(p.venue).every((w) => words(byName.name).includes(w));
  const at = same || !/\d/.test(p.address) ? byName ?? (await look(street)) : (await look(street)) ?? byName;
  if (at) return groundAt(at, nth);
  // The map can trip over a town that isn't quite its own, so the name goes alone, and only counts if it's in the right town.
  const alone = named && p.city ? await find(p.venue.toLowerCase()) : null, near = p.city.toLowerCase().split(/[^\p{L}]+/u).filter((w) => w.length > 3);
  return alone?.full && near.length && near.every((w) => alone.full!.toLowerCase().includes(w)) ? groundAt(alone, nth) : null;
}
export async function groundAt(at: Found, nth = 0): Promise<Drawn> {
  let { lat, lng } = at, out = boil(await around(lat, lng), lat, lng, at.slack, nth); const off = middle(out);
  // The model goes round the building, not round wherever the pin was dropped.
  if (off && Math.hypot(...off) > 25) { lng += off[0] / (111_320 * Math.cos((lat * Math.PI) / 180)); lat += off[1] / 110_574; const again = boil(await around(lat, lng), lat, lng, 0, 0); if (middle(again)) out = again; }
  return { data: Buffer.from(out).toString('base64'), name: at.name, lat: +lat.toFixed(5), lng: +lng.toFixed(5), built: !!off };
}
