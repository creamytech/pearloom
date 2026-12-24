/**
 * How one site is laid out. Their photos lead. The place is drawn once, where
 * the page says where it is, unless they asked for more of it or none. What they
 * gave us, the place and the seed decide the rest, so two sites in the same look
 * still open differently, turn different corners, and put their words on
 * different sides. Nothing here is random twice: the same site always comes out
 * the same.
 */
import type { Set3 } from '../scene/place';
import { shotsFor, type ShotName } from '../scene/shots';
import type { Hour, Moment, Scene } from '../lib/scene';
import { readMoments } from '../lib/read-place';
import { look } from '../lib/looks';
import { occasion } from '../lib/occasions';
import { onPhoto, visible, type Opening, type SectionId, type Site } from '../lib/site';
import { shapeOf } from '../lib/shape';
import { minutes } from './phase';
import { seedOf } from '../lib/art';

type Two = [number, number]; type Four = [number, number, number, number];
/** Where the camera stands for one part of the page. `slot` names the picture that can stand in for it. */
export interface Stand { slot: string; shot: ShotName; hour: Hour; shift: Two; edge: Four; tallShift: Two; tallEdge: Four; zoom: number }
export type Side = 'left' | 'right' | 'middle';
/** `tint` lays the part on the look's own pale color. `photos` go beside the words, or are the whole of it. */
export interface Part { id: SectionId | 'break' | 'snaps'; stand?: Stand; side: Side; form: string; tint?: boolean; photos?: string[] }
export interface Row { stand: Stand; side: Side }
export interface Plan {
  open: Opening;
  /** What the page opens on: their photos, or a view of the place, or neither. */
  photos: string[]; hero?: Stand; side: Side;
  /** Parts in order, in runs: a run either lies on the page or stands in the place. */
  runs: { on: 'page' | 'place'; parts: Part[] }[];
  rows: Row[]; tales: Moment[];
  /** What it ends on: the same choice again. */
  last: string; end?: Stand;
}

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

  // Their photos, and who gets which. A page only borrows from the album when there is enough left in it.
  const all = s.draw === 'all', none = s.draw === 'none', album = s.gallery.filter((x) => x !== s.cover), rest = [...album];
  const wide = (x: string) => shapeOf(x) || 1.2, take = (want: 'wide' | 'tall'): string => { if (!rest.length) return ''; const best = [...rest].sort((x, y) => (want === 'wide' ? wide(y) - wide(x) : wide(x) - wide(y)))[0]; rest.splice(rest.indexOf(best), 1); return best; };
  const chosen = s.open && (onPhoto(s.open) ? !!s.cover : !none) ? s.open : '', shape = wide(s.cover);
  const opening: Opening = (chosen === 'trio' && album.length < 2 ? 'split' : chosen) || (s.cover
    ? pick<Opening>('photo', [...(shape > 1.15 ? ['full', 'full', 'photo', 'masthead'] : shape < .95 ? ['split', 'split', 'masthead', 'photo'] : ['full', 'split', 'masthead', 'photo']) as Opening[], ...(album.length > 3 ? ['trio' as const] : [])])
    : none ? 'low' : pick<Opening>('open', gentle ? ['low', 'wide', 'side'] : ['sky', 'sky', 'low', 'side', 'wide']));
  const led = onPhoto(opening), far = mixed<ShotName>('far', ['arrive', 'valley']), photos = led ? [s.cover, ...(opening === 'trio' ? [take('tall'), take('tall')] : [])] : [];
  const hero = led || none ? undefined : stand('hero', ({ sky: far, low: ['arrive', ...far], side: far, wide: ['ridge', 'valley'] } as Record<string, ShotName[]>)[opening], scene.hour === 'dusk' || scene.hour === 'night' ? scene.hour : base, ({
    sky: { shift: [0, -.17] as Two, edge: [0, 0, 0, .2] as Four, tallShift: [0, -.12] as Two, tallEdge: [0, 0, 0, .3] as Four },
    low: { shift: [0, .17] as Two, edge: [0, 0, 0, .56] as Four, tallShift: [0, .17] as Two, tallEdge: [0, 0, 0, .52] as Four },
    side: { shift: [.21, -.05] as Two, edge: [.52, 0, 0, .1] as Four, tallShift: [0, -.09] as Two, tallEdge: [0, 0, 0, .3] as Four },
    wide: { shift: [0, -.1] as Two, edge: [0, 0, 0, .14] as Four, tallShift: [0, -.09] as Two, tallEdge: [0, 0, 0, .3] as Four, zoom: 1.16 },
  } as Record<string, Partial<Stand>>)[opening]);
  const lend = album.length > 7 ? 4 : album.length > 4 ? 3 : album.length > 2 ? 2 : 0; let lent = 0;
  const borrow = (want: 'wide' | 'tall') => (lent < lend ? (lent++, [take(want)].filter(Boolean)) : []);

  // The day, walked. Each thing on it happens somewhere, in the light it happens in.
  const events = s.events.filter((e) => e.name), first = roll('rows') > .5 ? 0 : 1, spare = mixed<ShotName>('spare', ['door', 'own', 'valley', 'shore', 'arrive', 'behind']);
  const at = (t: string): Hour => { const m = minutes(t); return m === null ? base : m < 14 * 60 ? 'day' : m < 18 * 60 ? 'golden' : m < 20 * 60 ? 'dusk' : 'night'; };
  const WANTS: [RegExp, ShotName[]][] = [[VOWS, ['aisle', 'vow']], [FOOD, ['feast', 'lights', 'own']], [LATE, ['lights', 'feast', 'door']], [MEET, ['door', 'own', 'valley']]];
  const rows: Row[] = !all || events.length > 6 ? [] : events.map((e, i) => {
    const side: Side = (i + first) % 2 ? 'right' : 'left', shot = [...(WANTS.find(([r]) => r.test(e.name))?.[1] ?? []), ...spare], up = side === 'left' ? 1 : -1;
    return { side, stand: stand(`row-${i}`, shot, at(e.time), { shift: [up * .16, -.05], edge: [side === 'left' ? .34 : 0, 0, side === 'right' ? .34 : 0, .08], tallShift: [0, .13], tallEdge: [0, 0, 0, .2] }) };
  });

  const other = (x: Side): Side => (x === 'left' ? 'right' : 'left'); let side: Side = rows.length ? other(rows.at(-1)!.side) : pick<Side>('side', ['left', 'right']);
  const turn = () => (side = other(side)), stood = (x: () => Stand) => (all ? { stand: x() } : {}), told = s.story.some((x) => x.photo);
  // Photos are handed out here rather than where they land, so the big ones get first pick.
  const last = led || (none && s.cover) ? borrow('wide')[0] ?? '' : '', beat = all || !led ? [] : borrow('wide'), byDay = all ? [] : borrow('tall'), byForm = all ? [] : borrow('tall');
  const parts: Record<SectionId, () => Part> = {
    story: () => ({ id: 'story', side: 'middle', form: told || all ? pick('story', ['stagger', 'river', 'margin']) : pick('said', ['columns', 'margin']) }),
    schedule: () => { const x = rows[0]?.side ?? turn(); return { id: 'schedule', side: x, form: rows.length ? 'walk' : byDay.length ? 'beside' : pick('day', ['ledger', 'bill']), photos: byDay, ...stood(() => ({ ...stand('schedule', ['vow', 'aisle', 'door', 'valley'], base, beside(x, { shift: [x === 'left' ? .24 : -.24, -.04], edge: x === 'left' ? [.7, 0, 0, .1] : [0, 0, .7, .1] })) })) }; },
    details: () => { const x = turn(); return { id: 'details', side: x, form: none ? 'facts' : 'map', ...(none ? {} : { stand: stand('details', ['above'], own ?? 'golden', { shift: [x === 'left' ? .19 : -.19, 0], edge: x === 'left' ? [.5, 0, 0, 0] : [0, 0, .5, 0], tallShift: [0, .19], tallEdge: [0, 0, 0, .2] }) }) }; },
    gallery: () => ({ id: 'gallery', side: 'middle', form: album.length < 3 ? 'pair' : pick('gallery', s.gallery.length > 5 ? ['wall', 'wall', 'strip'] : ['wall', 'strip']) }),
    travel: () => { const x = turn(); return { id: 'travel', side: x, form: 'beside', ...stood(() => stand('travel', mixed('travel', ['ridge', 'valley', 'behind', 'shore', 'arrive']), base, beside(x))) }; },
    registry: () => ({ id: 'registry', side: 'middle', form: pick('registry', ['lines', 'pair']) }),
    faq: () => ({ id: 'faq', side: pick<Side>('faq', ['left', 'right']), form: 'list' }),
    rsvp: () => { const x: Side = byForm.length ? turn() : pick<Side>('rsvp', ['left', 'right', 'middle']); return { id: 'rsvp', side: x, form: byForm.length ? 'beside' : 'card', photos: byForm, ...stood(() => stand('rsvp', gentle ? ['own', 'arrive', 'valley'] : ['lights', 'feast', 'door', 'arrive'], own ?? 'dusk', x === 'middle' ? { shift: [0, -.24], edge: [0, .2, 0, .1], tallShift: [0, .24], tallEdge: [0, 0, 0, .3] } : beside(x))) }; },
  };
  const has: Part[] = [], shown = visible(s), shade: SectionId[] = roll('shade') < .5 ? ['schedule', 'registry'] : ['story', 'travel'];
  if (s.cover && !led) has.push({ id: 'break', side: 'middle', form: 'full', photos: [s.cover] });
  for (const id of shown) {
    has.push({ ...parts[id](), ...(!all && shade.includes(id) ? { tint: true } : {}) });
    if (beat.length && id === (shown.includes('schedule') ? 'schedule' : 'story')) has.push({ id: 'break', side: 'middle', form: 'full', photos: beat });
  }
  has.push({ id: 'snaps', side: 'middle', form: 'wall' });
  const runs: Plan['runs'] = [];
  for (const p of has) { const on = p.stand ? 'place' : 'page'; if (on === 'page' && runs.at(-1)?.on === 'page') runs.at(-1)!.parts.push(p); else runs.push({ on, parts: [p] }); }
  before = before.filter((x) => x !== 'lights' || gentle);
  const end = none || (led && !all) ? undefined : stand('end', gentle ? ['ridge', 'valley', 'arrive'] : ['arrive', 'lights', 'ridge'], gentle ? 'dusk' : 'night', { shift: [0, -.22], edge: [0, 0, 0, .1], tallShift: [0, -.18], tallEdge: [0, 0, 0, .1] });
  return { open: opening, photos, hero, side: pick<Side>('lean', ['left', 'right']), rows, tales: all ? readMoments(s.story, scene.seed) : [], last: end ? '' : last, end, runs };
}

