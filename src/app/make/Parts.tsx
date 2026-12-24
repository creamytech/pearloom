// Every part of a site, and the form that fills it.
import { useRef, useState } from 'preact/hooks';
import type { ComponentChildren } from 'preact';
import { GROUPS, OCCASIONS, isPair, occasion } from '../../lib/occasions';
import { shiftDays, clock } from '../../lib/dates';
import { SECTION_LABEL, newId, safeUrl, type SectionId, type Site } from '../../lib/site';
import { shrink } from '../../lib/photo';
import { S, site as put, tell, useStore } from '../store';
import { Clock, Field, Icon, Toggle, Words, Writer, dayWords } from '../ui';

const toData = (b: Blob) => new Promise<string>((ok, no) => { const r = new FileReader(); r.onload = () => ok(String(r.result)); r.onerror = () => no(r.error); r.readAsDataURL(b); });
export async function readPhotos(files: Iterable<File>, room = 60) {
  const out: string[] = [];
  for (const f of [...files].slice(0, room)) try { out.push(await toData(await shrink(f, S.book.id ? 2200 : 1600))); } catch (err) { tell((err as Error).message, { bad: true }); }
  return out;
}
export function PhotoDrop({ label, many, take, small }: { label: string; many?: boolean; take: (urls: string[]) => void; small?: boolean }) {
  const [over, setOver] = useState(false), [busy, setBusy] = useState(false);
  const go = async (files: FileList | null | undefined) => { if (!files?.length) return; setBusy(true); const urls = await readPhotos([...files].filter((f) => f.type.startsWith('image/') || /\.hei[cf]$/i.test(f.name)), many ? 60 : 1); setBusy(false); if (urls.length) take(urls); };
  return <label class={`photo-drop${small ? ' small' : ''}`} data-over={over || undefined} onDragOver={(e) => { e.preventDefault(); setOver(true); }} onDragLeave={() => setOver(false)} onDrop={(e) => { e.preventDefault(); setOver(false); go(e.dataTransfer?.files); }}>
    <input type="file" accept="image/*" multiple={many} onChange={(e) => { const t = e.currentTarget; go(t.files).then(() => { t.value = ''; }); }} /><Icon i="photos" size={small ? 20 : 28} /><span>{busy ? 'Getting them ready' : label}</span></label>;
}
type Row = { id: string };
/** An ordered list anyone can add to, reorder and trim. */
function Rows<T extends Row>({ rows, save, make, add, name, children }: { rows: T[]; save: (r: T[]) => void; make: () => T; add: string; name: (r: T, i: number) => string; children: (r: T, set: (p: Partial<T>) => void, i: number) => ComponentChildren }) {
  const [open, setOpen] = useState<string>(rows.length === 1 ? rows[0].id : '');
  const move = (i: number, by: number) => { const r = [...rows], [x] = r.splice(i, 1); r.splice(i + by, 0, x); save(r); };
  return <div class="rows">
    <ul>{rows.map((r, i) => <li key={r.id} data-open={open === r.id || undefined}>
      <button type="button" class="head" aria-expanded={open === r.id} onClick={() => setOpen(open === r.id ? '' : r.id)}>{name(r, i)}</button>
      {open === r.id && <div class="body stack">{children(r, (p) => save(rows.map((x) => (x.id === r.id ? { ...x, ...p } : x))), i)}
        <div class="row tools"><button type="button" class="round" aria-label="Move up" disabled={!i} onClick={() => move(i, -1)}><Icon i="up" size={18} /></button><button type="button" class="round" aria-label="Move down" disabled={i === rows.length - 1} onClick={() => move(i, 1)}><Icon i="down" size={18} /></button><button type="button" class="linkish" onClick={() => { const was = rows; save(rows.filter((x) => x.id !== r.id)); tell('Removed.', { act: ['Undo', () => save(was)] }); }}>Remove</button></div></div>}
    </li>)}</ul>
    <button type="button" class="helper" onClick={() => { const r = make(); save([...rows, r]); setOpen(r.id); }}><Icon i="plus" size={18} />{add}</button>
  </div>;
}
export type PartId = 'names' | 'when' | 'details' | 'photos' | 'story' | 'schedule' | 'travel' | 'registry' | 'faq' | 'rsvp';
export const PARTS: { id: PartId; label: string; section?: SectionId; say: (s: Site) => string }[] = [
  { id: 'names', label: 'Names', say: (s) => [s.a, s.b].filter(Boolean).join(' and ') },
  { id: 'when', label: 'Date', say: (s) => dayWords(s.date) },
  { id: 'details', label: 'Place and dress', section: 'details', say: (s) => [s.venue, s.city].filter(Boolean).join(', ') || s.dress },
  { id: 'photos', label: 'Photos', section: 'gallery', say: (s) => { const n = s.gallery.length + (s.cover ? 1 : 0); return n ? `${n} added` : ''; } },
  { id: 'story', label: 'Story', section: 'story', say: (s) => (s.story.length ? `${s.story.length} ${s.story.length === 1 ? 'moment' : 'moments'}` : '') },
  { id: 'schedule', label: 'Schedule', section: 'schedule', say: (s) => s.events.map((e) => e.name).filter(Boolean).slice(0, 3).join(', ') },
  { id: 'travel', label: 'Places to stay', section: 'travel', say: (s) => s.hotels.map((h) => h.name).filter(Boolean).join(', ') || s.travelNote },
  { id: 'registry', label: 'Gifts', section: 'registry', say: (s) => s.gifts.map((h) => h.name).filter(Boolean).join(', ') || s.registryNote },
  { id: 'faq', label: 'Questions', section: 'faq', say: (s) => (s.faqs.length ? `${s.faqs.length} answered` : '') },
  { id: 'rsvp', label: 'Replies', section: 'rsvp', say: (s) => (s.rsvpBy ? `By ${dayWords(s.rsvpBy)}` : '') },
];
/** Clicking a section in the page opens the part it belongs to. */
export const partOf = (section: string): PartId | '' => ({ gallery: 'photos', hero: 'names', snaps: 'photos' } as Record<string, PartId>)[section] ?? (PARTS.some((p) => p.id === section) ? (section as PartId) : '');

