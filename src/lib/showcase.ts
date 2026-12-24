/** The scenes Pearloom shows of itself. The home page lays them out; scripts/scenes.mjs takes their pictures. */
import type { Hour, Scene } from './scene';
import type { ShotName } from '../scene/shots';
import type { About } from './read-place';
import { occasion } from './occasions';
import { blankSite, type Site } from './site';

export const HOME_SAYS = 'A villa in Tuscany, in June, with our dog';
export interface Stop { id: string; shot: ShotName; hour: Hour; shift: [number, number]; edge: [number, number, number, number]; tallShift: [number, number]; tallEdge: [number, number, number, number]; zoom?: number }
export const STOPS: Stop[] = [
  { id: 'hill', shot: 'valley', hour: 'golden', shift: [.19, -.17], edge: [0, 0, 0, .14], tallShift: [0, -.21], tallEdge: [0, 0, 0, .1] },
  { id: 'aisle', shot: 'aisle', hour: 'golden', shift: [.03, -.27], edge: [0, 0, 0, .1], tallShift: [-.12, -.17], tallEdge: [0, 0, 0, .1], zoom: .62 },
  { id: 'table', shot: 'feast', hour: 'dusk', shift: [-.2, -.05], edge: [0, 0, .62, .1], tallShift: [0, .2], tallEdge: [0, 0, 0, .34] },
  { id: 'above', shot: 'above', hour: 'golden', shift: [.17, 0], edge: [0, 0, 0, 0], tallShift: [0, -.16], tallEdge: [0, 0, 0, 0] },
  { id: 'night', shot: 'lights', hour: 'night', shift: [0, -.17], edge: [0, 0, 0, .1], tallShift: [0, -.12], tallEdge: [0, 0, 0, .1] },
];

export interface Show { id: string; to: string; name: string; line: string; say: string; about: About; shot: ShotName; scene?: Partial<Scene>; w: number; h: number; moment?: string }
export const SHOWS: Show[] = [
  { id: 'rose', to: 'milestone-birthday', name: 'Rose turns eighty', line: 'A birthday in the back garden', say: 'our house in spring, cherry blossoms, blush, piano and cake', about: { occasion: 'milestone-birthday', look: 'papercut' }, shot: 'arrive', w: 1000, h: 640 },
  { id: 'asha', to: 'wedding', name: 'Asha & Dev', line: 'Three days in Udaipur', say: 'a palace in Udaipur, marigold', about: { occasion: 'wedding', look: 'natural' }, shot: 'arrive', scene: { hour: 'dusk' }, w: 1100, h: 700 },
  { id: 'walter', to: 'memorial', name: 'Remembering Walter', line: 'Under his oak', say: 'a quiet field with an oak and a bench', about: { occasion: 'memorial', look: 'watercolor' }, shot: 'arrive', scene: { trees: ['oak'], setting: 'garden', building: 'none', extras: ['bench'], seed: 12 }, w: 820, h: 640 },
  { id: 'reunion', to: 'reunion', name: 'The Okafors, all 64', line: 'A reunion at the lake', say: 'a lodge on Lake Tahoe, camp fire, canoe, dog', about: { occasion: 'reunion', look: 'natural' }, shot: 'shore', scene: { hour: 'golden', seed: 21 }, w: 1000, h: 640 },
  { id: 'sofia', to: 'quinceanera', name: 'Sofía’s quince', line: 'A ballroom in gold', say: 'a mansion in San Antonio, hot pink', about: { occasion: 'quinceanera', look: 'gilded' }, shot: 'door', scene: { building: 'manor', trees: ['palm'], ceremony: 'none' }, w: 820, h: 760 },
  { id: 'baby', to: 'baby-shower', name: 'Hello, little one', line: 'A shower for Maya', say: 'our house, yellow, balloons, picnic', about: { occasion: 'baby-shower', look: 'clay' }, shot: 'door', w: 820, h: 640 },
  { id: 'eli', to: 'bar-mitzvah', name: 'Eli’s bar mitzvah', line: 'Brooklyn, in one ink', say: 'a synagogue in Brooklyn, navy', about: { occasion: 'bar-mitzvah', look: 'ink' }, shot: 'arrive', w: 1000, h: 700 },
  { id: 'june', to: 'wedding', name: 'June & Marcus', line: 'New Year’s Eve in Vermont', say: 'a lodge in the mountains in the snow, candlelight', about: { occasion: 'wedding', look: 'candlelit' }, shot: 'arrive', scene: { setting: 'mountain', building: 'lodge', trees: ['pine'], season: 'winter' }, w: 1100, h: 700 },
  { id: 'cape', to: 'bachelorette-party', name: 'Four days at the cape', line: 'A bachelorette weekend', say: 'a cottage on the beach, van and surfboards', about: { occasion: 'bachelorette-party', look: 'natural' }, scene: { trees: ['palm'], hour: 'golden' }, shot: 'arrive', w: 1000, h: 640 },
];
export const BAND = { shot: 'arrive' as ShotName, say: HOME_SAYS, w: 1280, h: 620, shift: [0, -.08] as [number, number] };

