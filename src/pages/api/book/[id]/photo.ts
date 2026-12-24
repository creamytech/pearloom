import { siteFor } from '../../../../server/access';
import { db, eq } from '../../../../server/db';
import { dropPhoto, keepPhoto, lighter, readPhoto } from '../../../../server/files';
import { Fail, isUuid, readBody, route, text } from '../../../../server/http';
import { limit } from '../../../../server/limit';
export const prerender = false;

/** A host's own photo for the site. */
export const POST = route(async (ctx) => {
  const { site, user } = await siteFor(ctx, 'editor');
  await limit(`upload:${user.email}`, 600, 3600);
  return { url: await keepPhoto(`sites/${site.id}/`, await lighter(await readPhoto(ctx.request))) };
});
/** What guests sent in. */
export const GET = route(async (ctx) => {
  const { site } = await siteFor(ctx);
  const rows = await db.list<{ id: string; uploader_name: string; url: string; status: string; created_at: string }>('guest_photos', { site_id: `in.(${site.id},${site.subdomain})`, status: 'neq.rejected', order: 'created_at.desc', limit: 1000 });
  return { photos: rows.map((r) => ({ id: r.id, by: r.uploader_name, url: r.url, shown: r.status === 'approved' })) };
});
export const PATCH = route(async (ctx) => {
  const { site } = await siteFor(ctx, 'editor');
  const body = await readBody(ctx.request, 40_000), ids = (Array.isArray(body.ids) ? body.ids : []).filter(isUuid).slice(0, 200), to = text(body.to);
  if (!['approved', 'pending', 'remove'].includes(to)) throw new Fail(400, 'Nothing to do.');
  for (const id of ids) {
    const where = { id: eq(id), site_id: `in.(${site.id},${site.subdomain})` };
    const row = await db.one<{ url: string }>('guest_photos', where);
    if (!row) continue;
    if (to === 'remove') { await dropPhoto(site.id, row.url); await db.remove('guest_photos', where); }
    else await db.update('guest_photos', where, { status: to });
  }
});
