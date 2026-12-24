import type { SiteRow } from '../../server/access';
import { db, eq, DbError } from '../../server/db';
import { Fail, asEmail, isEmail, readBody, route, text, type Dict } from '../../server/http';
import { ipOf, limit } from '../../server/limit';
import { factsOf, hostLetter, muted, optedOut, ourLetter, send, stopLink } from '../../server/mail';
import { originOf, sitePath } from '../../server/origin';
import { fromColumns } from '../../server/rows';
import { randomToken } from '../../server/token';
import { visit } from '../../server/visit';
import { occasion } from '../../lib/occasions';
import { title, type Site } from '../../lib/site';
import type { Guest } from '../../lib/book';
export const prerender = false;

const plain = (s: string) => s.normalize('NFKD').replace(/[\u0300-\u036f]/g, '').toLowerCase().replace(/[^a-z0-9]+/g, ' ').trim();
const replied = (r: Dict) => !!r.responded_at || !['pending', null, ''].includes(r.status as string | null);

/** Which row is this? The personal link says so; otherwise a name on the
 *  list who hasn't answered, or the same name and email as before. */
async function whose(row: SiteRow, token: string, name: string, email: string): Promise<Dict | null> {
  if (token) { const g = await db.one<Dict>('guests', { site_id: eq(row.id), passport_token: eq(token) }); if (g) return g; }
  const first = plain(name).split(' ')[0];
  const near = await db.list<Dict>('guests', { site_id: eq(row.id), name: `ilike.*${first.replace(/[*,()"\\]/g, '')}*`, limit: 300 });
  const same = near.filter((g) => plain(String(g.name)) === plain(name));
  const mine = same.find((g) => email && String(g.email ?? '').toLowerCase() === email);
  if (mine) return mine;
  const waiting = same.filter((g) => !replied(g));
  return waiting.length === 1 && (!waiting[0].email || !email || waiting[0].email === email) ? waiting[0] : null;
}

export const POST = route(async ({ request, cookies }) => {
  const body = await readBody(request, 20_000), slug = text(body.slug, 80), token = text(body.token, 80);
  if (text(body.website)) return { ok: true }; // A field people can't see; only robots fill it in.
  await limit(`rsvp:${ipOf(request)}`, 25, 600, 'That’s a lot of replies in a row. Give it ten minutes and try again.');
  const v = await visit(slug, cookies, token);
  if (!v || v.state !== 'open') throw new Fail(404, 'This page isn’t taking replies right now.');
  const { row, site } = v, name = text(body.name, 120), email = asEmail(body.email), coming = body.status === 'attending';
  if (!name) throw new Fail(400, 'Add your name so the hosts know who replied.');
  if (!coming && body.status !== 'declined') throw new Fail(400, 'Choose whether you can come.');
  if (email && !isEmail(email)) throw new Fail(400, 'That email address doesn’t look right.');

  const old = await whose(row, token, name, email), now = new Date().toISOString();
  const plus = coming && (site.plusOnes || old?.plus_one_allowed === true) ? text(body.plusName, 120) : '';
  const said = {
    status: coming ? 'attending' : 'declined', attending: coming, responded_at: now, plus_one: !!plus, plus_one_name: plus || null,
    ...(coming ? { meal_preference: text(body.meal, 80) || null, dietary_restrictions: text(body.diet, 300) || null, song_request: text(body.song) || null } : { table_name: null }),
    message: text(body.message, 1000) || (old?.message ?? null),
  };
  const write = (withEmail: boolean): Promise<Dict[]> => {
    const at = withEmail && email && !(old?.email && old.email !== email && !token) ? { email } : {};
    return old ? db.update('guests', { id: eq(old.id as string) }, { ...said, ...at, ...(old.passport_token ? {} : { passport_token: randomToken() }) }) : db.insert('guests', { site_id: row.id, name, passport_token: randomToken(), ...said, ...at });
  };
  // Two people sharing one address: keep the reply, leave the address with whoever had it.
  const [saved] = await write(true).catch((err) => { if (err instanceof DbError && err.code === '23505') return write(false); throw err; });
  const guest = fromColumns('guests', saved) as unknown as Guest, known = !old || !!token;
  await tell(request, row, site, guest, email).catch((err) => console.error('[rsvp mail]', err));
  // Someone matched by name alone is thanked, but not handed the personal link.
  return { ok: true, token: known ? guest.token : undefined };
});

async function tell(request: Request, row: SiteRow, site: Site, g: Guest, email: string) {
  const origin = originOf(request), here = `${origin}${sitePath(site.occasion, row.subdomain)}`, host = (row.creator_email ?? '').toLowerCase(), coming = g.status === 'attending';
  const gentle = occasion(site.occasion).tone === 'gentle', clean = (s: string) => s.replace(/https?:\S+|[<>]/g, '').slice(0, 60);
  const ok = async (key: string, max: number) => limit(key, max, 86400).then(() => true, () => false);
  if (host && (await ok(`tell:${row.id}`, 40)) && !(await muted(host, row.id))) {
    const lines = [g.plusName && `Bringing ${clean(g.plusName)}`, g.meal && `Eating: ${clean(g.meal)}`, g.diet && `Can’t eat: ${clean(g.diet)}`, g.song && `Song: ${clean(g.song)}`].filter(Boolean) as string[];
    await send([ourLetter(host, `${clean(g.name)} ${coming ? 'is coming' : 'can’t make it'}`, { kicker: title(site), head: `${clean(g.name)} ${coming ? 'is coming' : 'can’t make it'}`, words: g.message || (coming ? 'One more chair.' : 'They sent their reply just now.'), facts: lines, button: ['Open the guest list', `${origin}/plan/guests?e=${row.id}`], unsubscribe: stopLink(origin, host, row.id, 'replies') })]);
  }
  if (email && coming && g.email === email && (await ok(`thank:${email}`, 4)) && !(await optedOut([email], row.id)).size) {
    await send([hostLetter(site, email, gentle ? `${title(site)}: the details` : `You’re on the list: ${title(site)}`, {
      head: gentle ? 'Thank you' : 'See you there', words: gentle ? 'We’ll be glad to have you with us. Here is where and when.' : 'Your reply is in. Here is where and when, so you have it to hand.', facts: factsOf(site),
      button: ['See the site', `${here}?g=${g.token}`], after: `Plans change. If yours do, the same link lets you change your reply.\n\nAdd it to your calendar: ${here}/day.ics`, unsubscribe: stopLink(origin, email, row.id, 'guest'),
    }, host || undefined)]);
  }
}
