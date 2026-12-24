/** What a miniature is made of. Small enough to save with the site, plain enough to edit by hand. */
export const SETTINGS = ['garden', 'vineyard', 'farm', 'beach', 'lake', 'mountain', 'forest', 'desert', 'city', 'room'] as const;
export const BUILDINGS = ['villa', 'barn', 'chapel', 'manor', 'tent', 'glasshouse', 'cottage', 'city', 'palace', 'lodge', 'none'] as const;
export const TREES = ['cypress', 'olive', 'oak', 'pine', 'palm', 'birch', 'blossom', 'cactus'] as const;
export const SEASONS = ['spring', 'summer', 'autumn', 'winter'] as const;
export const HOURS = ['day', 'golden', 'dusk', 'night'] as const;
export const CEREMONIES = ['ring', 'canopy', 'mandap', 'none'] as const;
export const DININGS = ['long', 'round', 'none'] as const;
export const EXTRAS = ['dog', 'cat', 'car', 'van', 'bicycle', 'sailboat', 'rowboat', 'piano', 'campfire', 'picnic', 'telescope', 'surfboards', 'hotairballoon', 'balloons', 'cake', 'bar', 'dancefloor', 'umbrella', 'bench', 'stage', 'crib'] as const;
export const MOMENTS = ['cafe', 'kitchen', 'road', 'books', 'stage', 'bench', 'tentcamp', 'beach', 'sail', 'balloon', 'picnic', 'home', 'mountain', 'city', 'crib', 'chapel', 'table', 'bicycle', 'stars'] as const;
export const STYLES = ['natural', 'porcelain', 'watercolor', 'ink', 'papercut', 'candlelit', 'clay', 'gilded'] as const;

export type Setting = (typeof SETTINGS)[number];
export type Building = (typeof BUILDINGS)[number];
export type Tree = (typeof TREES)[number];
export type Season = (typeof SEASONS)[number];
export type Hour = (typeof HOURS)[number];
export type Extra = (typeof EXTRAS)[number];
export type Moment = (typeof MOMENTS)[number];
export type Style = (typeof STYLES)[number];

export interface Scene {
  setting: Setting;
  building: Building;
  trees: Tree[];
  season: Season;
  hour: Hour;
  ceremony: (typeof CEREMONIES)[number];
  dining: (typeof DININGS)[number];
  extras: Extra[];
  /** Colors, as #rrggbb. */
  wall: string;
  roof: string;
  flowers: [string, string, string];
  accent: string;
  fur: string;
  style: Style;
  seed: number;
  /** The real place, boiled down from the map by the engine. Empty or missing means one made up from their words. */
  ground?: string;
}

export const SCENE: Scene = {
  setting: 'garden', building: 'villa', trees: ['cypress', 'olive'], season: 'summer', hour: 'golden', ceremony: 'ring', dining: 'long', extras: [],
  wall: '#f3eadc', roof: '#b87a5e', flowers: ['#f6d9d2', '#fffaf3', '#e7a596'], accent: '#a9443f', fur: '#c99a63', style: 'natural', seed: 1,
};

export const STYLE_NAME: Record<Style, [name: string, about: string]> = {
  natural: ['Natural', 'Soft sun, real colors'],
  porcelain: ['Porcelain', 'Glazed white with a gold line'],
  watercolor: ['Watercolor', 'Loose washes on paper'],
  ink: ['Engraved', 'Fine lines in one ink'],
  papercut: ['Paper', 'Cut, folded and layered'],
  candlelit: ['Candlelit', 'Night, with every light on'],
  clay: ['Clay', 'Round, bright and handmade'],
  gilded: ['Gilded', 'Deep lacquer and gold leaf'],
};

