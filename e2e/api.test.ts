import { beforeAll, describe, expect, it } from 'vitest';
import { createHmac } from 'node:crypto';
import { BASE, PASSWORD, Visitor, letters, linkIn, member, unique } from './client';
import { blankSite } from '../src/lib/site';
import { newCost, newGuest, newTask, newVendor } from '../src/lib/book';

const site = () => ({ ...blankSite('wedding', 'Maya', 'Jonah'), date: '2027-06-12', time: '4:00 PM', venue: 'The Glasshouse', city: 'Hudson', meals: ['Fish', 'Mushroom'] });
let host: Visitor, email: string, id: string, slug: string;
const guests = [newGuest({ name: 'Rosa Lind', email: unique('rosa') }), newGuest({ name: 'Theo Park' }), newGuest({ name: 'Ana Duarte', plusOk: true })];
const jpeg = () => new Uint8Array([0xff, 0xd8, 0xff, 0xe0, ...new Array(200).fill(7)]);

beforeAll(async () => {
  ({ v: host, email } = await member());
  const r = await host.post('/api/book', { key: 'k1', site: site(), guests, tasks: [newTask({ title: 'Book the place', due: '2026-12-01' })], costs: [newCost({ group: 'Flowers', planned: 1200.5 })], vendors: [newVendor({ name: 'Bloom & Co', kind: 'Flowers', cost: 900 })], total: 30000, tables: [{ id: 't1', name: 'One', seats: 8 }] });
  expect(r.status).toBe(200); ({ id, slug } = r.body);
});

describe('accounts', () => {
  it('refuses a second sign-up and a wrong password, then lets the owner in', async () => {
    const other = new Visitor();
    expect((await other.post('/api/auth/signup', { email, password: 'another one entirely' })).status).toBe(409);
    expect((await other.post('/api/auth/login', { email, password: 'nope nope nope' })).status).toBe(401);
    expect((await other.post('/api/auth/login', { email, password: PASSWORD })).status).toBe(200);
    expect((await other.get('/api/auth/me')).body.user.email).toBe(email);
    await other.post('/api/auth/logout'); expect((await other.get('/api/auth/me')).body.user).toBe(null);
  });
  it('confirms by email, and resets a password once', async () => {
    const { v, email: mine } = await member('Reset');
    expect((await v.get('/api/account')).body.confirmed).toBe(false);
    const link = linkIn(letters(mine)[0].text, 'verify');
    await v.raw(link.pathname + link.search); expect((await v.get('/api/account')).body.confirmed).toBe(true);
    await new Visitor().post('/api/auth/forgot', { email: mine });
    const r = linkIn(letters(mine).at(-1)!.text, 'reset'), form = { email: mine, token: r.searchParams.get('t'), password: 'a brand new phrase' };
    const fresh = new Visitor();
    expect((await fresh.post('/api/auth/reset', form)).status).toBe(200);
    expect((await fresh.post('/api/auth/reset', form)).status).toBe(400);
    expect((await fresh.get('/api/auth/me')).body.user.email).toBe(mine);
  });
  it('says the same thing for an address nobody has', async () => expect((await new Visitor().post('/api/auth/forgot', { email: unique('ghost') })).body).toEqual({ ok: true }));
  it('refuses other origins', async () => expect((await host.raw('/api/auth/logout', { method: 'POST', body: '{}', headers: { origin: 'https://evil.example' } })).status).toBe(403));
});

