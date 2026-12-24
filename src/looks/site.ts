// Everything a guest's browser runs. Small on purpose: the part that draws the
// place is fetched only where it can be drawn, and after the page is up.
import { lamps, countLine } from './guests';
import { shrink } from '../lib/photo';
import { check } from '../lib/forms';
import { daysAway, minutes, phaseOf, rowsNow, type Phase } from './phase';
import { daysUntil } from '../lib/dates';
import type { Moment, Scene } from '../lib/scene';
import type { World } from '../scene/world';

const root = document.documentElement, $ = <T extends Element = HTMLElement>(s: string) => document.querySelector<T>(s), $$ = <T extends HTMLElement = HTMLElement>(s: string) => [...document.querySelectorAll<T>(s)];
const calm = matchMedia('(prefers-reduced-motion: reduce)');

// ── Before, on, and after the day ─────────────────────────────────────
let kicker: HTMLElement | null, wasKicker = '', head: HTMLElement | null, wasHead = '', rows: HTMLElement[] = [], phase: Phase = 'before';
export function setPhase(p: Phase, at?: number) {
  const gentle = document.body.classList.contains('gentle'), band = $('.today')!;
  root.dataset.phase = phase = p; rows.forEach((r) => r.removeAttribute('aria-current')); band.hidden = p !== 'day' || gentle;
  const line = p === 'after' && root.dataset.past ? root.dataset.past : wasKicker;
  if (kicker && kicker.textContent !== line && !kicker.isContentEditable) kicker.textContent = line;
  if (head) head.textContent = p === 'after' && !gentle ? 'Thank you for coming' : wasHead;
  if (p !== 'day') return;
  const d = new Date(), { now, next } = rowsNow(rows.map((r) => minutes(r.dataset.t ?? '')), at ?? d.getHours() * 60 + d.getMinutes());
  const label = (i: number) => rows[i].querySelector('h3')!.textContent, when = (i: number) => rows[i].querySelector('.time')!.textContent;
  if (now >= 0) rows[now].setAttribute('aria-current', 'time');
  band.textContent = now >= 0 ? `Happening now: ${label(now)}.${next >= 0 ? ` ${label(next)} at ${when(next)}.` : ''}` : next >= 0 ? `It’s today. ${label(next)} at ${when(next)}.` : 'It’s today.';
}

