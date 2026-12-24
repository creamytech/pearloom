/**
 * Lays a scene out: which parts stand where, and the ground under them.
 * No drawing here, so the browser and the Blender renderer agree on every inch.
 */
import type { Scene, Moment, Tree } from '../lib/scene';

export interface Placed { part: string; x: number; y: number; z: number; r: number; s: number }
export interface Ground { pos: Float32Array; col: Uint8Array; idx: Uint32Array }
/** Places worth pointing a camera at: where, which way it faces, how tall. */
export interface Mark { x: number; y: number; z: number; r: number; h: number }
export interface Set3 { items: Placed[]; ground: Ground; hill: (x: number, y: number) => number; marks: { home?: Mark; vow?: Mark; feast?: Mark; own?: Mark; shore?: Mark; mid: Mark }; shade: [x: number, y: number, r: number]; small?: boolean }

export function dice(seed: number) {
  let a = (seed * 2654435761) >>> 0 || 1;
  return () => { a = (a + 0x6d2b79f5) >>> 0; let t = a; t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
}
function noise(x: number, y: number) {
  const h = (i: number, j: number) => { const n = Math.sin(i * 127.1 + j * 311.7) * 43758.5453; return n - Math.floor(n); };
  const i = Math.floor(x), j = Math.floor(y), f = x - i, g = y - j, u = f * f * (3 - 2 * f), v = g * g * (3 - 2 * g);
  return (h(i, j) * (1 - u) + h(i + 1, j) * u) * (1 - v) + (h(i, j + 1) * (1 - u) + h(i + 1, j + 1) * u) * v;
}
const step = (a: number, b: number, x: number) => { const t = Math.min(1, Math.max(0, (x - a) / (b - a))); return t * t * (3 - 2 * t); };
type RGB = [number, number, number];
const rgb = (h: string): RGB => [parseInt(h.slice(1, 3), 16), parseInt(h.slice(3, 5), 16), parseInt(h.slice(5, 7), 16)];
const mix = (a: RGB, b: RGB, t: number): RGB => [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, a[2] + (b[2] - a[2]) * t];

const GRASS = { spring: '#a9b47c', summer: '#a4a878', autumn: '#b3a270', winter: '#f1f3f5' } as const;
const SAND = rgb('#eedcc0'), PATH = rgb('#e9dcc6'), ROCK = rgb('#a9a198'), SNOW = rgb('#f7f8fa'), PAVE = rgb('#ddd6cb'), DUST = rgb('#dfb48c'), BOARD = rgb('#c8a27a');
/** Alpha marks water, so the shader can give it a surface. */
const SHALLOW = rgb('#a9d2cc'), DEEP = rgb('#5f9db0');

const HALF: Partial<Record<string, [w: number, d: number]>> = { villa: [5, 2.6], barn: [4.1, 2.2], chapel: [1.5, 3], manor: [3.5, 2.8], tent: [3.5, 2], glasshouse: [3.2, 1.9], cottage: [2.2, 2.3], city: [4.3, 1.7], palace: [3.2, 1.8], lodge: [2, 2.6] };

/** How far the country runs. Past this the page has long since taken over. */
const EDGE = 64;

const TALL: Partial<Record<string, number>> = { villa: 5.2, barn: 4.3, chapel: 5.4, manor: 4.1, tent: 3, glasshouse: 4.1, cottage: 3.1, city: 7.2, palace: 5.6, lodge: 3.5 };

export function compose(s: Scene): Set3 {
  const R = 8.3, rnd = dice(s.seed + 11), items: Placed[] = [], taken: [number, number, number][] = [];
  const beach = s.setting === 'beach', lake = s.setting === 'lake', city = s.setting === 'city', room = s.setting === 'room', mountain = s.setting === 'mountain', desert = s.setting === 'desert', vines = s.setting === 'vineyard', forest = s.setting === 'forest';
  if (room) return inRoom(s, rnd);
  const flip = s.seed % 2 ? 1 : -1; // which side the ceremony is on
  const has = s.building !== 'none', big = HALF[s.building] ?? [0, 0];
  const by = beach ? 1.2 : 2.7, bx = beach ? -flip * 4.3 : lake ? -flip * 1.6 : 0, bs = beach || (lake && big[0] > 4) ? .92 : big[0] > 4 ? 1.08 : 1.25;

  // The ceremony is turned a little toward the middle; dinner is across from it.
  const cx = beach ? flip * 2.5 : flip * 3.9, cy = beach ? .9 : lake ? -1.7 : -1.55, turn = beach ? flip * -.12 : flip * .55;
  const tx = beach ? -flip * 3.6 : -flip * 4.15, ty = beach ? -3.4 : -2.35, tt = -flip * -.3;

  const shore = (x: number) => 2.6 + Math.sin(x * .55 + s.seed) * .55 + Math.max(-9, Math.min(9, x)) * flip * -.16 + Math.sin(x * .11 + s.seed) * 1.1 * step(6, 16, Math.abs(x));
  const oval = (x: number, y: number, u: number, v: number, w: number, h: number) => { const a = (x - u) / w, b = (y - v) / h; return Math.sqrt(a * a + b * b); };
  const pond = (x: number, y: number) => Math.min(oval(x, y, flip * 4.6, 3.3, 3.7, 2.7), oval(x, y, flip * 9.5, 11.5, 11, 8.6)) + (noise(x * .6 + 9, y * .6) - .5) * .16;
  const pathX = (y: number) => bx + Math.sin((y - .3) * .32) * .8 * (y < .3 ? 1 : 0);
  const onPath = (x: number, y: number) => (beach || !has ? 9 : y < by - big[1] * bs + .5 && y > -26 ? Math.abs(x - pathX(y)) : 9);

  // Beyond the garden the land rolls, then climbs in ridges behind the house.
  const far = (x: number, y: number) => {
    const d = Math.hypot(x, y), out = step(9, 26, d), behind = step(-6, 20, y), roll = noise(x * .085 + s.seed, y * .085) + noise(x * .19 + 7, y * .19) * .35;
    if (beach) { const head = step(15, 30, -flip * x + y * .25) * step(46, 28, d); return head * (1.5 + noise(x * .16, y * .16) * 6.5); }
    if (city) return 0;
    if (desert) { const k = noise(x * .075 + s.seed, y * .06 + 3), mesa = step(.56, .64, k) * (3.4 + k * 4) * step(17, 25, d); return out * roll * 1.6 + mesa * (.35 + behind * .65); }
    if (mountain) { const ridge = 1 - Math.abs(noise(x * .07 + s.seed, y * .075) * 2 - 1), fine = 1 - Math.abs(noise(x * .22 + 5, y * .22) * 2 - 1); return out * (roll * 1.4 + behind * step(13, 40, d) * (4 + ridge * 13 + fine * 4 + noise(x * .7, y * .7) * 1.2)); }
    return out * (roll - .35) * (1.7 + behind * (vines ? 5.4 : lake ? 6.4 : 4.4) * step(12, 44, d));
  };
  const hill = (x: number, y: number) => {
    if (city) return 0;
    if (beach) { const w = y - shore(x), l = far(x, y); return w > 0 && l < .25 ? -.05 - Math.min(.35, w * .2) : Math.max(0, Math.min(.42, -w * .085)) + noise(x * .8, y * .8) * .06 + l; }
    // Level where people sit, walk and dance; rolling everywhere else.
    const near = Math.min(Math.hypot((x - bx) * .7, y + .4) - 2.6, Math.hypot(x - cx - Math.sin(turn) * 1.8, y - cy + Math.cos(turn) * 1.8) - 2.1, Math.hypot((x - tx) * .75, y - ty) - 2.1), flat = step(0, 2.6, near), base = (noise(x * .28 + 3, y * .28 + s.seed) - .3) * .5 * flat;
    let z = base + step(3.6, 8.6, y) * (mountain ? .3 : vines ? 1.25 : .7) * step(24, 9, Math.hypot(x, y)) + far(x, y);
    if (lake) { const p = pond(x, y); z = p < 1 ? -.06 - .3 * (1 - p) : z * step(1, 1.6, p); }
    return z;
  };
  const wet = (x: number, y: number) => (beach ? y > shore(x) && far(x, y) < .25 : lake ? pond(x, y) < 1 : false);
  const free = (x: number, y: number, r: number) => taken.every(([a, b, q]) => (x - a) ** 2 + (y - b) ** 2 > (r + q) ** 2) && onPath(x, y) > r * .6 + .55;
  const clear = (x: number, y: number, r: number) => Math.hypot(x, y) < R - r * .75 && free(x, y, r);
  const put = (part: string, x: number, y: number, r = 0, k = 1, size = 0, z = hill(x, y)) => { items.push({ part, x, y, z, r, s: k }); if (size) taken.push([x, y, size]); };
  const marks: Set3['marks'] = { mid: { x: 0, y: 0, z: .8, r: 0, h: 2 } };

  // The place.
  if (has) {
    const z = beach ? hill(bx, by) - .02 : 0; put(s.building, bx, by, beach ? flip * .28 : 0, bs, 0, z); marks.home = { x: bx, y: by, z, r: beach ? flip * .28 : 0, h: (TALL[s.building] ?? 4) * bs };
    const [w, d] = big; for (let x = -w + 1; x <= w - 1 + .01; x += 1.3) for (const y of [-d * .6, 0, d * .5]) taken.push([bx + x * bs, by + y * bs, 1.15 * bs]);
    if (city) for (const [x, y, k] of [[-11.2, by, 1.06], [11.2, by, 1.14], [-22, by, 1.2], [22, by, 1.05], [-6, 12, 1.7], [9, 13, 1.95], [-20, 13, 1.8], [24, 12, 1.6]]) put('city', x, y, 0, k * bs, 0);
  }
  // The ceremony.
  if (s.ceremony !== 'none') {
    put(s.ceremony, cx, cy, turn, 1.02, 1.1); marks.vow = { x: cx, y: cy, z: hill(cx, cy), r: turn, h: 2.2 };
    const back = (d: number): [number, number] => [cx + Math.sin(turn) * d, cy - Math.cos(turn) * d];
    const [ax, ay] = back(.75); put('chairs', ax, ay, turn, 1, 0);
    for (const d of [1.4, 2.3, 3.2]) { const [x, y] = back(d); taken.push([x, y, 1.35]); }
  }
  // Dinner under the lights.
  if (s.dining === 'long') {
    for (const q of [-.78, .78]) { const x = tx - Math.sin(tt) * q, y = ty + Math.cos(tt) * q; put('longtable', x, y, tt, 1, 0); }
    put('lights', tx, ty, tt, 1.12, 0);
    for (const q of [-1.6, 0, 1.6]) taken.push([tx + Math.cos(tt) * q, ty + Math.sin(tt) * q, 1.75]);
  } else if (s.dining === 'round') {
    for (const [a, b] of [[-1.7, .85], [0, .95], [1.7, .8], [-.95, -.75], [.9, -.8]]) { const x = tx + a * Math.cos(tt) - b * Math.sin(tt), y = ty + a * Math.sin(tt) + b * Math.cos(tt); put('roundtable', x, y, rnd() * 3, 1, .85); }
    put('lights', tx, ty, tt, 1.18, 0); taken.push([tx, ty, 1.7]);
  }
  if (s.dining !== 'none') marks.feast = { x: tx, y: ty, z: hill(tx, ty), r: tt, h: 2 };

  // Their own things, each to the best free spot for it.
  const front: [number, number][] = [[flip * 1.75, -5.4], [-flip * 1.7, -6.1], [flip * .9 + flip, -3.7], [-flip * 1.35, -4.2], [flip * 3.4, -6.6], [-flip * 3.9, -6.6], [flip * 6, -4], [flip * 6.4, .5], [-flip * 6.6, .8]];
  const sizes: Record<string, number> = { dog: .3, cat: .25, car: .95, van: 1, bicycle: .45, piano: .75, campfire: .9, picnic: .7, telescope: .35, surfboards: .3, balloons: .4, cake: .35, bar: .85, dancefloor: 1.35, umbrella: .75, bench: .65, stage: 1.35, crib: .8 };
  const spot = (r: number): [number, number] | null => {
    for (const [x, y] of front) if (clear(x, y, r) && !wet(x, y)) return [x, y];
    for (let i = 0; i < 260; i++) { const a = rnd() * 6.283, d = Math.sqrt(rnd()) * (R - r - .5), x = Math.cos(a) * d, y = Math.sin(a) * d * .9 - .8; if (clear(x, y, r) && !wet(x, y) && y < 2) return [x, y]; }
    return null;
  };
  for (const e of s.extras) {
    if (e === 'hotairballoon') { put(e, -flip * 7.4, 9, .4, 1.5, 0, 4.2); continue; }
    if (e === 'sailboat' || e === 'rowboat') {
      if (beach) put(e, flip * (e === 'sailboat' ? 4.6 : -.8), e === 'sailboat' ? 7.7 : 5, flip * .5, e === 'sailboat' ? 1.35 : 1, 0, -.06);
      else if (lake) put(e, flip * (e === 'sailboat' ? 6 : 3.7), e === 'sailboat' ? 7.1 : 3, .6, e === 'sailboat' ? 1.2 : 1, 0, -.05);
      else { const p = spot(.8); if (p) put(e, ...p, rnd() * 6, 1, .8); }
      continue;
    }
    const r = sizes[e] ?? .6, p = spot(r);
    if (p) { put(e, p[0], p[1], e === 'dog' || e === 'cat' ? 3.6 + rnd() * 1.6 : e === 'stage' || e === 'bench' ? Math.atan2(p[0], -p[1]) * .5 : (rnd() - .5) * 1.1 + (e === 'car' || e === 'van' ? -.35 : 0), e === 'dog' || e === 'cat' ? 1.5 : 1.12, r); marks.own ??= { x: p[0], y: p[1], z: hill(...p), r: 0, h: r * 1.3 }; }
  }
  if (lake) put('dock', flip * 3.1, .75, -flip * .25, 1, .5, 0);
  if (lake) marks.shore = { x: flip * 3.6, y: 2.4, z: 0, r: 0, h: .6 }; else if (beach) marks.shore = { x: flip * 1.2, y: shore(flip * 1.2), z: 0, r: 0, h: .6 };

  // Planting near the house.
  const T: Tree[] = s.trees.length ? s.trees : desert ? ['cactus'] : ['olive'], small = { cypress: .42, olive: .75, oak: 1.2, pine: .8, palm: .8, birch: .7, blossom: .9, cactus: .6 };
  if (has && !beach && !lake && T.includes('cypress')) for (const x of [-(big[0] + .65), -(big[0] + 1.35), big[0] + .65, big[0] + 1.35]) if (Math.hypot(x, by - .6) < R - .5) put('cypress', x, by + .35 - Math.abs(x) * .06, rnd() * 6, .9 + rnd() * .3, .45);
  const want = city ? 7 : forest ? 40 : desert ? 13 : mountain ? 20 : beach ? 11 : 17;
  for (let i = 0, n = 0; i < 900 && n < want; i++) {
    const t = T[Math.floor(rnd() * T.length)], k = .72 + rnd() * .45, r = small[t] * k * .8, a = rnd() * 6.283, d = R * Math.sqrt(.25 + rnd() * .75) - .3, x = Math.cos(a) * d, y = Math.sin(a) * d;
    if (t === 'cypress' && y < .5 || (t === 'pine' || t === 'oak') && y < -3 && Math.abs(x) < 6 || y < -5.2 && Math.abs(x) < 3 || !clear(x, y, r) || wet(x, y) || (beach && y > shore(x) - .7) || (vines && y > 4.4)) continue;
    put(t, x, y, rnd() * 6.283, k, r); n++;
  }
  // Then out over the country, in groves rather than evenly.
  const light = new Set(['palm', 'cactus']), wide = beach ? 34 : 46, total = city ? 26 : forest ? 420 : mountain ? 260 : desert ? 60 : beach ? 60 : vines ? 90 : 190;
  for (let i = 0, n = 0; i < total * 9 && n < total; i++) {
    const a = rnd() * 6.283, d = R + 1.5 + (wide - R) * Math.pow(rnd(), 1.25), x = Math.cos(a) * d, y = Math.sin(a) * d, g = noise(x * .13 + 40, y * .13 + s.seed);
    if (y < -5 && Math.abs(x) < 7 + -y * .16 || wet(x, y) || onPath(x, y) < 1.6 || (city && (Math.abs(y - 1) > 3 && y > 0)) || (!forest && !city && g < .5) || (beach && y > shore(x) - 1.4 && far(x, y) < .3) || (vines && y > 4 && g < .74)) continue;
    const z = hill(x, y); if (mountain && z > 5.6 + g * 2 || desert && z > 2.2) continue;
    const t = T[Math.floor(rnd() * T.length)], k = .8 + rnd() * .55; put(d > 13 && !light.has(t) ? `${t}.far` : t, x, y, rnd() * 6.283, k, 0, z - .04); n++;
  }
  if (vines) for (let r = 0; r < 40; r++) { const y = 5 + r * .74; for (let x = -26 + (r % 3); x <= 26; x += 3.3) if (Math.abs(x) < 9 + r * .7 && noise(Math.floor((x + 40) / 11) * 3.3, Math.floor(y / 8) * 2.1 + s.seed) > .24 && !taken.some(([a, b, q]) => Math.abs(b - y) < q + .2 && Math.abs(a - x) < q + 1.6)) put(y > 9.5 ? 'vines.far' : 'vines', x, y, 0, .8, 0, hill(x, y) - .03); }
  if (has && !beach && !city && !desert) {
    for (let y = -.6; y > -9.4; y -= 1.02) for (const q of [-1, 1]) if (s.season !== 'winter' && taken.every(([a, b, k]) => Math.hypot(pathX(y) + q * .62 - a, y - b) > k)) put('lavender', pathX(y) + q * .62, y, Math.PI / 2 + Math.cos((y - .3) * .32) * -.25, 1, 0);
  }
  for (let i = 0, n = 0; i < 300 && n < (city ? 10 : desert || beach ? 9 : 14); i++) { const a = rnd() * 6.283, d = R * 1.5 * Math.sqrt(rnd()), x = Math.cos(a) * d, y = Math.sin(a) * d; if (free(x, y, .35) && !wet(x, y) && (y < 5 || d > R)) { put(desert || (mountain && rnd() > .4) || (beach && rnd() > .5) ? 'rocks' : 'bush', x, y, rnd() * 6, .8 + rnd() * .5, .4); n++; } }
  // Grass up close, longer and full of flowers where nobody walks.
  if (!city && !desert && s.season !== 'winter') for (let i = 0, n = 0; i < 2600 && n < (beach ? 160 : 620); i++) {
    const a = rnd() * 6.283, d = 13.5 * Math.sqrt(rnd()), x = Math.cos(a) * d, y = Math.sin(a) * d; if (y > 5 || wet(x, y) || onPath(x, y) < .8 || (beach && (y > shore(x) - 1.8 || noise(x * .45 + 5, y * .45) < .55))) continue;
    const busy = taken.some(([p, q, k]) => (x - p) ** 2 + (y - q) ** 2 < (k * .92) ** 2), wild = noise(x * .4 + 21, y * .4 + s.seed); if (busy && taken.some(([p, q, k]) => k > .9 && (x - p) ** 2 + (y - q) ** 2 < k * k)) continue;
    put(wild > .56 && !busy ? 'meadow' : 'tuft', x, y, rnd() * 6.283, .75 + rnd() * .6, 0, hill(x, y) - .015); n++;
  }
  if (lake) for (let i = 0, n = 0; i < 500 && n < 26; i++) { const x = flip * (rnd() * 13 - 1), y = rnd() * 7 - 1, p = pond(x, y); if (p > .96 && p < 1.12 && free(x, y, .4)) { put('reeds', x, y, rnd() * 6, .8 + rnd() * .5, 0, -.04); n++; } }

  const g = rgb(GRASS[s.season]), winter = s.season === 'winter', field = [rgb('#c2b377'), rgb('#94a067'), rgb('#b7ae74'), g];
  const color = (x: number, y: number, z: number): [...RGB, number] => {
    const n = noise(x * 1.3, y * 1.3) * .5 + noise(x * 5, y * 5) * .5, d = Math.hypot(x, y);
    if (wet(x, y)) { const q = beach ? (y - shore(x)) / 5.4 : (1 - pond(x, y)) * 1.6; return [...mix(SHALLOW, DEEP, Math.min(1, q)), 0]; }
    let c: RGB = city ? PAVE : beach ? SAND : desert ? DUST : g;
    if (!winter && !city && !beach && !desert) {
      // Fields: a patchwork that only shows from a distance.
      const u = x * .8 + y * .35, v = y * .9 - x * .25, i = Math.floor(u / 9 + noise(v * .1, 3) * .6), j = Math.floor(v / 6.5), f = field[Math.floor(noise(i * 7.7 + s.seed, j * 5.3) * 3.99)];
      c = mix(c, mix(f, g, .35), step(13, 20, d) * (mountain || forest ? .25 : .8)); c = mix(c, rgb('#8f9a64'), step(.5, .78, noise(x * .42 + 21, y * .42)) * .35 * step(16, 8, d));
    }
    if (beach) c = mix(c, mix(g, SAND, .35), Math.max(step(.55, .85, noise(x * .45 + 5, y * .45)) * step(-1.5, -4, y) * .8, step(.3, 1.4, far(x, y))));
    if (mountain && z > 3.6) c = mix(c, z > 7.4 + n * 2.6 || winter ? SNOW : ROCK, step(3.6, 6.2, z + n));
    if (desert && z > 2) c = mix(rgb('#cd8f68'), rgb('#e9bf97'), .5 + .5 * Math.sin(z * 5));
    if (vines && y > 4.6) c = mix(c, rgb('#c9ad86'), .5);
    const p = onPath(x, y) + (n - .5) * .08; if (p < .5) c = mix(c, winter ? rgb('#dcd6cc') : PATH, 1 - step(.42, .5, p));
    const e = .93 + n * .13; return [Math.min(255, c[0] * e), Math.min(255, c[1] * e), Math.min(255, c[2] * e), 255];
  };
  return { items, ground: ground(EDGE, 230, hill, color, 2.1), hill, marks, shade: [0, 0, 12.5] };
}

/** Indoors: a floor, two walls and the evening set out in it. */
function inRoom(s: Scene, rnd: () => number): Set3 {
  const R = 6.4, items: Placed[] = [], put = (part: string, x: number, y: number, r = 0, k = 1, z = 0) => items.push({ part, x, y, z, r, s: k });
  if (s.ceremony !== 'none') put(s.ceremony, 0, 2.6, 0, 1.1);
  const spots: [number, number][] = [[-3.6, .2], [-3.3, -2.3], [3.6, .2], [3.3, -2.3], [-1.2, -4], [1.2, -4]];
  if (s.dining === 'long') { put('longtable', -3.2, -.8, Math.PI / 2, 1); put('longtable', 3.2, -.8, Math.PI / 2, 1); } else if (s.dining === 'round') for (const [x, y] of spots) put('roundtable', x, y, rnd() * 3, 1.1);
  const more: [number, number, number][] = [[0, -.9, 0], [-2.4, 3.9, .3], [2.5, 3.9, -.3], [-4.6, 2.6, .6], [4.6, 2.6, -.6], [0, 4.4, 0]];
  const order = [...s.extras].sort((a, b) => Number(b === 'dancefloor' || b === 'piano') - Number(a === 'dancefloor' || a === 'piano'));
  order.forEach((e, i) => { const p = more[i]; if (p) put(e, p[0], p[1], p[2], 1.25); });
  put('lights', 0, -.6, 0, 1.9, -.6);
  for (const [x, y] of [[-5, .9], [5, .9], [-4.3, -3.6], [4.3, -3.6], [-1.6, 5.2], [1.6, 5.2]]) put('bush', x, y, rnd() * 6, 1.15);
  const board = (x: number, y: number): [...RGB, number] => { const e = .92 + noise(Math.floor(x / .32) * 3.1, y * .4) * .16 - (Math.abs(x / .32 - Math.round(x / .32)) < .03 ? .12 : 0); return [BOARD[0] * e, BOARD[1] * e, BOARD[2] * e, 255]; };
  const flat = (x: number, y: number): Mark => ({ x, y, z: 0, r: 0, h: 1.6 });
  return { items, ground: ground(R * 2.6, 190, () => 0, board, 1.4), hill: () => 0, marks: { mid: { ...flat(0, 0), z: .8 }, vow: s.ceremony !== 'none' ? flat(0, 2.6) : undefined, feast: s.dining === 'long' ? flat(3.2, -.8) : flat(-3.3, -2.3) }, shade: [0, 0, 8.6] };
}

/** The small scene that stands in for a photo of a moment. */
export function moment(m: Moment, s: Scene): Set3 {
  const R = m === 'mountain' || m === 'sail' ? 3 : 2.1, rnd = dice(s.seed + m.length * 7), items: Placed[] = [], put = (part: string, x: number, y: number, r = 0, k = 1, z = 0) => items.push({ part, x, y, z, r, s: k });
  const T = s.trees[0] ?? 'olive', pet = s.extras.find((e) => e === 'dog' || e === 'cat');
  let water = (_x: number, _y: number) => false, hill = (_x: number, _y: number) => 0, base: RGB = rgb(GRASS[s.season]);
  const wood = () => { base = BOARD; }, pave = () => { base = PAVE; };
  switch (m) {
    case 'cafe': pave(); put('cafe', 0, .35); put('lamp', -1.45, -.7); break;
    case 'kitchen': wood(); put('kitchen', 0, .1); break;
    case 'road': put('road', 0, 0); put('car', .2, -.12, .3, 1); put(T, -1.2, 1.15, 0, .75); put(T, 1.3, 1.2, 2, .6); put('rocks', 1.2, -1.2, 1, .8); water = (_x, y) => y > 1.55 + Math.sin(_x) * .1; break;
    case 'books': wood(); put('books', 0, .45); break;
    case 'stage': wood(); put('stage', 0, .35); break;
    case 'bench': put('bench', .1, -.1, .15, 1.15); put(T === 'cypress' ? 'oak' : T, -.7, .9, 1, .85); put('lamp', 1.2, .3, 0, .95); break;
    case 'tentcamp': put('tentcamp', -.45, .1, .35, 1.15); put('campfire', .85, -.65, 0, .75); for (const [x, y, k] of [[-1.5, .9, .75], [-.5, 1.5, .9], [.7, 1.45, .7], [1.45, .75, .6]]) put('pine', x, y, rnd() * 6, k); break;
    case 'beach': base = SAND; put('umbrella', -.3, -.35, .2, 1.15); put('palm', 1.15, -.1, 2.4, .85); put('surfboards', -1.35, .1, .2, .9); water = (x, y) => y > .85 + Math.sin(x * 1.3) * .16; break;
    case 'sail': put('sailboat', 0, -.1, .45, 1.35, -.05); put('rocks', 2.1, 1.1, 0, 1.2, -.05); water = () => true; break;
    case 'balloon': put('hotairballoon', .1, .2, .5, 1, .1); put(T, -1.3, .6, 0, .7); put('picnic', .9, -.95, .4, .85); hill = (x, y) => noise(x + 2, y) * .16; break;
    case 'picnic': put('picnic', .2, -.35, .25, 1.3); put(T === 'cypress' ? 'olive' : T, -.75, .8, 2, 1.1); put('bush', 1.3, .7, 0, 1); break;
    case 'home': put('cottage', 0, .5, 0, .72); put('bush', -1.35, -.7); put('bicycle', 1.1, -1.05, .3, 1.1); break;
    case 'mountain': put('lodge', -.6, .1, .25, .62); for (const [x, y, k] of [[1, .4, .7], [1.6, -.2, .6], [-2.1, .2, .65], [.7, -1.2, .5]]) put('pine', x, y, rnd() * 6, k); hill = (x, y) => step(.7, 3, y) * (1.3 + noise(x * 1.1 + 4, y) * 2.8); break;
    case 'city': pave(); put('city', 0, .75, 0, .42); put('lamp', -1.1, -.8, 0, .6); put('bench', .2, -.95, 0, .6); put('birch', 1.25, -.55, 0, .42); break;
    case 'crib': wood(); put('crib', -.15, .1, .2, 1.45); break;
    case 'chapel': put('chapel', 0, .6, .1, .6); put(T, -1.4, .2, 0, .6); put(T, 1.4, .5, 0, .7); break;
    case 'table': wood(); put('roundtable', 0, 0, .3, 1.6); break;
    case 'bicycle': pave(); put('bicycle', 0, -.4, .25, 1.9); put('lamp', -1.2, .5); put('bush', 1.2, .6, 0, 1.1); break;
    case 'stars': put('telescope', .35, -.2, 2.4, 1.7); put('picnic', -.7, -.5, .4, .85); put('pine', -1.1, 1, 0, .8); put('pine', 1.3, 1, 2, .65); hill = (x, y) => step(1.9, .2, Math.hypot(x, y)) * .22; break;
  }
  if (pet && !['sail', 'kitchen'].includes(m)) put(pet, .75, m === 'cafe' ? -1.05 : -1.2, 3.9, m === 'city' ? .9 : 1.25);
  for (const p of items) if (!p.z) p.z = hill(p.x, p.y);
  const color = (x: number, y: number, z: number): [...RGB, number] => {
    if (water(x, y)) return [...mix(SHALLOW, DEEP, .55 + noise(x, y) * .3), 0];
    const boards = base === BOARD, n = boards ? noise(Math.floor(x / .3) * 3.1, y * .5) : noise(x * 5, y * 5), seam = boards && Math.abs(x / .3 - Math.round(x / .3)) < .035 ? .1 : 0, e = .93 + n * .13 - seam, c = z > 1.4 ? mix(ROCK, SNOW, step(1.4, 2.1, z)) : z > .6 ? mix(base, ROCK, step(.6, 1.2, z)) : base;
    return [Math.min(255, c[0] * e), Math.min(255, c[1] * e), Math.min(255, c[2] * e), 255];
  };
  return { items, ground: ground(R * 3, 130, (x, y) => (water(x, y) ? -.05 : hill(x, y)), color, 1.6), hill, marks: { mid: { x: 0, y: 0, z: .55, r: 0, h: 1.6 } }, shade: [0, 0, R * 1.5], small: true };
}

/** `pull` gathers the grid toward the middle, where the camera is. */
function ground(R: number, n: number, h: (x: number, y: number) => number, c: (x: number, y: number, z: number) => [number, number, number, number], pull = 1): Ground {
  const pos = new Float32Array((n + 1) ** 2 * 3), col = new Uint8Array((n + 1) ** 2 * 4), idx = new Uint32Array(n * n * 6);
  let k = 0;
  for (let i = 0; i <= n; i++) for (let j = 0; j <= n; j++, k++) {
    const u = (i / n) * 2 - 1, v = (j / n) * 2 - 1, a = u * Math.sqrt(1 - (v * v) / 2), b = v * Math.sqrt(1 - (u * u) / 2), k1 = Math.pow(Math.hypot(a, b) + 1e-6, pull - 1) * R, x = a * k1, y = b * k1, z = h(x, y), q = c(x, y, z);
    pos.set([x, y, z], k * 3); col.set(q, k * 4);
  }
  k = 0;
  for (let i = 0; i < n; i++) for (let j = 0; j < n; j++) { const a = i * (n + 1) + j; idx.set([a, a + n + 1, a + n + 2, a, a + n + 2, a + 1], k); k += 6; }
  return { pos, col, idx };
}
