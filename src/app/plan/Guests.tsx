import { useMemo, useRef, useState } from 'preact/hooks';
import { newGuest, type Guest, type Status } from '../../lib/book';
import { fmt } from '../../lib/dates';
import { peopleCsv, readPeople } from '../../lib/people';
import { tally } from '../../lib/plan-math';
import { S, add, at, change, mayGuests, remove, tell, useStore } from '../store';
import { Field, Icon, Pick, Sheet, Toggle, Words, copy, many } from '../ui';
import { linkTo } from '../make/Publish';
import { Letters } from './Letters';

const SAY: Record<Status, string> = { attending: 'Coming', pending: 'Waiting', declined: 'Can’t come' };
const on = (iso?: string | null) => (iso ? fmt(iso.slice(0, 10), { month: 'long', day: 'numeric' }) : '');

function Person({ g, close }: { g: Guest; close: () => void }) {
  const { book: b } = useStore(), put = (p: Partial<Guest>) => change('guests', g.id, p), [mail, setMail] = useState(g.email), parties = [...new Set(b.guests.map((x) => x.party).filter(Boolean))], meals = b.site.meals;
  const history = [g.invitedAt && `Last letter ${on(g.invitedAt)}`, g.openedAt && `opened their link ${on(g.openedAt)}`, g.repliedAt && `replied ${on(g.repliedAt)}`].filter(Boolean).join(', ');
  return <Sheet title={g.name} close={close} wide><div class="person-form">
    <div class="stack"><Pick label="Are they coming?" value={g.status} set={(status) => put({ status })} options={[['attending', 'Coming'], ['pending', 'Waiting'], ['declined', 'Can’t']]} />
      <Field label="Name" value={g.name} set={(name) => name.trim() && put({ name })} maxLength={200} />
      <div class="two"><Field label="Email" type="email" value={mail} set={(v) => { setMail(v); if (!v.trim() || /^\S+@\S+\.\S{2,}$/.test(v.trim())) put({ email: v.trim() }); }} /><Field label="Phone" type="tel" value={g.phone} set={(phone) => put({ phone })} /></div>
      <Field label="Party" value={g.party} set={(party) => put({ party })} list="parties" placeholder="The Okafors" hint="People in one party get seated together." /><datalist id="parties">{parties.map((p) => <option value={p} />)}</datalist>
      <Toggle label="They can bring someone" on={g.plusOk} set={(plusOk) => put({ plusOk })} />{(g.plusOk || g.plusName) && <Field label="Who they’re bringing" value={g.plusName} set={(plusName) => put({ plusName })} />}</div>
    <div class="stack">{g.message && <blockquote>{g.message}</blockquote>}
      <div class="two">{meals.length ? <div class="f"><label for="g-meal">Meal</label><select id="g-meal" class="input" value={g.meal} onChange={(e) => put({ meal: e.currentTarget.value })}><option value="">Not chosen</option>{[...new Set([...meals, g.meal].filter(Boolean))].map((m) => <option>{m}</option>)}</select></div> : <Field label="Meal" value={g.meal} set={(meal) => put({ meal })} />}<Field label="Can’t eat" value={g.diet} set={(diet) => put({ diet })} /></div>
      {g.song && <Field label="Their song" value={g.song} set={(song) => put({ song })} />}<Words label="Your notes" value={g.notes} set={(notes) => put({ notes })} rows={3} max={1000} />
      {g.token && <div class="own"><strong>Their own link</strong><p class="fine">{b.visibility === 'draft' ? 'It works once your site is online.' : `The page greets ${g.name.split(' ')[0]} by name and already knows who’s replying.`}</p><button type="button" class="btn small soft" onClick={() => copy(`${linkTo()}?g=${g.token}`, `Copied. It’s only for ${g.name}.`)}><Icon i="copy" size={18} />Copy it</button></div>}
      {history && <p class="fine">{history.charAt(0).toUpperCase() + history.slice(1)}.</p>}</div>
    <div class="row"><button type="button" class="btn" onClick={close}>Done</button><button type="button" class="linkish" onClick={() => { close(); remove('guests', [g.id], `${g.name} removed.`); }}>Remove</button></div>
  </div></Sheet>;
}
function Import({ close, start = '' }: { close: () => void; start?: string }) {
  const [text, setText] = useState(start), found = useMemo(() => { const have = new Set(S.book.guests.flatMap((g) => [g.email, g.name.toLowerCase()].filter(Boolean))), seen = new Set<string>(); return readPeople(text).filter((g) => { const k = g.email || g.name.toLowerCase(); if (have.has(k) || seen.has(k)) return false; seen.add(k); return true; }); }, [text]), all = useMemo(() => readPeople(text).length, [text]), file = useRef<HTMLInputElement>(null);
  return <Sheet title="Bring your list" close={close}><div class="stack"><p>Paste it from wherever it lives: a note, a spreadsheet, the To: line of an email.</p>
    <Words quiet label="Your list" value={text} set={setText} rows={8} max={400000} placeholder={'Maya Okafor, maya@example.com\nSam Lee +1\nPriya and family'} />
    <button type="button" class="helper" onClick={() => file.current!.click()}><Icon i="open" size={18} />Or choose a spreadsheet file</button><input ref={file} type="file" accept=".csv,.tsv,.txt,text/csv" hidden onChange={async (e) => { const f = e.currentTarget.files?.[0]; if (f) setText(await f.text()); }} />
    {all > 0 && <p class="lead">{found.length ? <>{many(found.length, 'guest')}: {found.slice(0, 4).map((g) => g.name).join(', ')}{found.length > 4 && ' and more'}.</> : 'Everyone there is already on your list.'}{all > found.length && found.length > 0 && ` ${all - found.length} already here.`}</p>}
    <button type="button" class="btn big" disabled={!found.length} onClick={() => { add('guests', found); tell(`Added ${many(found.length, 'guest')}.`); close(); }}>Add {found.length || ''}</button></div></Sheet>;
}
export function Guests() {
  const { book: b } = useStore(), [show, setShow] = useState<Status | ''>(''), [find, setFind] = useState(''), [open, setOpen] = useState(''), [text, setText] = useState(''), [bring, setBring] = useState<string | null>(null), [picked, setPicked] = useState<Set<string>>(new Set()), [letter, setLetter] = useState(false), may = mayGuests(), t = tally(b.guests);
  const rows = useMemo(() => { const q = find.trim().toLowerCase(); return b.guests.filter((g) => (!show || g.status === show) && (!q || [g.name, g.email, g.party, g.plusName, g.diet, g.table].some((x) => x.toLowerCase().includes(q)))).sort((x, y) => (x.party || x.name).localeCompare(y.party || y.name) || x.name.localeCompare(y.name)); }, [b.guests, show, find]);
  const go = (e: Event) => { e.preventDefault(); const got = readPeople(text); if (!got.length) return; const twin = got[0].email && b.guests.find((g) => g.email === got[0].email); if (twin) { tell(`${twin.name} already uses that address.`, { bad: true }); return; } add('guests', got.length > 1 ? got : [newGuest(got[0])]); setText(''); };
  const g = b.guests.find((x) => x.id === open), one = picked.size, tone: [Status, number, string][] = [['attending', t.yes, 'b'], ['pending', t.waiting, 'a'], ['declined', t.no, 'c']], most = Math.max(1, t.yes, t.waiting, t.no);
  const meals = b.site.meals.map((m) => [m, b.guests.filter((x) => x.status === 'attending' && x.meal === m).length] as const).filter(([, n]) => n), diets = b.guests.filter((x) => x.status === 'attending' && x.diet);
  return <div class="guests-page"><header class="page"><h1>Guests</h1><p>{b.guests.length ? `${many(b.guests.length, 'name')} on the list, ${many(t.coming, 'chair')} needed so far.` : 'Everyone you add gets a link of their own, so replying takes one press.'}</p></header>
    {b.guests.length > 0 && <div class="crowd-bar" role="group" aria-label="Show">{tone.map(([st, n, c]) => <button type="button" class={c} aria-pressed={show === st} style={`--s:${(0.62 + 0.38 * Math.sqrt(n / most)).toFixed(3)}`} onClick={() => setShow(show === st ? '' : st)}><i /><strong>{n}</strong><span>{SAY[st]}</span></button>)}</div>}
    <div class="row wrapit actions">
      {may && <form class="adder" onSubmit={go}><label class="sr" for="new-guest">Add a guest</label><input id="new-guest" value={text} onInput={(e) => setText(e.currentTarget.value)} onPaste={(e) => { const p = e.clipboardData?.getData('text/plain') ?? ''; if (/\n|\t/.test(p.trim())) { e.preventDefault(); setBring(p); } }} placeholder="Maya Okafor, maya@example.com" /><button class="round" aria-label="Add them"><Icon i="plus" /></button></form>}
      {may && <button type="button" class="btn small soft" onClick={() => setBring('')}>Paste a list</button>}{may && b.guests.length > 0 && <button type="button" class="btn small pear" onClick={() => setLetter(true)}><Icon i="letters" size={18} />Write to {one ? many(one, 'guest') : 'them'}</button>}</div>
    {b.guests.length > 0 && <>
      <div class="row finder"><label class="search"><Icon i="search" size={18} /><span class="sr">Find someone</span><input type="search" value={find} onInput={(e) => setFind(e.currentTarget.value)} placeholder="Find someone" /></label>{one > 0 ? <><button type="button" class="linkish" onClick={() => { remove('guests', [...picked], `${many(one, 'guest')} removed.`); setPicked(new Set()); }}>Remove {one}</button><button type="button" class="linkish" onClick={() => setPicked(new Set())}>Clear</button></> : <button type="button" class="linkish" onClick={() => { const a = document.createElement('a'); a.href = URL.createObjectURL(new Blob(['\uFEFF' + peopleCsv(b.guests)], { type: 'text/csv' })); a.download = 'guests.csv'; a.click(); }}>Download</button>}</div>
      <ul class="people">{rows.map((x) => <li key={x.id} data-picked={picked.has(x.id) || undefined}>{may && <label class="tickbox"><input type="checkbox" aria-label={`Pick ${x.name}`} checked={picked.has(x.id)} onChange={(e) => { const n = new Set(picked); if (e.currentTarget.checked) n.add(x.id); else n.delete(x.id); setPicked(n); }} /></label>}
        <button type="button" class="who-row" onClick={() => setOpen(x.id)}><strong>{x.name}{x.plusName ? <em> and {x.plusName}</em> : x.plusOk && <em> +1</em>}</strong><small>{[x.party, x.diet && `No ${x.diet.replace(/^no\s+/i, '')}`, x.meal, x.table].filter(Boolean).join(', ') || x.email || 'No email yet'}</small></button><span class={`dot ${x.status}`} /><small class="st">{SAY[x.status]}</small></li>)}</ul>
      {!rows.length && <p class="empty">Nobody matches that.</p>}
      {(meals.length > 0 || diets.length > 0) && <section class="kitchen"><h2>For the kitchen</h2>{meals.length > 0 && <p>{meals.map(([m, n]) => `${n} ${m}`).join(', ')}.</p>}{diets.length > 0 && <ul>{diets.map((x) => <li>{x.name}: {x.diet}</li>)}</ul>}</section>}
    </>}
    {b.visibility === 'draft' && b.guests.length > 0 && <p class="fine">Links and replies start working when <a href={at('/make')}>your site goes online</a>.</p>}
    {g && <Person key={g.id} g={g} close={() => setOpen('')} />}{bring !== null && <Import start={bring} close={() => setBring(null)} />}{letter && <Letters only={[...picked]} close={() => { setLetter(false); setPicked(new Set()); }} />}
  </div>;
}
