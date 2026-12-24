import { useEffect, useRef, useState } from 'preact/hooks';
import { LOOKS } from '../../lib/looks';
import { title, whereOf } from '../../lib/site';
import { arrows } from '../../lib/keys';
import type { Phase } from '../../looks/phase';
import { find, unseen } from '../map';
import { S, at, mayEdit, open, set, site as put, useStore } from '../store';
import { Icon, Mark, Overlays, Pick, Saved } from '../ui';
import { Live, type LiveApi } from './Live';
import { Design, Place } from './Place';
import { PARTS, Part, asksFor, partOf, type PartId } from './Parts';
import { Publish } from './Publish';
import { Start } from './Start';

function Content({ part, setPart, publish }: { part: PartId | ''; setPart: (p: PartId | '') => void; publish: () => void }) {
  const { book } = useStore(), s = book.site, asks = asksFor(s), key = `pl-skip:${book.id || 'draft'}`;
  const [skip, setSkip] = useState<string[]>(() => { try { return JSON.parse(localStorage.getItem(key) ?? '[]'); } catch { return []; } }), next = (not = '') => asks.find((a) => a.id !== not && !a.done(S.book.site) && !skip.includes(a.id))?.id ?? '';
  // The question on screen stays put while it is being answered.
  const [now, setNow] = useState(next), ask = asks.find((a) => a.id === now), done = asks.filter((a) => a.done(s)).length;
  const move = (skipped: boolean) => { const sk = skipped ? [...skip, now] : skip; if (skipped) { setSkip(sk); try { localStorage.setItem(key, JSON.stringify(sk)); } catch { /* private window */ } } setNow(asks.find((a) => a.id !== now && !a.done(S.book.site) && !sk.includes(a.id))?.id ?? ''); };
  if (part) { const p = PARTS.find((x) => x.id === part)!; return <div class="open-part" key={part}><button type="button" class="backto" onClick={() => setPart('')}><Icon i="back" size={20} />Everything</button><h2>{p.label}</h2><Part id={part} /></div>; }
  return <>
    <section class="ask" key={now || 'end'}>
      {ask ? <><h2>{ask.q(s)}</h2><form class="stack" onSubmit={(e) => { e.preventDefault(); move(!ask.done(S.book.site)); }}>{ask.form(s)}<div class="row"><button class={`btn${ask.done(s) ? '' : ' line'}`}>{ask.done(s) ? 'Next' : 'Skip'}</button></div></form></>
        : <><h2>{book.visibility === 'draft' ? 'It’s ready when you are' : 'That’s the lot'}</h2><p>{book.visibility === 'draft' ? 'Put it online now and keep changing it later. Nothing is ever final.' : 'Change anything below, or press on the page itself and type.'}</p>{book.visibility === 'draft' && <button type="button" class="btn" onClick={publish}>Put it online</button>}</>}
      <div class="beads" role="img" aria-label={`${done} of ${asks.length} answered`}>{asks.map((a) => <i data-on={a.done(s) || undefined} data-now={a.id === now || undefined} />)}</div>
    </section>
    <ul class="parts">{PARTS.filter((p) => p.id !== 'photos').map((p) => { const say = p.say(s), hidden = p.section && s.hidden.includes(p.section); return <li><button type="button" onClick={() => setPart(p.id)}><strong>{p.label}</strong><span>{hidden ? 'Hidden' : say || 'Empty'}</span></button></li>; })}</ul>
  </>;
}

