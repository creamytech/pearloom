/**
 * Where the camera stands. A shot is worked out from what is in the scene, so
 * "from the end of the aisle" is right for every place, and the seed moves it a
 * little so no two sites are framed quite the same.
 */
import type { Mark, Set3 } from './place';

type V3 = [number, number, number];
/** Random numbers that come out the same every time for the same seed. */
function dice(seed: number) {
  let a = (seed * 2654435761) >>> 0 || 1;
  return () => { a = (a + 0x6d2b79f5) >>> 0; let t = a; t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
}
export interface Shot {
  eye: V3; at: V3;
  /** Vertical angle of view, degrees. */
  fov: number;
  /** Distances from the camera: gone, there, there, gone. This is how a scene melts into the page. */
  fade: [number, number, number, number];
  /** Or a pool of ground: center, solid to, gone by. */
  pool: [x: number, y: number, r0: number, r1: number];
  /** Slides the picture without turning the camera, in halves of the frame. */
  shift: [x: number, y: number];
  /** How much of each side dissolves: left, top, right, bottom, as parts of the frame. */
  edge: [number, number, number, number];
}
export const SHOTS = ['arrive', 'valley', 'above', 'aisle', 'vow', 'feast', 'door', 'lights', 'own', 'shore', 'ridge', 'behind', 'close'] as const;
export type ShotName = (typeof SHOTS)[number];

const NONE: Shot['pool'] = [0, 0, 900, 999], RAD = Math.PI / 180;
export const orbit = (at: V3, az: number, el: number, d: number): V3 => [at[0] + Math.sin(az * RAD) * Math.cos(el * RAD) * d, at[1] - Math.cos(az * RAD) * Math.cos(el * RAD) * d, at[2] + Math.sin(el * RAD) * d];

/** Which of the named shots this scene can hold. */
export function shotsFor(set: Set3): ShotName[] {
  if (set.small) return ['close'];
  const m = set.marks, room = !m.home && !m.shore && set.shade < 10;
  return SHOTS.filter((n) => (n === 'close' ? false : n === 'aisle' || n === 'vow' ? m.vow : n === 'feast' || n === 'lights' ? m.feast : n === 'door' ? m.home : n === 'own' ? m.own : n === 'shore' ? m.shore : n === 'above' ? true : !room));
}

const LEAFY = /^(cypress|olive|oak|pine|birch|blossom|palm|cactus|bush)/;
export function shot(set: Set3, name: ShotName, seed = 1, wide = true): Shot {
  const rnd = dice(seed * 31 + SHOTS.indexOf(name) * 7), j = (k: number) => (rnd() - .5) * 2 * k, side = rnd() > .5 ? 1 : -1, m = set.marks, deg = (k: Mark) => k.r / RAD, home = m.home ?? m.mid;
  const make = (at: V3, az: number, el: number, d: number, fov: number, o: Partial<Shot> = {}): Shot => {
    // Of a few places to stand, take the one with the clearest view.
    let best = az, least = Infinity;
    for (const turn of [0, 7, -7, 14, -14, 22, -22, 32, -32, 44, -44, 60, -60, 78, -78]) {
      const e = orbit(at, az + turn, el, d); let hit = Math.abs(turn) * .02;
      for (const i of set.items) if (LEAFY.test(i.part) && i.part !== 'bush') { const dx = at[0] - e[0], dy = at[1] - e[1], L = Math.hypot(dx, dy), t = ((i.x - e[0]) * dx + (i.y - e[1]) * dy) / (L * L), off = Math.abs((i.x - e[0]) * dy - (i.y - e[1]) * dx) / L; if (t > -.02 && t < .93 && off < i.s * .95 + .25) hit += 2 - t; }
      // Whatever stands right in front of the lens hides more than a tree halfway there.
      for (const i of set.items) if (LEAFY.test(i.part)) { const dx = i.x - e[0], dy = i.y - e[1], D = Math.hypot(dx, dy), L = Math.hypot(at[0] - e[0], at[1] - e[1]), ahead = (dx * (at[0] - e[0]) + dy * (at[1] - e[1])) / L; if (ahead > 0 && D < d * .72 && ahead / D > Math.cos(fov * .7 * RAD)) hit += (1 - D / (d * .72)) * i.s * 3; }
      if (hit < least) { least = hit; best = az + turn; }
    }
    const eye = orbit(at, best, el, d); eye[2] = Math.max(eye[2], set.hill(eye[0], eye[1]) + .5);
    return { eye, at, fov, fade: [0, .01, 900, 999], pool: NONE, shift: [0, 0], edge: [0, 0, 0, 0], ...o };
  };
  if (set.real) {
    // The bigger the building, the further back; in a town, high enough to see over the roofs across the street.
    const { size, town } = set.real, at: V3 = [0, 0, home.h * .32], el = (low: number) => Math.max(low, town ? 33 : 0), pool = (k: number): Shot['pool'] => { const r = Math.min(size * k + 6, 18); return [0, 0, r, Math.min(29, r * 1.75)]; };
    switch (name) {
      case 'above': return make(at, side * 26 + j(10), 41 + j(4), 15 + size * 3.7, 27, { pool: pool(1.3) });
      case 'arrive': return make(at, side * 24 + j(7), el(15 + j(2)), 9 + size * 4, 27, { pool: pool(1.6) });
      case 'door': return make([0, -size * .5, home.h * .4], side * 17 + j(6), el(9), 6 + size * 2.4, 30, { pool: pool(1.4) });
      case 'behind': return make(at, 180 + side * 30 + j(10), el(24), 13 + size * 3.8, 28, { pool: pool(1.4) });
      case 'ridge': return make(at, side * 38 + j(8), el(12), 34 + size * 5, 14, { pool: pool(1.9) });
      case 'shore': { const s = m.shore!, d = Math.hypot(s.x, s.y) || 1; return make([s.x * .45, s.y * .45, .2], (Math.atan2(s.x / d, -s.y / d) / RAD) + side * 24, el(20), 15 + size * 3.2, 29, { pool: pool(1.9) }); }
      default: return make(at, side * 33 + j(9), el(26 + j(3)), 20 + size * 4.4, 25, { pool: pool(1.8) });
    }
  }
  switch (name) {
    case 'arrive': return make([home.x, home.y - 1.2, home.h * .36], side * 9 + j(5), 6 + j(1.5), wide ? 20 : 23, 31, { fade: [8, 14.5, 27, 58] });
    case 'valley': return make([home.x * .6, home.y - .8, 1.4], side * 24 + j(9), 17 + j(3), 33, 25, { fade: [20, 28, 40, 72] });
    case 'above': return make([home.x * .7, home.y * .25 - .6, 0], side * 28 + j(16), 64 + j(6), 38, 27, { pool: [home.x * .5, home.y * .15 - .4, 6.2, 11.8] });
    case 'aisle': { const v = m.vow!; return make([v.x, v.y, v.z + 1.05], deg(v) + side * 3, 7, 7.6, 34, { fade: [2.6, 4.4, 14, 44] }); }
    case 'vow': { const v = m.vow!; return make([v.x, v.y - .3, v.z + .95], deg(v) + side * 38 + j(6), 9 + j(3), 8.6, 29, { fade: [3.6, 6, 13, 40] }); }
    case 'feast': { const t = m.feast!; return make([t.x, t.y, t.z + .72], deg(t) + side * 62 + j(6), 13 + j(3), 6.4, 32, { fade: [2.2, 3.8, 12, 40] }); }
    case 'door': return make([home.x + side * .3, home.y - 1.4, home.h * .4], side * 27 + j(6), 5, home.h * 1.9 + 1, 37, { fade: [3.4, 6, 17, 44] });
    case 'lights': { const t = m.feast!; return make([t.x * .75, t.y + .5, t.z + 1], Math.sign(t.x || 1) * 16 + j(7), 5, 7.4, 38, { fade: [2.4, 4.2, 16, 46] }); }
    case 'own': { const o = m.own!; return make([o.x, o.y, o.z + o.h * .55], side * 24 + j(12), 11, 3 + o.h * 3.6, 27, { fade: [1.4, 2.4, 9, 30] }); }
    case 'shore': { const s = m.shore!; return make([s.x, s.y + .8, .6], side * 30 + j(8), 10, 12, 32, { fade: [4.5, 8, 18, 56] }); }
    case 'ridge': return make([home.x, home.y + 2, 3], side * 14 + j(8), 5.5, 52, 13, { fade: [36, 46, 56, 86] });
    case 'behind': return make([home.x * .4, -.6, 1], 180 + side * 34 + j(10), 27, 24, 30, { fade: [9, 15, 30, 46] });
    case 'close': return make([m.mid.x, m.mid.y, m.mid.z], side * 16 + j(10), 15 + j(4), 8.4, 24, { pool: [0, 0, set.shade * .52, set.shade * 1.02] });
  }
}

const mix = (a: number, b: number, t: number) => a + (b - a) * t;
const list = <T extends number[]>(a: T, b: T, t: number) => a.map((x, i) => mix(x, b[i], t)) as T;
/** Partway from one shot to the next, walking round rather than through the house. */
export function between(a: Shot, b: Shot, t: number): Shot {
  const at = list(a.at, b.at, t), polar = (s: Shot) => { const d = [s.eye[0] - s.at[0], s.eye[1] - s.at[1], s.eye[2] - s.at[2]], D = Math.hypot(d[0], d[1], d[2]); return [Math.atan2(d[0], -d[1]) / RAD, Math.asin(d[2] / D) / RAD, D]; };
  const p = polar(a), q = polar(b); let turn = q[0] - p[0]; turn -= Math.round(turn / 360) * 360;
  return { at, eye: orbit(at, p[0] + turn * t, mix(p[1], q[1], t) + Math.sin(t * Math.PI) * Math.min(9, Math.abs(turn) * .08), Math.exp(mix(Math.log(p[2]), Math.log(q[2]), t))), fov: mix(a.fov, b.fov, t), fade: list(a.fade, b.fade, t), pool: list(a.pool, b.pool, t), shift: list(a.shift, b.shift, t), edge: list(a.edge, b.edge, t) };
}
