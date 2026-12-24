// A Pearloom site, as the looks and the maker see it.
//
// It is stored inside the same manifest every other Pearloom surface
// reads (guests, email, RSVP), so `toManifest` writes the shared fields
// and only what is new (look, colorway, town, hidden sections) lives
// under `manifest.v2`. The presence of `v2` is what sends a published
// site to this renderer; sites without it keep the original one.
import { isPair, occasion as occasionOf } from './occasions';
import { FACES, colorway, face as faceOf, look as lookOf } from './looks';
import { cleanPart, type Scene } from './scene';
import { clock, shiftDays } from './dates';

export const SECTIONS = ['story', 'schedule', 'details', 'gallery', 'travel', 'registry', 'faq', 'rsvp'] as const;
export type SectionId = (typeof SECTIONS)[number];
export const SECTION_LABEL: Record<SectionId, string> = {
  story: 'Story', schedule: 'Schedule', details: 'Details', gallery: 'Photos', travel: 'Places to stay', registry: 'Gifts', faq: 'Questions', rsvp: 'RSVP',
};

export interface Site {
  occasion: string;
  a: string; b: string;
  date: string; time: string;
  venue: string; address: string; city: string;
  tagline: string; kicker: string;
  story: { id: string; title: string; when: string; body: string; photo: string }[];
  events: { id: string; time: string; name: string; note: string; place: string }[];
  dress: string;
  hotels: { id: string; name: string; note: string; url: string }[];
  travelNote: string;
  registryNote: string;
  gifts: { id: string; name: string; url: string }[];
  faqs: { id: string; q: string; a: string }[];
  cover: string; gallery: string[];
  rsvpBy: string; meals: string[]; plusOnes: boolean; songs: boolean;
  look: string; colorway: string; hidden: SectionId[];
  /** Their place, in their words. Empty means: work it out from the venue. */
  say: string;
  /** What they changed about it by hand. */
  place: Partial<Scene>;
  /** Their place on the map, once we've found it. */
  map: Spot;
  /** Type, if not the look's own. */
  face: string;
  /** How the page opens. Empty lets the page decide. */
  open: '' | Opening;
  /** How much of the page is a drawing of the place. Empty is one, where the page says where it is. */
  draw: '' | 'all' | 'none';
  /** The part of the big photo to keep in view, as percentages: "50 38". */
  focus: string;
  /** Pictures of the place taken when it was published, by slot. `key` says which place they show. */
  stills: Record<string, string>;
}
/** What the map had at an address: `at` is the address it was for, `data` the land and buildings boiled down (empty when nothing was found), `nth` which building nearby they meant. */
export interface Spot { at: string; name: string; data: string; /** How far north, which says what winter is like there. */ lat: number; nth: number; off: boolean }
export const NOWHERE: Spot = { at: '', name: '', data: '', lat: 0, nth: 0, off: false };
export const spot = (v: unknown): Spot => {
  const m = (v && typeof v === 'object' ? v : {}) as Record<string, unknown>, data = typeof m.data === 'string' && m.data.length < 40000 && /^[A-Za-z0-9+/]*={0,2}$/.test(m.data) ? m.data : '';
  return typeof m.at === 'string' && m.at ? { at: m.at.slice(0, 640), name: typeof m.name === 'string' ? m.name.slice(0, 160) : '', data, lat: Math.max(-90, Math.min(90, Math.round(Number(m.lat) * 100) / 100 || 0)), nth: Math.max(0, Math.min(12, Math.trunc(Number(m.nth)) || 0)), off: m.off === true } : NOWHERE;
};
/** The address as one string, to tell whether what we found is still where they said. */
export const whereOf = (s: Pick<Site, 'venue' | 'address' | 'city'>) => [s.venue, s.address, s.city].map((x) => x.trim().toLowerCase().replace(/\s+/g, ' ')).join('|');
/** Nobody's back garden is on the map by that name. */
export const atHome = (venue: string) => /^(our|my|their|his|her|mum|mom|dad|gran|nan|grandma|grandpa)\b|^(the |a )?(back ?garden|back ?yard|garden|house|home|kitchen|living room|tbd|tba)$/i.test(venue.trim());
/** The real place, when we have it, it is still the right one, and they want it. */
export const mapped = (s: Site) => (s.map.data && !s.map.off && s.map.at === whereOf(s) ? s.map.data : '');
/** Five ways to open on a photo, then four to open on the place. */
export const PHOTO_OPENINGS = ['full', 'photo', 'split', 'masthead', 'trio'] as const;
export const OPENINGS = [...PHOTO_OPENINGS, 'sky', 'low', 'side', 'wide'] as const;
export type Opening = (typeof OPENINGS)[number];
export const onPhoto = (o: string) => (PHOTO_OPENINGS as readonly string[]).includes(o);
export const drawing = (v: unknown): Site['draw'] => (v === 'all' || v === 'none' ? v : '');
export const focal = (v: unknown) => (typeof v === 'string' && /^\d{1,3} \d{1,3}$/.test(v) ? v.split(' ').map((n) => Math.min(100, +n)).join(' ') : '');
export const opening = (v: unknown): Site['open'] => (OPENINGS.includes(v as Opening) ? (v as Opening) : '');

