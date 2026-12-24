// The place and how it is drawn: the two panels that change what the site looks like.
import { useEffect, useMemo, useState } from 'preact/hooks';
import type { ComponentChildren } from 'preact';
import { FACES, LOOKS, colorway, face as faceOf, look as lookOf, type FaceId } from '../../lib/looks';
import { occasion } from '../../lib/occasions';
import { readPlace } from '../../lib/read-place';
import { sceneOf, saidOf } from '../../lib/scene-of';
import { BUILDINGS, BUILDING_NAME, EXTRAS, EXTRA_NAME, MERRY, SETTINGS, SETTING_NAME, STYLE_NAME, TREES, TREE_NAME, type Building, type Hour, type Scene, type Season, type Setting } from '../../lib/scene';
import { mapped, onPhoto, whereOf, type Opening, type Site } from '../../lib/site';
import { able } from '../../scene/able';
import { find, findable } from '../map';
import { S, site as put, tell, useStore } from '../store';
import { arrows } from '../../lib/keys';
import { Choose, Field, Icon, Pick } from '../ui';

const gentle = (s: Site) => occasion(s.occasion).tone === 'gentle';
const Chips = <T extends string>({ label, all, on, name, max, set, note }: { label: string; all: readonly T[]; on: T[]; name: Record<T, string>; max: number; set: (v: T[]) => void; note?: string }) => <div class="f"><span class="l">{label}</span>{note && <small>{note}</small>}
  <div class="chips" role="group" aria-label={label}>{all.map((x) => <button type="button" key={x} aria-pressed={on.includes(x)} onClick={() => set(on.includes(x) ? on.filter((y) => y !== x) : [...on, x].slice(-max))}>{name[x]}</button>)}</div></div>;

export function Place() {
  const { book: { site: s } } = useStore(), [draws] = useState(able), scene = sceneOf(s), said = saidOf(s), quiet = gentle(s), [text, setText] = useState(said), heard = useMemo(() => readPlace(said, { occasion: s.occasion }).heard, [said, s.occasion]);
  useEffect(() => setText(saidOf(S.book.site)), [s.say, s.venue, s.city]);
  const change = (p: Partial<Scene>) => put({ place: { ...S.book.site.place, ...p } });
  const build = (e: Event) => { e.preventDefault(); const say = text.trim(); if (say === said) return; const was = { say: s.say, place: s.place }; put({ say, place: {} }); if (Object.keys(was.place).some((k) => k !== 'seed')) tell('Built again from what you said.', { act: ['Undo', () => put(was)] }); };
  // A drawing keeps one light; for the rest the day moves on its own, and this is where it starts.
  const lit = !['ink', 'watercolor', 'candlelit'].includes(s.look), hand = Object.keys(s.place).filter((k) => k !== 'seed').length > 0;
  const [looking, setLooking] = useState(false), look = async (nth = 0) => { setLooking(true); await find(nth, true); setLooking(false); }, real = !!mapped(s), known = s.map.at === whereOf(s) && !!s.map.data, near = [s.venue, s.city || s.address].filter(Boolean).join(', ');
  if (s.draw === 'none') return <div class="stack"><p class="lead">This page has no drawing on it.</p><button type="button" class="btn" onClick={() => put({ draw: '' })}>Draw the place</button></div>;
  return <div class="stack place-panel">
    <section class="found" data-on={real || undefined} aria-busy={looking}>
      {real ? <><h4>{(/^\d/.test(s.map.name) && s.venue) || s.map.name || s.venue}</h4><p>Drawn from the map: the building, the paths, the water and the hills around it.</p>
        <div class="row"><button type="button" class="btn line small" disabled={looking} onClick={() => look(s.map.nth + 1)}>{looking ? 'Looking…' : 'It’s another building'}</button><button type="button" class="linkish" onClick={() => put({ map: { ...s.map, off: true } })}>Draw it from my words instead</button></div></>
      : <><h4>Draw the real place</h4><p>{known ? `We found ${s.map.name || near} on the map.` : !findable(s) ? 'Add the address and we’ll draw the building that’s there, with everything around it.' : s.map.at === whereOf(s) ? `We couldn’t find ${near} on the map. A street address helps.` : `We’ll look for ${near}.`}</p>
        {(known || findable(s)) && <div class="row"><button type="button" class="btn small" disabled={looking} onClick={() => (known ? put({ map: { ...s.map, off: false } }) : look())}>{looking ? 'Looking…' : known ? 'Use the real one' : 'Find it on the map'}</button></div>}
        {!s.address && !known && <Field label="Address" value={s.address} set={(address) => put({ address })} autocomplete="off" />}</>}
    </section>
    <form onSubmit={build}><label for="where">{real ? 'What’s it like?' : 'Where is it, and what’s it like?'}</label>
      <div class="input tell"><textarea id="where" rows={2} maxLength={300} value={text} placeholder="A villa in Tuscany, in June, with our dog" onInput={(e) => setText(e.currentTarget.value)} onKeyDown={(e) => { if (e.key === 'Enter' && !e.shiftKey) build(e); }} /><button class="btn small" disabled={text.trim() === said}>Build it</button></div>
      {said && <p class="got">{heard.length ? heard.slice(0, 8).map((h) => <span key={h}>{h}</span>) : 'We don’t know that place yet, so pick what’s closest below.'}</p>}
    </form>
    {!draws && <p class="fine">This device can’t draw the place as you go. Guests on most phones and computers will see it.</p>}
    <button type="button" class="helper" onClick={() => change({ seed: 1 + Math.floor(Math.random() * 9972) })}><Icon i="again" size={18} />{real ? 'See it from another side' : 'Arrange it differently'}</button>
    <div class="two"><Choose label={real ? 'The kind of building' : 'Building'} value={scene.building} set={(building: Building) => change(scene.setting === 'room' && building !== 'none' ? { building, setting: 'garden' } : { building })} options={BUILDINGS.map((v) => ({ value: v, label: BUILDING_NAME[v] }))} />
      {!real && <Choose label="Around it" value={scene.setting} set={(setting: Setting) => change(setting === 'room' ? { setting, building: 'none' } : { setting })} options={SETTINGS.map((v) => ({ value: v, label: SETTING_NAME[v] }))} />}</div>
    {scene.setting !== 'room' && <><div class="f"><span class="l">Season</span><Pick label="Season" value={scene.season} set={(season: Season) => change({ season })} options={[['spring', 'Spring'], ['summer', 'Summer'], ['autumn', 'Fall'], ['winter', 'Winter']]} /></div>
      {lit && <div class="f"><span class="l">Light when it opens</span><Pick label="Light when it opens" value={scene.hour} set={(hour: Hour) => change({ hour })} options={[['day', 'Noon'], ['golden', 'Late sun'], ['dusk', 'Dusk'], ['night', 'Night']]} /></div>}
      <Chips label="Trees" note="Up to two kinds." all={TREES} on={scene.trees} name={TREE_NAME} max={2} set={(trees) => change({ trees })} /></>}
    {!real && <Chips label="Things of yours" note="Up to six." all={EXTRAS.filter((x) => !(quiet && MERRY.includes(x)))} on={scene.extras} name={EXTRA_NAME} max={6} set={(extras) => change({ extras })} />}
    {hand && <button type="button" class="linkish" onClick={() => { const was = s.place; put({ place: {} }); tell('Back to what you said.', { act: ['Undo', () => put({ place: was })] }); }}>Go back to what I said</button>}
  </div>;
}

