import type { APIRoute } from 'astro';
import { ours } from '../server/card';
import { still } from '../server/still';
export const GET: APIRoute = async () => new Response(ours(await still('card-home')) as BodyInit, { headers: { 'Content-Type': 'image/png' } });
