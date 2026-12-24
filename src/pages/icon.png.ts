// The mark for a phone's home screen, on its own patch of sky.
import type { APIRoute } from 'astro';
import { readFileSync } from 'node:fs';
import { icon } from '../server/card';
export const GET: APIRoute = () => new Response(icon(readFileSync('public/mark.svg', 'utf8')) as BodyInit, { headers: { 'Content-Type': 'image/png' } });
