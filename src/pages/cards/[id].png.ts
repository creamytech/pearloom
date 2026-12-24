// The same card for each look, built once: used by the gallery's links.
import type { APIRoute } from 'astro';
import { LOOKS } from '../../lib/looks';
import { sampleSite } from '../../lib/site';
import { card } from '../../server/card';
export const getStaticPaths = () => LOOKS.map((l) => ({ params: { id: l.id } }));
export const GET: APIRoute = ({ params }) => new Response(card(sampleSite(params.id)) as BodyInit, { headers: { 'Content-Type': 'image/png' } });
