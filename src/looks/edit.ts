// Inside the maker's preview: words are edited where they stand, and touching
// a section opens it in the panel. The page stays put while the draft changes:
// new markup is swapped in under the place, so the place never has to reload.
// Talks only to its own parent.
import { mount, setPhase } from './site';
import type { Phase } from './phase';

const tell = (m: object) => parent.postMessage({ pl: 1, ...m }, location.origin === 'null' ? '*' : location.origin);
const LONG = /\.(body|note)$|^(travelNote|registryNote)$/;
function words() {
  document.querySelectorAll<HTMLElement>('[data-e]').forEach((el) => {
    const path = el.dataset.e!;
    el.contentEditable = 'plaintext-only';
    if (el.contentEditable !== 'plaintext-only') el.contentEditable = 'true';
    el.setAttribute('role', 'textbox'); el.setAttribute('aria-label', el.dataset.hint || 'Edit'); el.spellcheck = true;
    const read = () => (el.innerText ?? '').replace(/\u00a0/g, ' ').replace(/\n+$/, '');
    let was = '';
    el.addEventListener('focus', () => { was = read(); tell({ t: 'busy', on: true }); });
    el.addEventListener('blur', () => tell({ t: 'busy', on: false }));
    el.addEventListener('input', () => { if (!read()) el.textContent = ''; document.querySelectorAll(`[data-twin="${path}"]`).forEach((x) => { x.textContent = read(); }); tell({ t: 'edit', path, value: read() }); });
    el.addEventListener('keydown', (e) => {
      if (e.key === 'Enter' && !(LONG.test(path) && e.shiftKey)) { e.preventDefault(); el.blur(); }
      if (e.key === 'Escape') { el.textContent = was; tell({ t: 'edit', path, value: was }); el.blur(); }
    });
    el.addEventListener('paste', (e) => { e.preventDefault(); document.execCommand('insertText', false, (e.clipboardData?.getData('text/plain') ?? '').replace(/\s*\n\s*/g, ' ')); });
  });
  document.querySelectorAll('form').forEach((f) => f.addEventListener('submit', (e) => e.preventDefault()));
}
words();
document.addEventListener('click', (e) => {
  const t = e.target as Element, link = t.closest('a');
  if (link) { const to = link.getAttribute('href') ?? ''; e.preventDefault(); if (to.startsWith('#')) document.querySelector(to)?.scrollIntoView({ behavior: 'smooth' }); return; }
  if (t.closest('form,button,summary,dialog,[contenteditable]')) return;
  // The names stand behind the place, so a press lands on whatever is in front of them.
  const under = document.elementsFromPoint(e.clientX, e.clientY).find((x) => x.closest('[data-e]'))?.closest<HTMLElement>('[data-e]') ?? [...document.querySelectorAll<HTMLElement>('.hero [data-e]')].find((x) => { const r = x.getBoundingClientRect(); return e.clientX > r.left && e.clientX < r.right && e.clientY > r.top && e.clientY < r.bottom; });
  if (under && !document.querySelector('.hero[data-turned]')) under.focus();
  const s = t.closest('section[id]');
  tell({ t: 'part', id: s ? s.id : t.closest('.hero') ? 'names' : t.closest('.break,.end.shown') ? 'photos' : '', words: !!under });
}, true);

/** Put a newer version of the page in place of this one. */
async function swap(html: string) {
  const next = new DOMParser().parseFromString(html, 'text/html'), root = document.documentElement, from = next.documentElement;
  for (const a of ['data-look', 'data-face', 'data-led', 'data-draws', 'data-date', 'data-past', 'class', 'style']) { const v = from.getAttribute(a); if (v === null) root.removeAttribute(a); else root.setAttribute(a, v); }
  // New type or a new skin: load it first, then let the old one go.
  await Promise.all(['data-face', 'data-skin'].map((k) => new Promise<void>((ok) => {
    const was = document.head.querySelector<HTMLLinkElement>(`link[${k}]`)!, now = next.head.querySelector<HTMLLinkElement>(`link[${k}]`)!, href = now.getAttribute('href')!; if (was.getAttribute('href') === href) return ok();
    const l = document.createElement('link'); l.rel = 'stylesheet'; l.href = href; l.setAttribute(k, ''); l.onload = l.onerror = () => { was.remove(); ok(); }; was.after(l);
  })));
  document.body.className = next.body.className;
  const y = scrollY, keep = new Map([...document.querySelectorAll<HTMLElement>('[data-tale]')].map((x) => [x.dataset.tale, x.querySelector('img')])), same = document.getElementById('place')?.textContent === next.getElementById('place')?.textContent;
  for (const q of ['.world', '.jump', '.hero', 'main', '.end', '.menu', '#place']) { const a = document.querySelector(q), b = next.querySelector(q); if (a && b) { if (q !== '.world') a.replaceWith(b); } else if (a) { if (q === '.world') return void location.reload(); a.remove(); } else if (b) document.querySelector(q === '#place' ? '.end' : '.sky')!.after(b); }
  if (same) document.querySelectorAll<HTMLElement>('[data-tale]').forEach((x) => { const i = keep.get(x.dataset.tale); if (i && !x.querySelector('img')) x.append(i); });
  document.title = next.title; scrollTo({ top: y, behavior: 'instant' }); mount(); words();
}
const glow = (el: Element) => { el.classList.remove('pl-glow'); void (el as HTMLElement).offsetWidth; el.classList.add('pl-glow'); };
let line: Promise<unknown> = Promise.resolve();
addEventListener('message', (e) => {
  if (e.source !== parent || !e.data?.pl) return;
  const m = e.data as { t: string; id?: string; phase?: Phase; quiet?: boolean; html?: string };
  if (m.t === 'html') line = line.then(() => swap(m.html!)).catch(console.error).then(() => tell({ t: 'drawn' }));
  if (m.t === 'go') void line.then(() => { const el = m.id === 'names' ? document.querySelector('.hero') : document.getElementById(m.id!); if (el) { el.scrollIntoView({ behavior: m.quiet ? 'instant' : 'smooth', block: 'start' }); glow(el.querySelector('.card') ?? el); } else if (m.id) scrollTo({ top: 0, behavior: 'smooth' }); });
  if (m.t === 'phase') { setPhase(m.phase!, 18 * 60 + 40); if (m.phase !== 'before' && !m.quiet) (m.phase === 'day' ? document.querySelector('[aria-current=time]') ?? document.querySelector('.day') : document.getElementById('snaps'))?.scrollIntoView({ block: 'center', behavior: 'smooth' }); if (m.phase === 'before' && !m.quiet) scrollTo({ top: 0, behavior: 'smooth' }); }
});
let queued = false;
addEventListener('scroll', () => { if (queued) return; queued = true; requestAnimationFrame(() => { queued = false; tell({ t: 'scroll', y: scrollY }); }); }, { passive: true });
tell({ t: 'ready' });
