import { useEffect, useRef, useState } from 'preact/hooks';
import { LOOKS, look as lookOf } from '../../lib/looks';
import { title } from '../../lib/site';
import type { Phase } from '../../looks/phase';
import { S, at, begin, mayEdit, open, set, site as put, useStore } from '../store';
import { Icon, Overlays, Pear, Pick, Saved } from '../ui';
import { Live, type LiveApi } from './Live';
import { PARTS, Part, asksFor, partOf, type PartId } from './Parts';
import { Publish } from './Publish';
import { Start, siteFrom } from './Start';

function Looks({ api }: { api: { current: LiveApi | null } }) {
  const { book: { site: s } } = useStore(), l = lookOf(s.look);
  const wear = (id: string, color: string, e?: MouseEvent) => { if (e) api.current?.from(e.clientX || innerWidth / 2, e.clientY || innerHeight / 2); put({ look: id, colorway: color }); };
  return <div class="looks-panel">
    <h3>{l.name}</h3><p>{l.line}</p>
    <div class="colors" role="radiogroup" aria-label="Colors">{l.colorways.map((c) => <button type="button" role="radio" aria-checked={c.id === s.colorway} onClick={(e) => wear(l.id, c.id, e)}><span style={`--p:${c.a};--q:${c.b};--r:${c.bg}`} />{c.name}</button>)}</div>
    <div class="grid" role="radiogroup" aria-label="Look">{LOOKS.map((x) => <button type="button" role="radio" aria-checked={x.id === l.id} onClick={(e) => wear(x.id, x.id === l.id ? s.colorway : x.colorways[0].id, e)}><img src={`/card.png?${new URLSearchParams({ look: x.id, color: x.id === l.id ? s.colorway : '', a: s.a, b: s.b, for: s.occasion, date: s.date, at: s.city || s.venue })}`} alt="" width="480" height="252" loading="lazy" />{x.name}</button>)}</div>
    <button type="button" class="helper" onClick={(e) => { const x = LOOKS.filter((k) => k.id !== s.look)[Math.floor(Math.random() * (LOOKS.length - 1))]; wear(x.id, x.colorways[Math.floor(Math.random() * 4)].id, e); }}>Surprise me</button>
  </div>;
}

function Content({ part, setPart, publish }: { part: PartId | ''; setPart: (p: PartId | '') => void; publish: () => void }) {
  const { book } = useStore(), s = book.site, asks = asksFor(s), key = `pl-skip:${book.id || 'draft'}`;
  const [skip, setSkip] = useState<string[]>(() => { try { return JSON.parse(localStorage.getItem(key) ?? '[]'); } catch { return []; } }), next = (not = '') => asks.find((a) => a.id !== not && !a.done(S.book.site) && !skip.includes(a.id))?.id ?? '';
  // The question on screen stays put while it is being answered.
  const [now, setNow] = useState(next), ask = asks.find((a) => a.id === now), done = asks.filter((a) => a.done(s)).length;
  const move = (skipped: boolean) => { const sk = skipped ? [...skip, now] : skip; if (skipped) { setSkip(sk); try { localStorage.setItem(key, JSON.stringify(sk)); } catch { /* private window */ } } setNow(asks.find((a) => a.id !== now && !a.done(S.book.site) && !sk.includes(a.id))?.id ?? ''); };
  if (part) { const p = PARTS.find((x) => x.id === part)!; return <div class="open-part" key={part}><button type="button" class="backto" onClick={() => setPart('')}><Icon i="back" size={20} />Everything</button><h2>{p.label}</h2><Part id={part} /></div>; }
  return <>
    <section class="ask" key={now || 'end'}>
      {ask ? <><h2>{ask.q(s)}</h2><form class="stack" onSubmit={(e) => { e.preventDefault(); move(!ask.done(S.book.site)); }}>{ask.form(s)}<div class="row"><button class={`btn${ask.done(s) ? '' : ' soft'}`}>{ask.done(s) ? 'Next' : 'Skip'}</button></div></form></>
        : <><h2>{book.visibility === 'draft' ? 'It’s ready when you are' : 'That’s the lot'}</h2><p>{book.visibility === 'draft' ? 'Put it online now and keep changing it later. Nothing is ever final.' : 'Change anything below, or press on the page itself and type.'}</p>{book.visibility === 'draft' && <button type="button" class="btn" onClick={publish}>Put it online</button>}</>}
      <div class="beads" role="img" aria-label={`${done} of ${asks.length} answered`}>{asks.map((a) => <i data-on={a.done(s) || undefined} data-now={a.id === now || undefined} />)}</div>
    </section>
    <ul class="parts">{PARTS.map((p) => { const say = p.say(s), hidden = p.section && s.hidden.includes(p.section); return <li><button type="button" onClick={() => setPart(p.id)}><strong>{p.label}</strong><span>{hidden ? 'Hidden' : say || 'Empty'}</span></button></li>; })}</ul>
  </>;
}

