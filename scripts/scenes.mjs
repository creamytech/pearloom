// Takes the pictures of the example sites' places, for the first paint and for
// devices that can't draw them live.
//   LAB=1 npm run build && npm start      then      node scripts/scenes.mjs [name…]
// ROUGH=1 takes them small and grainy, for a first look.
import { chromium } from 'playwright';
import sharp from 'sharp';
import { mkdirSync, writeFileSync } from 'node:fs';
const base = process.env.BASE ?? 'http://127.0.0.1:4321', want = process.argv.slice(2), out = 'public/scenes';
mkdirSync(out, { recursive: true });
// A browser each: pages of one browser take turns drawing.
const browsers = [], open = async () => { const b = await chromium.launch({ args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] }), p = await b.newPage(); browsers.push(b); p.on('pageerror', (e) => console.error(e.message)); await p.goto(`${base}/lab/`); await p.waitForFunction('window.all'); return p; };
const pages = await Promise.all([open(), open(), open()]), jobs = (await pages[0].evaluate('window.jobs')).filter((j) => !want.length || want.some((w) => j.name.startsWith(w)));
let i = 0;
await Promise.all(pages.map(async (page) => {
  while (i < jobs.length) {
    const j = jobs[i++], t = Date.now(), url = await page.evaluate((j) => window.shoot({ ...j, type: 'image/webp', q: .88 }), { ...j, ...(process.env.ROUGH ? { n: 3, w: Math.round(j.w * .5), h: Math.round(j.h * .5) } : {}) });
    let pic = Buffer.from(url.split(',')[1], 'base64');
    // Fine lines in one color weigh a lot with a see-through ground, so the one on our own page is printed on its green.
    if (j.name.startsWith('home')) { const { data, info } = await sharp(pic).ensureAlpha().extractChannel(3).raw().toBuffer({ resolveWithObject: true }), rgb = Buffer.alloc(data.length * 3), a = [0x17, 0x38, 0x2a], b = [0xdc, 0xdc, 0x78]; for (let i = 0; i < data.length; i++) for (let c = 0; c < 3; c++) rgb[i * 3 + c] = a[c] + ((b[c] - a[c]) * data[i]) / 255; pic = await sharp(rgb, { raw: { width: info.width, height: info.height, channels: 3 } }).webp({ quality: 62, effort: 6 }).toBuffer(); }
    // A browser keeps the see-through part perfect, which doubles the weight for nothing anyone can see.
    else pic = await sharp(pic).webp({ quality: 84, alphaQuality: 72, effort: 6 }).toBuffer();
    writeFileSync(`${out}/${j.name}.webp`, pic);
    console.log(j.name, `${Math.round((Date.now() - t) / 1000)}s`, `${Math.round(pic.length / 1024)} KB`);
  }
}));
await Promise.all(browsers.map((b) => b.close()));
