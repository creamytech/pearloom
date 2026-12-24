/** The place a site is built around: what they said, where they said it is, in the colors they chose. */
import { cleanScene, type Scene } from './scene';
import { colorway, look } from './looks';
import { readPlace } from './read-place';
import { seedOf } from './art';
import { mapped, type Site } from './site';

const mix = (a: string, b: string, t: number) => `#${[1, 3, 5].map((i) => Math.round(parseInt(a.slice(i, i + 2), 16) * (1 - t) + parseInt(b.slice(i, i + 2), 16) * t).toString(16).padStart(2, '0')).join('')}`;
/** What the reader hears: their own sentence first, then whatever the site already knows. */
/** The town out of an address. The street is left out: nobody on Lodge Street means a lodge. */
const townOf = (address: string) => address.split(',').slice(1).join(',').trim();
export const saidOf = (s: Site) => s.say || [s.venue, s.city || townOf(s.address)].filter(Boolean).join(', ');

export function sceneOf(s: Site): Scene {
  const l = look(s.look), c = colorway(l, s.colorway), { scene, hued } = readPlace([saidOf(s), !s.say && mapped(s) && !/^\d/.test(s.map.name) ? s.map.name : ''].filter(Boolean).join(', '), { lat: mapped(s) ? s.map.lat : undefined, occasion: s.occasion, date: s.date, time: s.time.replace(/^(\d{1,2})(?::(\d{2}))?\s*([ap])\.?m\.?$/i, (_, h, m, p) => `${String((+h % 12) + (p.toLowerCase() === 'p' ? 12 : 0)).padStart(2, '0')}:${m ?? '00'}`), look: l.id });
  if (!saidOf(s)) scene.seed = 1 + (seedOf(s.a + s.b) % 9973);
  if (!hued) { scene.flowers = [mix(c.a, '#ffffff', .68), '#fffaf3', mix(c.b, '#ffffff', .42)]; scene.accent = l.id === 'gilded' ? mix(c.c, c.b, .35) : l.id === 'candlelit' ? mix(c.c, c.b, .5) : c.a; }
  else if (l.id === 'gilded') scene.accent = mix(c.c, c.b, .35);
  if (l.id === 'ink') scene.accent = c.ink;
  const ground = mapped(s);
  return cleanScene({ ...scene, ...s.place, style: l.id, ...(ground ? { ground } : {}) })!;
}