/** One of each kind of event, for its own page: what they said, who they are, and where it is. */
export const EVENTS: Record<string, [say: string, a: string, b: string, venue: string, city: string, colorway: string]> = {
  wedding: ['a vineyard in Sonoma in September, long tables under the oaks', 'June', 'Marcus', 'Alder Vineyard', 'Healdsburg, California', 'olive'],
  engagement: ['a rooftop in Brooklyn at dusk', 'Priya', 'Sam', 'The Water Tower', 'Brooklyn, New York', 'blue'],
  'bachelorette-party': ['a cottage on the beach, van and surfboards', 'Lucía', '', 'The pink house', 'Folly Beach, South Carolina', 'bubble'],
  'bachelor-party': ['a cabin on Lake Tahoe, camp fire, canoe', 'Theo', '', 'Cabin nine', 'Tahoe City, California', 'sky'],
  'bridal-shower': ['a glasshouse in May, blush, cake', 'Nora', '', 'The Orchid House', 'Hudson, New York', 'wisteria'],
  'bridal-luncheon': ['a garden in Charleston, dogwoods, white', 'Camille', '', 'Aunt Bea’s garden', 'Charleston, South Carolina', 'garden'],
  'rehearsal-dinner': ['a villa in Santa Barbara at dusk, long tables', 'Elena', 'Jack', 'Casa Lumbre', 'Santa Barbara, California', 'midnight'],
  'welcome-party': ['a lodge in the mountains at dusk, camp fire, open bar', 'Freya', 'Tomas', 'The Trailhead', 'Telluride, Colorado', 'wheat'],
  brunch: ['our house in the morning, yellow, a picnic', 'Hana', 'Will', 'The parents’ place', 'Evanston, Illinois', 'peach'],
  'vow-renewal': ['a chapel by the sea in Maine', 'Grace', 'Leon', 'Harbor Chapel', 'Camden, Maine', 'coast'],
  anniversary: ['a cottage on the coast of Maine, a rowboat, old books', 'Ingrid', 'Matthias', 'The Boathouse', 'Camden, Maine', 'oxblood'],
  birthday: ['our house in summer, balloons, dancing, coral', 'Marisol', '', 'Our back yard', 'Austin, Texas', 'party'],
  'milestone-birthday': ['our house in spring, cherry blossoms, piano and cake', 'Rose', '', 'The back garden', 'Chicago, Illinois', 'rose'],
  'first-birthday': ['our house, yellow, balloons, picnic and a dog', 'Otis', '', 'Our back garden', 'Austin, Texas', 'sunny'],
  'sweet-sixteen': ['a tent in the garden at dusk, hot pink, dancing', 'Zoe', '', 'The big tent', 'Scottsdale, Arizona', 'lilac'],
  graduation: ['a library with oaks, navy, balloons', 'Kwame', '', 'The East Lawn', 'Ann Arbor, Michigan', 'kite'],
  retirement: ['a cottage by the lake, a rowboat and a dog', 'Walt', '', 'Birch Point', 'Door County, Wisconsin', 'garden'],
  'baby-shower': ['our house in spring, sage, balloons and a picnic', 'Maya', '', 'Our house', 'Portland, Maine', 'mint'],
  'gender-reveal': ['our garden, balloons, lavender, cake', 'Dani', 'Chris', 'Our garden', 'Raleigh, North Carolina', 'meadow'],
  'sip-and-see': ['a cottage in the garden, dusty blue, a cat', 'Baby Iris', '', 'Our front porch', 'Savannah, Georgia', 'coast'],
  housewarming: ['our brownstone in the city, a bicycle, two cats', 'Bea', 'Jonah', 'Number 41', 'Brooklyn, New York', 'party'],
  quinceanera: ['a mansion in San Antonio, hot pink, dancing', 'Sofía', '', 'Casa Real', 'San Antonio, Texas', 'ruby'],
  'bar-mitzvah': ['a synagogue in Brooklyn, navy, dancing', 'Eli', '', 'Beth Shalom', 'Brooklyn, New York', 'navy'],
  'bat-mitzvah': ['a glasshouse in the garden, lavender, dancing', 'Talia', '', 'The Conservatory', 'Pittsburgh, Pennsylvania', 'blue'],
  baptism: ['a small white church with birches, white', 'Baby Theodore', '', 'St. Brigid’s', 'Galena, Illinois', 'celadon'],
  'first-communion': ['a church with cherry blossoms, white', 'Lucy', '', 'Holy Family', 'Hoboken, New Jersey', 'bone'],
  confirmation: ['a church in the hills with oaks', 'Gabriel', '', 'St. Mark’s', 'Asheville, North Carolina', 'bottle'],
  reunion: ['a lodge on the lake, camp fire, canoe, dog', 'The Okafor family', '', 'Camp Birchwood', 'Lake George, New York', 'sky'],
  memorial: ['a quiet field with an oak and a bench', 'Walter Ames', '', 'Under his oak', 'Northfield, Vermont', 'garden'],
  funeral: ['a chapel with oaks, white', 'Ruth Adler', '', 'Chapel of the Pines', 'Lenox, Massachusetts', 'black'],
};
/** Which side the words are on, so no two of these pages open the same way. */
export type EventSide = 'left' | 'right' | 'top';
const FROM: Record<string, ShotName> = { birthday: 'door', housewarming: 'door', 'first-birthday': 'valley', engagement: 'valley', 'baby-shower': 'valley', 'first-communion': 'valley', 'vow-renewal': 'valley' };
export function eventStage(id: string) {
  const n = Math.max(0, Object.keys(EVENTS).indexOf(id)), side = (['left', 'top', 'right'] as const)[n % 3];
  const how: Record<EventSide, Pick<Stop, 'shift' | 'edge'>> = { left: { shift: [.2, -.08], edge: [.42, 0, 0, .16] }, right: { shift: [-.2, -.08], edge: [0, 0, .42, .16] }, top: { shift: [0, -.27], edge: [0, .1, 0, .14] } };
  return { side, shot: FROM[id] ?? ('arrive' as ShotName), ...how[side], tallShift: [0, -.24] as [number, number], tallEdge: [0, .12, 0, .16] as Stop['tallEdge'], zoom: side === 'top' ? 1.05 : 1 };
}
/** The site such an event might have. */
export function eventSite(id: string): Site {
  const [say, a, b, venue, city, colorway] = EVENTS[id] ?? EVENTS.wedding;
  return { ...blankSite(id, a, b), say, venue, city, look: occasion(id).look, colorway };
}
