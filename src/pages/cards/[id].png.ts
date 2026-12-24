// The same card for each look, built once: used by the gallery's links.
import type { APIRoute } from 'astro';
import { LOOKS } from '../../lib/looks';
import { sampleSite } from '../../lib/site';
import { card, type Art } from '../../server/card';
import { cover, own } from '../../server/still';
import sharp from 'sharp';
export const getStaticPaths = () => LOOKS.map((l) => ({ params: { id: l.id } }));
export const GET: APIRoute = async ({ params }) => {
  const s = sampleSite(params.id), pic = await own(s.cover || `/scenes/card-${params.id}.webp`), art: Art = !pic ? null : s.cover ? await cover(s, pic) : { bytes: await sharp(pic).png().toBuffer(), type: 'image/png' };
  return new Response(card(s, undefined, art) as BodyInit, { headers: { 'Content-Type': 'image/png' } });
};
