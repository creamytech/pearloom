// Take the pictures the gallery and the share image are made of, from the
// real pages: npm run build && npm start, then node scripts/pictures.mjs
import { chromium } from 'playwright';
import { mkdirSync, writeFileSync } from 'node:fs';
const base = process.argv[2] ?? 'http://127.0.0.1:4321';
const looks = ['meld', 'marquee', 'picnic', 'postmark', 'nocturne', 'folio', 'bloom', 'balloon'];
mkdirSync('public/looks', { recursive: true });
const browser = await chromium.launch();
const shoot = async (url, path, width, height, scale = 1) => {
  const page = await browser.newPage({ viewport: { width, height }, deviceScaleFactor: scale });
  await page.goto(base + url, { waitUntil: 'networkidle' });
  await page.waitForTimeout(2500);
  const data = await page.screenshot({ type: 'png' });
  // Chromium writes the WebP itself, so there is no image library to keep.
  const webp = await page.evaluate(async (b64) => {
    const img = await createImageBitmap(new Blob([Uint8Array.from(atob(b64), (x) => x.charCodeAt(0))])), c = document.createElement('canvas');
    c.width = img.width; c.height = img.height; c.getContext('2d').drawImage(img, 0, 0);
    return c.toDataURL('image/webp', 0.82).split(',')[1];
  }, data.toString('base64'));
  writeFileSync(path, path.endsWith('.png') ? data : Buffer.from(webp, 'base64'));
  await page.close();
};
await Promise.all(looks.flatMap((id) => [shoot(`/try/${id}`, `public/looks/${id}.webp`, 1200, 900), shoot(`/try/${id}`, `public/looks/${id}-tall.webp`, 420, 840, 1.5)]));
await browser.close();
