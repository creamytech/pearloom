/** One kind of event, one question: where is it? The place behind it changes to the answer. */
import { useMemo, useRef, useState } from 'preact/hooks';
import { occasion } from '../../lib/occasions';
import { readPlace } from '../../lib/read-place';
import { sceneOf } from '../../lib/scene-of';
import { eventSite, eventStage } from '../../lib/showcase';
import { Scenery } from '../Scenery';

export default function Ask({ id }: { id: string }) {
  const o = occasion(id), gentle = o.tone === 'gentle', site = useMemo(() => eventSite(id), []), { side: _, ...how } = eventStage(id), example = site.say, [text, setText] = useState(''), [built, setBuilt] = useState(''), box = useRef<HTMLInputElement>(null);
  const { scene, heard } = useMemo(() => (built ? { scene: sceneOf({ ...site, say: built, venue: '', city: '' }), heard: readPlace(built, { occasion: id }).heard } : { scene: sceneOf(site), heard: [] }), [built]);
  const make = `/make?${new URLSearchParams({ for: id, ...(built ? { say: built, style: site.look, color: site.colorway } : {}) })}`;
  return <>
    <Scenery scene={scene} {...how} still={built ? `/scenes/style-${site.look}.webp` : `/scenes/event-${id}.webp`} tall={built ? undefined : `/scenes/event-${id}-tall.webp`} />
    <div class="wrap"><div class="words">
      <p class="kind">{o.label}</p>
      <h1>{o.headline}</h1>
      {gentle && <p class="note">Free, whatever the size. There is nothing to pay at any point.</p>}
      <form class="say glass" onSubmit={(e) => { e.preventDefault(); if (text.trim()) setBuilt(text.trim()); else box.current?.focus(); }}>
        <label class="sr" for="say">{gentle ? 'Where it will be' : 'Where it is, and a little about you'}</label>
        <input id="say" ref={box} value={text} maxLength={300} autocomplete="off" enterkeyhint="go" placeholder={gentle ? `Where will it be? ${example[0].toUpperCase()}${example.slice(1)}` : `Where is it? ${example[0].toUpperCase()}${example.slice(1)}`} onInput={(e) => setText(e.currentTarget.value)} />
        <button class="btn">{gentle ? 'Show it' : 'Build it'}</button>
      </form>
      <p class="heard" role="status">{built && (heard.length ? heard.slice(0, 6).map((h) => <span key={h}>{h}</span>) : 'We couldn’t place that one yet. Try a town, or a kind of place.')}</p>
      <p class="next"><a class="btn line" href={make} data-astro-prefetch="false">{built ? (gentle ? 'Carry on with this' : 'Make this our website') : gentle ? 'Begin without it' : 'Start without it'}</a></p>
    </div></div>
  </>;
}
