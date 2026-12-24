// Inside the maker's preview: words are edited where they stand, and
// touching a section opens it in the panel. Talks only to its own parent.
import { setPhase } from './site';
import type { Phase } from './phase';

const tell = (m: object) => parent.postMessage({ pl: 1, ...m }, location.origin === 'null' ? '*' : location.origin);
const LONG = /\.(body|note)$|^(travelNote|registryNote)$/;
document.querySelectorAll<HTMLElement>('[data-e]').forEach((el) => {
  const path = el.dataset.e!;
  el.contentEditable = 'plaintext-only';
  if (el.contentEditable !== 'plaintext-only') el.contentEditable = 'true';
  el.setAttribute('role', 'textbox'); el.setAttribute('aria-label', el.dataset.hint || 'Edit'); el.spellcheck = true;
  const read = () => (el.innerText ?? '').replace(/\u00a0/g, ' ').replace(/\n+$/, '');
  let was = '';
  el.addEventListener('focus', () => { was = read(); tell({ t: 'busy', on: true }); });
  el.addEventListener('blur', () => tell({ t: 'busy', on: false }));
  el.addEventListener('input', () => { if (!read()) el.textContent = ''; tell({ t: 'edit', path, value: read() }); });
  el.addEventListener('keydown', (e) => {
    if (e.key === 'Enter' && !(LONG.test(path) && e.shiftKey)) { e.preventDefault(); el.blur(); }
    if (e.key === 'Escape') { el.textContent = was; tell({ t: 'edit', path, value: was }); el.blur(); }
  });
  el.addEventListener('paste', (e) => { e.preventDefault(); document.execCommand('insertText', false, (e.clipboardData?.getData('text/plain') ?? '').replace(/\s*\n\s*/g, ' ')); });
});
document.addEventListener('click', (e) => {
  const t = e.target as Element, link = t.closest('a');
  if (link) { const to = link.getAttribute('href') ?? ''; if (!to.startsWith('#')) e.preventDefault(); else { e.preventDefault(); document.querySelector(to)?.scrollIntoView({ behavior: 'smooth' }); } return; }
  if (t.closest('form,button,summary,dialog')) return;
  const s = t.closest('section.s');
  tell({ t: 'part', id: s ? s.id : t.closest('.hero') ? 'names' : t.closest('.cover') ? 'photos' : '', words: !!t.closest('[data-e]') });
}, true);
document.querySelectorAll('form').forEach((f) => f.addEventListener('submit', (e) => e.preventDefault()));

const glow = (el: Element) => { el.classList.remove('pl-glow'); void (el as HTMLElement).offsetWidth; el.classList.add('pl-glow'); };
addEventListener('message', (e) => {
  if (e.source !== parent || !e.data?.pl) return;
  const m = e.data as { t: string; id?: string; phase?: Phase; quiet?: boolean };
  if (m.t === 'go') { const el = m.id === 'names' ? document.querySelector('.hero') : document.getElementById(m.id!); if (el) { el.scrollIntoView({ behavior: m.quiet ? 'instant' : 'smooth', block: 'start' }); glow(el); } else if (m.id) scrollTo({ top: 0, behavior: 'smooth' }); }
  if (m.t === 'phase') { setPhase(m.phase!, 18 * 60 + 40); if (m.phase !== 'before' && !m.quiet) (m.phase === 'day' ? document.querySelector('[aria-current=time]') ?? document.querySelector('.run') : document.getElementById('snaps'))?.scrollIntoView({ block: 'center', behavior: 'smooth' }); if (m.phase === 'before' && !m.quiet) scrollTo({ top: 0, behavior: 'smooth' }); }
});
let queued = false;
addEventListener('scroll', () => { if (queued) return; queued = true; requestAnimationFrame(() => { queued = false; tell({ t: 'scroll', y: scrollY }); }); }, { passive: true });
tell({ t: 'ready' });