describe('the book', () => {
  it('gives two couples with the same names an address each, even at once', async () => {
    const people = await Promise.all([1, 2, 3].map(() => member())), made = await Promise.all(people.map(({ v }, i) => v.post('/api/book', { key: `same${i}`, site: { ...site(), a: 'Same', b: 'Names' } })));
    expect(made.map((r) => r.status)).toEqual([200, 200, 200]); expect(new Set(made.map((r) => r.body.slug)).size).toBe(3);
  });
  it('keeps everything that was planned before signing in', async () => {
    const { body } = await host.get(`/api/book/${id}`);
    expect(body.site).toMatchObject({ a: 'Maya', b: 'Jonah', venue: 'The Glasshouse', city: 'Hudson', meals: ['Fish', 'Mushroom'] });
    expect(body.guests).toHaveLength(3); expect(body.guests.every((g: { token: string }) => g.token.length > 20)).toBe(true);
    expect(body.costs[0].planned).toBe(1200.5); expect(body.vendors[0].cost).toBe(900); expect(body.tasks[0].due).toBe('2026-12-01');
    expect(body.total).toBe(30000); expect(body.tables[0].name).toBe('One'); expect(body.visibility).toBe('draft');
  });
  it('makes one event when saved twice', async () => expect((await host.post('/api/book', { key: 'k1', site: site() })).body.id).toBe(id));
  it('is invisible to anyone else', async () => {
    const { v } = await member('Nosy');
    for (const r of [await v.get(`/api/book/${id}`), await v.call('PUT', `/api/book/${id}`, { site: site() }), await v.post(`/api/book/${id}/guests`, { rows: [newGuest({ name: 'X' })] }), await v.call('DELETE', `/api/book/${id}`, {}), await v.get(`/api/book/${id}/photo`)]) expect(r.status).toBe(404);
    expect((await new Visitor().get(`/api/book/${id}`)).status).toBe(401);
    const mine = await v.post('/api/book', { site: site() });
    // An id that belongs to somebody else's guest can't be overwritten.
    expect((await v.post(`/api/book/${mine.body.id}/guests`, { rows: [{ ...guests[0], name: 'Taken over' }] })).status).toBe(403);
    expect((await v.call('PATCH', `/api/book/${mine.body.id}/guests`, { id: guests[0].id, name: 'Taken over' })).status).toBe(404);
  });
  it('saves, and refuses a stale save with the newer copy', async () => {
    const at = (await host.get(`/api/book/${id}`)).body.updatedAt;
    const one = await host.call('PUT', `/api/book/${id}`, { site: { ...site(), dress: 'Color' }, updatedAt: at });
    expect(one.status).toBe(200);
    const two = await host.call('PUT', `/api/book/${id}`, { site: { ...site(), dress: 'Black' }, updatedAt: at });
    expect(two.status).toBe(409); expect(two.body.site.dress).toBe('Color');
  });
  it('edits and removes rows', async () => {
    const g = newGuest({ name: 'Short Stay' });
    await host.post(`/api/book/${id}/guests`, { rows: [g] });
    expect((await host.call('PATCH', `/api/book/${id}/guests`, { id: g.id, table: 'One' })).body.row).toMatchObject({ name: 'Short Stay', table: 'One' });
    expect((await host.call('PATCH', `/api/book/${id}/guests`, { id: g.id, email: guests[0].email })).status).toBe(409);
    await host.call('DELETE', `/api/book/${id}/guests`, { ids: [g.id] });
    expect((await host.get(`/api/book/${id}`)).body.guests).toHaveLength(3);
  });
});

