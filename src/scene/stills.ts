/**
 * Takes a site's own pictures of its place, in the host's browser, right after
 * it goes online. Guests get them at once while the live one is still on its
 * way, and phones that can't draw it, printers and link previews use nothing else.
 */
import { compose } from './place';
import { ready } from './wake';
import { Stage } from './gl';
import { frame } from './world';
import { shot } from './shots';
import { sceneOf } from '../lib/scene-of';
import { colorway, look } from '../lib/looks';
import { layout, standsOf, stillKey } from '../looks/layout';
import type { Site } from '../lib/site';

export interface Picture { slot: string; blob: Blob }
/** Which pictures this site should have. The same key means the ones it has still fit. */
export async function pictureKey(s: Site) { await ready(); const scene = sceneOf(s); return stillKey(scene, layout(s, scene, compose(scene))); }

/** Not every browser can write WebP. Those get a JPEG on the page's own color, since a JPEG can't be see-through. */
async function pack(canvas: HTMLCanvasElement, fill: string[], type = 'image/webp', q = .86): Promise<Blob> {
  const to = (c: HTMLCanvasElement, t: string) => new Promise<Blob>((ok, no) => c.toBlob((b) => (b ? ok(b) : no(new Error('No picture'))), t, q));
  if (type === 'image/webp') { const b = await to(canvas, type); if (b.type === type) return b; }
  const c = document.createElement('canvas'), x = c.getContext('2d')!; c.width = canvas.width; c.height = canvas.height;
  const g = x.createLinearGradient(0, 0, 0, c.height); fill.forEach((f, i) => g.addColorStop(fill.length > 1 ? [0, .62, 1][i] : 0, f)); x.fillStyle = g; x.fillRect(0, 0, c.width, c.height); x.drawImage(canvas, 0, 0);
  return to(c, 'image/jpeg');
}

export async function takePictures(s: Site, each: (p: Picture, n: number, of: number) => Promise<void> | void): Promise<void> {
  await ready(); const scene = sceneOf(s), set = compose(scene), plan = layout(s, scene, set), l = look(s.look), c = colorway(l, s.colorway), stands = standsOf(plan), n = 16;
  const tales = plan.tales.map((moment, i) => ({ moment, i })).filter(({ i }) => !s.story[i]?.photo).slice(0, 12), of = stands.length * 2 + tales.length + 1; let done = 0;
  const canvas = document.createElement('canvas'), stage = new Stage(canvas, { quality: 'high' });
  try {
    const take = async (slot: string, w: number, h: number, fill = [c.bg], type = 'image/webp') => { await stage.still(w, h, n); await each({ slot, blob: await pack(canvas, fill, type) }, ++done, of); await new Promise((r) => setTimeout(r, 30)); };
    for (const [i, x] of stands.entries()) {
      const at = { ...scene, hour: x.hour }; await stage.show(set, at, frame(set, at, x, true)); await take(x.slot, 1920, 1200);
      // The one a link preview uses, once, from the opening.
      if (!i) { stage.aim(frame(set, at, { ...x, shift: [0, -.2], edge: [0, 0, 0, 0], zoom: 1 }, true)); await take('card', 1200, 750, l.dark ? [c.bg, c.c, c.c] : [c.c, c.bg, c.bg], 'image/jpeg'); }
      stage.aim(frame(set, at, x, false)); await take(`${x.slot}-tall`, 936, 1560);
    }
    for (const { moment, i } of tales) {
      const at = { ...scene, hour: scene.hour === 'night' && l.id !== 'candlelit' ? ('golden' as const) : scene.hour }, small = compose(at, moment);
      await stage.show(small, at, { ...shot(small, 'close', scene.seed + moment.length), edge: [.06, .06, .06, .06] }); await take(`tale-${i}`, 1000, 800);
    }
  } finally { stage.destroy(); }
}