type Dict = Record<string, unknown>;
const obj = (v: unknown): Dict => (v && typeof v === 'object' && !Array.isArray(v) ? (v as Dict) : {});
const list = (v: unknown): Dict[] => (Array.isArray(v) ? v.map(obj) : []);
const str = (v: unknown) => (typeof v === 'string' ? v : '');
const strings = (v: unknown) => (Array.isArray(v) ? v.filter((x): x is string => typeof x === 'string' && !!x) : []);

/** Links hosts type end up in hrefs guests press: http(s) or nothing. */
export function safeUrl(raw: string): string {
  const s = raw.trim();
  if (!s) return '';
  try {
    const u = new URL(/^[a-z][a-z0-9+.-]*:/i.test(s) ? s : `https://${s}`);
    return u.protocol === 'https:' || u.protocol === 'http:' ? u.href : '';
  } catch { return ''; }
}
/** Photos may also be same-origin paths, and (only while drafting) data: images. */
export function safePhoto(raw: string): string {
  const s = raw.trim();
  if (/^\/(?!\/)/.test(s) || /^data:image\/(png|jpe?g|webp|gif|avif);base64,/i.test(s)) return s;
  return /^https?:/i.test(s) ? safeUrl(s) : '';
}

let counter = 0;
export const newId = () => `${Date.now().toString(36)}${(counter++).toString(36)}${Math.random().toString(36).slice(2, 6)}`;

export function blankSite(occasionId = 'wedding', a = '', b = ''): Site {
  const o = occasionOf(occasionId);
  const l = lookOf(o.look);
  return {
    occasion: o.id, a, b: isPair(o.id) ? b : '', date: '', time: '', venue: '', address: '', city: '', tagline: '', kicker: '',
    story: [], events: o.schedule.map(([time, name], i) => ({ id: `e${i + 1}`, time: clock(time), name, note: '', place: '' })),
    dress: '', hotels: [], travelNote: '', registryNote: '', gifts: [], faqs: [], cover: '', gallery: [],
    rsvpBy: '', meals: [], plusOnes: o.id === 'wedding', songs: o.tone !== 'gentle' && o.group !== 'Faith & tradition',
    look: l.id, colorway: l.colorways[0].id, hidden: [], say: '', place: {}, map: NOWHERE, face: '', open: '', draw: '', focus: '', stills: {},
  };
}

