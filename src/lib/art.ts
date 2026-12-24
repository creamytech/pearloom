// Pictures made from a name or a date. Same input, same picture, forever:
// that is what lets a site look finished before the first photo goes in.
export function seedOf(text: string) {
  let h = 2166136261;
  for (const ch of text.toLowerCase()) h = Math.imul(h ^ ch.codePointAt(0)!, 16777619);
  return h >>> 0;
}
export function rng(seed: number) {
  let s = seed || 1;
  return () => {
    s = (s + 0x6d2b79f5) | 0;
    let t = Math.imul(s ^ (s >>> 15), 1 | s);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}
const n = (v: number) => Math.round(v * 10) / 10;

/** A soft closed shape through `points` knots around (cx, cy). */
export function blob(seed: number, r = 100, points = 7, wobble = 0.2, cx = 0, cy = 0) {
  const rand = rng(seed);
  const p = Array.from({ length: points }, (_, i) => {
    const t = (i / points) * Math.PI * 2, d = r * (1 - wobble / 2 + rand() * wobble);
    return [cx + Math.cos(t) * d, cy + Math.sin(t) * d];
  });
  const at = (i: number) => p[(i + points) % points];
  let d = `M${n(p[0][0])} ${n(p[0][1])}`;
  for (let i = 0; i < points; i++) {
    const [p0, p1, p2, p3] = [at(i - 1), at(i), at(i + 1), at(i + 2)];
    d += `C${n(p1[0] + (p2[0] - p0[0]) / 6)} ${n(p1[1] + (p2[1] - p0[1]) / 6)} ${n(p2[0] - (p3[0] - p1[0]) / 6)} ${n(p2[1] - (p3[1] - p1[1]) / 6)} ${n(p2[0])} ${n(p2[1])}`;
  }
  return d + 'Z';
}

export interface Petal { d: string; turn: number; ring: number }
/** One bloom per name. Letters set petal count, width, cup and layering. */
export function flower(name: string) {
  const letters = [...name.toLowerCase().replace(/[^\p{L}]/gu, '')];
  const rand = rng(seedOf(name || 'pearloom'));
  const count = 5 + (letters.length % 5) + Math.floor(rand() * 3);
  const rings = 2 + Math.floor(rand() * 2);
  const notch = rand() > 0.55 ? 0.1 + rand() * 0.12 : 0;
  const petals: Petal[] = [];
  for (let k = 0; k < rings; k++) {
    const len = 100 * (1 - k * 0.27), w = (Math.PI * len * 0.62) / count * (0.85 + rand() * 0.5), belly = 0.5 + rand() * 0.2;
    const d = `M0 0C${n(-w)} ${n(-len * 0.25)} ${n(-w * 1.15)} ${n(-len * belly - len * 0.2)} ${n(-w * 0.35)} ${n(-len)}Q0 ${n(-len * (1 - notch))} ${n(w * 0.35)} ${n(-len)}C${n(w * 1.15)} ${n(-len * belly - len * 0.2)} ${n(w)} ${n(-len * 0.25)} 0 0Z`;
    for (let i = 0; i < count; i++) petals.push({ d, turn: n((i + k / 2) * (360 / count) + (rand() - 0.5) * 7), ring: k });
  }
  const seeds = Array.from({ length: 14 + letters.length * 2 }, (_, i) => {
    const t = i * 2.39996, d = 2.6 * Math.sqrt(i);
    return [n(Math.cos(t) * d), n(Math.sin(t) * d)] as const;
  });
  return { petals, seeds, core: 12 + rand() * 5 };
}

const SYNODIC = 29.530588853;
/** Moon phase for a calendar date: 0 new, 0.5 full. */
export function moonPhase(isoDate: string) {
  const t = Date.parse(`${isoDate.slice(0, 10)}T21:00:00Z`);
  if (Number.isNaN(t)) return 0.5;
  const days = (t - Date.UTC(2000, 0, 6, 18, 14)) / 86400000;
  return (((days % SYNODIC) + SYNODIC) % SYNODIC) / SYNODIC;
}
export function moonName(p: number) {
  const names = ['New moon', 'Waxing crescent', 'First quarter', 'Waxing gibbous', 'Full moon', 'Waning gibbous', 'Last quarter', 'Waning crescent'];
  return names[Math.round(p * 8) % 8];
}
/** The lit part of a disc of radius r (northern hemisphere). */
export function moonPath(p: number, r = 100) {
  const waxing = p < 0.5, x = Math.cos(p * Math.PI * 2) * r;
  const limb = waxing ? 1 : 0;
  const inner = x > 0 ? 1 - limb : limb;
  return `M0 ${-r}A${r} ${r} 0 0 ${limb} 0 ${r}A${n(Math.abs(x))} ${r} 0 0 ${inner} 0 ${-r}Z`;
}
/** Stars, and the short line that joins one star per letter. */
export function sky(name: string, w = 1200, h = 700) {
  const rand = rng(seedOf(name));
  const stars = Array.from({ length: 110 }, () => ({ x: n(rand() * w), y: n(rand() * h), r: n(0.6 + rand() ** 3 * 2.2), o: n(0.35 + rand() * 0.65) }));
  const count = Math.min(9, Math.max(4, [...name.replace(/[^\p{L}]/gu, '')].length));
  const line = Array.from({ length: count }, (_, i) => [n(w * (0.1 + (0.8 * i) / (count - 1)) + (rand() - 0.5) * 60), n(h * (0.12 + rand() * 0.3))] as const);
  return { stars, line };
}
