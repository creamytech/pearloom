// Everything a guest's browser runs. Small on purpose.
import { crowd, countLine } from './guests';
import { shrink } from '../lib/photo';
import { daysAway, minutes, phaseOf, rowsNow, type Phase } from './phase';
import { daysUntil } from '../lib/dates';
import { seedOf } from '../lib/art';

const root = document.documentElement, lookId = root.dataset.look!;

// The crowd: one mark per person coming. Only seeds reach the page.
const pool = document.querySelector<HTMLElement>('.crowd');
let seeds = (pool?.dataset.seeds ?? '').split(',').filter(Boolean).map(Number);
const paint = () => {
  if (!pool) return;
  pool.querySelector('.all')!.innerHTML = crowd(lookId, seeds);
  pool.querySelector('.count')!.textContent = countLine(lookId, seeds.length);
};
// Marks arrive when they are first seen, not before.
if (pool) new IntersectionObserver(([x], o) => { if (x.isIntersecting) { pool.dataset.in = ''; o.disconnect(); } }, { threshold: 0.3 }).observe(pool);

// Before, on, and after the day.
const kicker = document.querySelector<HTMLElement>('.kicker'), wasKicker = kicker?.textContent ?? '';
const band = document.querySelector<HTMLElement>('.today')!, rows = [...document.querySelectorAll<HTMLElement>('.run li')];
const replyHead = document.querySelector<HTMLElement>('#rsvp h2'), wasHead = replyHead?.textContent ?? '';
export function setPhase(p: Phase, at?: number) {
  const gentle = document.body.classList.contains('gentle');
  root.dataset.phase = p;
  rows.forEach((r) => r.removeAttribute('aria-current'));
  band.hidden = p !== 'day' || gentle;
  if (kicker && root.dataset.past && kicker.textContent !== (p === 'after' ? root.dataset.past : wasKicker) && !kicker.isContentEditable) kicker.textContent = p === 'after' ? root.dataset.past : wasKicker;
  if (replyHead) replyHead.textContent = p === 'after' && !gentle ? 'Thank you for coming' : wasHead;
  if (p !== 'day') return;
  const d = new Date(), { now, next } = rowsNow(rows.map((r) => minutes(r.dataset.t ?? '')), at ?? d.getHours() * 60 + d.getMinutes());
  const label = (i: number) => rows[i].querySelector('h3')!.textContent, when = (i: number) => rows[i].querySelector('.time')!.textContent;
  if (now >= 0) rows[now].setAttribute('aria-current', 'time');
  band.textContent = now >= 0 ? `Happening now: ${label(now)}.${next >= 0 ? ` ${label(next)} at ${when(next)}.` : ''}` : next >= 0 ? `It’s today. ${label(next)} at ${when(next)}.` : 'It’s today.';
}
if (root.dataset.date) {
  const tick = () => setPhase(phaseOf(root.dataset.date!, new Date()));
  if (root.dataset.mode === 'live') { tick(); setInterval(tick, 60000); }
  const away = document.querySelector('.away'), n = daysUntil(root.dataset.date);
  if (away && n !== null && n > 0) away.textContent = `, ${daysAway(n).toLowerCase()}`;
}

// The example bar: try the colors, try the day.
document.querySelectorAll<HTMLButtonElement>('.sw button').forEach((b, _, all) => {
  const pick = () => {
    root.style.cssText = b.dataset.vars!;
    all.forEach((x) => x.setAttribute('aria-pressed', String(x === b)));
    const use = document.querySelector<HTMLAnchorElement>('.use')!, u = new URL(use.href);
    u.searchParams.set('color', b.dataset.id!); use.href = u.href;
  };
  b.addEventListener('click', pick);
  if (location.hash === `#${b.dataset.id}`) pick();
});
document.querySelector('.day')?.addEventListener('click', (ev) => {
  const b = ev.currentTarget as HTMLElement, on = root.dataset.phase !== 'day';
  setPhase(on ? 'day' : 'before', 18 * 60 + 40);
  b.setAttribute('aria-pressed', String(on)); b.textContent = on ? 'Back to before' : 'See it on the day';
  if (on) document.querySelector('[aria-current=time]')?.scrollIntoView({ block: 'center', behavior: 'smooth' });
});
if (new URLSearchParams(location.search).has('bare')) document.querySelector('.try')?.remove();

