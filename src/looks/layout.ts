/**
 * How one site is laid out. The place, the names and the seed decide it, so two
 * sites in the same look still open differently, turn different corners, and
 * put their words on different sides. Nothing here is random twice: the same
 * site always comes out the same.
 */
import type { Set3 } from '../scene/place';
import { shotsFor, type ShotName } from '../scene/shots';
import type { Hour, Moment, Scene } from '../lib/scene';
import { readMoments } from '../lib/read-place';
import { look } from '../lib/looks';
import { occasion } from '../lib/occasions';
import { visible, type Opening, type SectionId, type Site } from '../lib/site';
import { minutes } from './phase';
import { seedOf } from '../lib/art';

type Two = [number, number]; type Four = [number, number, number, number];
/** Where the camera stands for one part of the page. `slot` names the picture that can stand in for it. */
export interface Stand { slot: string; shot: ShotName; hour: Hour; shift: Two; edge: Four; tallShift: Two; tallEdge: Four; zoom: number }
export type Side = 'left' | 'right' | 'middle';
export interface Part { id: SectionId | 'cover' | 'snaps'; stand?: Stand; side: Side; form: string }
export interface Row { stand: Stand; side: Side }
export interface Plan { open: Opening; hero: Stand; /** Parts in order, in runs: a run either lies on the page or stands in the place. */ runs: { on: 'page' | 'place'; parts: Part[] }[]; rows: Row[]; tales: Moment[]; end: Stand }

