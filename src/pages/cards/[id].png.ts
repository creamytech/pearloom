// The same card for each look, built once: used by the gallery's links.
import type { APIRoute } from 'astro';
import { LOOKS } from '../../lib/looks';
import { sampleSite } from '../../lib/site';
import { card } from '../../server/card';
import { still } from '../../server/still';
export const getStaticPaths = () => LOOKS.map((l) => ({ params: { id: l.id } }));
export const GET: APIRoute = async ({ params }) => new Response(card(sampleSite(params.id), undefined, await still(`card-${params.id}`)) as BodyInit, { headers: { 'Content-Type': 'image/png' } });
