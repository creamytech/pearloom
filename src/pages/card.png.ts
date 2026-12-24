// The host's own names in any look, for choosing between them.
import type { APIRoute } from 'astro';
import { colorway, look } from '../lib/looks';
import { blankSite } from '../lib/site';
import { card } from '../server/card';
import { ipOf, limit } from '../server/limit';
import { route } from '../server/http';
export const prerender = false;
export const GET: APIRoute = route(async ({ url, request }) => {
  await limit(`card:${ipOf(request)}`, 400, 300);
  const q = (k: string, n = 60) => (url.searchParams.get(k) ?? '').slice(0, n), l = look(q('look'));
  const s = { ...blankSite(q('for') || 'wedding', q('a'), q('b')), date: q('date', 10), city: q('at'), look: l.id, colorway: colorway(l, q('color')).id };
  return new Response(card(s, 480) as BodyInit, { headers: { 'Content-Type': 'image/png', 'Cache-Control': 'public, max-age=86400, s-maxage=86400' } });
});
