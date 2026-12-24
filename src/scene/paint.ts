/** Color and light for a scene: what each slot is painted, and how the sun stands. */
import type { Scene, Style, Hour } from '../lib/scene';

/** Same order as models/kit.py. The last one is made here. */
export const SLOTS = ['wall', 'trim', 'roof', 'stone', 'shutter', 'pane', 'dark', 'wood', 'cloth', 'china', 'metal', 'glow', 'leaf', 'leaf2', 'core', 'bark', 'flowerA', 'flowerB', 'flowerC', 'accent', 'accent2', 'water', 'white', 'fur', 'black', 'glass', 'grass', 'sand', 'path', 'ground'] as const;
type Slot = (typeof SLOTS)[number];
type RGB = [number, number, number];
export const lin = (h: string): RGB => [1, 3, 5].map((i) => { const c = parseInt(h.slice(i, i + 2), 16) / 255; return c <= .04045 ? c / 12.92 : ((c + .055) / 1.055) ** 2.4; }) as RGB;
const mix = (a: RGB, b: RGB, t: number): RGB => a.map((x, i) => x + (b[i] - x) * t) as RGB;
const lum = (c: RGB) => c[0] * .2126 + c[1] * .7152 + c[2] * .0722;

const LEAF = { spring: ['#93a566', '#5d7350'], summer: ['#87966a', '#55694b'], autumn: ['#cf8d4c', '#62704c'], winter: ['#8b9684', '#4f6152'] } as const;
const ROUGH: Partial<Record<Slot, number>> = { china: .18, metal: .28, pane: .08, black: .15, accent: .35, cloth: .85, ground: .95, wall: .85, white: .4, water: .06, glass: .05 };

export function palette(s: Scene): Float32Array {
  const border = s.setting === 'city' ? '#b98168' : s.season === 'autumn' ? '#b98a55' : ['garden', 'vineyard', 'farm'].includes(s.setting) ? '#aa9bc4' : s.flowers[0];
  const [l1, l2] = LEAF[s.season], out = new Float32Array(SLOTS.length * 4);
  const base: Record<Slot, string> = {
    wall: s.wall, trim: '#fcf8f1', roof: s.roof, stone: '#d8ccba', shutter: '#8c9b88', pane: '#59645f', dark: '#54473c', wood: '#c4a07a', cloth: '#fdfaf5', china: '#ffffff', metal: '#d9b273', glow: '#ffd9a0',
    leaf: l1, leaf2: l2, core: s.season === 'autumn' ? '#7d5a35' : '#38452f', bark: '#80695a', flowerA: s.flowers[0], flowerB: s.flowers[1], flowerC: s.flowers[2], accent: s.accent, accent2: border, water: '#7fb4bc',
    white: '#fbf8f3', fur: s.fur, black: '#23211f', glass: '#f3f8f8', grass: '#a4a878', sand: '#eedcc0', path: '#e9dcc6', ground: '#ffffff',
  };
  const acc = lin(s.accent), deep = mix([.003, .004, .007], acc, .05), gold = lin('#dcb56a');
  SLOTS.forEach((k, i) => {
    let c = lin(base[k]), r = ROUGH[k] ?? .7;
    if (s.style === 'porcelain') { if (k !== 'metal' && k !== 'glow') { const w = lin('#fbfaf8'), keep = k.startsWith('flower') ? .4 : k === 'roof' || k === 'accent' || k === 'fur' ? .14 : k === 'ground' ? 1 : .05; c = mix(mix(w, [w[0] * .92, w[1] * .92, w[2] * .93], lum(c) < .2 ? 1 : 0), c, keep); } r = k === 'metal' ? .25 : .22; }
    if (s.style === 'porcelain' && k === 'roof') c = mix(lin('#fbfaf8'), acc, .78);
    if (s.style === 'ink') { if (k === 'roof') c = [.13, .13, .13]; if (k === 'pane' || k === 'dark') c = [.03, .03, .03]; if (k === 'wall' || k === 'white' || k === 'trim') c = [.9, .9, .9]; }
    if (s.style === 'gilded') { const g = ['trim', 'metal', 'shutter', 'china', 'wood', 'flowerA', 'flowerB', 'leaf', 'bark'].includes(k); if (k !== 'glow') c = k === 'ground' ? [1, 1, 1] : g ? (k === 'leaf' ? mix(gold, deep, .35) : gold) : k === 'flowerC' || k === 'accent' ? acc : k === 'cloth' || k === 'white' ? mix(deep, [.55, .47, .36], .5) : mix(deep, c, .025); r = g ? .3 : .16; }
    if (s.style === 'clay') { const m = lum(c); c = c.map((x) => Math.min(1, Math.max(0, m + (x - m) * 1.6) * 1.12)) as RGB; r = .55; }
    if (s.style === 'papercut') { r = 1; if (k === 'core') c = lin(l2); if (k === 'dark') c = lin('#7d6b5b'); if (k === 'pane') c = lin('#8b9a97'); }
    out.set([...c, r], i * 4);
  });
  return out;
}