// ── The place, drawn behind the page ──────────────────────────────────
let world: World | null = null, stops: HTMLElement[] = [], pins: HTMLElement[] = [], waking: Promise<void> | null = null, shown = '', near = false;
const told = () => JSON.parse($('#place')?.textContent || 'null') as { scene: Scene; tales: Moment[] } | null;
/** The light follows whatever is being read. Night comes on a little early, so white words never land on a pale sky. */
const light = () => { const now = stops.filter((s) => s.getBoundingClientRect().top < innerHeight * (s.dataset.hour === 'night' ? .8 : .5)).at(-1) ?? stops[0]; if (now) document.body.dataset.hour = now.dataset.hour; };
function pinned() {
  const map = $('.details'); if (!world || !map || !pins.length) return;
  const r = map.getBoundingClientRect(); if (r.bottom < -200 || r.top > innerHeight * 1.4) return;
  const tall = innerWidth < innerHeight, words = map.querySelector('.col')!.getBoundingClientRect(), left = words.left < innerWidth - words.right, there = r.top < innerHeight * .3 && r.bottom > innerHeight * .6;
  const taken: { a: number; b: number; top: number }[] = [];
  for (const p of pins) {
    const m = world.set.marks[p.dataset.pin as 'vow']; if (!m) { p.hidden = true; continue; }
    const s = world.stage.spot(m.x, m.y, m.z + .2), x = s[0] * innerWidth, y = s[1] * world.height - r.top, half = p.offsetWidth / 2 + 10, from = tall || !left ? half : words.right + half, to = tall || left ? innerWidth - half : words.left - half, tip = Math.min(to, Math.max(from, x)), a = tip - half + 7, b = tip + half - 7, high = p.offsetHeight + 3;
    // Two signs in the same spot: the second stands on a taller post.
    let top = y; for (const q of [...taken].sort((m, n) => n.top - m.top)) if (a < q.b && b > q.a && top > q.top - high && top < q.top + high) top = q.top - high; taken.push({ a, b, top });
    p.style.setProperty('--tip', `${(x - tip).toFixed(1)}px`); p.style.setProperty('--post', `${(y - top).toFixed(1)}px`); p.style.transform = `translate(${tip.toFixed(1)}px,${top.toFixed(1)}px) translate(-50%,calc(-100% - 1.1rem))`;
    p.style.opacity = !there || Math.abs(x - tip) > half - 22 || (tall && r.top + y > words.top - 30) ? '0' : '1';
  }
}
async function draw() {
  const p = told(); if (!p || !('draw' in root.dataset) || !stops.length) return;
  // Nothing is fetched or drawn until the first place to see it is a screen or so away.
  if (!world && !waking && !near) { await new Promise<void>((ok) => { const o = new IntersectionObserver((x) => { if (x.some((y) => y.isIntersecting)) { o.disconnect(); ok(); } }, { rootMargin: '140% 0px' }); stops.forEach((x) => o.observe(x)); setTimeout(ok, 6e5); }); if (near) return; near = true; }
  const key = JSON.stringify(p.scene);
  if (world) { world.again(stops); if (key !== shown) { shown = key; await world.place(p.scene, true); } pinned(); return void tales(); }
  return (waking ??= (async () => {
    try {
      const { World } = await import('../scene/world'), w = new World($<HTMLCanvasElement>('.world')!); shown = key; await w.open(p.scene, stops); world = w; w.onMove = pinned; const hero = $('.hero'); if (hero) w.handle(hero);
      // Hand over from the picture once the live one has settled in the same spot.
      const go = () => { root.dataset.live = ''; w.stage.onSettled = undefined; pinned(); void tales(); }; if ($('.hero .still')) w.stage.onSettled = go; else go();
      if (told() && JSON.stringify(told()!.scene) !== shown) void draw();
    } catch (err) { console.warn(err); delete root.dataset.draw; waking = null; }
  })());
}
/** Moments without a photo get a small drawing of their own, made once and kept. */
const drawn = new Map<string, string>(); let drawing = false;
async function tales() {
  const p = told(), want = $$('[data-tale]').filter((x) => !x.querySelector('img')); if (!p || !want.length || drawing) return; drawing = true;
  try {
    const { sketch } = await import('../scene/sketch');
    for (const el of want) { const m = p.tales[+el.dataset.tale!], key = `${m} ${JSON.stringify(p.scene)}`; if (!drawn.has(key)) drawn.set(key, URL.createObjectURL(await sketch(p.scene, m))); if (!el.isConnected) continue; const i = new Image(); i.alt = ''; i.src = drawn.get(key)!; await i.decode().catch(() => {}); el.replaceChildren(i); }
  } catch (err) { console.warn(err); } finally { drawing = false; }
  if ($$('[data-tale]').some((x) => !x.querySelector('img') && x.isConnected) && !want.length) void tales();
}

