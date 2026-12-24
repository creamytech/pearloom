import type { APIRoute } from 'astro';
import { ours } from '../server/card';
export const GET: APIRoute = () => new Response(ours() as BodyInit, { headers: { 'Content-Type': 'image/png' } });
