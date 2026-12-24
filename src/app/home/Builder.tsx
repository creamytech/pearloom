/** The first thing anyone does: say where it is, and watch it appear. */
import { useEffect, useMemo, useRef, useState } from 'preact/hooks';
import { OCCASIONS, occasion } from '../../lib/occasions';
import { hear } from '../../lib/sentence';
import { readPlace } from '../../lib/read-place';
import { STYLES, STYLE_NAME, type Style } from '../../lib/scene';
import { HOME_SAYS } from '../../lib/showcase';
import { Choose } from '../controls';

const TRY: [string, string, string][] = [
  ['Vermont, snowed in', 'wedding', 'A cabin in Vermont in the snow, by candlelight'], ['Santorini', 'wedding', 'A chapel in Santorini in September, blue and white'], ['The backyard', 'birthday', 'Mom’s 60th in our backyard in May, cherry blossoms and a piano'],
  ['Udaipur', 'wedding', 'A palace in Udaipur, marigolds, a mandap and dancing'], ['Brooklyn', 'wedding', 'A rooftop in Brooklyn in October, burgundy, two cats'], ['The lake house', 'reunion', 'The family reunion at the lake, campfire, canoe and the dog'],
];
const kinds = OCCASIONS.filter((o) => o.id !== 'story').map((o) => ({ value: o.id, label: o.label, group: o.group, note: undefined }));

export default function Builder() {
  const [kind, setKind] = useState('wedding'), [text, setText] = useState(''), [style, setStyle] = useState<Style | ''>(''), [built, setBuilt] = useState(''), [busy, setBusy] = useState(false), box = useRef<HTMLInputElement>(null);
  const say = built || HOME_SAYS, o = occasion(kind), { scene, heard } = useMemo(() => readPlace(say, { ...hear(say), occasion: kind, look: style || undefined }), [say, kind, style]);
  useEffect(() => { const done = () => setBusy(false); addEventListener('placed', done); return () => removeEventListener('placed', done); }, []);
  const put = (s: string, k: string, st: Style | '', grow: boolean) => { const next = readPlace(s || HOME_SAYS, { ...hear(s), occasion: k, look: st || undefined }).scene; setBusy(true); (window as { wanted?: unknown }).wanted = { scene: next, grow, say: s, kind: k }; dispatchEvent(new CustomEvent('place')); };
  const build = (s: string, k = kind) => { const heardKind = hear(s).occasion ?? k; setKind(heardKind); setText(s); setBuilt(s); setStyle(''); put(s, heardKind, '', true); };
  const make = `/make?${new URLSearchParams({ for: kind, ...(built ? { say: built } : {}), ...(style ? { style } : {}) })}`;
  return <>
    <h1>Where’s the <span class="noun"><Choose label="What are you planning?" value={kind} set={(k) => { setKind(k); if (built || k !== 'wedding') put(built, k, style, true); }} options={kinds} wide={300} face={<>{o.noun}<span class="q">?</span></>} /></span></h1>
    <p class="lead">Say where it is and a little about you. We build the place, then a website and a plan to go with it.</p>
    <form class="say glass lens" onSubmit={(e) => { e.preventDefault(); if (text.trim()) build(text.trim()); else box.current?.focus(); }}>
      <label class="sr" for="say">Where it is, and a little about you</label>
      <input id="say" ref={box} value={text} maxLength={300} autocomplete="off" enterkeyhint="go" placeholder={HOME_SAYS} onInput={(e) => setText(e.currentTarget.value)} />
      <button class="btn" aria-busy={busy}>{busy ? 'Building' : 'Build it'}</button>
    </form>
    <p class="heard" role="status">{built ? <>{heard.length > 0 ? <><span class="sr">We read: </span>{heard.slice(0, 6).map((h) => <span key={h}>{h}</span>)}</> : 'We couldn’t place that one yet. Try a town, or a kind of place.'}</> : <>{TRY.map(([name, k, s]) => <button type="button" key={name} onClick={() => build(s, k)}>{name}</button>)}</>}</p>
    {built && <p class="next"><a class="btn line" href={make} data-astro-prefetch="false">Make this our website</a><button type="button" class="linkish" onClick={() => { setText(''); setBuilt(''); setStyle(''); setKind('wedding'); put('', 'wedding', '', false); box.current?.focus(); }}>Start over</button></p>}
    <div class="dock glass lens" role="radiogroup" aria-label="How it’s drawn">{STYLES.filter((s) => !(o.tone === 'gentle' && (s === 'clay' || s === 'gilded'))).map((s) => <button type="button" role="radio" aria-checked={s === scene.style} onClick={() => { setStyle(s); put(built, kind, s, false); }}><img src={`/scenes/style-${s}-s.webp`} alt="" width="56" height="56" loading="lazy" /><span>{STYLE_NAME[s][0]}</span></button>)}</div>
  </>;
}
