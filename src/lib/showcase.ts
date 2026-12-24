/** The scenes Pearloom shows of itself. The home page lays them out; scripts/scenes.mjs takes their pictures. */
import type { Hour, Scene } from './scene';
import type { ShotName } from '../scene/shots';
import type { About } from './read-place';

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