export const rnd = (seed: number) => { let a = (seed * 2654435761) >>> 0 || 1; return () => { a = (a + 0x6d2b79f5) >>> 0; let t = a; t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; };

/** Looks that stay in one light all day: a drawing doesn't get dark, and the dark ones already are. */
const STILL_LIGHT: Record<string, Hour> = { ink: 'golden', watercolor: 'golden', candlelit: 'night' };
const VOWS = /ceremon|vow|service|mass|baptis|nikah|chupp|bless|communion|naming|renewal|prayer/i, FOOD = /dinner|lunch|brunch|supper|meal|food|breakfast|banquet|feast|cake|barbecue|bbq|picnic|kiddush|table/i, LATE = /danc|party|band|\bdj\b|music|after|late|karaoke|sangeet|fireworks|toast|speech/i, MEET = /drink|cocktail|reception|champagne|arriv|door|welcome|open|coffee|come|gather|drop in|play/i;

export function layout(s: Site, scene: Scene, set: Set3): Plan {
  const l = look(s.look), gentle = occasion(s.occasion).tone === 'gentle', can = new Set(shotsFor(set)), own = STILL_LIGHT[l.id];
  // Each choice has a name and rolls for itself, so adding a photo doesn't move the dinner.
  const roll = (name: string) => rnd(scene.seed * 7 + seedOf(name) % 99991)(), pick = <T,>(name: string, xs: T[]) => xs[Math.floor(roll(name) * xs.length)];
  const mixed = <T,>(name: string, xs: T[]) => xs.map((x, i) => [roll(name + i), x] as const).sort((a, b) => a[0] - b[0]).map(([, x]) => x);
  const hour = (h: Hour): Hour => own ?? (gentle && h === 'night' ? 'dusk' : h);
  const base = hour(scene.hour === 'night' ? 'night' : scene.hour);
  let before: ShotName[] = [];
  /** The first of these the place can hold, that we haven't just come from. */
  const stand = (slot: string, wants: ShotName[], h: Hour, how: Partial<Stand>): Stand => {
    const open = wants.filter((n) => can.has(n)), shot = open.find((n) => !before.slice(-3).includes(n)) ?? open.find((n) => n !== before.at(-1)) ?? open[0] ?? [...can].find((n) => n !== before.at(-1)) ?? 'above'; before.push(shot);
    return { slot, shot, hour: hour(h), shift: [0, 0], edge: [0, 0, 0, .1], tallShift: [0, -.05], tallEdge: [0, 0, 0, .1], zoom: 1, ...how };
  };
  /** Words down one side, the place running off under them. */
  const beside = (side: Side, more: Partial<Stand> = {}): Partial<Stand> => { const k = side === 'left' ? 1 : -1, d = .6; return { shift: [k * .185, -.04], edge: side === 'left' ? [d, 0, 0, .1] : [0, 0, d, .1], tallShift: [0, .2], tallEdge: [0, 0, 0, .36], ...more }; };

  const opening: Opening = s.open === 'photo' && !s.cover ? 'low' : s.open || (s.cover && roll('photo') < .3 ? 'photo' : pick<Opening>('open', gentle ? ['low', 'wide', 'side'] : ['sky', 'sky', 'low', 'side', 'wide']));
  const far = mixed<ShotName>('far', ['arrive', 'valley']), hero = stand('hero', ({ sky: far, low: ['arrive', ...far], side: far, wide: ['ridge', 'valley'], photo: ['valley', 'arrive'] } as Record<Opening, ShotName[]>)[opening], scene.hour === 'dusk' || scene.hour === 'night' ? scene.hour : base, {
    sky: { shift: [0, -.17] as Two, edge: [0, 0, 0, .2] as Four, tallShift: [0, -.12] as Two, tallEdge: [0, 0, 0, .3] as Four },
    low: { shift: [0, .17] as Two, edge: [0, 0, 0, .56] as Four, tallShift: [0, .17] as Two, tallEdge: [0, 0, 0, .52] as Four },
    side: { shift: [.21, -.05] as Two, edge: [.52, 0, 0, .1] as Four, tallShift: [0, -.09] as Two, tallEdge: [0, 0, 0, .3] as Four },
    wide: { shift: [0, -.1] as Two, edge: [0, 0, 0, .14] as Four, tallShift: [0, -.09] as Two, tallEdge: [0, 0, 0, .3] as Four, zoom: 1.16 },
    photo: { shift: [0, -.24] as Two, edge: [0, .3, 0, .12] as Four, tallShift: [0, -.24] as Two, tallEdge: [0, .3, 0, .1] as Four },
  }[opening]);

  // The day, walked. Each thing on it happens somewhere, in the light it happens in.
  const events = s.events.filter((e) => e.name), first = roll('rows') > .5 ? 0 : 1, spare = mixed<ShotName>('spare', ['door', 'own', 'valley', 'shore', 'arrive', 'behind']);
  const at = (t: string): Hour => { const m = minutes(t); return m === null ? base : m < 14 * 60 ? 'day' : m < 18 * 60 ? 'golden' : m < 20 * 60 ? 'dusk' : 'night'; };
  const WANTS: [RegExp, ShotName[]][] = [[VOWS, ['aisle', 'vow']], [FOOD, ['feast', 'lights', 'own']], [LATE, ['lights', 'feast', 'door']], [MEET, ['door', 'own', 'valley']]];
  const rows: Row[] = events.length > 6 ? [] : events.map((e, i) => {
    const side: Side = (i + first) % 2 ? 'right' : 'left', shot = [...(WANTS.find(([r]) => r.test(e.name))?.[1] ?? []), ...spare], up = side === 'left' ? 1 : -1;
    return { side, stand: stand(`row-${i}`, shot, at(e.time), { shift: [up * .16, -.05], edge: [side === 'left' ? .34 : 0, 0, side === 'right' ? .34 : 0, .08], tallShift: [0, .13], tallEdge: [0, 0, 0, .2] }) };
  });

  const other = (x: Side): Side => (x === 'left' ? 'right' : 'left'); let side: Side = rows.length ? other(rows.at(-1)!.side) : pick<Side>('side', ['left', 'right']);
  const turn = () => (side = other(side));
  const parts: Record<SectionId, () => Part> = {
    story: () => ({ id: 'story', side: 'middle', form: pick('story', ['stagger', 'river', 'margin']) }),
    schedule: () => ({ id: 'schedule', side: rows[0]?.side ?? 'left', form: rows.length ? 'walk' : 'list', stand: { ...stand('schedule', ['vow', 'aisle', 'door', 'valley'], base, beside(rows[0]?.side ?? 'left', { shift: [(rows[0]?.side ?? 'left') === 'left' ? .24 : -.24, -.04], edge: (rows[0]?.side ?? 'left') === 'left' ? [.7, 0, 0, .1] : [0, 0, .7, .1] })) } }),
    details: () => { const x = turn(); return { id: 'details', side: x, form: 'map', stand: stand('details', ['above'], own ?? 'golden', { shift: [x === 'left' ? .17 : -.17, 0], edge: [0, 0, 0, 0], tallShift: [0, .19], tallEdge: [0, 0, 0, .2] }) }; },
    gallery: () => ({ id: 'gallery', side: 'middle', form: s.gallery.length < 3 ? 'scatter' : pick('gallery', s.gallery.length > 9 ? ['wall', 'strip'] : ['scatter', 'strip', 'wall']) }),
    travel: () => { const x = turn(); return { id: 'travel', side: x, form: 'beside', stand: stand('travel', mixed('travel', ['ridge', 'valley', 'behind', 'shore', 'arrive']), base, beside(x)) }; },
    registry: () => ({ id: 'registry', side: 'middle', form: pick('registry', ['lines', 'pair']) }),
    faq: () => ({ id: 'faq', side: pick<Side>('faq', ['left', 'right']), form: 'list' }),
    rsvp: () => { const x: Side = pick<Side>('rsvp', ['left', 'right', 'middle']); return { id: 'rsvp', side: x, form: 'card', stand: stand('rsvp', gentle ? ['own', 'arrive', 'valley'] : ['lights', 'feast', 'door', 'arrive'], own ?? 'dusk', x === 'middle' ? { shift: [0, -.24], edge: [0, .2, 0, .1], tallShift: [0, .24], tallEdge: [0, 0, 0, .3] } : beside(x)) }; },
  };
  const has: Part[] = [], shown = visible(s);
  if (s.cover && opening !== 'photo') has.push({ id: 'cover', side: pick<Side>('cover', ['left', 'right']), form: 'cover' });
  for (const id of shown) has.push(parts[id]());
  has.push({ id: 'snaps', side: 'middle', form: 'scatter' });
  const runs: Plan['runs'] = [];
  for (const p of has) { const on = p.stand && !s.plain ? 'place' : 'page'; if (on === 'page' && runs.at(-1)?.on === 'page') runs.at(-1)!.parts.push(p); else runs.push({ on, parts: [p] }); }
  before = before.filter((x) => x !== 'lights' || gentle);
  const end = stand('end', gentle ? ['ridge', 'valley', 'arrive'] : ['arrive', 'lights', 'ridge'], gentle ? 'dusk' : 'night', { shift: [0, -.22], edge: [0, 0, 0, .1], tallShift: [0, -.18], tallEdge: [0, 0, 0, .1] });
  return { open: opening, hero, rows, tales: readMoments(s.story, scene.seed), end, runs };
}

/** Goes up when the drawing itself changes, so pictures are taken again at the next publish. */
const DRAWING = 1;
/** Which picture set belongs to this site as it stands. Change the place or the running order and the old pictures no longer fit. */
export const stillKey = (s: Site, scene: Scene) => `${seedOf(JSON.stringify([scene, s.open, !!s.cover, s.hidden, s.a.length > 0, s.events.map((e) => [e.time, !!e.name]), s.story.map((x) => [x.title, !!x.photo]), !!s.hotels.length, s.gallery.length > 0])).toString(36)}-${DRAWING}`;
/** Pictures of an older drawing are still pictures of the right place. */
export const sameStills = (x: string | undefined, y: string) => x?.split('-')[0] === y.split('-')[0];

/** What to write on the map: the first thing that happens at each spot. */
export function pinsFor(s: Site, set: Set3): { mark: 'vow' | 'feast' | 'home'; name: string; time: string }[] {
  const find = (r: RegExp, not: string[]) => s.events.find((e) => e.name && r.test(e.name) && !not.includes(e.name)), out: ReturnType<typeof pinsFor> = [], add = (mark: 'vow' | 'feast' | 'home', r: RegExp) => { if (!set.marks[mark]) return; const e = find(r, out.map((x) => x.name)); if (e) out.push({ mark, name: e.name, time: e.time }); };
  add('vow', VOWS); add('feast', FOOD); add('home', LATE); if (!out.some((x) => x.mark === 'home')) add('home', MEET);
  if (!out.length && s.venue && set.marks.home) out.push({ mark: 'home', name: s.venue, time: s.time });
  return out;
}

/** Every picture a published site keeps, so it opens at once and works where it can't be drawn. */
export const standsOf = (p: Plan): Stand[] => [p.hero, ...p.runs.flatMap((r) => r.parts.flatMap((x) => (x.stand ? [x.stand] : []))), p.end];