// ── Replying ──────────────────────────────────────────────────────────
function replying(form: HTMLFormElement) {
  const status = form.querySelector<HTMLElement>('.status')!, button = form.querySelector<HTMLButtonElement>('.send')!, gentle = 'gentle' in form.dataset, was = !!form.querySelector('[value=attending]:checked'), pool = $('.crowd');
  const say = (text: string, kind = '') => { status.textContent = text; status.dataset.kind = kind; };
  const sync = () => form.toggleAttribute('data-no', new FormData(form).get('status') === 'declined');
  form.addEventListener('change', sync); sync();
  form.addEventListener('submit', async (event) => {
    event.preventDefault(); if (root.dataset.mode === 'edit') return;
    const d = new FormData(form), get = (k: string) => String(d.get(k) ?? '').trim();
    if (!check(form)) return say('');
    if (!get('status')) { say('Choose whether you can come.', 'error'); form.querySelector<HTMLElement>('[name=status]')!.focus(); return; }
    if (!form.dataset.slug) { say('This is an example, so nothing was sent. On a published site, the reply lands on the guest list.'); return; }
    const coming = get('status') === 'attending';
    button.disabled = true; say('Sending…');
    try {
      const res = await fetch('/api/rsvp', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ ...Object.fromEntries(d), slug: form.dataset.slug, token: form.dataset.token }) });
      const body = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(body.error || 'Your reply didn’t send. Try again in a moment.');
      form.dataset.sent = coming ? 'yes' : 'no';
      form.querySelectorAll('input,textarea').forEach((x) => x.setAttribute('disabled', ''));
      say(coming ? (gentle ? 'Thank you. We’ll see you there.' : 'You’re on the list. See you there!') : 'Thank you for letting us know. You’ll be missed.', 'done');
      if (coming && pool && !was) { const n = Number(pool.dataset.on) + 1 + (get('plusName') ? 1 : 0); pool.dataset.on = String(n); pool.querySelector('.all')!.innerHTML = lamps(n, Number(pool.dataset.seed)); const c = form.querySelector('.count'); if (c) c.textContent = countLine(n); }
      form.querySelector('.cal')?.toggleAttribute('hidden', !coming);
      // This browser can come back and change its mind.
      if (body.token) try { localStorage.setItem(`pl-guest:${form.dataset.slug}`, body.token); } catch { /* private window */ }
      (coming && pool ? pool : status).scrollIntoView({ block: 'center', behavior: 'smooth' });
    } catch (err) {
      button.disabled = false;
      say(err instanceof TypeError ? 'You seem to be offline. Check your connection and try again.' : (err as Error).message, 'error');
    }
  });
  // Someone who replied from this browser before: offer their own page back.
  if (form.dataset.slug && !form.dataset.token) {
    let kept: string | null = null; try { kept = localStorage.getItem(`pl-guest:${form.dataset.slug}`); } catch { /* private window */ }
    if (kept) { const p = document.createElement('p'), a = document.createElement('a'); p.className = 'lead'; a.href = `?g=${encodeURIComponent(kept)}#rsvp`; a.textContent = 'Change it'; p.append('You’ve already replied from here. ', a, '.'); form.querySelector('h2')!.after(p); }
  }
}

/** Guests' own photos, made smaller before they leave the phone. */
function giving(give: HTMLFormElement) {
  give.querySelector('input')!.addEventListener('change', async (ev) => {
    const input = ev.currentTarget as HTMLInputElement, files = [...(input.files ?? [])].slice(0, 30), status = give.querySelector<HTMLElement>('.status')!;
    if (!files.length) return;
    if (!give.dataset.slug) { status.textContent = 'This is an example, so nothing was sent.'; input.value = ''; return; }
    input.disabled = true; let sent = 0, trouble = '';
    for (const f of files) {
      status.textContent = `Sending ${sent + 1} of ${files.length}…`;
      try {
        const res = await fetch(`/api/photos/${give.dataset.slug}?${new URLSearchParams(give.dataset.token ? { g: give.dataset.token } : {})}`, { method: 'POST', body: await shrink(f, 2000) });
        if (!res.ok) throw new Error((await res.json().catch(() => ({}))).error || 'That photo didn’t send.');
        sent++;
      } catch (err) { trouble = err instanceof TypeError ? 'The connection dropped. Try the rest again.' : (err as Error).message; if (sent === 0) break; }
    }
    input.disabled = false; input.value = ''; status.dataset.kind = trouble ? 'error' : 'done';
    status.textContent = trouble && !sent ? trouble : `${sent === 1 ? 'One photo is' : `${sent} photos are`} on the way. The hosts will add ${sent === 1 ? 'it' : 'them'} here.${trouble ? ` ${trouble}` : ''}`;
  });
}

// ── Looking through the photos ────────────────────────────────────────
const box = $<HTMLDialogElement>('.lightbox')!, big = box.querySelector('img')!; let shots: string[] = [], n = 0;
const show = (i: number) => { n = (i + shots.length) % shots.length; big.src = shots[n]; box.querySelector('span')!.textContent = `${n + 1} of ${shots.length}`; if (shots.length > 1) new Image().src = shots[(n + 1) % shots.length]; };
function album(all: string[], i: number) { shots = all; box.toggleAttribute('data-one', all.length < 2); show(i); box.showModal(); }
box.addEventListener('click', (ev) => { const by = (ev.target as HTMLElement).dataset.by; if (by) show(n + +by); else if (ev.target !== big && !(ev.target as Element).matches('span')) box.close(); });
box.addEventListener('keydown', (ev) => { if (ev.key === 'ArrowRight') show(n + 1); if (ev.key === 'ArrowLeft') show(n - 1); });
{ let x = 0; box.addEventListener('pointerdown', (ev) => { x = ev.clientX; }); box.addEventListener('pointerup', (ev) => { const by = ev.clientX - x; if (Math.abs(by) > 50 && shots.length > 1) show(n + (by < 0 ? 1 : -1)); }); box.addEventListener('dragstart', (ev) => ev.preventDefault()); }

