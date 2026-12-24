import type { FunctionComponent } from 'preact';
import { useEffect, useState } from 'preact/hooks';
import { title } from '../../lib/site';
import { at, open, useStore } from '../store';
import { Icon, Overlays, Pearl, Saved } from '../ui';
import { Event } from './Event';
import { Guests } from './Guests';
import { Money } from './Money';
import { Photos } from './Photos';
import { Tables } from './Tables';
import { Today } from './Today';
import { Todo } from './Todo';
import { Vendors } from './Vendors';

const TABS: [string, string, string, FunctionComponent][] = [['', 'Today', 'today', Today], ['guests', 'Guests', 'guests', Guests], ['todo', 'To-dos', 'todo', Todo], ['money', 'Money', 'money', Money], ['tables', 'Tables', 'tables', Tables], ['vendors', 'Vendors', 'vendors', Vendors], ['photos', 'Photos', 'photos', Photos], ['event', 'Event', 'event', Event]];
const here = () => location.pathname.replace(/^\/plan\/?/, '').replace(/\/$/, '');

export default function Planner() {
  const { book: b, ready, missing } = useStore(), [tab, setTab] = useState(here), [all, setAll] = useState(false);
  useEffect(() => { open('plan'); const back = () => setTab(here()); addEventListener('popstate', back); return () => removeEventListener('popstate', back); }, []);
  // Links between tabs change the screen without loading a page.
  useEffect(() => {
    const go = (e: MouseEvent) => { const a = (e.target as Element).closest('a'); if (!a || a.target || e.metaKey || e.ctrlKey || e.shiftKey || a.origin !== location.origin || !/^\/plan(\/|$)/.test(a.pathname)) return; const id = new URL(a.href).searchParams.get('e') ?? ''; if (id !== b.id) return; e.preventDefault(); const show = () => { history.pushState(null, '', a.href); setTab(here()); setAll(false); scrollTo(0, 0); }; if (document.startViewTransition && !matchMedia('(prefers-reduced-motion:reduce)').matches) document.startViewTransition(async () => { show(); await new Promise((r) => setTimeout(r, 0)); }); else show(); };
    document.addEventListener('click', go); return () => document.removeEventListener('click', go);
  }, [b.id]);
  const now = TABS.find(([k]) => k === tab) ?? TABS[0], allowed = b.role === 'guest-manager' ? ['guests', 'tables', 'event'] : TABS.map(([k]) => k), Screen = allowed.includes(now[0]) ? now[3] : Guests;
  useEffect(() => { document.title = `${now[1]} | ${title(b.site)}`; }, [tab, b.site.a, b.site.b]);
  if (missing) return <div class="lost"><Pearl /><h1>{missing}</h1><a class="btn" href="/make?new">Start something new</a></div>;
  if (!ready) return <div class="lost" aria-busy="true"><Pearl /></div>;
  if (!b.site.a) return <div class="lost"><Pearl /><h1>Every plan starts with a name</h1><a class="btn big" href="/make">Tell us about it</a><p><a href="/login?next=/plan">Sign in</a> if you’ve been here before.</p></div>;
  const link = ([k, label, icon]: (typeof TABS)[number]) => allowed.includes(k) && <a key={k} href={at(`/plan${k ? `/${k}` : ''}`)} aria-current={now[0] === k ? 'page' : undefined}><Icon i={icon} size={22} /><span>{label}</span></a>;
  return <div class="planner">
    <aside class="side"><a class="brand" href="/" aria-label="Pearloom"><Pearl /></a><div class="whose"><strong>{title(b.site)}</strong><Saved /></div>
      <nav aria-label="Planner">{TABS.map(link)}</nav>
      <a class="btn small" href={at('/make')}>The site<Icon i="next" size={18} /></a></aside>
    <div class="screen"><Screen /></div>
    <nav class="tabbar" aria-label="Planner">{TABS.slice(0, 4).map(link)}<button type="button" aria-expanded={all} onClick={() => setAll(!all)}><Icon i="event" /><span>More</span></button></nav>
    {all && <div class="more-sheet" onClick={() => setAll(false)}><nav aria-label="More">{TABS.slice(4).map(link)}<a href={at('/make')}><Icon i="look" /><span>The site</span></a></nav></div>}
    <svg class="goo-def" aria-hidden="true"><filter id="goo-t" x="-20%" y="-20%" width="140%" height="140%" color-interpolation-filters="sRGB"><feGaussianBlur stdDeviation="3.2" /><feColorMatrix values="1 0 0 0 0  0 1 0 0 0  0 0 1 0 0  0 0 0 20 -8" /></filter></svg>
    <Overlays />
  </div>;
}
