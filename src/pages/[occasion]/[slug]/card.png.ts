import type { APIRoute } from 'astro';
import { card } from '../../../server/card';
import { readKept } from '../../../server/files';
import { cover } from '../../../server/still';
import { visit } from '../../../server/visit';
export const prerender = false;
export const GET: APIRoute = async ({ params, cookies }) => {
  const v = await visit(params.slug ?? '', cookies);
  if (!v || (v.state === 'draft' && !v.host)) return new Response('Not found', { status: 404 });
  const png = (b: Uint8Array) => new Response(b as BodyInit, { headers: { 'Content-Type': 'image/png', 'Cache-Control': v.state === 'draft' ? 'private, no-store' : 'public, max-age=300, s-maxage=300' } });
  // Behind a password, the preview says who and nothing else.
  if (v.visibility === 'password') return png(card({ ...v.site, date: '', city: '', venue: '' }));
  const s = v.site, photo = s.cover ? await readKept(s.cover) : null, art = (photo && (await cover(s, photo.bytes))) || (s.stills.card ? await readKept(s.stills.card) : null);
  return png(card(s, undefined, art));
};