const form = document.querySelector<HTMLFormElement>('form.reply');
if (form) {
  const status = form.querySelector<HTMLElement>('.status')!;
  const button = form.querySelector<HTMLButtonElement>('.send')!;
  const gentle = 'gentle' in form.dataset;
  const was = !!form.querySelector('[value=attending]:checked');
  const say = (text: string, kind = '') => { status.textContent = text; status.dataset.kind = kind; };
  const sync = () => form.toggleAttribute('data-no', new FormData(form).get('status') === 'declined');
  form.addEventListener('change', sync); sync();
  form.addEventListener('submit', async (event) => {
    event.preventDefault();
    const d = new FormData(form), get = (k: string) => String(d.get(k) ?? '').trim();
    const email = form.elements.namedItem('email') as HTMLInputElement;
    if (!get('name')) { say('Add your name so the hosts know who replied.', 'error'); (form.elements.namedItem('name') as HTMLElement).focus(); return; }
    if (!get('status')) { say('Choose whether you can come.', 'error'); form.querySelector<HTMLElement>('[name=status]')!.focus(); return; }
    if (!email.checkValidity()) { say('That email address doesn’t look right.', 'error'); email.focus(); return; }
    if (!form.dataset.slug) { say('This is an example, so nothing was sent. On a published site, the reply lands on the guest list.'); return; }
    const coming = get('status') === 'attending';
    button.disabled = true; say('Sending…');
    try {
      const res = await fetch('/api/rsvp', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ ...Object.fromEntries(d), slug: form.dataset.slug, token: form.dataset.token }) });
      const body = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(body.error || 'Your reply didn’t send. Try again in a moment.');
      form.dataset.sent = coming ? 'yes' : 'no';
      form.querySelectorAll('input,select,textarea').forEach((x) => x.setAttribute('disabled', ''));
      say(coming ? (gentle ? 'Thank you. We’ll see you there.' : 'You’re on the list. See you there!') : 'Thank you for letting us know. You’ll be missed.', 'done');
      if (coming && pool && !was) { seeds = [...seeds, seedOf(get('name') + Date.now()), ...(get('plusName') ? [seedOf(get('plusName') + Date.now())] : [])]; paint(); pool.dataset.fresh = ''; }
      form.querySelector('.cal')?.toggleAttribute('hidden', !coming);
      // This browser can come back and change its mind.
      if (body.token) try { localStorage.setItem(`pl-guest:${form.dataset.slug}`, body.token); } catch { /* private window */ }
      (coming && pool ? pool : status).scrollIntoView({ block: 'center', behavior: 'smooth' });
    } catch (err) {
      button.disabled = false;
      say(err instanceof TypeError ? 'You seem to be offline. Check your connection and try again.' : (err as Error).message, 'error');
    }
  });
}

// Someone who replied from this browser before: offer their own page back.
if (form?.dataset.slug && !form.dataset.token) {
  let kept: string | null = null;
  try { kept = localStorage.getItem(`pl-guest:${form.dataset.slug}`); } catch { /* private window */ }
  if (kept) {
    const p = document.createElement('p'), a = document.createElement('a');
    p.className = 'lead'; a.href = `?g=${encodeURIComponent(kept)}#rsvp`; a.textContent = 'Change it'; p.append('You’ve already replied from here. ', a, '.');
    form.prepend(p);
  }
}

// Guests' own photos, made smaller before they leave the phone.
const give = document.querySelector<HTMLFormElement>('.give');
give?.querySelector('input')!.addEventListener('change', async (ev) => {
  const input = ev.currentTarget as HTMLInputElement, files = [...(input.files ?? [])].slice(0, 30), status = give.querySelector<HTMLElement>('.status')!;
  if (!files.length) return;
  if (!give.dataset.slug) { status.textContent = 'This is an example, so nothing was sent.'; input.value = ''; return; }
  input.disabled = true;
  let sent = 0, trouble = '';
  for (const f of files) {
    status.textContent = `Sending ${sent + 1} of ${files.length}…`;
    try {
      const res = await fetch(`/api/photos/${give.dataset.slug}?${new URLSearchParams(give.dataset.token ? { g: give.dataset.token } : {})}`, { method: 'POST', body: await shrink(f, 2000) });
      if (!res.ok) throw new Error((await res.json().catch(() => ({}))).error || 'That photo didn’t send.');
      sent++;
    } catch (err) { trouble = err instanceof TypeError ? 'The connection dropped. Try the rest again.' : (err as Error).message; if (sent === 0) break; }
  }
  input.disabled = false; input.value = '';
  status.dataset.kind = trouble ? 'error' : 'done';
  status.textContent = trouble && !sent ? trouble : `${sent === 1 ? 'One photo is' : `${sent} photos are`} on the way. The hosts will add ${sent === 1 ? 'it' : 'them'} here.${trouble ? ` ${trouble}` : ''}`;
});

const box = document.querySelector<HTMLDialogElement>('.lightbox');
if (box) {
  document.querySelectorAll<HTMLElement>('[data-full]').forEach((b) => b.addEventListener('click', () => { box.querySelector('img')!.src = b.dataset.full!; box.showModal(); }));
  box.addEventListener('click', (ev) => { if (ev.target !== box.querySelector('img')) box.close(); });
}

// Meld: the two drops close the distance as the page scrolls.
const pull = document.querySelector<HTMLElement>('[data-pull]');
if (pull && matchMedia('(prefers-reduced-motion: no-preference)').matches) {
  let queued = false;
  addEventListener('scroll', () => {
    if (queued) return; queued = true;
    requestAnimationFrame(() => { queued = false; pull.style.setProperty('--pull', String(Math.min(1, scrollY / (innerHeight * 0.6)))); });
  }, { passive: true });
}