const LinkField = ({ label, value, set }: { label: string; value: string; set: (v: string) => void }) => <Field label={label} type="url" inputMode="url" placeholder="https://" value={value} set={set} onBlur={(e) => { const v = e.currentTarget.value.trim(); if (!v) return; const u = safeUrl(v); if (!u) tell('That doesn’t look like a web address.', { bad: true }); else set(u); }} />;
const ASKED = ['Can I bring the kids?', 'Where do I park?', 'Can I bring someone?', 'What should I wear?', 'Is it indoors or outdoors?', 'Is it wheelchair friendly?', 'What time will it finish?', 'Can I take photos?'];
const ASKED_GENTLE = ['Are children welcome?', 'Where do I park?', 'Should I send flowers?', 'Can I watch from far away?', 'Is it wheelchair friendly?'];

export function Part({ id }: { id: PartId }) {
  const { book: { site: s } } = useStore(), o = occasion(s.occasion), gentle = o.tone === 'gentle', pair = isPair(o.id), drag = useRef(-1);
  const section = PARTS.find((p) => p.id === id)!.section, shown = section && !s.hidden.includes(section);
  const body = {
    names: () => <><div class="f"><label for="p-kind">What is it?</label><select id="p-kind" class="input" value={s.occasion} onChange={(e) => { const n = occasion(e.currentTarget.value); put({ occasion: n.id, ...(isPair(n.id) ? {} : { b: '' }), ...(JSON.stringify(s.events.map((x) => x.name)) === JSON.stringify(o.schedule.map((x) => x[1])) ? { events: n.schedule.map(([t, name], i) => ({ id: `e${i + 1}`, time: clock(t), name, note: '', place: '' })) } : {}) }); }}>{GROUPS.map((g) => <optgroup label={g}>{OCCASIONS.filter((x) => x.group === g).map((x) => <option value={x.id}>{x.label}</option>)}</optgroup>)}</select></div>
      <div class={pair ? 'two' : ''}><Field label={pair ? 'First name' : 'Name'} value={s.a} set={(a) => put({ a })} maxLength={80} />{pair && <Field label="Second name" value={s.b} set={(b) => put({ b })} maxLength={80} />}</div>
      <Field label="Above the names" value={s.kicker} set={(kicker) => put({ kicker })} placeholder={o.kicker} maxLength={120} />
      <Words label="Your own line" value={s.tagline} set={(tagline) => put({ tagline })} rows={2} max={280} placeholder={gentle ? 'She always had the kettle on.' : 'Come hungry, wear good shoes.'} />
      <Writer job="tagline" ask="Anything it should mention?" take={(tagline) => put({ tagline })} /></>,
    when: () => <><div class="two"><Field label="Date" type="date" value={s.date} set={(date) => put({ date })} /><Clock label="Starts" value={s.time} set={(time) => put({ time })} /></div>
      <p class="fine">The page counts down, changes on the day, and becomes a place for photos after it.</p></>,
    details: () => <><Field label="Name of the place" value={s.venue} set={(venue) => put({ venue })} placeholder="The Glasshouse" /><Field label="Address" value={s.address} set={(address) => put({ address })} autocomplete="off" hint="Guests get a map button." /><Field label="Town" value={s.city} set={(city) => put({ city })} placeholder="Hudson, New York" /><Field label="What to wear" value={s.dress} set={(dress) => put({ dress })} placeholder={gentle ? 'Her favorite color was yellow' : 'Summer formal. Color is welcome.'} /></>,
    photos: () => <><h4>The big one</h4>{s.cover ? <figure class="thumb wide"><img src={s.cover} alt="" /><button type="button" class="round" aria-label="Remove the big photo" onClick={() => { const was = s.cover; put({ cover: '' }); tell('Removed.', { act: ['Undo', () => put({ cover: was })] }); }}><Icon i="x" size={18} /></button></figure> : <PhotoDrop label="Choose a photo, or drop one here" take={([cover]) => put({ cover })} />}
      <h4>The rest</h4><ul class="thumbs">{s.gallery.map((u, i) => <li key={u.slice(-60)} draggable onDragStart={() => { drag.current = i; }} onDragOver={(e) => e.preventDefault()} onDrop={(e) => { if (e.dataTransfer?.files.length) return; e.preventDefault(); const g = [...s.gallery], [x] = g.splice(drag.current, 1); g.splice(i, 0, x); put({ gallery: g }); }}><img src={u} alt={`Photo ${i + 1}`} /><button type="button" class="round" aria-label={`Remove photo ${i + 1}`} onClick={() => { const was = s.gallery; put({ gallery: was.filter((_, n) => n !== i) }); tell('Removed.', { act: ['Undo', () => put({ gallery: was })] }); }}><Icon i="x" size={16} /></button></li>)}</ul>
      <PhotoDrop many label="Add photos" take={(u) => put({ gallery: [...S.book.site.gallery, ...u] })} /></>,
    story: () => <Rows rows={s.story} save={(story) => put({ story })} add={s.story.length ? 'Add another moment' : 'Add a moment'} make={() => ({ id: newId(), title: '', when: '', body: '', photo: '' })} name={(r, i) => r.title || `Moment ${i + 1}`}>{(r, set) => <>
      <div class="two uneven"><Field label="Title" value={r.title} set={(title) => set({ title })} placeholder={gentle ? 'The bakery years' : 'The wrong table'} /><Field label="When" value={r.when} set={(when) => set({ when })} placeholder="2019" /></div><Words label="What happened" value={r.body} set={(b) => set({ body: b })} rows={4} max={4000} />
      <Writer job="story" ask="Tell it in a few words: who, where, what went wrong." take={(b) => set({ body: b })} />
      {r.photo ? <figure class="thumb"><img src={r.photo} alt="" /><button type="button" class="round" aria-label="Remove this photo" onClick={() => set({ photo: '' })}><Icon i="x" size={16} /></button></figure> : <PhotoDrop small label="Add a photo" take={([photo]) => set({ photo })} />}</>}</Rows>,
    schedule: () => <Rows rows={s.events} save={(events) => put({ events })} add="Add to the day" make={() => ({ id: newId(), time: '', name: '', note: '', place: '' })} name={(r) => [r.time && clock(r.time), r.name].filter(Boolean).join('  ') || 'Something new'}>{(r, set) => <><div class="two uneven rev"><Clock label="Time" value={r.time} set={(time) => set({ time })} /><Field label="What" value={r.name} set={(name) => set({ name })} /></div><Words label="A note" value={r.note} set={(note) => set({ note })} rows={2} max={1000} /><Field label="Somewhere else?" value={r.place} set={(place) => set({ place })} placeholder="Leave empty if it’s the same place" /></>}</Rows>,
    travel: () => <><Words label="Getting there" value={s.travelNote} set={(travelNote) => put({ travelNote })} placeholder="A bus leaves the station at 3:00 PM." /><Writer job="travel" ask="Trains, parking, buses: what do people need to know?" take={(travelNote) => put({ travelNote })} />
      <h4>Where to sleep</h4><Rows rows={s.hotels} save={(hotels) => put({ hotels })} add="Add a place" make={() => ({ id: newId(), name: '', note: '', url: '' })} name={(r) => r.name || 'A place to stay'}>{(r, set) => <><Field label="Name" value={r.name} set={(name) => set({ name })} /><Field label="Good to know" value={r.note} set={(note) => set({ note })} placeholder="Ten minutes on foot" /><LinkField label="Link" value={r.url} set={(url) => set({ url })} /></>}</Rows></>,
    registry: () => <><Words label="A note about gifts" value={s.registryNote} set={(registryNote) => put({ registryNote })} placeholder={gentle ? 'In place of flowers, please give to the library.' : 'You coming is plenty.'} /><Writer job="gifts" ask="What would you like people to know?" take={(registryNote) => put({ registryNote })} />
      <h4>Links</h4><Rows rows={s.gifts} save={(gifts) => put({ gifts })} add="Add a link" make={() => ({ id: newId(), name: '', url: '' })} name={(r) => r.name || 'A link'}>{(r, set) => <><Field label="What to call it" value={r.name} set={(name) => set({ name })} placeholder="Our kitchen list" /><LinkField label="Link" value={r.url} set={(url) => set({ url })} /></>}</Rows><p class="fine">Guests go straight there. Pearloom never touches the money.</p></>,
    faq: () => { const left = (gentle ? ASKED_GENTLE : ASKED).filter((q) => !s.faqs.some((f) => f.q === q)).slice(0, 4); return <><Rows rows={s.faqs} save={(faqs) => put({ faqs })} add="Add a question" make={() => ({ id: newId(), q: '', a: '' })} name={(r) => r.q || 'A question'}>{(r, set) => <><Field label="Question" value={r.q} set={(q) => set({ q })} /><Words label="Answer" value={r.a} set={(a) => set({ a })} max={3000} /><Writer job="answer" ask={`What’s the answer, roughly?`} take={(a) => set({ a })} /></>}</Rows>{left.length > 0 && <><h4>People often ask</h4><div class="chips">{left.map((q) => <button type="button" onClick={() => put({ faqs: [...s.faqs, { id: newId(), q, a: '' }] })}>{q}</button>)}</div></>}</>; },
    rsvp: () => <><Field label="Reply by" type="date" value={s.rsvpBy} set={(rsvpBy) => put({ rsvpBy })} />{s.date && !s.rsvpBy && <button type="button" class="helper" onClick={() => put({ rsvpBy: shiftDays(s.date, -35) })}>Five weeks before: {dayWords(shiftDays(s.date, -35))}</button>}
      <Toggle label="Guests can bring someone" on={s.plusOnes} set={(plusOnes) => put({ plusOnes })} hint="You can also allow it guest by guest." /><Toggle label="Ask for a song" on={s.songs} set={(songs) => put({ songs })} />
      <Words label="What’s on the menu?" value={s.meals.join('\n')} set={(v) => put({ meals: v.split('\n').map((x) => x.trimStart()).filter((x, i, a) => x || i === a.length - 1).slice(0, 20) })} placeholder={'One choice per line\nLeave empty not to ask'} /></>,
  }[id];
  return <div class="part stack">{body()}{section && <Toggle label={`Show ${SECTION_LABEL[section].toLowerCase()} on the site`} on={!!shown} set={(on) => put({ hidden: on ? s.hidden.filter((h) => h !== section) : [...s.hidden, section] })} />}</div>;
}