export function fromManifest(manifest: unknown, names?: unknown): Site {
  const m = obj(manifest), v2 = obj(m.v2), log = obj(m.logistics), rsvp = obj(m.rsvpConfig), reg = obj(m.registry), travel = obj(m.travelInfo);
  const pair = strings(m.names).length ? strings(m.names) : strings(names);
  const o = occasionOf(str(m.occasion));
  const l = lookOf(str(v2.look) || o.look);
  return {
    occasion: o.id,
    a: pair[0] ?? '', b: isPair(o.id) ? pair[1] ?? '' : '',
    date: str(log.date).slice(0, 10), time: str(log.time),
    venue: str(log.venue), address: str(log.venueAddress), city: str(v2.city),
    tagline: str(obj(m.poetry).heroTagline), kicker: str(v2.kicker),
    story: list(m.chapters).map((c, i) => ({ id: str(c.id) || `s${i}`, title: str(c.title), when: str(v2.look) ? str(c.subtitle) : str(c.date).slice(0, 4), body: str(c.description), photo: safePhoto(str(list(c.images)[0]?.url)) })),
    events: list(m.events).map((e, i) => ({ id: str(e.id) || `e${i}`, time: str(e.time), name: str(e.name), note: str(e.description), place: str(e.venue) === str(log.venue) ? '' : str(e.venue) })),
    dress: str(log.dresscode),
    hotels: list(travel.hotels).map((h, i) => ({ id: str(h.id) || `h${i}`, name: str(h.name), note: str(h.notes) || str(h.address), url: safeUrl(str(h.bookingUrl)) })),
    travelNote: str(travel.directions) || str(travel.parkingInfo),
    registryNote: str(reg.message),
    gifts: list(reg.entries).map((g, i) => ({ id: str(g.id) || `g${i}`, name: str(g.name), url: safeUrl(str(g.url)) })),
    faqs: list(m.faqs).map((f, i) => ({ id: str(f.id) || `q${i}`, q: str(f.question), a: str(f.answer) })),
    cover: safePhoto(str(m.coverPhoto)), gallery: strings(m.galleryImages).map(safePhoto).filter(Boolean),
    rsvpBy: (str(m.rsvpDeadline) || str(log.rsvpDeadline)).slice(0, 10),
    meals: (Array.isArray(rsvp.mealOptions) ? rsvp.mealOptions : []).map((x) => (typeof x === 'string' ? x : str(obj(x).label) || str(obj(x).name))).filter(Boolean),
    plusOnes: typeof rsvp.plusOnes === 'boolean' ? rsvp.plusOnes : o.id === 'wedding',
    songs: typeof rsvp.songRequests === 'boolean' ? rsvp.songRequests : o.tone !== 'gentle',
    look: l.id, colorway: colorway(l, str(v2.colorway)).id,
    hidden: strings(v2.hidden).filter((s): s is SectionId => (SECTIONS as readonly string[]).includes(s)),
    say: str(v2.say).slice(0, 300), place: cleanPart(v2.place), map: spot(v2.map), face: str(v2.face) in FACES && str(v2.face) !== l.face ? str(v2.face) : '', open: opening(v2.open), draw: v2.plain === true ? 'none' : drawing(v2.draw), focus: focal(v2.focus),
    stills: Object.fromEntries(Object.entries(obj(v2.stills)).filter(([k]) => /^[a-z][a-z0-9-]{0,30}$/.test(k)).slice(0, 40).map(([k, v]) => [k, k === 'key' ? str(v).slice(0, 40) : safePhoto(str(v))]).filter(([, v]) => v)),
  };
}

