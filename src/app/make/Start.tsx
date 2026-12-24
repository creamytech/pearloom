import { useEffect, useMemo, useRef, useState } from 'preact/hooks';
import { hear, type Heard } from '../../lib/sentence';
import { fmt } from '../../lib/dates';
import { GROUPS, OCCASIONS, isPair, occasion } from '../../lib/occasions';
import { LOOKS } from '../../lib/looks';
import { readPlace } from '../../lib/read-place';
import { sceneOf } from '../../lib/scene-of';
import { blankSite, type Site } from '../../lib/site';
import { begin } from '../store';
import { Scenery } from '../Scenery';
import { Choose, Day, Field, Icon, Pearl, usd } from '../ui';

const SAY = [
  'Noor and Teddy are getting married on June 12 at the Glasshouse in Hudson, New York. About 120 people, $30k.',
  'Grandma Rose’s 80th birthday, March 20 at 6 PM, in her back garden with a piano.',
  'Baby shower for Maya Chen on February 14, 40 guests, at our house.',
  'Our 25th anniversary. Ingrid and Matthias, May 8, by the sea in Maine.',
];
/** Everything we heard, as a site: the facts filled in, the place built, and a style that suits it unless one was chosen. */
export function siteFrom(h: Heard, say = '', look = '', color = '', seed = 0): Site {
  const s = blankSite(h.occasion ?? 'wedding', h.a ?? '', h.b ?? ''), read = say ? readPlace(say, { occasion: s.occasion, date: h.date }) : null, l = LOOKS.find((x) => x.id === (look || read?.scene.style));
  return { ...s, date: h.date ?? '', time: h.time ?? '', venue: h.venue ?? '', city: h.city ?? '', address: '', say: read?.heard.length ? say.slice(0, 300) : '', place: seed ? { seed } : {}, ...(l ? { look: l.id, colorway: (l.colorways.find((c) => c.id === color) ?? l.colorways[0]).id } : {}) };
}

export function Start({ q, done }: { q: URLSearchParams; done: () => void }) {
  const preset = q.get('for') ?? '', look = q.get('style') ?? q.get('look') ?? '', color = q.get('color') ?? '', from = (q.get('say') ?? '').slice(0, 300);
  // Someone who built a place on the home page has said where it is. All that's missing is who.
  const [text, setText] = useState(from), [placed, setPlaced] = useState(!!from), [hint, setHint] = useState(0), [boxes, setBoxes] = useState(!!q.get('a')), area = useRef<HTMLTextAreaElement>(null);
  const [own, setOwn] = useState<Heard>({ occasion: preset || undefined, a: (q.get('a') ?? '').trim().slice(0, 80) || undefined, b: (q.get('b') ?? '').trim().slice(0, 80) || undefined });
  const heard = useMemo<Heard>(() => ({ ...hear(text), ...Object.fromEntries(Object.entries(own).filter(([, v]) => v)) }), [text, own]), o = occasion(heard.occasion), pair = isPair(o.id), missing = !heard.a || (pair && !heard.b), asking = boxes || placed || (missing && text.length > 24);
  useEffect(() => { const t = setInterval(() => setHint((n) => (n + 1) % SAY.length), 4600); return () => clearInterval(t); }, []);
  // The place goes up behind the words as they are typed. It keeps its arrangement until something about it really changes.
  const seed = useRef(1 + Math.floor(Math.random() * 9972)), [scene, setScene] = useState(() => sceneOf(siteFrom(heard, text, look, color, from ? 0 : seed.current)));
  const draft = siteFrom(heard, text, look, color, from && text === from ? 0 : seed.current);
  useEffect(() => { const t = setTimeout(() => { const next = sceneOf(draft); if (JSON.stringify(next) !== JSON.stringify(scene)) setScene(next); }, 620); return () => clearTimeout(t); }, [text, own]);
  const go = async (e: Event) => { e.preventDefault(); if (!heard.a) { setBoxes(true); requestAnimationFrame(() => document.querySelector<HTMLElement>('.boxes input:not([role])')?.focus()); return; } await begin(draft, heard.total ?? 0, heard.people ?? 0); done(); };
  const chips: [string, string | undefined][] = [
    ['For', heard.occasion ? o.label : undefined], ['Who', [heard.a, heard.b].filter(Boolean).join(' and ') || undefined], ['When', [heard.date && fmt(heard.date, { month: 'long', day: 'numeric', year: 'numeric' }), heard.time].filter(Boolean).join(', ') || undefined],
    ['Where', [heard.venue, heard.city].filter(Boolean).join(', ') || undefined], ['How many', heard.people ? `${heard.people} people` : undefined], ['Budget', heard.total ? usd(heard.total) : undefined],
  ];
  return <div class={`start${LOOKS.find((l) => l.id === scene.style)?.dark || scene.hour === 'night' ? ' dark' : ''}`}>
    <Scenery scene={scene} shot="arrive" shift={[0, -.21]} edge={[0, 0, 0, .1]} tallShift={[0, -.22]} tallEdge={[0, 0, 0, .06]} />
    <a class="brand" href="/"><Pearl />Pearloom</a>
    <form onSubmit={go}>
      {placed ? <h1>{pair ? 'Who’s getting together there?' : o.tone === 'gentle' ? 'Who is it for?' : `Whose ${o.noun} is it?`}</h1> : <h1><label for="say">Tell us about it in one sentence</label></h1>}
      {placed ? <p class="told glass"><span>{text}</span><button type="button" class="linkish" onClick={() => { setPlaced(false); requestAnimationFrame(() => area.current?.focus()); }}>Change it</button></p>
        : <div class="say glass"><textarea id="say" ref={area} rows={3} maxLength={400} value={text} placeholder={SAY[hint]} onInput={(e) => setText(e.currentTarget.value)} onKeyDown={(e) => { if (e.key === 'Enter' && !e.shiftKey) go(e); }} autofocus /><div class="row between">{asking ? <span /> : <button type="button" class="linkish" onClick={() => setBoxes(true)}>Fill in boxes instead</button>}<button class="btn">Make the site<Icon i="next" /></button></div></div>}
      {!placed && <ul class="heard" aria-live="polite" aria-label="What we understood">{chips.filter(([, v]) => v).map(([k, v]) => <li key={k} class="glass"><small>{k}</small>{v}</li>)}</ul>}
      {asking && <div class="boxes glass">
        <Choose label="What is it?" value={o.id} set={(v) => setOwn({ ...own, occasion: v })} options={GROUPS.flatMap((g) => OCCASIONS.filter((x) => x.group === g && x.id !== 'story').map((x) => ({ value: x.id, label: x.label, group: g })))} />
        <Field label={pair ? 'First name' : 'Name'} value={own.a ?? heard.a ?? ''} set={(a) => setOwn({ ...own, a })} maxLength={80} />
        {pair && <Field label="Second name" value={own.b ?? heard.b ?? ''} set={(b) => setOwn({ ...own, b })} maxLength={80} />}
        <Day label="Date" placeholder="If you know it" value={heard.date ?? ''} set={(date) => setOwn({ ...own, date })} />
      </div>}
      {placed && <button class="btn big">Make the site<Icon i="next" /></button>}
    </form>
  </div>;
}
