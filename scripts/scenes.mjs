// Takes the pictures of every scene Pearloom shows of itself, for the first
// paint and for devices that can't draw them live.
//   LAB=1 npm run build && npm start      then      node scripts/scenes.mjs [name…]
// ROUGH=1 takes them small and grainy, for a first look.
import { chromium } from 'playwright';
import sharp from 'sharp';
import { mkdirSync, readFileSync, writeFileSync, existsSync } from 'node:fs';
const base = process.env.BASE ?? 'http://127.0.0.1:4321', want = process.argv.slice(2), out = 'public/scenes', pinsAt = 'src/lib/pins.json';
mkdirSync(out, { recursive: true });
// A browser each: pages of one browser take turns drawing.
const browsers = [], open = async () => { const b = await chromium.launch({ args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] }), p = await b.newPage(); browsers.push(b); p.on('pageerror', (e) => console.error(e.message)); await p.goto(`${base}/lab/`); await p.waitForFunction('window.all'); return p; };
const pages = await Promise.all([open(), open(), open()]), jobs = (await pages[0].evaluate('window.jobs')).filter((j) => !want.length || want.some((w) => j.name.startsWith(w)));
const pins = existsSync(pinsAt) ? JSON.parse(readFileSync(pinsAt, 'utf8')) : {};
let i = 0;
await Promise.all(pages.map(async (page) => {
  while (i < jobs.length) {
    const j = jobs[i++], t = Date.now(), url = await page.evaluate((j) => window.shoot({ ...j, type: 'image/webp', q: .84 }), { ...j, ...(process.env.ROUGH ? { n: 3, w: Math.round(j.w * .6), h: Math.round(j.h * .6) } : {}) });
    writeFileSync(`${out}/${j.name}.webp`, Buffer.from(url.split(',')[1], 'base64')); if (j.marks) pins[j.name] = await page.evaluate('window.pins');
    // And a small square of it, for the row of styles to pick from.
    if (j.name.startsWith('style-')) writeFileSync(`${out}/${j.name}-s.webp`, Buffer.from((await page.evaluate(async (u) => { const i = new Image(); i.src = u; await i.decode(); const c = document.createElement('canvas'), k = i.height * .62; c.width = c.height = 168; c.getContext('2d').drawImage(i, i.width * .5 - k * .5, i.height * .3, k, k, 0, 0, 168, 168); return c.toDataURL('image/webp', .86); }, url)).split(',')[1], 'base64'));
    // And one the size of a card.
    if (j.name.startsWith('style-')) await sharp(`${out}/${j.name}.webp`).resize(720).webp({ quality: 78, alphaQuality: 80 }).toFile(`${out}/${j.name}-m.webp`);
    console.log(j.name, `${Math.round((Date.now() - t) / 1000)}s`, `${Math.round(url.length * .75 / 1024)} KB`);
  }
}));
if (jobs.some((j) => j.marks)) writeFileSync(pinsAt, JSON.stringify(pins, null, 1) + '\n');
await Promise.all(browsers.map((b) => b.close()));
