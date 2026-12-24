import { env, isProd } from '../../server/env';
import { GATE_COOKIE, gateToken, gateWord } from '../../server/gate';
import { Fail, readBody, route, text } from '../../server/http';
import { ipOf, limit } from '../../server/limit';
import { same, sha256 } from '../../server/token';
export const prerender = false;
export const POST = route(async ({ request, cookies }) => {
  await limit(`early:${ipOf(request)}`, 10, 600);
  if (!same(sha256(text((await readBody(request, 4000)).word, 100)), sha256(gateWord()))) throw new Fail(401, 'That’s not the word.');
  cookies.set(GATE_COOKIE, gateToken(), { path: '/', httpOnly: true, sameSite: 'lax', secure: isProd() && !env('INSECURE_COOKIES'), maxAge: 90 * 86400 });
});
