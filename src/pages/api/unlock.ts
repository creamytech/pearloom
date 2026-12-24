import { siteBySlug } from '../../server/access';
import { env, isProd } from '../../server/env';
import { Fail, readBody, route, text } from '../../server/http';
import { ipOf, limit } from '../../server/limit';
import { same, seal, sha256 } from '../../server/token';
import { passwordOf, visibilityOf } from '../../server/visibility';
import { doorCookie, doorKey } from '../../server/visit';
export const prerender = false;
export const POST = route(async ({ request, cookies }) => {
  const body = await readBody(request, 4000), row = await siteBySlug(text(body.slug, 80));
  await limit(`door:${ipOf(request)}`, 20, 600);
  const word = (s: string) => sha256(s.trim().toLowerCase());
  if (!row || visibilityOf(row.ai_manifest) !== 'password' || !same(word(text(body.password, 80)), word(passwordOf(row.ai_manifest)))) throw new Fail(401, 'That’s not it. Check the invitation, or ask the host.');
  cookies.set(doorCookie(row), seal('door', { k: doorKey(row) }, 60 * 86400), { path: '/', httpOnly: true, sameSite: 'lax', secure: isProd() && !env('INSECURE_COOKIES'), maxAge: 60 * 86400 });
});