/** Merge onto `base` so nothing another tool wrote is ever dropped. */
export function toManifest(s: Site, base: unknown = {}): Dict {
  const m = obj(base), l = lookOf(s.look), c = colorway(l, s.colorway), f = FACES[faceOf(s.face, l)];
  const byId = (rows: Dict[]) => new Map(rows.map((r) => [str(r.id), r]));
  const oldEvents = byId(list(m.events)), oldStory = byId(list(m.chapters)), oldFaq = byId(list(m.faqs)), oldHotels = byId(list(obj(m.travelInfo).hotels));
  const oldGifts = byId(list(obj(m.registry).entries));
  return {
    ...m,
    occasion: s.occasion,
    names: [s.a.trim(), s.b.trim()],
    coupleId: str(m.coupleId) || newId(),
    generatedAt: str(m.generatedAt) || new Date().toISOString(),
    vibeString: str(m.vibeString),
    comingSoon: m.comingSoon ?? { enabled: false },
    poetry: { ...obj(m.poetry), heroTagline: s.tagline },
    logistics: { ...obj(m.logistics), date: s.date, time: s.time, venue: s.venue, venueAddress: s.address, dresscode: s.dress, rsvpDeadline: s.rsvpBy },
    rsvpDeadline: s.rsvpBy,
    rsvpConfig: { ...obj(m.rsvpConfig), plusOnes: s.plusOnes, songRequests: s.songs, mealOptions: s.meals.map((label, i) => {
      const old = (Array.isArray(obj(m.rsvpConfig).mealOptions) ? (obj(m.rsvpConfig).mealOptions as unknown[]) : []).map(obj).find((x) => str(x.label) === label || str(x.name) === label);
      return old ?? { id: `meal-${i + 1}`, label, name: label };
    }) },
    chapters: s.story.map((x, order) => {
      const old = obj(oldStory.get(x.id));
      const images = list(old.images);
      return { date: s.date, location: null, mood: '', ...old, id: x.id, title: x.title, subtitle: x.when, description: x.body, order,
        images: x.photo ? [{ ...obj(images[0]), id: str(images[0]?.id) || `${x.id}-p`, url: x.photo, alt: str(images[0]?.alt) || x.title }, ...images.slice(1)] : [] };
    }),
    events: s.events.map((e, order) => ({ type: 'other', address: s.address, ...obj(oldEvents.get(e.id)), id: e.id, name: e.name, date: s.date, time: e.time, venue: e.place || s.venue, description: e.note, order })),
    travelInfo: { airports: [], ...obj(m.travelInfo), directions: s.travelNote, hotels: s.hotels.map((h) => ({ address: '', ...obj(oldHotels.get(h.id)), id: h.id, name: h.name, notes: h.note, bookingUrl: h.url })) },
    registry: { ...obj(m.registry), enabled: s.gifts.length > 0 || !!s.registryNote, message: s.registryNote, entries: s.gifts.map((g) => ({ ...obj(oldGifts.get(g.id)), id: g.id, name: g.name, url: g.url })) },
    faqs: s.faqs.map((f, order) => ({ ...obj(oldFaq.get(f.id)), id: f.id, question: f.q, answer: f.a, order })),
    coverPhoto: s.cover, galleryImages: s.gallery,
    // Emails and share cards read the site's colors and type from here.
    theme: { ...obj(m.theme), name: `${l.name} ${c.name}`, fonts: { heading: f.heading, body: f.body }, colors: { background: c.bg, foreground: c.ink, accent: c.a, accentLight: c.c, muted: c.ink, cardBg: c.bg } },
    v2: { ...obj(m.v2), look: l.id, colorway: c.id, city: s.city, kicker: s.kicker, hidden: s.hidden, say: s.say, place: s.place, map: s.map.at ? s.map : undefined, face: s.face, open: s.open, draw: s.draw, focus: s.focus, stills: s.stills },
  };
}

export const slugify = (s: string) => s.normalize('NFKD').replace(/[\u0300-\u036f]/g, '').toLowerCase().replace(/&/g, 'and').replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '').slice(0, 48);
export const siteSlug = (s: Site) => { const x = slugify([s.a, s.b].filter(Boolean).join(' and ')); return x.length >= 3 ? x : `our-${x || 'day'}`; };
export const title = (s: Site) => [s.a, s.b].filter(Boolean).join(' & ') || occasionOf(s.occasion).label;