// ── Design ────────────────────────────────────────────────────────────
const type = Object.values(import.meta.glob('../../looks/type/*.css', { query: '?url', import: 'default', eager: true })) as string[];
const HILL = 'M2 34c8-7 15-9 22-8s13-4 20-3 9 4 14 5v6H2Z';
/** Small pictures of each way to open: photo ones first, because most people have one. */
const OPENS: [Opening, string, ComponentChildren][] = [
  ['full', 'Photo, edge to edge', <><path class="p" d="M0 0h60v38H0Z" /><path class="t w" d="M6 27h26M6 32h16" /></>], ['photo', 'Photo, fading out', <><path class="p" d="M0 0h60v20c-10 5-16 1-26 3S12 21 0 24Z" /><path class="t" d="M17 28h26M22 33h16" /></>],
  ['split', 'Names across the edge', <><path class="p" d="M31 0h29v38H31Z" /><path class="t" d="M6 17h25M6 23h25" /><path class="t w" d="M31 17h12M31 23h7" /></>], ['masthead', 'Names on top', <><path class="p" d="M8 14h44v24H8Z" /><path class="t" d="M12 11h36" /></>],
  ['trio', 'Three photos', <><path class="p" d="M3 9h16v24H3ZM22 4h16v24H22ZM41 12h16v24H41Z" /><path class="t w" d="M8 20h44" /></>],
  ['sky', 'Names over the place', <><path class="t" d="M17 11h26M22 16h16" /><path class="h" d={HILL} /></>], ['low', 'Names under the place', <><path class="h" d="M2 24c8-7 15-9 22-8s13-4 20-3 9 4 14 5v3c-20 2-38 2-56 3Z" /><path class="t" d="M17 29h26M22 34h16" /></>],
  ['side', 'Names beside the place', <><path class="t" d="M7 17h17M7 22h12" /><path class="h" d="M26 34c4-10 10-16 16-15s10 2 16 5v10Z" /></>], ['wide', 'The place, far off', <><path class="t" d="M22 14h16" /><path class="h" d="M2 34c10-5 20-3 30-5s18-3 26-1v6Z" /></>],
];
const canOpen = (s: Site) => OPENS.filter(([o]) => (onPhoto(o) ? !!s.cover && (o !== 'trio' || s.gallery.length > 1) : s.draw !== 'none'));
export function Design() {
  const { book: { site: s } } = useStore(), name = s.b ? `${s.a} & ${s.b}` : s.a, l = lookOf(s.look), quiet = gentle(s), f = faceOf(s.face, l), styles = LOOKS.filter((x) => !(quiet && MERRY.includes(x.id)));
  const wear = (id: string, color: string) => put({ look: id, colorway: color }), any = <T,>(xs: readonly T[]) => xs[Math.floor(Math.random() * xs.length)];
  useEffect(() => { for (const href of type) if (!document.querySelector(`link[href="${href}"]`)) { const k = document.createElement('link'); k.rel = 'stylesheet'; k.href = href; document.head.append(k); } }, []);
  const surprise = () => { const was = { look: s.look, colorway: s.colorway, face: s.face, open: s.open }, x = any(styles.filter((k) => k.id !== l.id)); put({ look: x.id, colorway: any(x.colorways).id, face: '', open: any(canOpen(s).filter(([o]) => !s.cover || onPhoto(o)))?.[0] ?? '' }); tell(`How about ${STYLE_NAME[x.id][0].toLowerCase()}?`, { act: ['Go back', () => put(was)] }); };
  return <div class="stack design-panel">
    <div class="f"><div class="row between"><span class="l">Design</span><button type="button" class="linkish" onClick={surprise}>Surprise me</button></div>
      <div class="styles" role="radiogroup" aria-label="Design" onKeyDown={arrows}>{styles.map((x) => <button type="button" role="radio" key={x.id} aria-checked={x.id === l.id} tabIndex={x.id === l.id ? 0 : -1} onClick={() => wear(x.id, x.id === l.id ? s.colorway : x.colorways[0].id)}><img src={`/covers/${x.id}-${x.id === l.id ? colorway(l, s.colorway).id : x.colorways[0].id}-tall.webp`} alt="" width="585" height="1040" loading="lazy" />{x.name}</button>)}</div><small>{l.line}</small></div>
    <div class="f"><span class="l">Colors</span><div class="colors" role="radiogroup" aria-label="Colors" onKeyDown={arrows}>{l.colorways.map((c) => { const on = c.id === colorway(l, s.colorway).id; return <button type="button" role="radio" key={c.id} aria-checked={on} tabIndex={on ? 0 : -1} onClick={() => wear(l.id, c.id)}><span style={`--p:${c.a};--q:${c.b};--r:${c.bg}`} />{c.name}</button>; })}</div></div>
    <div class="f"><span class="l">Lettering</span><div class="faces" role="radiogroup" aria-label="Lettering" onKeyDown={arrows}>{(Object.keys(FACES) as FaceId[]).map((id) => { const x = FACES[id]; return <button type="button" role="radio" key={id} aria-checked={id === f} tabIndex={id === f ? 0 : -1} onClick={() => put({ face: id === l.face ? '' : id })}><b style={{ fontFamily: `"${x.heading}","${x.heading} Variable",serif`, fontSize: `${Math.max(.95, Math.min(1.7, 8.7 / (name.length * x.room))).toFixed(2)}rem` }}>{name}</b><small>{x.about}</small></button>; })}</div></div>
    <div class="f"><span class="l">How it opens</span><div class="opens" role="radiogroup" aria-label="How it opens" onKeyDown={arrows}>{([['', 'Whatever suits it', <path class="t" d="M30 11v14M23 18h14M25 13l10 10M35 13 25 23" />], ...canOpen(s)] as ['' | Opening, string, ComponentChildren][]).map(([o, name, art]) => <button type="button" role="radio" key={o} aria-checked={o === s.open} tabIndex={o === s.open ? 0 : -1} onClick={() => put({ open: o })}><svg viewBox="0 0 60 38" aria-hidden="true">{art}</svg>{name}</button>)}</div></div>
    <div class="f"><span class="l">The drawing of the place</span><Pick label="The drawing of the place" value={s.draw || 'once'} set={(v: 'once' | 'all' | 'none') => put({ draw: v === 'once' ? '' : v })} options={[['once', 'Once'], ['all', 'All the way'], ['none', 'None']]} />
      <small>{s.draw === 'all' ? 'The whole page stands in it, and guests walk through the day as they scroll.' : s.draw === 'none' ? 'Just type, color and your photos.' : s.cover ? 'Your photos lead. The place is drawn where the page says where it is.' : 'It opens and closes the page until you add a photo.'}</small></div>
  </div>;
}
