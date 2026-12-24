import { describe, expect, it } from 'vitest';
import { hear } from '../src/lib/sentence';
import { peopleCsv, readPeople } from '../src/lib/people';
import { bucket, merge, money, moveTasks, payments, seatEveryone, spread, starterCosts, starterTasks, matches, proven, whenWords, whereTo } from '../src/lib/plan-math';
import { newGuest, newVendor, type Book } from '../src/lib/book';
import { OCCASIONS, occasion } from '../src/lib/occasions';
import { LOOKS, contrast, inkOn } from '../src/lib/looks';
import { blankSite, fromManifest, mapped, safePhoto, safeUrl, sampleSite, siteSlug, spot, toManifest, visible, whereOf } from '../src/lib/site';
import { clock, daysUntil, fmt, parseDay, shiftDays } from '../src/lib/dates';
import { minutes, phaseOf, rowsNow } from '../src/looks/phase';
import { PLANS, planId } from '../src/lib/plans';
import { existsSync, readFileSync } from 'node:fs';
import { rowsOf, shapeOf } from '../src/lib/shape';
import { readMoments, readPlace } from '../src/lib/read-place';
import { MERRY, cleanPart, cleanScene, type Scene } from '../src/lib/scene';
import { saidOf, sceneOf } from '../src/lib/scene-of';
import grounds from '../src/looks/grounds.json';
import { placed } from '../src/looks/example';
import { EVENTS, eventSite } from '../src/lib/showcase';
import { compose } from '../src/server/engine';
import { shot, shotsFor } from '../src/scene/shots';

