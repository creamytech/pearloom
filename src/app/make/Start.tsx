import { useEffect, useMemo, useRef, useState } from 'preact/hooks';
import { hear, type Heard } from '../../lib/sentence';
import { fmt } from '../../lib/dates';
import { GROUPS, OCCASIONS, isPair, occasion } from '../../lib/occasions';
import { LOOKS } from '../../lib/looks';
import { readPlace } from '../../lib/read-place';
import { blankSite, type Site } from '../../lib/site';
import { begin } from '../store';
import { Choose, Day, Field, Files, Icon, Logo } from '../ui';
import { readPhotos } from './Parts';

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

/** One sentence on the left; on the right, the front of their site filling in as they type it, with room for a photo of them. */
export function Start({ q, done }: { q: URLSearchParams; done: () => void }) {
  const preset = q.get('for') ?? '', look = q.get('style') ?? q.get('look') ?? '', color = q.get('color') ?? '', from = (q.get('say') ?? '').slice(0, 300);
  // Someone who has already said where it is only needs to say who.
  const [text, setText] = useState(from), [placed, setPlaced] = useState(!!from), [hint, setHint] = useState(0), [boxes, setBoxes] = useState(!!q.get('a')), [photos, setPhotos] = useState<string[]>([]), [busy, setBusy] = useState(false), area = useRef<HTMLTextAreaElement>(null);
  const [own, setOwn] = useState<Heard>({ occasion: preset || undefined, a: (q.get('a') ?? '').trim().slice(0, 80) || undefined, b: (q.get('b') ?? '').trim().slice(0, 80) || undefined });
  const heard = useMemo<Heard>(() => ({ ...hear(text), ...Object.fromEntries(Object.entries(own).filter(([, v]) => v)) }), [text, own]), o = occasion(heard.occasion), pair = isPair(o.id), missing = !heard.a || (pair && !heard.b), asking = boxes || placed || (missing && text.length > 24);
  useEffect(() => { const t = setInterval(() => setHint((n) => (n + 1) % SAY.length), 4600); return () => clearInterval(t); }, []);
  const seed = useRef(1 + Math.floor(Math.random() * 9972)), draft = siteFrom(heard, text, look, color, from && text === from ? 0 : seed.current);
  const go = async (e: Event) => { e.preventDefault(); if (!heard.a) { setBoxes(true); requestAnimationFrame(() => document.querySelector<HTMLElement>('.boxes input:not([role])')?.focus()); return; } await begin({ ...draft, cover: photos[0] ?? '', gallery: photos.slice(1) }, heard.total ?? 0, heard.people ?? 0); done(); };
  const facts = [heard.date && fmt(heard.date, { month: 'long', day: 'numeric', year: 'numeric' }), [heard.venue, heard.city].filter(Boolean).join(', ')].filter(Boolean), us = pair || !heard.a ? 'you' : heard.a.split(' ')[0];
  return <div class="start">
    <a class="brand" href="/"><Logo /></a>
    <form onSubmit={go}>
      {placed ? <h1>{pair ? 'Who’s getting together there?' : o.tone === 'gentle' ? 'Who is it for?' : `Whose ${o.noun} is it?`}</h1> : <h1><label for="say">Tell us about it in one sentence</label></h1>}
      {placed ? <p class="told"><span>{text}</span><button type="button" class="linkish" onClick={() => { setPlaced(false); requestAnimationFrame(() => area.current?.focus()); }}>Change it</button></p>
        : <div class="say"><textarea id="say" ref={area} rows={3} maxLength={400} value={text} placeholder={SAY[hint]} onInput={(e) => setText(e.currentTarget.value)} onKeyDown={(e) => { if (e.key === 'Enter' && !e.shiftKey) go(e); }} autofocus /></div>}
      {asking && <div class="boxes">
        <Choose label="What is it?" value={o.id} set={(v) => setOwn({ ...own, occasion: v })} options={GROUPS.flatMap((g) => OCCASIONS.filter((x) => x.group === g && x.id !== 'story').map((x) => ({ value: x.id, label: x.label, group: g })))} />
        <Field label={pair ? 'First name' : 'Name'} value={own.a ?? heard.a ?? ''} set={(a) => setOwn({ ...own, a })} maxLength={80} />
        {pair && <Field label="Second name" value={own.b ?? heard.b ?? ''} set={(b) => setOwn({ ...own, b })} maxLength={80} />}
        <Day label="Date" placeholder="If you know it" value={heard.date ?? ''} set={(date) => setOwn({ ...own, date })} />
      </div>}
      <div class="go"><button class="btn big">Make the site<Icon i="next" /></button>{!asking && <button type="button" class="linkish" onClick={() => setBoxes(true)}>Fill in boxes instead</button>}</div>
    </form>
    <aside class="cover-card dark" data-photo={photos.length || undefined} aria-label="The front of your site">
      {photos[0] && <img src={photos[0]} alt="" />}
      <p class="names" data-blank={!heard.a || undefined} aria-live="polite">{heard.a ? <><span>{heard.a}</span>{heard.b && <><span class="amp">&amp;</span><span>{heard.b}</span></>}</> : <><span>Your</span><span>names</span></>}</p>
      <div><Files class="add" many busy={busy} label="" accept="image/*,.heic,.heif" take={async (f) => { setBusy(true); const got = await readPhotos(f, 24); setBusy(false); if (got.length) setPhotos([...got, ...photos].slice(0, 25)); }}><Icon i="photos" />{busy ? 'One moment' : photos.length ? 'Change the photo' : o.tone === 'gentle' || !pair ? `Add a photo of ${us === 'you' ? 'them' : us}` : 'Add photos of you'}</Files>
        <p class="facts">{facts.length ? facts.map((f) => <span key={f}>{f}</span>) : <><span>The day</span><span>The place</span></>}</p></div>
    </aside>
  </div>;
}
