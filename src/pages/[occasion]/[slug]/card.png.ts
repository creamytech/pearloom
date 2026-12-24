import type { APIRoute } from 'astro';
import { card } from '../../../server/card';
import { readKept } from '../../../server/files';
import { visit } from '../../../server/visit';
export const prerender = false;
export const GET: APIRoute = async ({ params, cookies }) => {
  const v = await visit(params.slug ?? '', cookies);
  if (!v || (v.state === 'draft' && !v.host)) return new Response('Not found', { status: 404 });
  // Behind a password, the preview says who and nothing else.
  const png = v.visibility === 'password' ? card({ ...v.site, date: '', city: '', venue: '' }) : card(v.site, undefined, v.site.stills.card ? await readKept(v.site.stills.card) : null);
  return new Response(png as BodyInit, { headers: { 'Content-Type': 'image/png', 'Cache-Control': v.state === 'draft' ? 'private, no-store' : 'public, max-age=300, s-maxage=300' } });
};