describe('guests', () => {
  const page = () => `/wedding/${slug}`;
  it('can’t open a draft, and the host can', async () => {
    expect((await new Visitor().raw(page())).status).toBe(404); expect((await host.raw(page())).status).toBe(200);
    expect((await new Visitor().post('/api/rsvp', { slug, name: 'Rosa Lind', status: 'attending' })).status).toBe(404);
  });
  it('opens once published, with nothing private in the page', async () => {
    expect((await host.post(`/api/book/${id}`, { action: 'publish' })).body.visibility).toBe('public');
    const res = await new Visitor().raw(page()), html = await res.text();
    expect(res.status).toBe(200); expect(html).toContain('The Glasshouse'); expect(html).not.toContain(email); expect(html).not.toContain('Rosa');
  });
  it('fills in the waiting guest when a name matches, without handing over the link', async () => {
    const r = await new Visitor().post('/api/rsvp', { slug, name: 'rosa  lind', status: 'attending', plusName: 'Sam', meal: 'Fish', song: 'Dreams' });
    expect(r).toMatchObject({ status: 200, body: { ok: true } }); expect(r.body.token).toBeUndefined();
    const all = (await host.get(`/api/book/${id}`)).body.guests;
    expect(all).toHaveLength(3); expect(all.find((g: { name: string }) => g.name === 'Rosa Lind')).toMatchObject({ status: 'attending', plusName: 'Sam', meal: 'Fish', song: 'Dreams' });
    expect(letters(email).at(-1)!.subject).toBe('Rosa Lind is coming');
  });
  it('gives a new guest a link that changes the same reply, and mails it', async () => {
    const mine = unique('lee'), v = new Visitor(), r = await v.post('/api/rsvp', { slug, name: 'Lee Quill', email: mine, status: 'attending' });
    expect(letters(mine)[0].text).toContain(r.body.token);
    const html = await (await v.raw(`${page()}?g=${r.body.token}`)).text(); expect(html).toContain('You’re coming, Lee');
    await v.post('/api/rsvp', { slug, token: r.body.token, name: 'Lee Quill', status: 'declined' });
    const lee = (await host.get(`/api/book/${id}`)).body.guests.filter((g: { name: string }) => g.name === 'Lee Quill');
    expect(lee).toHaveLength(1); expect(lee[0].status).toBe('declined');
  });
  it('ignores robots', async () => { await new Visitor().post('/api/rsvp', { slug, name: 'Spam Bot', status: 'attending', website: 'x' }); expect((await host.get(`/api/book/${id}`)).body.guests.some((g: { name: string }) => g.name === 'Spam Bot')).toBe(false); });
  it('asks for the password when there is one', async () => {
    await host.post(`/api/book/${id}`, { action: 'visibility', visibility: 'password', password: 'Lemon' });
    const v = new Visitor(), shut = await (await v.raw(page())).text(); expect(shut).not.toContain('Glasshouse');
    expect((await v.post('/api/unlock', { slug, password: 'lime' })).status).toBe(401); expect((await v.post('/api/unlock', { slug, password: ' lemon ' })).status).toBe(200);
    expect(await (await v.raw(page())).text()).toContain('Glasshouse');
    await host.post(`/api/book/${id}`, { action: 'visibility', visibility: 'link' });
    expect(await (await new Visitor().raw(page())).text()).toContain('noindex');
  });
  it('keeps old links working after the address changes', async () => {
    const next = `${slug}-party`; expect((await host.post(`/api/book/${id}`, { action: 'address', slug: next })).body.slug).toBe(next);
    const res = await new Visitor().raw(page()); expect(res.status).toBe(301); expect(res.headers.get('location')).toBe(`/wedding/${next}`); slug = next;
  });
  it('holds guest photos until the host says yes', async () => {
    expect((await new Visitor().raw(`/api/photos/${slug}`, { method: 'POST', body: '<svg onload=alert(1)>' })).status).toBe(415);
    expect((await new Visitor().raw(`/api/photos/${slug}?by=Theo`, { method: 'POST', body: jpeg() })).status).toBe(200);
    const { photos } = (await host.get(`/api/book/${id}/photo`)).body; expect(photos[0]).toMatchObject({ by: 'Theo', shown: false });
    expect(await (await new Visitor().raw(page())).text()).not.toContain(photos[0].url);
    await host.call('PATCH', `/api/book/${id}/photo`, { ids: [photos[0].id], to: 'approved' });
    expect(await (await new Visitor().raw(page())).text()).toContain(photos[0].url);
  });
});

describe('letters', () => {
  it('needs a confirmed address, then writes to people with an email who haven’t opted out', async () => {
    const ids = guests.map((g) => g.id);
    expect((await host.post(`/api/book/${id}/send`, { kind: 'invite', ids })).body.confirm).toBe(true);
    const link = linkIn(letters(email)[0].text, 'verify'); await host.raw(link.pathname + link.search);
    const r = await host.post(`/api/book/${id}/send`, { kind: 'invite', ids, note: 'Come early.\n\n<b>Really</b>' });
    expect(r.body).toMatchObject({ sent: 1, skipped: 2 });
    const mail = letters(guests[0].email).at(-1)!; expect(mail.from).toContain('Maya & Jonah'); expect(mail.html).not.toContain('<b>Really'); expect(mail.text).toContain('?g=');
    const stop = new URL(mail.headers!['List-Unsubscribe'].slice(1, -1));
    await new Visitor().raw(stop.pathname + stop.search); expect((await host.post(`/api/book/${id}/send`, { kind: 'reminder', ids })).body.sent).toBe(1);
    await new Visitor().raw(stop.pathname + stop.search, { method: 'POST' }); expect((await host.post(`/api/book/${id}/send`, { kind: 'reminder', ids })).body.sent).toBe(0);
  });
});