/** What a visitor sees. Sections with nothing in them do not exist. */
export function visible(s: Site): SectionId[] {
  const has: Record<SectionId, boolean> = {
    story: s.story.some((x) => x.title || x.body), schedule: s.events.some((e) => e.name), details: !!(s.venue || s.address || s.dress),
    gallery: s.gallery.length > 0, travel: s.hotels.some((h) => h.name) || !!s.travelNote, registry: s.gifts.some((g) => g.name && g.url) || !!s.registryNote,
    faq: s.faqs.some((f) => f.q && f.a), rsvp: s.occasion !== 'story',
  };
  return SECTIONS.filter((id) => has[id] && !s.hidden.includes(id));
}

/** A filled-in example. Clearly invented people; used on the gallery only. */
const EXAMPLES: Record<string, [a: string, b: string, occasion: string, date: string, venue: string, city: string, say: string, open: Site['open'], line: string]> = {
  natural: ['Noor', 'Teddy', 'wedding', '2027-06-19', 'Villa Cimbrone', 'Ravello, Italy', 'a villa on the coast of Italy with cypress trees, in June', 'full', 'Come hungry, wear good shoes, stay for the last song.'],
  porcelain: ['Eleni', 'Marcus', 'wedding', '2027-09-04', 'Agia Thalassa', 'Santorini, Greece', 'a white chapel in Santorini', 'masthead', 'Bring a hat. The church is small and the hill is not.'],
  watercolor: ['Clementine', 'Jude', 'wedding', '2027-05-22', 'Fernhill Farm', 'Asheville, North Carolina', 'a barn in the Blue Ridge mountains, wildflowers, a picnic', 'photo', 'There will be mud. There will also be pie.'],
  ink: ['Denise', 'Walter', 'anniversary', '2027-10-09', 'Shelburne Farms', 'Shelburne, Vermont', 'a manor in Vermont with oak trees, in October, old books', 'split', 'Forty years, one very long dinner table.'],
  papercut: ['Dolores', '', 'milestone-birthday', '2027-04-24', 'The back garden', 'Evanston, Illinois', 'our house in spring, cherry blossoms, piano and cake', 'masthead', 'Sixty looks good on her. Come and see.'],
  candlelit: ['Wren', 'Ambrose', 'wedding', '2027-12-31', 'Prospect Park Boathouse', 'Brooklyn, New York', 'a palace by the lake with oak trees', 'full', 'Midnight is part of the plan.'],
  clay: ['Otis', '', 'first-birthday', '2027-04-17', 'Our back garden', 'Austin, Texas', 'our house, yellow, balloons, picnic and a dog', 'trio', 'Otis will not remember it. We will.'],
  gilded: ['Asha', 'Dev', 'wedding', '2027-02-13', 'Chandra Mahal', 'Udaipur, India', 'a palace on the lake in Udaipur, a mandap, marigold', 'sky', 'Three days, two families, one very patient horse.'],
};
/** The big photo, what to keep in view of it, the album, and one for each part of the story. The last example has none, to show a page that opens on its place. */
const ALBUM: Record<string, [cover: string, focus: string, album: string, told?: string]> = {
  natural: ['hands', '50 40', 'vest feast tent roses centerpiece plate cake-figs flowergirl'],
  porcelain: ['veil', '50 30', 'window setting roses centerpiece plate vine'],
  watercolor: ['shore', '50 64', 'rocks roses setting cake magnolia vine', 'rocks - magnolia'],
  ink: ['smile', '62 34', 'park bench stroll sofa harbor magnolia', 'park harbor sofa'],
  papercut: ['grandma', '56 34', 'cake confetti magnolia cake-figs', 'magnolia grandma'],
  candlelit: ['kiss', '50 40', 'bouquet balcony chapel window feast'],
  clay: ['three', '52 46', 'newborn parents cake-figs', 'newborn parents'],
};
const TALES: Record<string, [title: string, when: string, body: string][]> = {
  wedding: [['The wrong table', '2019', '# sat down at @’s table by mistake, ordered a coffee, and stayed for three hours.'], ['The long drive', '2022', 'Eleven hours, one working speaker, and the same four songs. Neither of us minded.'], ['The kitchen', '2026', 'No speech, no photographer. A Tuesday, a pot of rice, and a very quick yes.']],
  anniversary: [['Row two, seat nine', '1987', 'The concert was sold out. The man next to # had a spare ticket and a terrible coat.'], ['The boat that didn’t float', '1994', 'We bought it for a dollar and it was worth about that. We still have the oars.'], ['The house with the blue door', '2003', 'Three children, two dogs, and one bathroom. Somehow it worked.']],
  other: [['Where it started', '', 'A small apartment, a borrowed table, and more people than chairs.'], ['And here we are', '', 'The table is bigger now. There are still not enough chairs, and we like it that way.']],
};
export function sampleSite(lookId?: string, over: Partial<Site> = {}): Site {
  const l = lookOf(lookId ?? 'natural'), [a, b, occ, date, venue, city, say, open, line] = EXAMPLES[l.id], s = blankSite(occ, a, b), wedding = occ === 'wedding';
  const pic = (n: string) => `/photos/${n}.webp`, [cover = '', focus = '', album = '', t = ''] = ALBUM[l.id] ?? [], told = t.split(' ');
  const days: Partial<Site['events']> = l.id === 'gilded' ? [['Fri 7:00 PM', 'Sangeet', 'Four aunts, one dance, zero rehearsals.'], ['Sat 10:00 AM', 'Haldi', 'Wear something you don’t love.'], ['Sun 4:30 PM', 'Ceremony', 'Under the mandap, by the water.'], ['Sun 8:00 PM', 'Dinner and dancing', 'Until the horse goes home.']].map(([time, name, note], i) => ({ id: `e${i + 1}`, time, name, note, place: '' })) : s.events.map((e, i) => ({ ...e, note: !wedding ? '' : ['Seats fill from the front, so be kind and shuffle in.', 'Outside if the weather behaves.', 'Long tables. Sit next to someone new.', 'Until the neighbors call.'][i] ?? '' }));
  return {
    ...s, date, time: l.id === 'gilded' ? '4:30 PM' : clock(s.events[0]?.time) || '4 PM', venue, address: city, city, look: l.id, colorway: l.colorways[0].id, rsvpBy: shiftDays(date, -35), say, open, tagline: line, cover: cover && pic(cover), focus, gallery: album ? album.split(' ').map(pic) : [],
    story: (TALES[occ] ?? TALES.other).map(([title, when, body], i) => ({ id: `s${i + 1}`, title, when, body: body.replace('#', a).replace('@', b), photo: told[i] && told[i] !== '-' ? pic(told[i]) : '' })),
    events: days as Site['events'],
    dress: wedding ? 'Summer formal. Color is welcome.' : 'Whatever you feel good in',
    hotels: wedding ? [{ id: 'h1', name: 'The Maker House', note: 'Ten minutes on foot. Ask for our rate.', url: 'https://example.com/' }, { id: 'h2', name: 'Harbor Rooms', note: 'Simple, clean, right by the train.', url: 'https://example.com/' }] : [],
    travelNote: wedding ? 'A bus leaves the station at 3:00 PM and comes back at midnight.' : '',
    registryNote: wedding ? 'You coming is plenty. If you would still like to, here is a short list.' : '',
    gifts: wedding ? [{ id: 'g1', name: 'Our kitchen list', url: 'https://example.com/' }, { id: 'g2', name: 'The honeymoon fund', url: 'https://example.com/' }] : [],
    faqs: [{ id: 'q1', q: 'Can I bring the kids?', a: 'Yes, please do. There is a quiet room and a box of crayons.' }, { id: 'q2', q: 'Where do I park?', a: 'There is a field next door with plenty of space.' }, ...(wedding ? [{ id: 'q3', q: 'Is it indoors or outdoors?', a: 'Outdoors until dark, then inside. If it rains, we have a tent and a sense of humor.' }] : [])],
    ...over,
  };
}
