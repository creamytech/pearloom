// Letters to guests: save the date, invitation, reminder, news, thanks.
import { siteFor } from '../../../../server/access';
import { isConfirmed } from '../../../../server/auth';
import { siteOf } from '../../../../server/book';
import { db, eq, inList } from '../../../../server/db';
import { LETTERS, letter, type LetterKind } from '../../../../server/letters';
import { canMail, optedOut, send, stopLink } from '../../../../server/mail';
import { originOf, sitePath } from '../../../../server/origin';
import { visibilityOf } from '../../../../server/visibility';
import { Fail, isEmail, isUuid, readBody, route, text, type Dict } from '../../../../server/http';
import { limit } from '../../../../server/limit';
import { randomToken } from '../../../../server/token';
export const prerender = false;

export const POST = route(async (ctx) => {
  const { site: row, user } = await siteFor(ctx, 'guest-manager');
  const body = await readBody(ctx.request, 60_000), kind = text(body.kind) as LetterKind, note = text(body.note, 2000), site = siteOf(row), origin = originOf(ctx.request);
  if (!LETTERS.includes(kind)) throw new Fail(400, 'Choose what to send.');
  if (kind === 'update' && !note) throw new Fail(400, 'Write the news first.');
  const link = (token = '') => `${origin}${sitePath(site.occasion, row.subdomain)}${token ? `?g=${token}` : ''}`;
  if (body.preview) return { ...letter(kind, site, { name: 'Sam Rivera', email: user.email }, note, link(), '#'), to: undefined };
  if (!canMail()) throw new Fail(503, 'Email isn’t switched on here yet. You can still copy each guest’s link and send it yourself.');
  if (!(await isConfirmed(user.email))) throw new Fail(403, 'Confirm your own email address first. We can send the link again.', { confirm: true });
  await limit(`send:${user.email}`, 120, 3600, 'That’s a lot of letters for one hour. Try the rest a little later.');
  const stop = (email: string) => stopLink(origin, email, row.id, 'guest');
  if (body.test) {
    if (!(await send([letter(kind, site, { name: user.name || 'You', email: user.email }, note, link(), stop(user.email), user.email)]))) throw new Fail(502, 'The test didn’t go out. Try again in a minute.');
    return { sent: 1 };
  }
  if (visibilityOf(row.ai_manifest) === 'draft') throw new Fail(409, 'Publish the site first, so the link in the letter opens.', { publish: true });
  const ids = (Array.isArray(body.ids) ? body.ids : []).filter(isUuid).slice(0, 50);
  const guests = ids.length ? await db.list<Dict>('guests', { site_id: eq(row.id), id: inList(ids) }) : [];
  const out = await optedOut(guests.map((g) => String(g.email ?? '')).filter(Boolean), row.id);
  const good = guests.filter((g) => isEmail(String(g.email ?? '')) && !out.has(String(g.email).toLowerCase()));
  for (const g of good) if (!g.passport_token) { g.passport_token = randomToken(); await db.update('guests', { id: eq(g.id as string) }, { passport_token: g.passport_token }); }
  const sent = good.length ? await send(good.map((g) => letter(kind, site, { name: String(g.name), email: String(g.email) }, note, link(String(g.passport_token)), stop(String(g.email)), user.email))) : 0;
  if (good.length && !sent) throw new Fail(502, 'The letters didn’t go out. Nothing was sent; try again in a minute.');
  const now = new Date().toISOString();
  if (sent) await db.update('guests', { site_id: eq(row.id), id: inList(good.map((g) => g.id as string)) }, { email_sent_at: now });
  return { sent, skipped: ids.length - good.length, at: now, ids: good.map((g) => g.id) };
});