export interface Light { sun: RGB; sunK: number; dir: RGB; spread: number; sky: RGB; low: RGB; skyK: number; lamps: number; expo: number; bloom: number }
const dir = (az: number, el: number): RGB => { const a = (az * Math.PI) / 180, e = (el * Math.PI) / 180; return [Math.sin(a) * Math.cos(e), -Math.cos(a) * Math.cos(e), Math.sin(e)]; };
const HOURS: Record<Hour, Light> = {
  day: { sun: lin('#fff1dc'), sunK: 4.2, dir: dir(-48, 50), spread: 2.4, sky: lin('#dfe9f8'), low: lin('#eef0f2'), skyK: 1.3, lamps: 0, expo: 1.2, bloom: .25 },
  golden: { sun: lin('#ffdcae'), sunK: 4.6, dir: dir(-57, 32), spread: 2.2, sky: lin('#d0def8'), low: lin('#eee9ea'), skyK: 1.12, lamps: .4, expo: 1.18, bloom: .4 },
  dusk: { sun: lin('#ffc4a4'), sunK: 1.3, dir: dir(-70, 18), spread: 5, sky: lin('#a3b4e4'), low: lin('#b9b6da'), skyK: .95, lamps: 3, expo: 1.25, bloom: .9 },
  night: { sun: lin('#a9bff0'), sunK: .5, dir: dir(-20, 48), spread: 4, sky: lin('#5b6fae'), low: lin('#3a3f6b'), skyK: .3, lamps: 5.5, expo: 1.5, bloom: 1.1 },
};
export function light(s: Scene): Light {
  const l = { ...HOURS[s.style === 'candlelit' ? 'night' : s.hour] }, st: Style = s.style;
  if (st === 'porcelain') { l.sun = mix(l.sun, [1, 1, 1], .5); l.sunK *= .95; l.spread = 3; l.skyK *= 1.12; l.expo *= 1.14; }
  if (st === 'papercut') { l.spread = 1.2; l.skyK *= 1.15; l.sunK *= .85; }
  if (st === 'clay') { l.spread = 5; l.skyK *= 1.15; }
  if (st === 'gilded') { l.lamps = Math.max(l.lamps, 1.6); l.sunK *= 1.15; l.expo *= 1.15; l.bloom = Math.max(l.bloom, .6); }
  if (st === 'ink' || st === 'watercolor') { Object.assign(l, { ...HOURS.day, dir: HOURS.golden.dir }); l.spread = 2; }
  return l;
}
/** Between two hours. */
export function blend(a: Light, b: Light, t: number): Light {
  if (t <= 0) return a; if (t >= 1) return b;
  const n = (x: number, y: number) => x + (y - x) * t, d = mix(a.dir, b.dir, t), l = Math.hypot(...d) || 1;
  return { sun: mix(a.sun, b.sun, t), sunK: n(a.sunK, b.sunK), dir: d.map((x) => x / l) as RGB, spread: n(a.spread, b.spread), sky: mix(a.sky, b.sky, t), low: mix(a.low, b.low, t), skyK: n(a.skyK, b.skyK), lamps: n(a.lamps, b.lamps), expo: n(a.expo, b.expo), bloom: n(a.bloom, b.bloom) };
}
