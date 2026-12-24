import { need } from '../../server/access';
import { db, eq } from '../../server/db';
import { Fail, readBody, route, text } from '../../server/http';
import { limit } from '../../server/limit';
export const prerender = false;
export const POST = route(async ({ cookies, request }) => {
  const user = await need(cookies);
  await limit(`join:${user.email}`, 20, 3600);
  const token = text((await readBody(request, 4000)).token, 80);
  const now = new Date().toISOString();
  // Claimed in one step, so a link can't be used by two people at once.
  const [invite] = /^[\w-]{16,80}$/.test(token) ? await db.update<{ site_id: string; role: string; invited_by: string }>('cohost_invites', { token: eq(token), accepted_at: 'is.null', expires_at: `gt.${now}` }, { accepted_at: now, accepted_email: user.email }) : [];
  if (!invite) throw new Fail(410, 'This invitation has been used or has run out. Ask for a new one.');
  if (invite.invited_by !== user.email) await db.upsert('cohosts', { site_id: invite.site_id, email: user.email, role: invite.role, invited_by: invite.invited_by }, 'site_id,email');
  return { id: invite.site_id };
});
