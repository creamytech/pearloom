// Before launch, only the marketing pages are open. SITE_GATE_ENABLED=false
// opens everything. Vercel's own preview links are already private.
import { createHash } from 'node:crypto';
import { env, secret } from './env';
export const GATE_COOKIE = 'pl-early';
export const gateWord = () => env('SITE_GATE_PASSWORD') || 'pearloomtester';
export const gateOpen = () => env('SITE_GATE_ENABLED') === 'false' || env('VERCEL_ENV') === 'preview';
export const gateToken = () => createHash('sha256').update(`${gateWord()}:${secret()}`).digest('hex').slice(0, 32);
