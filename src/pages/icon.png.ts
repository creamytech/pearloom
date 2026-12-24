// The pear for a phone's home screen, on its own patch of green.
import type { APIRoute } from 'astro';
import { icon } from '../server/card';
export const GET: APIRoute = () => new Response(icon() as BodyInit, { headers: { 'Content-Type': 'image/png' } });