type Tab = 'words' | 'photos' | 'place' | 'design';
const TABS: [Tab, string][] = [['words', 'Words'], ['photos', 'Photos'], ['place', 'Place'], ['design', 'Design']];
export default function Maker() {
  const { book, ready, missing } = useStore(), s = book.site, q = useRef(new URLSearchParams(location.search)).current;
  const [begun, setBegun] = useState(false), [tab, setTab] = useState<Tab>('words'), [part, setPart] = useState<PartId | ''>(''), [phase, setPhase] = useState<Phase>('before'), [phone, setPhone] = useState(false), [sheet, setSheet] = useState(false), [up, setUp] = useState(false);
  const api = useRef<LiveApi | null>(null), scroll = useRef<HTMLDivElement>(null);
  useEffect(() => { scroll.current?.scrollTo(0, 0); }, [part, tab]);
  useEffect(() => { (async () => {
    await open('site');
    // Coming from the home page or the gallery with something new to make, when nothing is open already.
    const fresh = !!(q.get('say') || q.get('a')) && !q.get('e'), l = LOOKS.find((x) => x.id === (q.get('style') ?? q.get('look')));
    if (S.book.site.a && !fresh) { setBegun(true); if (l && !q.get('e')) { put({ look: l.id, colorway: (l.colorways.find((c) => c.id === q.get('color')) ?? l.colorways[0]).id }); setTab('design'); } }
    if (!S.book.id) history.replaceState(null, '', q.has('new') ? '/make?new' : '/make');
    set({});
  })(); }, []);
  // Once they've said where it is and moved on, we go and look. Never while they type.
  const where = whereOf(s);
  useEffect(() => {
    if (!begun || !mayEdit() || !unseen(S.book.site)) return; let t = 0;
    const go = () => { clearTimeout(t); t = window.setTimeout(() => { if (!/^(INPUT|TEXTAREA)$/.test(document.activeElement?.tagName ?? '')) { off(); void find(); } }, 500); }, off = () => { clearTimeout(t); removeEventListener('focusout', go); };
    addEventListener('focusout', go); go(); return off;
  }, [where, begun, s.draw]);
  if (missing) return <div class="lost"><Mark /><h1>{missing}</h1><a class="btn" href="/plan">Go to your events</a></div>;
  if (!ready) return <div class="lost" aria-busy="true"><Mark /></div>;
  if (!begun) return <><Start q={q} done={() => setBegun(true)} /><Overlays /></>;
  const show = (p: PartId | '') => { if (p === 'photos') { setPart(''); setTab('photos'); } else { setPart(p); setTab('words'); } };
  const go = (p: PartId | '') => { show(p); if (p) api.current?.go(p === 'photos' ? (s.cover && !s.gallery.length ? 'names' : 'gallery') : p === 'when' ? 'names' : p); };
  const live = book.visibility !== 'draft', edit = mayEdit();
  return <div class="maker" data-up={up || undefined}>
    <header class="bar">
      <a class="brand" href={at('/plan')} aria-label="Your planner"><Mark /></a>
      <strong class="who">{title(s)}</strong><Saved />
      <div class="mid-bar"><Pick small label="See the page" value={phase} set={setPhase} options={[['before', 'Before'], ['day', 'The day'], ['after', 'After']]} /><button type="button" class="round" aria-pressed={phone} aria-label={phone ? 'See it on a computer' : 'See it on a phone'} onClick={() => setPhone(!phone)}><Icon i={phone ? 'wide' : 'phone'} size={20} /></button></div>
      <a class="btn small line plan-link" href={at('/plan')}>Plan</a>
      {edit && <button type="button" class="btn small" onClick={() => setSheet(true)}>{live ? (book.unpublished ? 'Update the site' : 'Share') : 'Put it online'}</button>}
    </header>
    {edit ? <aside class="panel" aria-label="Edit">
      <button type="button" class="grab" aria-label={up ? 'Make the panel smaller' : 'Make the panel bigger'} aria-expanded={up} onClick={() => setUp(!up)}><i /></button>
      <div class="tabs" role="tablist" aria-label="What to change" onKeyDown={arrows}>{TABS.map(([t, name]) => <button type="button" role="tab" key={t} aria-selected={tab === t} tabIndex={tab === t ? 0 : -1} onClick={() => { setTab(t); setPart(''); if (t === 'photos') api.current?.go('names'); }}>{name}</button>)}</div>
      <div class="scroll" ref={scroll}>{tab === 'photos' ? <Part id="photos" /> : tab === 'place' ? <Place /> : tab === 'design' ? <Design /> : <Content part={part} setPart={go} publish={() => setSheet(true)} />}</div>
    </aside> : <aside class="panel"><p class="pad">You can look at this site but not change it. Ask the host for more access.</p></aside>}
    <Live site={s} phase={phase} phone={phone} api={api} openPart={(id) => { const p = partOf(id); if (p && edit) { show(p); setUp(true); } }} />
    {sheet && <Publish close={() => setSheet(false)} />}<Overlays />
  </div>;
}
