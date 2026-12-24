import type { APIRoute } from 'astro';
import { readFileSync } from 'node:fs';
import { ours } from '../server/card';
export const GET: APIRoute = () => new Response(ours({ bytes: readFileSync('public/scenes/home-hill.webp'), type: 'image/webp' }) as BodyInit, { headers: { 'Content-Type': 'image/png' } });
