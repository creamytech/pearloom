import type { APIRoute } from 'astro';
import { ours } from '../server/card';
import { cut, own } from '../server/still';
export const GET: APIRoute = async () => new Response(ours(await cut((await own('/photos/vest.webp'))!, 1000, 1260, '50 30')) as BodyInit, { headers: { 'Content-Type': 'image/png' } });
