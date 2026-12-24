// Photos from guests, on the day and after. The host sees each one first.
import { db, eq } from '../../../server/db';
import { keepPhoto, readPhoto } from '../../../server/files';
import { Fail, route, text } from '../../../server/http';
import { ipOf, limit } from '../../../server/limit';
import { allow } from '../../../server/plan';
import { visit } from '../../../server/visit';
export const prerender = false;
export const POST = route(async ({ params, request, cookies, url }) => {
  await limit(`photo:${ipOf(request)}`, 60, 3600);
  const v = await visit(params.slug ?? '', cookies, text(url.searchParams.get('g'), 80));
  if (!v || v.state !== 'open') throw new Fail(404, 'This page isn’t taking photos right now.');
  const have = await db.count('guest_photos', { site_id: eq(v.row.id) });
  await allow(v.row.creator_email!, 'photos', have + 1, v.site.occasion).catch(() => { throw new Fail(409, 'The album is full. Send this one to the host directly.'); });
  const link = await keepPhoto(`sites/${v.row.id}/guests/`, await readPhoto(request));
  await db.insert('guest_photos', { site_id: v.row.id, uploader_name: v.guest?.name || text(url.searchParams.get('by'), 80) || 'A guest', guest_id: v.guest?.id ?? null, url: link, status: 'pending' });
});
