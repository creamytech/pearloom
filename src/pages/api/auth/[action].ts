import type { APIContext } from 'astro';
import { LOCKED, accountExists, credentials, currentUser, passwordProblem, remember, signIn, signOut } from '../../../server/auth';
import { need } from '../../../server/access';
import { db, eq, hasDb } from '../../../server/db';
import { env } from '../../../server/env';
import { Fail, asEmail, isEmail, readBody, route, text, type Dict } from '../../../server/http';
import { ipOf, limit } from '../../../server/limit';
import { canMail, ourLetter, send } from '../../../server/mail';
import { originOf } from '../../../server/origin';
import { checkPassword, hashPassword, randomToken, same, seal, sha256 } from '../../../server/token';
export const prerender = false;

const google = () => !!(env('GOOGLE_CLIENT_ID') && env('GOOGLE_CLIENT_SECRET'));
const verifyMail = (ctx: APIContext, email: string) => send([ourLetter(email, 'Confirm your email', {
  head: 'Is this you?', words: 'Confirm your email and you can start sending invitations from Pearloom.', button: ['Yes, that’s me', `${originOf(ctx.request)}/api/auth/verify?t=${seal('verify', { e: email }, 14 * 86400)}`],
  after: 'If you didn’t make an account, ignore this and nothing will happen.',
})]);

const actions: Record<string, (ctx: APIContext, body: Dict) => unknown> = {
  async signup(ctx, body) {
    const email = asEmail(body.email), name = text(body.name, 80), password = String(body.password ?? '');
    await limit(`signup:${ipOf(ctx.request)}`, 10, 3600);
    if (!isEmail(email)) throw new Fail(400, 'That email address doesn’t look right.', { field: 'email' });
    if (passwordProblem(password)) throw new Fail(400, passwordProblem(password), { field: 'password' });
    // An address that already has anything under it is never handed over
    // to whoever types it first.
    const known = await accountExists(email);
    if (known.credentials && (await checkPassword(password, known.credentials.password_hash))) { await signIn(ctx.cookies, { email, name: known.credentials.display_name || name }); return { ok: true }; }
    if (known.any) throw new Fail(409, known.credentials ? 'You already have an account. Sign in instead.' : 'This address already has an account that signs in with Google. Use the Google button, or reset your password to add one.', { exists: true });
    await db.insert('account_credentials', { email, password_hash: await hashPassword(password), display_name: name || null });
    await remember(email, name);
    await signIn(ctx.cookies, { email, name });
    await verifyMail(ctx, email).catch((err) => console.error('[verify]', err));
    return { ok: true };
  },
  async login(ctx, body) {
    const email = asEmail(body.email), password = String(body.password ?? '').slice(0, 300);
    await limit(`login:${ipOf(ctx.request)}`, 30, 900); await limit(`login:${email}`, 10, 900, 'Too many tries. Wait fifteen minutes, or reset your password.');
    const c = isEmail(email) ? await credentials(email) : null;
    if (!(await checkPassword(password, c?.password_hash))) throw new Fail(401, 'That email and password don’t match.');
    await signIn(ctx.cookies, { email, name: (await remember(email, c!.display_name ?? '')) || '' });
    await db.update('account_credentials', { email: eq(email) }, { last_login_at: new Date().toISOString() });
    return { ok: true };
  },
  logout(ctx) { signOut(ctx.cookies); return { ok: true }; },
  async forgot(ctx, body) {
    const email = asEmail(body.email);
    await limit(`forgot:${ipOf(ctx.request)}`, 10, 3600); await limit(`forgot:${email}`, 4, 3600);
    if (!canMail()) throw new Fail(503, 'Email isn’t switched on here yet. Write to hello@pearloom.com and a person will help.');
    // The answer is the same whether or not there is an account.
    if (isEmail(email) && (await accountExists(email)).any) {
      const token = randomToken(), reset = { reset_token_hash: sha256(token), reset_expires_at: new Date(Date.now() + 3600_000).toISOString() };
      const [row] = await db.update('account_credentials', { email: eq(email) }, reset);
      // Signed up with Google: a locked row until a password is chosen.
      if (!row) await db.insert('account_credentials', { email, password_hash: LOCKED, email_verified_at: new Date().toISOString(), ...reset });
      await send([ourLetter(email, 'Choose a new password', { head: 'A new password', words: 'This link works once, for the next hour.', button: ['Choose a password', `${originOf(ctx.request)}/reset?e=${encodeURIComponent(email)}&t=${token}`], after: 'If you didn’t ask for this, you can ignore it. Your password stays the same.' })]);
    }
    return { ok: true };
  },
  async reset(ctx, body) {
    const email = asEmail(body.email), token = text(body.token, 100), password = String(body.password ?? '');
    await limit(`reset:${ipOf(ctx.request)}`, 20, 3600);
    if (passwordProblem(password)) throw new Fail(400, passwordProblem(password), { field: 'password' });
    const c = isEmail(email) ? await credentials(email) : null;
    if (!c?.reset_token_hash || !c.reset_expires_at || Date.parse(c.reset_expires_at) < Date.now() || !same(c.reset_token_hash, sha256(token))) throw new Fail(400, 'That link has expired. Ask for a new one.');
    // Opening the link proves the address, so it counts as confirmed.
    await db.update('account_credentials', { email: eq(email) }, { password_hash: await hashPassword(password), reset_token_hash: null, reset_expires_at: null, email_verified_at: c.email_verified_at ?? new Date().toISOString() });
    await signIn(ctx.cookies, { email, name: await remember(email, c.display_name ?? '') });
    return { ok: true };
  },
  async confirm(ctx) {
    const user = await need(ctx.cookies);
    await limit(`verify:${user.email}`, 5, 3600);
    if (!(await verifyMail(ctx, user.email))) throw new Fail(503, 'The email didn’t go out. Try again in a few minutes.');
    return { ok: true };
  },
};
export const POST = route(async (ctx) => {
  const action = actions[ctx.params.action ?? ''];
  if (!action || !Object.hasOwn(actions, ctx.params.action!)) throw new Fail(404, 'Not found.');
  return action(ctx, await readBody(ctx.request, 10_000));
});
export const GET = route(async (ctx) => {
  if (ctx.params.action !== 'me') throw new Fail(404, 'Not found.');
  const user = hasDb() ? await currentUser(ctx.cookies) : null;
  return { user, google: google(), accounts: hasDb() };
});
