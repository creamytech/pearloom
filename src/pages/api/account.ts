import { need } from '../../server/access';
import { credentials, isConfirmed, passwordProblem, signIn, signOut } from '../../server/auth';
import { readBook } from '../../server/book';
import { db, eq } from '../../server/db';
import { eraseAccount } from '../../server/erase';
import { Fail, asEmail, readBody, route, text } from '../../server/http';
import { ipOf, limit } from '../../server/limit';
import { planOf } from '../../server/plan';
import { LOCKED } from '../../server/auth';
import { checkPassword, hashPassword } from '../../server/token';
import type { SiteRow } from '../../server/access';
export const prerender = false;

export const GET = route(async ({ cookies, url }) => {
  const user = await need(cookies);
  if (url.searchParams.has('export')) {
    await limit(`export:${user.email}`, 6, 3600);
    const sites = await db.list<SiteRow>('sites', { creator_email: eq(user.email) });
    const all = { account: user, plan: await planOf(user.email), exportedAt: new Date().toISOString(), events: await Promise.all(sites.map((s) => readBook(s, 'owner'))) };
    return new Response(JSON.stringify(all, null, 2), { headers: { 'Content-Type': 'application/json', 'Content-Disposition': 'attachment; filename="pearloom.json"', 'Cache-Control': 'no-store' } });
  }
  const c = await credentials(user.email);
  return { user, plan: await planOf(user.email), password: !!c && c.password_hash !== LOCKED, confirmed: await isConfirmed(user.email) };
});
export const PATCH = route(async ({ cookies, request }) => {
  const user = await need(cookies), body = await readBody(request, 4000);
  await limit(`account:${user.email}`, 20, 3600);
  if (typeof body.name === 'string') {
    const name = text(body.name, 80);
    await db.upsert('user_preferences', { email: user.email, display_name: name || null }, 'email');
    await signIn(cookies, { email: user.email, name });
    return { user: { ...user, name } };
  }
  const next = String(body.password ?? ''), c = await credentials(user.email);
  if (passwordProblem(next)) throw new Fail(400, passwordProblem(next));
  if (c && c.password_hash !== LOCKED && !(await checkPassword(String(body.current ?? ''), c.password_hash))) throw new Fail(403, 'Your current password isn’t right.');
  const password_hash = await hashPassword(next);
  if (c) await db.update('account_credentials', { email: eq(user.email) }, { password_hash });
  else await db.insert('account_credentials', { email: user.email, password_hash, display_name: user.name || null, email_verified_at: new Date().toISOString() });
  await signIn(cookies, user);
});
export const DELETE = route(async ({ cookies, request }) => {
  const user = await need(cookies), body = await readBody(request, 4000);
  if (asEmail(body.email) !== user.email) throw new Fail(400, 'Type your email address exactly to confirm.');
  await eraseAccount(user.email, ipOf(request));
  signOut(cookies);
});