/** What each piece is called where people choose it. */
export const SETTING_NAME: Record<Setting, string> = { garden: 'A garden', vineyard: 'A vineyard', farm: 'Farmland', beach: 'By the sea', lake: 'By a lake', mountain: 'In the mountains', forest: 'In the woods', desert: 'The desert', city: 'In town', room: 'Indoors' };
export const BUILDING_NAME: Record<Building, string> = { villa: 'A villa', barn: 'A barn', chapel: 'A chapel', manor: 'A grand house', tent: 'A tent', glasshouse: 'A glasshouse', cottage: 'A family house', city: 'A town building', palace: 'A palace', lodge: 'A lodge', none: 'Nothing' };
export const TREE_NAME: Record<Tree, string> = { cypress: 'Cypress', olive: 'Olive', oak: 'Oak', pine: 'Pine', palm: 'Palm', birch: 'Birch', blossom: 'Blossom', cactus: 'Cactus' };
export const EXTRA_NAME: Record<Extra, string> = {
  dog: 'The dog', cat: 'The cat', car: 'Old car', van: 'Camper van', bicycle: 'Bicycle', sailboat: 'Sailboat', rowboat: 'Rowboat', piano: 'Piano', campfire: 'Campfire', picnic: 'Picnic', telescope: 'Telescope', surfboards: 'Surfboards',
  hotairballoon: 'Hot air balloon', balloons: 'Balloons', cake: 'Cake', bar: 'Bar', dancefloor: 'Dance floor', umbrella: 'Parasol', bench: 'Bench', stage: 'Stage', crib: 'Crib',
};
/** Things that don't belong at a memorial, and drawing styles that don't either. */
export const MERRY: readonly string[] = ['balloons', 'dancefloor', 'cake', 'bar', 'stage', 'hotairballoon', 'surfboards', 'clay', 'gilded'];

const hex = (v: unknown, or: string) => (typeof v === 'string' && /^#[0-9a-f]{6}$/i.test(v) ? v.toLowerCase() : or);
const one = <T extends string>(list: readonly T[], v: unknown, or: T): T => (list.includes(v as T) ? (v as T) : or);
const many = <T extends string>(list: readonly T[], v: unknown, max: number): T[] => (Array.isArray(v) ? [...new Set(v.filter((x): x is T => list.includes(x)))].slice(0, max) : []);

/** Anything in, a scene that can be drawn out. */
export function cleanScene(v: unknown): Scene | null {
  if (!v || typeof v !== 'object') return null;
  const s = v as Partial<Scene>, d = SCENE, f = Array.isArray(s.flowers) ? s.flowers : [];
  return {
    setting: one(SETTINGS, s.setting, d.setting), building: one(BUILDINGS, s.building, d.building), trees: many(TREES, s.trees, 2), season: one(SEASONS, s.season, d.season),
    hour: one(HOURS, s.hour, d.hour), ceremony: one(CEREMONIES, s.ceremony, d.ceremony), dining: one(DININGS, s.dining, d.dining), extras: many(EXTRAS, s.extras, 6),
    wall: hex(s.wall, d.wall), roof: hex(s.roof, d.roof), flowers: [hex(f[0], d.flowers[0]), hex(f[1], d.flowers[1]), hex(f[2], d.flowers[2])], accent: hex(s.accent, d.accent), fur: hex(s.fur, d.fur),
    style: one(STYLES, s.style, d.style), seed: Number.isFinite(s.seed) ? Math.abs(Math.trunc(s.seed!)) % 1e6 : 1,
    ...(typeof s.ground === 'string' && s.ground.length < 40000 && /^[A-Za-z0-9+/]+=*$/.test(s.ground) ? { ground: s.ground } : {}),
  };
}

/** Only the parts of a scene someone chose by hand, checked the same way. */
export function cleanPart(v: unknown): Partial<Scene> {
  if (!v || typeof v !== 'object') return {};
  const all = cleanScene(v)!, raw = v as Record<string, unknown>, out: Record<string, unknown> = {};
  for (const k of ['setting', 'building', 'trees', 'season', 'hour', 'extras', 'wall', 'roof', 'flowers', 'accent', 'fur', 'seed'] as const) if (raw[k] !== undefined) out[k] = all[k];
  return out as Partial<Scene>;
}
