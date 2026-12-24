import { useEffect, useRef, useState } from 'preact/hooks';
import { hear, type Heard } from '../../lib/sentence';
import { fmt } from '../../lib/dates';
import { GROUPS, OCCASIONS, isPair, occasion } from '../../lib/occasions';
import { LOOKS } from '../../lib/looks';
import { blankSite, type Site } from '../../lib/site';
import { begin } from '../store';
import { Field, Icon, Pear, usd } from '../ui';

const SAY = [
  'Noor and Teddy are getting married on June 12 at the Glasshouse in Hudson, New York. About 120 people, $30k.',
  'Grandma Rose’s 80th birthday, March 20 at 6 PM, at the Rialto Room in Chicago.',
  'Baby shower for Maya Chen on February 14, 40 guests.',
  'Our 25th anniversary. Ingrid and Matthias, May 8, Portland, Maine.',
];
export const siteFrom = (h: Heard, look = '', color = ''): Site => {
  const s = blankSite(h.occasion ?? 'wedding', h.a ?? '', h.b ?? ''), l = LOOKS.find((x) => x.id === look);
  return { ...s, date: h.date ?? '', time: h.time ?? '', venue: h.venue ?? '', city: h.city ?? '', address: '', ...(l ? { look: l.id, colorway: (l.colorways.find((c) => c.id === color) ?? l.colorways[0]).id } : {}) };
};

export function Start({ preset, look, color, done }: { preset: string; look: string; color: string; done: () => void }) {
  const [text, setText] = useState(''), [hint, setHint] = useState(0), [boxes, setBoxes] = useState(false), [own, setOwn] = useState<Heard>({ occasion: preset || undefined }), area = useRef<HTMLTextAreaElement>(null);
  const heard: Heard = { ...(preset ? { occasion: preset } : {}), ...hear(text), ...Object.fromEntries(Object.entries(own).filter(([, v]) => v)) };
  const o = occasion(heard.occasion), pair = isPair(o.id), missing = !heard.a || (pair && !heard.b);
  useEffect(() => { const t = setInterval(() => setHint((n) => (n + 1) % SAY.length), 4600); return () => clearInterval(t); }, []);
  const go = async (e: Event) => { e.preventDefault(); if (!heard.a) { setBoxes(true); return; } await begin(siteFrom(heard, look, color), heard.total ?? 0, heard.people ?? 0); done(); };
  const chips: [string, string | undefined][] = [
    ['For', heard.occasion ? o.label : undefined], ['Who', [heard.a, heard.b].filter(Boolean).join(' and ') || undefined], ['When', [heard.date && fmt(heard.date, { month: 'long', day: 'numeric', year: 'numeric' }), heard.time].filter(Boolean).join(', ') || undefined],
    ['Where', [heard.venue, heard.city].filter(Boolean).join(', ') || undefined], ['How many', heard.people ? `${heard.people} people` : undefined], ['Budget', heard.total ? usd(heard.total) : undefined],
  ];
  return <div class="start">
    <div class="bg" aria-hidden="true"><i /><i /><i /></div>
    <a class="brand" href="/"><Pear />Pearloom</a>
    <form onSubmit={go}>
      <h1><label for="say">Tell us about it in one sentence</label></h1>
      <div class="say">
        <textarea id="say" ref={area} rows={3} maxLength={400} value={text} placeholder={SAY[hint]} onInput={(e) => setText(e.currentTarget.value)} onKeyDown={(e) => { if (e.key === 'Enter' && !e.shiftKey) go(e); }} autofocus />
      </div>
      <ul class="heard" aria-live="polite" aria-label="What we understood">{chips.filter(([, v]) => v).map(([k, v]) => <li key={k}><small>{k}</small>{v}</li>)}</ul>
      {(boxes || (missing && text.length > 24)) && <div class="boxes">
        <div class="f"><label for="kind">What is it?</label><select id="kind" class="input" value={o.id} onChange={(e) => setOwn({ ...own, occasion: e.currentTarget.value })}>{GROUPS.map((g) => <optgroup label={g}>{OCCASIONS.filter((x) => x.group === g && x.id !== 'story').map((x) => <option value={x.id}>{x.label}</option>)}</optgroup>)}</select></div>
        <Field label={pair ? 'First name' : 'Who is it for?'} value={own.a ?? heard.a ?? ''} set={(a) => setOwn({ ...own, a })} maxLength={80} />
        {pair && <Field label="Second name" value={own.b ?? heard.b ?? ''} set={(b) => setOwn({ ...own, b })} maxLength={80} />}
      </div>}
      <div class="row go"><button class="btn big" disabled={!heard.a && boxes}>Make the site<Icon i="next" /></button>{!boxes && <button type="button" class="linkish" onClick={() => setBoxes(true)}>Fill in boxes instead</button>}</div>
      <p class="fine">Read on this device as you type. Leave out anything you don’t know yet.</p>
    </form>
  </div>;
}
