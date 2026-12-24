// Photos. Cloudflare R2 where it is set up, Supabase Storage otherwise.
import sharp from 'sharp';
import { sizeName } from '../lib/shape';
import { AwsClient } from 'aws4fetch';
import { env } from './env';
import { Fail } from './http';
import { randomToken } from './token';

const TYPES: [test: (b: Uint8Array) => boolean, type: string, ext: string][] = [
  [(b) => b[0] === 0xff && b[1] === 0xd8 && b[2] === 0xff, 'image/jpeg', 'jpg'],
  [(b) => b[0] === 0x89 && b[1] === 0x50 && b[2] === 0x4e && b[3] === 0x47, 'image/png', 'png'],
  [(b) => String.fromCharCode(...b.slice(0, 4), ...b.slice(8, 12)) === 'RIFFWEBP', 'image/webp', 'webp'],
];
const MAX = 4_200_000;

const bucket = () => env('R2_BUCKET_NAME') || 'pearloom-assets';
const useR2 = () => !!(env('CLOUDFLARE_ACCOUNT_ID') && env('R2_ACCESS_KEY_ID') && env('R2_SECRET_ACCESS_KEY') && env('NEXT_PUBLIC_R2_PUBLIC_URL'));
const r2 = () => new AwsClient({ accessKeyId: env('R2_ACCESS_KEY_ID'), secretAccessKey: env('R2_SECRET_ACCESS_KEY'), service: 's3', region: 'auto' });
const r2Url = (key = '') => `https://${env('CLOUDFLARE_ACCOUNT_ID')}.r2.cloudflarestorage.com/${bucket()}/${key}`;
const supa = (path: string, init: RequestInit) => fetch(`${env('NEXT_PUBLIC_SUPABASE_URL')}/storage/v1/${path}`, { ...init, headers: { Authorization: `Bearer ${env('SUPABASE_SERVICE_ROLE_KEY')}`, apikey: env('SUPABASE_SERVICE_ROLE_KEY'), ...init.headers } });

/** The file's own first bytes decide what it is, not its name. */
export async function readPhoto(request: Request) {
  if (Number(request.headers.get('content-length') ?? 0) > MAX) throw new Fail(413, 'That photo is too large to send.');
  const bytes = new Uint8Array(await request.arrayBuffer());
  if (bytes.length > MAX) throw new Fail(413, 'That photo is too large to send.');
  const kind = TYPES.find(([test]) => test(bytes));
  if (!kind) throw new Fail(415, 'Use a JPEG, PNG or WebP photo.');
  return { bytes, type: kind[1], ext: kind[2] };
}
/** A browser saves the see-through part of a drawing perfectly, which doubles its weight for nothing anyone can see. */
export async function lighter<T extends { bytes: Uint8Array; type: string }>(photo: T): Promise<T> {
  if (photo.type !== 'image/webp') return photo;
  try { const pic = sharp(photo.bytes, { limitInputPixels: 5e7 }); if (!(await pic.metadata()).hasAlpha) return photo; const bytes = new Uint8Array(await pic.webp({ quality: 84, alphaQuality: 72, effort: 4 }).toBuffer()); return bytes.length < photo.bytes.length ? { ...photo, bytes } : photo; }
  catch (err) { console.warn('[photo] kept as it came', err); return photo; }
}
export async function keepPhoto(folder: string, photo: Awaited<ReturnType<typeof readPhoto>>): Promise<string> {
  const key = `${folder}${randomToken(12)}${sizeName(photo.bytes)}.${photo.ext}`, headers = { 'Content-Type': photo.type, 'Cache-Control': 'public, max-age=31536000, immutable' };
  const body = photo.bytes as BodyInit;
  const res = useR2() ? await r2().fetch(r2Url(key), { method: 'PUT', body, headers }) : await supa(`object/photos/${key}`, { method: 'POST', body, headers });
  if (!res.ok) throw new Error(`photo store said ${res.status}: ${(await res.text()).slice(0, 200)}`);
  return useR2() ? `${env('NEXT_PUBLIC_R2_PUBLIC_URL').replace(/\/$/, '')}/${key}` : `${env('NEXT_PUBLIC_SUPABASE_URL')}/storage/v1/object/public/photos/${key}`;
}
/** Was this picture kept by us, under this event? */
export const isKept = (siteId: string, url: string) => keyOf(url).startsWith(`sites/${siteId}/`) && !keyOf(url).includes('..');
const keyOf = (url: string) => /(?:^|\/)(sites\/[0-9a-f-]{36}\/[\w./-]+)$/.exec(url)?.[1] ?? '';
/** One of our own kept pictures, for drawing on. Never follows a link to anywhere else. */
export async function readKept(url: string): Promise<{ bytes: Uint8Array; type: string } | null> {
  const key = keyOf(url); if (!key || key.includes('..')) return null;
  try {
    const signal = AbortSignal.timeout(2500), res = useR2() ? await r2().fetch(r2Url(key), { signal }) : await supa(`object/photos/${key}`, { signal }); if (!res.ok) return null;
    const bytes = new Uint8Array(await res.arrayBuffer()), kind = TYPES.find(([test]) => test(bytes)); return kind && bytes.length < 3e6 ? { bytes, type: kind[1] } : null;
  } catch { return null; }
}
/** Only ever touches files kept under this event. */
export async function dropPhoto(siteId: string, url: string) {
  const key = keyOf(url);
  if (key.startsWith(`sites/${siteId}/`) && !key.includes('..')) await dropKeys([key]);
}
async function dropKeys(keys: string[]) {
  if (useR2()) for (const key of keys) await r2().fetch(r2Url(key), { method: 'DELETE' });
  else if (keys.length) await supa('object/photos', { method: 'DELETE', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ prefixes: keys }) });
}
export async function dropFolder(prefix: string) {
  try {
    if (useR2()) {
      for (let token = ''; ;) {
        const res = await r2().fetch(`${r2Url()}?${new URLSearchParams({ 'list-type': '2', prefix, ...(token ? { 'continuation-token': token } : {}) })}`);
        const xml = await res.text();
        await dropKeys([...xml.matchAll(/<Key>([^<]+)<\/Key>/g)].map((m) => m[1]));
        token = /<NextContinuationToken>([^<]+)</.exec(xml)?.[1] ?? '';
        if (!token) return;
      }
    }
    for (const sub of ['', 'guests/']) {
      const res = await supa('object/list/photos', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ prefix: prefix + sub, limit: 1000 }) });
      const rows = (await res.json().catch(() => [])) as { name: string; id: string | null }[];
      if (Array.isArray(rows)) await dropKeys(rows.filter((r) => r.id !== null).map((r) => prefix + sub + r.name));
    }
  } catch (err) { console.error('[files] could not clear', prefix, err); }
}