export default function Maker() {
  const { book, ready, missing } = useStore(), s = book.site, q = useRef(new URLSearchParams(location.search)).current;
  const [begun, setBegun] = useState(false), [tab, setTab] = useState<'words' | 'look'>('words'), [part, setPart] = useState<PartId | ''>(''), [phase, setPhase] = useState<Phase>('before'), [phone, setPhone] = useState(false), [sheet, setSheet] = useState(false), [up, setUp] = useState(false);
  const api = useRef<LiveApi | null>(null), scroll = useRef<HTMLDivElement>(null);
  useEffect(() => { scroll.current?.scrollTo(0, 0); }, [part, tab]);
  useEffect(() => { (async () => {
    await open('site');
    const a = (q.get('a') ?? '').trim().slice(0, 80), b = (q.get('b') ?? '').trim().slice(0, 80), look = q.get('look') ?? '', color = q.get('color') ?? '', kind = q.get('for') ?? '';
    if (a && !q.get('e') && (S.book.site.a !== a || S.book.site.b !== b)) { await begin(siteFrom({ a, b, occasion: kind || 'wedding' }, look, color)); setBegun(true); }
    else if (S.book.site.a) { setBegun(true); const l = LOOKS.find((x) => x.id === look); if (l && !q.get('e')) { put({ look: l.id, colorway: (l.colorways.find((c) => c.id === color) ?? l.colorways[0]).id }); setTab('look'); } }
    if (!S.book.id) history.replaceState(null, '', q.has('new') ? '/make?new' : '/make');
    set({});
  })(); }, []);
  if (missing) return <div class="lost"><Pear /><h1>{missing}</h1><a class="btn" href="/plan">Go to your events</a></div>;
  if (!ready) return <div class="lost" aria-busy="true"><Pear /></div>;
  if (!begun) return <><Start preset={q.get('for') ?? ''} look={q.get('look') ?? ''} color={q.get('color') ?? ''} done={() => setBegun(true)} /><Overlays /></>;
  const go = (p: PartId | '') => { setPart(p); setTab('words'); if (p) api.current?.go(p === 'photos' ? (s.cover && !s.gallery.length ? 'names' : 'gallery') : p === 'when' ? 'names' : p); };
  const live = book.visibility !== 'draft', edit = mayEdit();
  return <div class="maker" data-up={up || undefined}>
    <header class="bar">
      <a class="brand" href={at('/plan')} aria-label="Your planner"><Pear /></a>
      <strong class="who">{title(s)}</strong><Saved />
      <div class="mid-bar"><Pick small label="See the page" value={phase} set={setPhase} options={[['before', 'Before'], ['day', 'The day'], ['after', 'After']]} /><button type="button" class="round" aria-pressed={phone} aria-label={phone ? 'See it on a computer' : 'See it on a phone'} onClick={() => setPhone(!phone)}><Icon i={phone ? 'wide' : 'phone'} size={20} /></button></div>
      <a class="btn small soft plan-link" href={at('/plan')}>Plan</a>
      {edit && <button type="button" class="btn small pear" onClick={() => setSheet(true)}>{live ? (book.unpublished ? 'Update the site' : 'Share') : 'Put it online'}</button>}
    </header>
    {edit ? <aside class="panel" aria-label="Edit">
      <button type="button" class="grab" aria-label={up ? 'Make the panel smaller' : 'Make the panel bigger'} aria-expanded={up} onClick={() => setUp(!up)}><i /></button>
      <Pick label="What to change" value={tab} set={(t) => { setTab(t); setPart(''); }} options={[['words', 'Words'], ['look', 'Look']]} />
      <div class="scroll" ref={scroll}>{tab === 'look' ? <Looks api={api} /> : <Content part={part} setPart={go} publish={() => setSheet(true)} />}</div>
    </aside> : <aside class="panel"><p class="pad">You can look at this site but not change it. Ask the host for more access.</p></aside>}
    <Live site={s} phase={phase} phone={phone} api={api} openPart={(id) => { const p = partOf(id); if (p && edit) { setPart(p); setTab('words'); setUp(true); } }} />
    {sheet && <Publish close={() => setSheet(false)} />}<Overlays />
  </div>;
}