// ── One question at a time ────────────────────────────────────────────
export interface Ask { id: string; part: PartId; q: (s: Site) => string; done: (s: Site) => boolean; form: (s: Site) => ComponentChildren }
export const ASKS: Ask[] = [
  { id: 'b', part: 'names', q: () => 'And who’s the other one?', done: (s) => !isPair(s.occasion) || !!s.b, form: (s) => <Field quiet label="Second name" value={s.b} set={(b) => put({ b })} placeholder="Their first name" /> },
  { id: 'date', part: 'when', q: () => 'When is it?', done: (s) => !!s.date, form: (s) => <div class="two"><Field label="Date" type="date" value={s.date} set={(date) => put({ date })} /><Clock label="Starts" value={s.time} set={(time) => put({ time })} /></div> },
  { id: 'place', part: 'details', q: () => 'Where is it?', done: (s) => !!s.venue, form: (s) => <><Field label="Name of the place" value={s.venue} set={(venue) => put({ venue })} /><Field label="Town" value={s.city} set={(city) => put({ city })} /></> },
  { id: 'cover', part: 'photos', q: (s) => (isPair(s.occasion) ? 'Got a photo of you two?' : `Got a photo of ${s.a || 'them'}?`), done: (s) => !!s.cover, form: (s) => (s.cover ? <figure class="thumb wide"><img src={s.cover} alt="" /></figure> : <PhotoDrop label="Choose one, or drop it here" take={([cover]) => put({ cover })} />) },
  { id: 'line', part: 'names', q: () => 'One line at the top, in your own words?', done: (s) => !!s.tagline, form: (s) => <><Words quiet label="Your line" value={s.tagline} set={(tagline) => put({ tagline })} rows={2} max={280} /><Writer job="tagline" ask="Anything it should mention?" take={(tagline) => put({ tagline })} /></> },
  { id: 'story', part: 'story', q: (s) => (occasion(s.occasion).tone === 'gentle' ? 'What’s a story people should know?' : isPair(s.occasion) ? 'How did you two meet?' : `What’s a good story about ${s.a || 'them'}?`), done: (s) => s.story.some((x) => x.body), form: (s) => { const x = s.story[0] ?? { id: 'first', title: '', when: '', body: '', photo: '' }, set = (p: object) => put({ story: [{ ...x, ...p }, ...S.book.site.story.slice(1)] }); return <><Field label="Give it a title" value={x.title} set={(title) => set({ title })} /><Words label="What happened" value={x.body} set={(b) => set({ body: b })} max={4000} /><Writer job="story" ask="A few words is enough." take={(b) => set({ body: b })} /></>; } },
  { id: 'dress', part: 'details', q: () => 'What should people wear?', done: (s) => !!s.dress, form: (s) => <Field quiet label="What to wear" value={s.dress} set={(dress) => put({ dress })} placeholder="Whatever you’d dance in" /> },
  { id: 'reply', part: 'rsvp', q: () => 'When do you need to know who’s coming?', done: (s) => !!s.rsvpBy, form: (s) => <><Field quiet label="Reply by" type="date" value={s.rsvpBy} set={(rsvpBy) => put({ rsvpBy })} />{s.date && !s.rsvpBy && <button type="button" class="helper" onClick={() => put({ rsvpBy: shiftDays(s.date, -35) })}>{dayWords(shiftDays(s.date, -35))}, five weeks before</button>}</> },
  { id: 'stay', part: 'travel', q: () => 'Where should people stay?', done: (s) => s.hotels.some((h) => h.name) || !!s.travelNote, form: (s) => { const x = s.hotels[0] ?? { id: 'first', name: '', note: '', url: '' }, set = (p: object) => put({ hotels: [{ ...x, ...p }, ...S.book.site.hotels.slice(1)] }); return <><Field label="A hotel you like" value={x.name} set={(name) => set({ name })} /><LinkField label="Link" value={x.url} set={(url) => set({ url })} /></>; } },
  { id: 'gifts', part: 'registry', q: () => 'Anything to say about gifts?', done: (s) => !!s.registryNote || s.gifts.some((g) => g.name), form: (s) => <><Words quiet label="A note about gifts" value={s.registryNote} set={(registryNote) => put({ registryNote })} rows={2} /><Writer job="gifts" ask="What would you like people to know?" take={(registryNote) => put({ registryNote })} /></> },
];
export const asksFor = (s: Site) => ASKS.filter((a) => (a.id !== 'b' || isPair(s.occasion)) && (a.id !== 'reply' || s.occasion !== 'story') && (a.id !== 'stay' || ['Weddings', 'Remembering & reuniting'].includes(occasion(s.occasion).group) || s.occasion.startsWith('bach')));