const now = new Date(2026, 11, 24, 12);
describe('one sentence', () => {
  const cases: [string, object][] = [
    ['Noor and Teddy are getting married on June 12, 2027 at the Glasshouse in Hudson, New York', { occasion: 'wedding', a: 'Noor', b: 'Teddy', date: '2027-06-12', venue: 'The Glasshouse', city: 'Hudson, New York' }],
    ['noor & teddy are getting married june 12 in hudson with 120 people and $30k', { occasion: 'wedding', a: 'Noor', b: 'Teddy', date: '2027-06-12', city: 'Hudson', people: 120, total: 30000 }],
    ['Grandma Rose’s 80th birthday on 3/20 at 6pm at the Rialto Room, 60 guests', { occasion: 'milestone-birthday', a: 'Grandma Rose', date: '2027-03-20', time: '6:00 PM', venue: 'The Rialto Room', people: 60 }],
    ['A memorial for Ruth Ellison on January 9 at 2:30 pm at St. Mark’s in Portland, Maine', { occasion: 'memorial', a: 'Ruth Ellison', date: '2027-01-09', time: '2:30 PM', city: 'Portland, Maine' }],
    ['Otis is turning one! April 17 in Austin', { occasion: 'first-birthday', a: 'Otis', date: '2027-04-17', city: 'Austin' }],
    ['Baby shower for Maya Chen, 14 February', { occasion: 'baby-shower', a: 'Maya Chen', date: '2027-02-14' }],
    ['I’m Priya and I’m marrying Sam in October 2027, budget 45,000', { occasion: 'wedding', a: 'Priya', b: 'Sam', total: 45000 }],
    ['Teddy and I are getting married next summer', { occasion: 'wedding', a: 'Teddy' }],
    ['The Okafor family reunion, July 3', { occasion: 'reunion', a: 'The Okafor family', date: '2027-07-03' }],
    ['María José & Zoë, wedding, 5 de mayo', { occasion: 'wedding', a: 'María José', b: 'Zoë' }],
    ['Quinceañera for Clementine Ruiz May 22 2027', { occasion: 'quinceanera', a: 'Clementine Ruiz', date: '2027-05-22' }],
    ['dad is retiring on may 1', { occasion: 'retirement', date: '2027-05-01' }],
  ];
  it.each(cases)('%s', (said, want) => expect(hear(said, now)).toMatchObject(want));
  it('claims nothing it was not told', () => {
    expect(hear('hello there', now)).toEqual({}); expect(hear('', now)).toEqual({});
    expect(hear('We are getting married in June', now)).toEqual({ occasion: 'wedding' });
    expect(hear('Married on February 30 2027', now).date).toBeUndefined();
  });
});
describe('guest lists', () => {
  it('reads notes, To: lines and spreadsheets', () => {
    expect(readPeople('1. Maya Okafor maya@x.com +1\n- Sam Lee (555) 010-2234\n\n• Priya').map((g) => [g.name, g.email, g.phone, g.plusOk])).toEqual([['Maya Okafor', 'maya@x.com', '', true], ['Sam Lee', '', '(555) 010-2234', false], ['Priya', '', '', false]]);
    expect(readPeople('Maya <maya@x.com>, sam.lee@y.org, Priya <p@z.io>').map((g) => [g.name, g.email])).toEqual([['Maya', 'maya@x.com'], ['Sam Lee', 'sam.lee@y.org'], ['Priya', 'p@z.io']]);
    expect(readPeople('First Name,Last Name,Email,Household,RSVP\r\n"Maya","Okafor, Jr",MAYA@x.com,Okafor,Yes\r\nSam,Lee,,Lee,No')).toMatchObject([{ name: 'Maya Okafor, Jr', email: 'maya@x.com', party: 'Okafor', status: 'attending' }, { name: 'Sam Lee', status: 'declined' }]);
    expect(readPeople('Name\tTable\nMaya\tHead')).toMatchObject([{ name: 'Maya', table: 'Head' }]);
  });
  it('writes a spreadsheet that comes back the same and runs no formulas', () => {
    const g = newGuest({ name: 'Ann "Bo", Lee', email: 'a@b.co', notes: '=HYPERLINK("x")', status: 'attending' }), csv = peopleCsv([g]);
    expect(readPeople(csv)).toMatchObject([{ name: g.name, email: g.email, status: 'attending' }]); expect(csv).toContain(`"'=HYPERLINK`);
  });
});
describe('the plan', () => {
  const site = (date: string) => ({ ...blankSite('wedding', 'A', 'B'), date });
  it('puts every to-do on a day between now and the event', () => {
    for (const date of ['2027-12-20', '2027-03-01', '2027-01-02']) for (const o of OCCASIONS.filter((x) => x.tasks.length)) {
      const t = starterTasks({ ...blankSite(o.id, 'A'), date }, now); expect(t).toHaveLength(o.tasks.length);
      for (const x of t) { expect(x.due >= '2026-12-24').toBe(true); expect(x.due <= date).toBe(true); }
      expect(t.map((x) => x.due)).toEqual([...t.map((x) => x.due)].sort());
    }
    expect(starterTasks(site(''), now).every((t) => t.due === '')).toBe(true);
  });
  it('spreads what is already late over a few weeks', () => {
    const t = starterTasks({ ...blankSite('wedding', 'A'), date: '2027-06-12' }, now), days = t.map((x) => x.due); expect(days.filter((d) => d === days[1]).length).toBeLessThan(3); expect(days[9] > '2027-01-10').toBe(true);
  });
  it('knows when a to-do has done itself', () => {
    const b = { site: { ...blankSite('wedding', 'A'), date: '2027-06-12', venue: 'The Glasshouse' }, total: 100, guests: [], tasks: [], costs: [], tables: [], vendors: [newVendor({ name: 'Lens & Co', kind: 'Photos and film', status: 'booked' }), newVendor({ name: 'The Tins', kind: 'Music' })], visibility: 'draft' } as unknown as Book;
    const done = occasion('wedding').tasks.map(([, x]) => x).filter((x) => [...proven(b)].some((i) => matches(x, i))); expect(done).toEqual(['Agree on a budget', 'Book the place', 'Book a photographer']);
    expect(whereTo('Make the seating chart')).toBe('/plan/tables'); expect(whereTo('Write your vows')).toBe('');
  });
  it('moves open to-dos when the event moves', () => {
    const t = starterTasks(site('2027-12-20'), now); t[0].done = true;
    const moved = moveTasks(t, '2027-12-20', site('2027-12-27'), now); expect(moved).toHaveLength(t.length - 1); expect(moved[5].due).toBe(shiftDays(t[6].due, 7));
    expect(moveTasks(starterTasks(site(''), now), '', site('2027-12-20'), now)).toHaveLength(20);
  });
  it('splits money exactly, and counts booked vendors once', () => {
    const costs = starterCosts(site(''), 30000), next = spread(costs, 41237); expect(next.reduce((n, c) => n + c.planned, 0)).toBe(41237);
    for (const o of OCCASIONS) if (o.budget.length) expect(o.budget.reduce((n, [, s]) => n + s, 0)).toBe(100);
    const v = newVendor({ name: 'Lens', kind: 'Music', cost: 2000, deposit: 500, depositPaid: true, status: 'booked', balanceDue: '2027-01-05' });
    expect(money({ costs, total: 30000, vendors: [v, newVendor({ name: 'Maybe', kind: 'Music', cost: 9999 })] })).toEqual({ planned: 30000, agreed: 2000, paid: 500, left: 28000 });
    expect(payments([v])).toMatchObject([{ what: 'balance', amount: 1500 }]);
  });
  it('seats parties together and never overfills', () => {
    const g = [...Array(5)].map((_, i) => newGuest({ name: `P${i}`, party: 'P', status: 'attending' })).concat([...Array(4)].map((_, i) => newGuest({ name: `Q${i}`, status: 'attending', plusName: i ? '' : 'Z' })));
    const out = seatEveryone(g, [{ id: '1', name: 'One', seats: 6 }, { id: '2', name: 'Two', seats: 4 }]);
    expect(new Set(out.slice(0, 5).map((x) => x.table)).size).toBe(1); expect(out).toHaveLength(9);
  });
  it('says when in words', () => { expect([whenWords('2026-12-24', now), whenWords('2026-12-25', now), whenWords('2026-12-20', now), whenWords('2027-02-01', now)]).toEqual(['Today', 'Tomorrow', '4 days late', 'Feb 1']); expect(bucket('', now)).toBe('No date yet'); });
  it('merges two people’s edits', () => {
    const b = { a: 'x', b: 'y', rows: [{ id: '1', t: 'one' }, { id: '2', t: 'two' }] };
    expect(merge(b, { ...b, a: 'mine', rows: [{ id: '1', t: 'ONE' }, { id: '2', t: 'two' }, { id: '4', t: 'four' }] }, { ...b, b: 'theirs', rows: [{ id: '1', t: 'one' }, { id: '3', t: 'three' }] })).toEqual({ a: 'mine', b: 'theirs', rows: [{ id: '1', t: 'ONE' }, { id: '3', t: 'three' }, { id: '4', t: 'four' }] });
  });
});
describe('sites', () => {
  it('survives the trip to the database and back', () => { for (const l of LOOKS) { const s = sampleSite(l.id); expect(fromManifest(JSON.parse(JSON.stringify(toManifest(s))))).toEqual(s); } });
  it('keeps what other tools wrote', () => { const m = toManifest(blankSite('wedding', 'A', 'B'), { future: 1, logistics: { rain: 'tent' } }) as { future: number; logistics: { rain: string } }; expect(m.future).toBe(1); expect(m.logistics.rain).toBe('tent'); });
  it('reads broken manifests', () => { for (const x of [null, 5, 'x', [], { events: 'no', chapters: [null, 3] }]) expect(() => visible(fromManifest(x))).not.toThrow(); });
  it('refuses dangerous links', () => { for (const u of ['javascript:alert(1)', 'data:text/html,x', ' JaVaScRiPt:1', 'vbscript:x']) { expect(safeUrl(u)).toBe(''); expect(safePhoto(u)).toBe(''); } expect(safePhoto('//evil.example/x.png')).toBe(''); expect(safeUrl('shop.com/list')).toBe('https://shop.com/list'); });
  it('makes tidy addresses', () => { expect(siteSlug(blankSite('wedding', 'Zoë', 'José'))).toBe('zoe-and-jose'); expect(siteSlug(blankSite('birthday', 'Bo'))).toBe('our-bo'); });
  it('has a look, words and a budget for every event', () => { for (const o of OCCASIONS) { expect(LOOKS.some((l) => l.id === o.look)).toBe(true); expect(o.headline && o.kicker).toBeTruthy(); } expect(occasion('nope').id).toBe('wedding'); });
});
describe('looks', () => {
  it.each(LOOKS.flatMap((l) => l.colorways.map((c) => [`${l.name}, ${c.name}`, c] as const)))('%s is readable', (_, c) => {
    expect(contrast(c.ink, c.bg)).toBeGreaterThanOrEqual(7);
    expect(contrast(c.a, c.bg)).toBeGreaterThanOrEqual(4.5);
    for (const f of [c.a, c.b, c.c]) expect(contrast(f, inkOn(f, c))).toBeGreaterThanOrEqual(4.5);
  });
});
describe('the place', () => {
  const cases: [string, Partial<Scene>][] = [
    ['A villa in Tuscany, in June, with our dog', { building: 'villa', setting: 'vineyard', season: 'summer' }],
    ['On the beach in Tulum at sunset', { setting: 'beach' }],
    ['A red barn in Vermont in October', { building: 'barn', season: 'autumn', wall: '#a5453a' }],
    ['An old stone barn in Vermont', { building: 'barn', wall: '#cfc5b1' }],
    ['A white wooden chapel with red roses', { building: 'chapel', wall: '#fbf9f4', accent: '#a3231f' }],
    ['A chalet in Zermatt, in December', { setting: 'mountain', season: 'winter' }],
    ['In our back garden', { building: 'cottage' }],
  ];
  it.each(cases)('hears “%s”', (said, want) => expect(readPlace(said).scene).toMatchObject(want));
  it('puts no steeple on a synagogue', () => {
    for (const said of ['a synagogue in Brooklyn', 'Temple Beth El in Chicago', 'the shul on our street']) expect(readPlace(said, { occasion: 'bar-mitzvah' }).scene).toMatchObject({ building: 'manor', ceremony: 'none' });
    expect(readPlace('a jewish wedding in a vineyard').scene.ceremony).toBe('canopy'); expect(readPlace('our temple', { occasion: 'bat-mitzvah' }).scene.building).toBe('manor');
  });
  it('keeps memorials quiet, whatever is asked for', () => {
    for (const o of OCCASIONS.filter((x) => x.tone === 'gentle')) {
      const { scene } = readPlace('A field with balloons, a dance floor, a cake and a bar', { occasion: o.id }); expect(scene.extras.filter((x) => MERRY.includes(x))).toEqual([]); expect(MERRY).not.toContain(scene.style); expect(MERRY).not.toContain(o.look);
    }
  });
  it('draws a place for every kind of event, the same one every time', () => {
    expect(Object.keys(EVENTS).sort()).toEqual(OCCASIONS.map((o) => o.id).filter((x) => x !== 'story').sort());
    for (const id of Object.keys(EVENTS)) { const scene = sceneOf(eventSite(id)), a = compose(scene), b = compose(scene); expect(JSON.stringify(a)).toBe(JSON.stringify(b)); expect(shotsFor(a).length).toBeGreaterThan(3); }
  });
  it('never points a camera at nothing', () => {
    for (const id of Object.keys(EVENTS)) { const set = compose(sceneOf(eventSite(id))); for (const name of shotsFor(set)) for (const wide of [true, false]) expect(JSON.stringify(shot(set, name, 7, wide))).not.toMatch(/null|NaN/); }
  });
  it('reads broken scenes, and keeps only what somebody chose', () => {
    for (const x of [null, 5, 'x', []]) expect(() => cleanScene(x)).not.toThrow();
    expect(cleanScene({ building: 'castle', extras: ['dog', 'bomb'], wall: 'url(x)' })).toMatchObject({ building: 'villa', extras: ['dog'] });
    expect(cleanPart({ hour: 'dusk', nonsense: 1 })).toEqual({ hour: 'dusk' });
  });
  it('finds the scene in each part of a story', () => { const m = readMoments([{ title: 'We met', body: 'Over coffee at a cafe in Lisbon.' }, { title: 'The question', body: 'On a mountain, in the rain.' }]); expect(m).toEqual(['cafe', 'mountain']); });
});
describe('real places', () => {
  const s = placed(sampleSite('natural')), scene = sceneOf(s);
  it('draws what is there while the address is the one we looked up', () => {
    expect(mapped(s)).toBeTruthy(); expect(scene.ground).toBe(grounds.natural.data);
    expect(mapped({ ...s, address: '4 Elsewhere Road' })).toBe(''); expect(mapped({ ...s, map: { ...s.map, off: true } })).toBe(''); expect(sceneOf({ ...s, city: 'Rome' }).ground).toBeUndefined();
    expect(mapped(fromManifest(toManifest(s), {}))).toBeTruthy();
  });
  it('keeps only what could have come from us', () => {
    expect(spot(null).at).toBe(''); expect(spot({ at: 'x', data: '<script>' }).data).toBe(''); expect(spot({ at: 'x', data: 'A'.repeat(50000) }).data).toBe(''); expect(spot({ at: 'x', data: 'AAAA', nth: 1e9, lat: 'no' })).toMatchObject({ data: 'AAAA', nth: 12, lat: 0 });
    expect(whereOf({ venue: ' The  Barn ', address: '', city: 'Stowe' })).toBe(whereOf({ venue: 'the barn', address: '', city: 'stowe ' }));
  });
  it('stands the building up, with the trees clear of it, the same way every time', () => {
    for (const id of Object.keys(grounds)) {
      const it = sceneOf(placed(sampleSite(id))), a = compose(it), b = compose(it); expect(a.real, id).toBeTruthy(); expect(a.items.length).toBeGreaterThan(20); expect(a.items).toEqual(b.items); expect(a.real!.built().idx.length).toBeGreaterThan(500);
      for (const x of a.items) expect(Object.values(x).every((n) => typeof n !== 'number' || Number.isFinite(n))).toBe(true);
    }
  });
  it('falls back to the words when the saved map can’t be read', () => {
    const good = Buffer.from(grounds.ink.data, 'base64'); let n = 7; const dice = () => (n = (n * 1103515245 + 12345) & 0x7fffffff) / 0x7fffffff;
    for (let i = 0; i < 60; i++) { const bad = Buffer.from(good.subarray(0, i % 3 ? good.length : Math.floor(dice() * good.length))); for (let k = 0; k < 12 && bad.length; k++) bad[Math.floor(dice() * bad.length)] = Math.floor(dice() * 256); expect(() => { const set = compose({ ...scene, ground: bad.toString('base64') }); set.real?.built(); set.real?.lines(); }).not.toThrow(); }
    for (const ground of ['', 'AAAA', 'not base64']) expect(compose({ ...scene, ground }).items.length).toBeGreaterThan(5);
  });
  it('knows a street name says nothing about the place, and where winter has no snow', () => {
    expect(saidOf({ ...blankSite('wedding', 'A', 'B'), venue: 'The Biltmore', address: '1 Lodge Street, Asheville, NC' })).toBe('The Biltmore, Asheville, NC');
    const when = (say: string, lat?: number, date = '2027-01-16') => readPlace(say, { date, lat }).scene.season;
    expect(when('a palace on the lake in Udaipur')).toBe('summer'); expect(when('a manor', 44)).toBe('winter'); expect(when('a manor', -34)).toBe('summer'); expect(when('a manor', -34, '2027-07-16')).toBe('winter'); expect(when('a manor', 25)).toBe('summer');
  });
});
describe('photos', () => {
  it('fills every row of an album edge to edge, in order', () => {
    const shapes = [1.5, .67, 1.5, .75, 1, 1.5, 1.5, .67, 1.33, 2.2, .5], rows = rowsOf(shapes, 3.9); let i = 0;
    while (i < rows.length) { const row = rows.slice(i, i + rows[i].count); expect(row.reduce((n, x) => n + x.share, 0)).toBeCloseTo(1, 6); expect(new Set(row.map((x, k) => (x.share / shapes[i + k]).toFixed(6))).size).toBe(1); i += row.length; }
    expect(i).toBe(shapes.length); expect(rowsOf([1.5], 3.9)).toEqual([{ share: 1, count: 1 }]); expect(rowsOf([], 3.9)).toEqual([]);
  });
  it('has a real photo behind everything it shows', () => {
    for (const id of Object.keys(EVENTS)) { const s = eventSite(id); for (const p of [s.cover, ...s.gallery]) { expect(existsSync(`public${p}`), p).toBe(true); expect(shapeOf(p)).toBeGreaterThan(.4); } }
    for (const l of LOOKS) for (const c of l.colorways) for (const end of ['', '-tall']) expect(existsSync(`public/covers/${l.id}-${c.id}${end}.webp`)).toBe(true);
  });
});
describe('days', () => {
  it('never slips a day', () => { expect(fmt('2027-06-12')).toBe('Saturday, June 12, 2027'); expect(parseDay('2027-02-30')).toBeNull(); expect(shiftDays('2027-03-14', -1)).toBe('2027-03-13'); expect(daysUntil('2026-12-25', new Date(2026, 11, 24, 23, 59))).toBe(1); });
  it('knows before, during and after', () => { expect(phaseOf('2027-06-12', new Date(2027, 5, 11, 23))).toBe('before'); expect(phaseOf('2027-06-12', new Date(2027, 5, 13, 2))).toBe('day'); expect(phaseOf('2027-06-12', new Date(2027, 5, 13, 5))).toBe('after'); expect(rowsNow([960, 1110, null], 1000)).toEqual({ now: 0, next: 1 }); });
  it('reads times', () => { expect([minutes('4:00 PM'), minutes('Sat 12:30 AM'), minutes('16:45'), minutes('later')]).toEqual([960, 30, 1005, null]); expect(clock('16:00')).toBe('4 PM'); expect(clock('4:00 PM')).toBe('4:00 PM'); });
});
describe('prices', () => {
  const doc = readFileSync('docs/MONETIZATION.md', 'utf8');
  it('match the document', () => { expect(doc).toContain(`$${PLANS.pro.price}`); expect(doc).toContain(`$${PLANS.premium.price}`); });
  it('honor older names', () => { expect(['atelier', 'legacy', 'Pro', null, 'x'].map((x) => planId(x))).toEqual(['pro', 'premium', 'pro', 'free', 'free']); });
});
