// The people planning together: a partner, a parent, a planner.
import type { APIContext } from 'astro';
import { siteFor, type Role } from '../../../../server/access';
import { siteOf } from '../../../../server/book';
import { db, eq } from '../../../../server/db';
import { Fail, asEmail, isEmail, readBody, route, text } from '../../../../server/http';
import { limit } from '../../../../server/limit';
import { ourLetter, send } from '../../../../server/mail';
import { allow } from '../../../../server/plan';
import { originOf } from '../../../../server/origin';
import { randomToken } from '../../../../server/token';
import { title } from '../../../../lib/site';
export const prerender = false;
interface Invite { token: string; role: Role; invited_email: string | null; expires_at: string; accepted_at: string | null }

async function everyone(ctx: APIContext, id: string, owner: string) {
  const [helpers, invites] = await Promise.all([
    db.list<{ email: string; role: Role }>('cohosts', { site_id: eq(id), select: 'email,role', order: 'joined_at.asc' }),
    db.list<Invite>('cohost_invites', { site_id: eq(id), accepted_at: 'is.null', expires_at: `gt.${new Date().toISOString()}`, order: 'created_at.asc' }),
  ]);
  return { owner, helpers, invites: invites.map((i) => ({ email: i.invited_email ?? '', role: i.role, link: `${originOf(ctx.request)}/join/${i.token}` })) };
}
export const GET = route(async (ctx) => { const { site } = await siteFor(ctx, 'owner'); return everyone(ctx, site.id, site.creator_email ?? ''); });
export const POST = route(async (ctx) => {
  const { site, user } = await siteFor(ctx, 'owner');
  await limit(`people:${user.email}`, 20, 3600);
  const body = await readBody(ctx.request, 4000), email = asEmail(body.email), role = text(body.role) as Role;
  if (!isEmail(email)) throw new Fail(400, 'That email address doesn’t look right.');
  if (email === user.email) throw new Fail(400, 'That’s you. You’re already in.');
  if (!['editor', 'guest-manager', 'viewer'].includes(role)) throw new Fail(400, 'Choose what they can do.');
  if (await db.one('cohosts', { site_id: eq(site.id), email: eq(email), select: 'email' })) { await db.update('cohosts', { site_id: eq(site.id), email: eq(email) }, { role }); return everyone(ctx, site.id, user.email); }
  await db.remove('cohost_invites', { site_id: eq(site.id), invited_email: eq(email), accepted_at: 'is.null' });
  const now = await everyone(ctx, site.id, user.email);
  await allow(user.email, 'helpers', now.helpers.length + now.invites.length + 1, site.ai_manifest.occasion);
  const token = randomToken(), who = title(siteOf(site)), from = user.name || user.email;
  await db.insert('cohost_invites', { token, site_id: site.id, role, invited_by: user.email, invited_email: email, expires_at: new Date(Date.now() + 14 * 86400_000).toISOString() });
  const mailed = await send([ourLetter(email, `${from} wants to plan with you`, { kicker: who, head: 'Plan it together', words: `${from} added you to ${who} on Pearloom. You’ll both see the same site, guest list and plans.`, button: ['Join in', `${originOf(ctx.request)}/join/${token}`], after: 'The link works for two weeks.' })]).catch(() => 0);
  return { ...(await everyone(ctx, site.id, user.email)), mailed: mailed > 0 };
});
export const DELETE = route(async (ctx) => {
  const { site, user } = await siteFor(ctx, 'owner');
  const email = asEmail((await readBody(ctx.request, 4000)).email);
  await db.remove('cohosts', { site_id: eq(site.id), email: eq(email) });
  await db.remove('cohost_invites', { site_id: eq(site.id), invited_email: eq(email) });
  return everyone(ctx, site.id, user.email);
});
