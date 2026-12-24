import { db, eq } from '../../server/db';
import { Fail, asEmail, isEmail, readBody, route, text } from '../../server/http';
import { ipOf, limit } from '../../server/limit';
export const prerender = false;
export const POST = route(async ({ request }) => {
  const body = await readBody(request, 4000), email = asEmail(body.email);
  await limit(`news:${ipOf(request)}`, 10, 3600);
  if (!isEmail(email)) throw new Fail(400, 'That email address doesn’t look right.');
  if (!(await db.one('newsletter_subscribers', { email: eq(email), select: 'id' }))) await db.insert('newsletter_subscribers', { email, source: text(body.source, 40) || 'soon' });
});