/** The line across the top turns solid once the opening has gone past. */
const top = () => $('.jump')?.toggleAttribute('data-solid', scrollY > ($('.hero')?.offsetHeight ?? 0) - 60);

/** Wire up whatever is on the page now. The maker calls this again after every change. */
export function mount() {
  kicker = $('.kicker'); wasKicker = kicker?.textContent ?? ''; head = $('#rsvp h2'); wasHead = head?.textContent ?? ''; rows = $$('.day li');
  const inside = (el: HTMLElement) => el.getClientRects().length > 0; stops = $$('draw' in root.dataset ? '[data-shot]' : '[data-shot]:not(.day li),[data-list]').filter(inside); pins = $$('[data-pin]'); light();
  const pool = $('.crowd'); if (pool) new IntersectionObserver(([x], o) => { if (x.isIntersecting) { pool.dataset.in = ''; o.disconnect(); } }, { threshold: .3 }).observe(pool);
  if (root.dataset.date) { const away = $('.away'), n = daysUntil(root.dataset.date); if (away && n !== null && n > 0) away.textContent = `, ${daysAway(n).toLowerCase()}`; }
  const form = $<HTMLFormElement>('form.reply'); if (form) replying(form); const give = $<HTMLFormElement>('.give'); if (give) giving(give);
  const all = $$('[data-full]'); all.forEach((b, i) => b.addEventListener('click', () => album(all.map((x) => x.dataset.full!), i)));
  const menu = $<HTMLDialogElement>('.menu'); $('.more-open')?.addEventListener('click', () => menu!.showModal()); menu?.addEventListener('click', (ev) => { if ((ev.target as Element).closest('a,.shut')) menu.close(); }); top();
  if (phase !== 'before') setPhase(phase, 18 * 60 + 40);
  void draw();
}
mount();
if (root.dataset.date && root.dataset.mode === 'live') { const tick = () => setPhase(phaseOf(root.dataset.date!, new Date())); tick(); setInterval(tick, 60000); }

// Out of the way while you read down the page, back as soon as you look up.
let was = scrollY, queued = false;
addEventListener('scroll', () => { if (queued) return; queued = true; requestAnimationFrame(() => {
  queued = false; light(); pinned(); top(); const y = scrollY, nav = $('.jump'); if (!nav || Math.abs(y - was) < 8) return; nav.toggleAttribute('data-away', y > was && y > 160 && !nav.contains(document.activeElement)); was = y;
}); }, { passive: true });
addEventListener('resize', pinned);

// The example bar: try the colors, try the day.
$$<HTMLButtonElement>('.sw button').forEach((b, _, all) => {
  const pick = () => {
    const room = root.style.getPropertyValue('--room'); root.style.cssText = `${b.dataset.vars!};--room:${room}`; all.forEach((x) => x.setAttribute('aria-pressed', String(x === b)));
    const use = $<HTMLAnchorElement>('.try .send')!, u = new URL(use.href); u.searchParams.set('color', b.dataset.id!); use.href = u.href;
    const p = $('#place'); if (p) { p.textContent = JSON.stringify({ ...told(), scene: { ...JSON.parse(b.dataset.scene!), ground: told()?.scene.ground } }); $$('[data-tale] img').forEach((x) => { if ('draw' in root.dataset) x.remove(); }); void draw(); }
  };
  b.addEventListener('click', pick); if (location.hash === `#${b.dataset.id}`) pick();
});
$('.day-now')?.addEventListener('click', (ev) => {
  const b = ev.currentTarget as HTMLElement, on = phase !== 'day'; setPhase(on ? 'day' : 'before', 18 * 60 + 40);
  b.setAttribute('aria-pressed', String(on)); b.textContent = on ? 'Back to before' : 'See it on the day';
  if (on) ($('[aria-current=time]') ?? $('.day'))?.scrollIntoView({ block: 'center', behavior: calm.matches ? 'instant' : 'smooth' });
});
