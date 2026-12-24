// Photographs how every design opens, in every color, wide and tall, for the gallery.
//   npm run build && npm start      then      node scripts/covers.mjs [design…]
import { chromium } from 'playwright';
import sharp from 'sharp';
import { mkdirSync } from 'node:fs';
const base = process.env.BASE ?? 'http://127.0.0.1:4321', want = process.argv.slice(2), out = 'public/covers';
mkdirSync(out, { recursive: true });
const browser = await chromium.launch(), names = ['natural', 'porcelain', 'watercolor', 'ink', 'papercut', 'candlelit', 'clay', 'gilded'].filter((n) => !want.length || want.includes(n));
const sizes = [['', { viewport: { width: 1440, height: 900 } }, 1200], ['-tall', { viewport: { width: 390, height: 693 }, deviceScaleFactor: 2, isMobile: true, hasTouch: true }, 585]];
await Promise.all(sizes.map(async ([end, opt, width]) => {
  const page = await (await browser.newContext({ ...opt, reducedMotion: 'reduce' })).newPage();
  for (const n of names) {
    await page.goto(`${base}/looks/${n}`, { waitUntil: 'load' }); await page.evaluate(() => document.fonts.ready);
    for (const id of await page.$$eval('.sw button', (b) => b.map((x) => x.dataset.id))) {
      await page.evaluate((id) => { document.querySelector(`.sw button[data-id="${id}"]`).click(); document.querySelector('.try').style.visibility = 'hidden'; }, id); await page.waitForTimeout(350);
      const png = await page.screenshot(), to = `${out}/${n}-${id}${end}.webp`, { size } = await sharp(png).resize(width).webp({ quality: 80, effort: 5 }).toFile(to); console.log(to, `${Math.round(size / 1024)} KB`);
    }
  }
}));
await browser.close();
