// Gets pictures ready for the card renderer, which can't open WebP.
import { readFile } from 'node:fs/promises';
import sharp from 'sharp';
import { look } from '../lib/looks';
import type { Site } from '../lib/site';
import type { Art } from './card';
/** A photo cut to a shape, keeping the point its owner said to keep, in one ink if that is the design. */
export async function cut(bytes: Uint8Array, w: number, h: number, focus = '', gray = false): Promise<Art> {
  try {
    const img = sharp(bytes, { limitInputPixels: 5e7 }).rotate(), { width = 0, height = 0 } = await img.metadata(); if (!width || !height) return null;
    const [x, y] = (focus || '50 40').split(' ').map((n) => Number(n) / 100), k = Math.max(w / width, h / height), rw = Math.max(w, Math.round(width * k)), rh = Math.max(h, Math.round(height * k));
    const at = img.resize(rw, rh, { fit: 'fill' }).extract({ left: Math.round((rw - w) * x), top: Math.round((rh - h) * y), width: w, height: h });
    return { bytes: await (gray ? at.grayscale() : at).jpeg({ quality: 84 }).toBuffer(), type: 'image/jpeg', photo: true };
  } catch { return null; }
}
export const cover = (s: Site, bytes: Uint8Array) => cut(bytes, 1200, 630, s.focus, look(s.look).id === 'ink');
/** One of our own pictures, while the site is being built. */
export const own = (path: string) => readFile(`public${path}`).catch(() => null);
