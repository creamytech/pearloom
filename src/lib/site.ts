// A Pearloom site, as the looks and the maker see it.
//
// It is stored inside the same manifest every other Pearloom surface
// reads (guests, email, RSVP), so `toManifest` writes the shared fields
// and only what is new (look, colorway, town, hidden sections) lives
// under `manifest.v2`. The presence of `v2` is what sends a published
// site to this renderer; sites without it keep the original one.
import { isPair, occasion as occasionOf } from './occasions';
import { colorway, look as lookOf } from './looks';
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
}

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
    look: l.id, colorway: l.colorways[0].id, hidden: [],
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
  };
}

/** Merge onto `base` so nothing another tool wrote is ever dropped. */
export function toManifest(s: Site, base: unknown = {}): Dict {
  const m = obj(base), l = lookOf(s.look), c = colorway(l, s.colorway);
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
    theme: { ...obj(m.theme), name: `${l.name} ${c.name}`, fonts: { heading: l.heading, body: l.body }, colors: { background: c.bg, foreground: c.ink, accent: c.a, accentLight: c.c, muted: c.ink, cardBg: c.bg } },
    v2: { ...obj(m.v2), look: l.id, colorway: c.id, city: s.city, kicker: s.kicker, hidden: s.hidden },
  };
}
export const isV2 = (manifest: unknown) => !!str(obj(obj(manifest).v2).look);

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
export function sampleSite(lookId?: string, over: Partial<Site> = {}): Site {
  const picks: Record<string, [string, string, string, string, string, string]> = {
    meld: ['Noor', 'Teddy', 'wedding', '2027-06-12', 'The Glasshouse', 'Hudson, New York'],
    marquee: ['Dolores', '', 'milestone-birthday', '2027-03-20', 'The Rialto Room', 'Chicago, Illinois'],
    picnic: ['Pia', 'Lorenzo', 'wedding', '2027-08-28', 'Casa Limonaia', 'Ravello, Italy'],
    postmark: ['Kai', 'Marisol', 'wedding', '2027-11-06', 'Playa Escondida', 'Sayulita, Mexico'],
    nocturne: ['Wren', 'Ambrose', 'wedding', '2027-10-15', 'Mount Hollis Observatory', 'Taos, New Mexico'],
    folio: ['Ingrid', 'Matthias', 'anniversary', '2027-05-08', 'The Boathouse', 'Portland, Maine'],
    bloom: ['Clementine', 'Jude', 'wedding', '2027-05-22', 'Fernhill Farm', 'Asheville, North Carolina'],
    balloon: ['Otis', '', 'first-birthday', '2027-04-17', 'Our back garden', 'Austin, Texas'],
  };
  const [a, b, occ, date, venue, city] = picks[lookId ?? 'meld'] ?? picks.meld;
  const s = blankSite(occ, a, b), wedding = occ === 'wedding';
  const l = lookOf(lookId ?? 'meld');
  return {
    ...s, date, time: clock(s.events[0]?.time) || '4:00 PM', venue, address: city, city, look: l.id, colorway: l.colorways[0].id, rsvpBy: shiftDays(date, -35),
    tagline: wedding ? 'Come hungry, wear good shoes, stay for the last song.' : occ === 'anniversary' ? 'Forty years, one very long dinner table.' : occ === 'first-birthday' ? 'Otis will not remember it. We will.' : 'Seventy looks good on Dolores. Come and see.',
    story: wedding ? [
      { id: 's1', title: 'The wrong table', when: '2019', body: `${a} sat down at ${b}’s table by mistake and stayed for three hours.`, photo: '' },
      { id: 's2', title: 'The long drive', when: '2022', body: 'Eleven hours, one working speaker, and the same four songs. Neither of us minded.', photo: '' },
      { id: 's3', title: 'The kitchen', when: '2026', body: 'No speech, no photographer. A Tuesday, a pot of rice, and a very quick yes.', photo: '' },
    ] : [
      { id: 's1', title: 'Where it started', when: '', body: 'A small apartment, a borrowed table, and more people than chairs.', photo: '' },
      { id: 's2', title: 'And here we are', when: '', body: 'The table is bigger now. There are still not enough chairs, and we like it that way.', photo: '' },
    ],
    events: s.events.map((e, i) => ({ ...e, note: !wedding ? '' : ['Seats fill from the front, so be kind and shuffle in.', 'Outside if the weather behaves.', 'Long tables. Sit next to someone new.', 'Until the neighbors call.'][i] ?? '' })),
    dress: wedding ? 'Summer formal. Color is welcome.' : 'Whatever you feel good in',
    hotels: wedding ? [{ id: 'h1', name: 'The Maker House', note: 'Ten minutes on foot. Ask for our rate.', url: 'https://example.com/' }, { id: 'h2', name: 'Harbor Rooms', note: 'Simple, clean, right by the train.', url: 'https://example.com/' }] : [],
    travelNote: wedding ? 'A bus leaves the station at 3:00 PM and comes back at midnight.' : '',
    registryNote: wedding ? 'You coming is plenty. If you would still like to, here is a short list.' : '',
    gifts: wedding ? [{ id: 'g1', name: 'Our kitchen list', url: 'https://example.com/' }, { id: 'g2', name: 'The honeymoon fund', url: 'https://example.com/' }] : [],
    faqs: [{ id: 'q1', q: 'Can I bring the kids?', a: 'Yes, please do. There is a quiet room and a box of crayons.' }, { id: 'q2', q: 'Where do I park?', a: 'There is a field next door with plenty of space.' }],
    ...over,
  };
}
