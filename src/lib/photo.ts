/** Resize in the browser, so a 12-megapixel photo leaves as ~300 KB. */
export async function shrink(file: Blob, side = 2200): Promise<Blob> {
  const small = file.size < 400_000 && /image\/(jpeg|webp|png)/.test(file.type);
  let bitmap: ImageBitmap;
  try { bitmap = await createImageBitmap(file, { imageOrientation: 'from-image' }); } catch { throw new Error('This browser can’t read that photo. Try a JPEG or PNG.'); }
  const scale = Math.min(1, side / Math.max(bitmap.width, bitmap.height));
  if (small && scale === 1) return file;
  const canvas = document.createElement('canvas');
  canvas.width = Math.round(bitmap.width * scale); canvas.height = Math.round(bitmap.height * scale);
  canvas.getContext('2d')!.drawImage(bitmap, 0, 0, canvas.width, canvas.height);
  bitmap.close();
  const as = (type: string, q: number) => new Promise<Blob | null>((ok) => canvas.toBlob(ok, type, q));
  // Safari can't write WebP and hands back PNG; use JPEG there.
  const webp = await as('image/webp', 0.84), out = webp?.type === 'image/webp' ? webp : await as('image/jpeg', 0.86);
  if (!out) throw new Error('That photo couldn’t be prepared. Try another.');
  return out;
}
