// The same card for each look, built once: used by the gallery's links.
import type { APIRoute } from 'astro';
import { existsSync, readFileSync } from 'node:fs';
import { LOOKS } from '../../lib/looks';
import { sampleSite } from '../../lib/site';
import { card } from '../../server/card';
export const getStaticPaths = () => LOOKS.map((l) => ({ params: { id: l.id } }));
export const GET: APIRoute = ({ params }) => {
  const at = `public/scenes/site-${params.id}-hero.webp`, art = existsSync(at) ? { bytes: readFileSync(at), type: 'image/webp' } : null;
  return new Response(card(sampleSite(params.id), undefined, art) as BodyInit, { headers: { 'Content-Type': 'image/png' } });
};