describe('planning together', () => {
  it('lets a partner in by link, with only the access they were given', async () => {
    const partner = unique('jonah'), added = await host.post(`/api/book/${id}/people`, { email: partner, role: 'viewer' });
    const token = added.body.invites[0].link.split('/').pop(), v = new Visitor();
    expect((await v.post('/api/join', { token })).status).toBe(401);
    await v.post('/api/auth/signup', { name: 'Jonah', email: partner, password: PASSWORD });
    expect((await v.post('/api/join', { token })).body.id).toBe(id); expect((await v.post('/api/join', { token })).status).toBe(410);
    expect((await v.get('/api/book')).body.events[0]).toMatchObject({ id, mine: false });
    expect((await v.call('PUT', `/api/book/${id}`, { site: site() })).status).toBe(403);
    await host.post(`/api/book/${id}/people`, { email: partner, role: 'editor' }); expect((await v.call('PUT', `/api/book/${id}`, { total: 31000 })).status).toBe(200);
    expect((await v.call('DELETE', `/api/book/${id}`, {})).status).toBe(403);
    expect((await host.post(`/api/book/${id}/people`, { email: unique('mum'), role: 'viewer' })).status).toBe(402);
    await host.call('DELETE', `/api/book/${id}/people`, { email: partner }); expect((await v.get(`/api/book/${id}`)).status).toBe(404);
  });
});

describe('plans', () => {
  it('holds the free plan to its numbers, and a signed payment lifts them', async () => {
    const { v, email: mine } = await member('Payer');
    const many = Array.from({ length: 101 }, (_, i) => newGuest({ name: `Guest ${i}` }));
    const made = await v.post('/api/book', { site: site(), guests: many.slice(0, 100) }); expect(made.status).toBe(200);
    expect((await v.post(`/api/book/${made.body.id}/guests`, { rows: many.slice(100) })).body).toMatchObject({ upgrade: 'pro' });
    const body = JSON.stringify({ type: 'checkout.session.completed', data: { object: { id: 'cs_x', payment_status: 'paid', customer: null, metadata: { kind: 'plan_upgrade', planId: 'pro', userEmail: mine } } } }), t = Math.floor(Date.now() / 1000);
    const sig = createHmac('sha256', 'whsec_local').update(`${t}.${body}`).digest('hex'), hook = (s: string) => fetch(`${BASE}/api/stripe/webhook`, { method: 'POST', body, headers: { 'stripe-signature': `t=${t},v1=${s}` } });
    expect((await hook('0'.repeat(64))).status).toBe(400); expect((await v.get('/api/account')).body.plan).toBe('free');
    expect((await hook(sig)).status).toBe(200); expect((await v.get('/api/account')).body.plan).toBe('pro');
    expect((await v.post(`/api/book/${made.body.id}/guests`, { rows: many.slice(100) })).status).toBe(200);
  });
});

describe('leaving', () => {
  it('deletes an event, then the whole account', async () => {
    const { v, email: mine } = await member('Leaver'), a = await v.post('/api/book', { site: site(), guests: [newGuest({ name: 'Gone' })] });
    expect((await v.call('DELETE', `/api/book/${a.body.id}`, {})).status).toBe(200); expect((await v.get('/api/book')).body.events).toEqual([]);
    await v.post('/api/book', { site: site(), guests: [newGuest({ name: 'Gone too' })] });
    expect((await v.raw('/api/account?export')).headers.get('content-disposition')).toContain('pearloom.json');
    expect((await v.call('DELETE', '/api/account', { email: 'someone@else.test' })).status).toBe(400); expect((await v.call('DELETE', '/api/account', { email: mine })).status).toBe(200);
    expect((await new Visitor().post('/api/auth/login', { email: mine, password: PASSWORD })).status).toBe(401);
    expect((await new Visitor().post('/api/auth/signup', { email: mine, password: PASSWORD })).status).toBe(200);
  });
});
describe('the map', () => {
  it('asks for enough to go on before it asks anyone else', async () => {
    const v = new Visitor();
    for (const body of [{}, { venue: 'The Glasshouse' }, { city: 'Hudson' }, { venue: 5, address: null }]) expect((await v.post('/api/ground', body)).status).toBe(400);
  });
});
