import { Fail, readBody, route, text } from '../../server/http';
import { groundOf } from '../../server/ground';
import { ipOf, limit } from '../../server/limit';
export const prerender = false;

/** An address in, the lie of the land out. Nothing about who asked goes any further. */
export const POST = route(async ({ request }) => {
  const body = await readBody(request, 4000), where = { venue: text(body.venue, 160), address: text(body.address, 200), city: text(body.city, 120) }, nth = Math.max(0, Math.min(12, Math.trunc(Number(body.nth) || 0)));
  if (!where.address && !(where.venue && where.city)) throw new Fail(400, 'Add the name of the place and the town it’s in.');
  const ip = ipOf(request); await limit(`ground:${ip}`, 12, 60, 'Give it a minute, then try again.'); await limit(`ground-day:${ip}`, 80, 86400, 'That’s a lot of places for one day. More tomorrow.');
  const found = await groundOf(where, nth).catch((err) => { if (err instanceof Fail) throw err; console.error('[ground]', err); throw new Fail(502, 'We couldn’t reach the map just now. Try again in a moment.'); });
  if (!found) throw new Fail(404, 'We couldn’t find that on the map. Try adding the street or the town.', { missing: true });
  return found;
});