/** Goes up when the drawing itself changes, so pictures are taken again at the next publish. */
const DRAWING = 3;
/** Which pictures belong to this plan. Move the camera or change the place and the old ones no longer fit. */
export const stillKey = (scene: Scene, p: Plan) => `${seedOf(JSON.stringify([scene, standsOf(p), p.tales])).toString(36)}-${DRAWING}`;
/** Pictures of an older drawing are still pictures of the right place. */
export const sameStills = (x: string | undefined, y: string) => x?.split('-')[0] === y.split('-')[0];

/** What to write on the map: the first thing that happens at each spot. */
export function pinsFor(s: Site, set: Set3): { mark: 'vow' | 'feast' | 'home'; name: string; time: string }[] {
  // On the real one we know which building it is, not who stands where.
  if (set.real) return s.venue || s.map.name ? [{ mark: 'home', name: s.venue || s.map.name, time: '' }] : [];
  const find = (r: RegExp, not: string[]) => s.events.find((e) => e.name && r.test(e.name) && !not.includes(e.name)), out: ReturnType<typeof pinsFor> = [], add = (mark: 'vow' | 'feast' | 'home', r: RegExp) => { if (!set.marks[mark]) return; const e = find(r, out.map((x) => x.name)); if (e) out.push({ mark, name: e.name, time: e.time }); };
  add('vow', VOWS); add('feast', FOOD); add('home', LATE); if (!out.some((x) => x.mark === 'home')) add('home', MEET);
  if (!out.length && s.venue && set.marks.home) out.push({ mark: 'home', name: s.venue, time: s.time });
  return out;
}

/** Every picture a published site keeps, so it opens at once and works where it can't be drawn. */
export const standsOf = (p: Plan): Stand[] => [p.hero, ...p.runs.flatMap((r) => r.parts.map((x) => x.stand)), p.end].filter((x) => !!x);
