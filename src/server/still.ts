// Reads one of our own pictures while the site is being built. The card
// renderer can't open WebP, so it gets a PNG.
import { existsSync } from 'node:fs';
import type { Art } from './card';
export async function still(name: string): Promise<Art> {
  const at = `public/scenes/${name}.webp`;
  if (!existsSync(at)) return null;
  const { default: sharp } = await import('sharp');
  return { bytes: await sharp(at).png().toBuffer(), type: 'image/png' };
}
