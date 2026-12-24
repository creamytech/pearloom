/** Finding the venue on the map, so the page can show the real one. */
import { atHome, spot, whereOf, type Site } from '../lib/site';
import { S, site as put, tell } from './store';

/** Whether there is enough to look for, and it hasn't been looked for yet. */
export const findable = (s: Site) => !!s.address.trim() || (!!s.venue.trim() && !!s.city.trim() && !atHome(s.venue));
export const unseen = (s: Site) => s.draw !== 'none' && findable(s) && s.map.at !== whereOf(s);

let busy = '';
/** Looks the address up. `nth` asks for another building near the same spot. */
export async function find(nth = 0, loud = false): Promise<void> {
  const s = S.book.site, at = whereOf(s), key = `${at} ${nth}`; if (busy === key || !findable(s)) return; busy = key;
  try {
    const res = await fetch('/api/ground', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ venue: s.venue, address: s.address, city: s.city, nth }) }), out = (await res.json().catch(() => ({}))) as { data?: string; name?: string; lat?: number; built?: boolean; error?: string; missing?: boolean };
    if (whereOf(S.book.site) !== at) return;
    if (!res.ok || !out.data) { if (out.missing) put({ map: spot({ at }) }); if (loud) tell(out.error || 'We couldn’t reach the map just now. Try again in a moment.', { bad: true }); return; }
    put({ map: spot({ at, name: out.name, data: out.data, lat: out.lat, nth }) });
    if (!nth) tell(`We found ${out.name || 'it'} and drew it.`, { act: ['Not the right place', () => put({ map: { ...S.book.site.map, off: true } })], for: 9000 });
  } catch { if (loud) tell('You seem to be offline. Try again in a moment.', { bad: true }); } finally { if (busy === key) busy = ''; }
}
