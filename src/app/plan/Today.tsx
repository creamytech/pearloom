import { useMemo } from 'preact/hooks';
import { daysUntil, fmt } from '../../lib/dates';
import { occasion } from '../../lib/occasions';
import { title } from '../../lib/site';
import { bucket, money, payments, placeSoFar, tally, whenWords, whereTo } from '../../lib/plan-math';
import { minutes, phaseOf, rowsNow } from '../../looks/phase';
import { at, change, setTotal, site as put, useStore } from '../store';
import { Cash, Day, Icon, many, usd } from '../ui';
import { linkTo } from '../make/Publish';
import { Scenery } from '../Scenery';
import { able } from '../../scene/able';
import { sceneOf } from '../../lib/scene-of';
import type { Hour } from '../../lib/scene';

const Stat = ({ n, label, href }: { n: string; label: string; href: string }) => <a class="stat" href={href}><strong>{n}</strong><span>{label}</span></a>;
/** The light outside, more or less. */
const lightNow = (h = new Date().getHours()): Hour => (h < 6 || h >= 20 ? 'night' : h >= 18 ? 'dusk' : h < 9 || h >= 15 ? 'golden' : 'day');
const list = (xs: string[]) => (xs.length < 2 ? xs.join('') : `${xs.slice(0, -1).join(', ')} and ${xs.at(-1)}`);

export function Today() {
  const { book: b, user } = useStore(), s = b.site, n = daysUntil(s.date), t = tally(b.guests), m = money(b), phase = s.date ? phaseOf(s.date, new Date()) : 'before', gentle = occasion(s.occasion).tone === 'gentle';
  const next = useMemo(() => {
    const out: { when: string; sort: string; text: string; href?: string; done?: () => void; late?: boolean }[] = [];
    for (const x of b.tasks) if (!x.done && x.due && ['Late', 'This week', 'This month'].includes(bucket(x.due))) out.push({ when: whenWords(x.due), sort: x.due, text: x.title, href: whereTo(x.title) && at(whereTo(x.title)), done: () => change('tasks', x.id, { done: true }), late: bucket(x.due) === 'Late' });
    for (const p of payments(b.vendors)) if (bucket(p.due) !== 'Later') out.push({ when: whenWords(p.due), sort: p.due, text: `Pay ${p.vendor.name} the ${p.what === 'deposit' ? 'deposit' : 'rest'}${p.amount ? `, ${usd(p.amount)}` : ''}`, href: at('/plan/vendors'), late: bucket(p.due) === 'Late' });
    return out.sort((x, y) => x.sort.localeCompare(y.sort)).slice(0, 7);
  }, [b.tasks, b.vendors]);
  const fresh = [...b.guests].filter((g) => g.repliedAt && g.status !== 'pending').sort((x, y) => String(y.repliedAt).localeCompare(String(x.repliedAt))).slice(0, 5);
  const calls = b.vendors.filter((v) => v.status !== 'considering').sort((x, y) => (minutes(x.arrives) ?? 9999) - (minutes(y.arrives) ?? 9999));
  const at0 = new Date(), now = rowsNow(s.events.map((e) => minutes(e.time)), at0.getHours() * 60 + at0.getMinutes());

  // Their own place, in the light it is right now, with as much of it standing as has been booked.
  const full = useMemo(() => sceneOf(s), [s]), { scene, still } = useMemo(() => (phase === 'before' ? placeSoFar(b, full) : { scene: full, still: [] }), [full, b.vendors, phase]), hour = scene.style === 'candlelit' ? 'night' : ['ink', 'watercolor'].includes(scene.style) ? 'golden' : lightNow(), dark = hour === 'night' || hour === 'dusk', bare = !s.stills.hero && (s.plain || !able());
  const Back = <div class="sky" data-hour={hour}><Scenery scene={{ ...scene, hour }} shot="arrive" shift={[.14, -.13]} edge={[.1, 0, 0, .16]} tallShift={[0, -.17]} tallEdge={[0, 0, 0, .2]} zoom={.92} still={s.stills.hero ?? ''} /></div>;

  if (phase === 'day' && !gentle) return <div class="today day">
    <header class={`hello${dark ? ' dark' : ''}${bare ? ' bare' : ''}`}>{Back}<h1>It’s today</h1><p>{now.now >= 0 ? `Right now: ${s.events[now.now].name}.` : 'Nothing has started yet. Eat something.'}{now.next >= 0 && ` Next: ${s.events[now.next].name} at ${s.events[now.next].time}.`}</p></header>
    <div class="cols"><section class="box"><h2>The running order</h2><ol class="runs">{s.events.map((e, i) => <li aria-current={i === now.now ? 'time' : undefined}><time>{e.time}</time><span>{e.name}{e.note && <small>{e.note}</small>}</span></li>)}</ol></section>
      <section class="box"><h2>Who’s arriving</h2>{calls.length ? <ol class="runs">{calls.map((v) => <li><time>{v.arrives || 'Any time'}</time><span>{v.name}<small>{v.contact || v.kind}</small></span>{v.phone && <a class="round" href={`tel:${v.phone.replace(/[^\d+]/g, '')}`} aria-label={`Call ${v.name}`}><Icon i="call" size={18} /></a>}</li>)}</ol> : <p>Booked vendors show up here with a button to call them.</p>}</section></div>
    <p class="big-line">{many(t.coming, 'person', 'people')} coming. {b.tables.length > 0 && <a href={at('/plan/tables')}>See the tables</a>}</p>
  </div>;

  return <div class="today">
    <header class={`hello${dark ? ' dark' : ''}${bare ? ' bare' : ''}`}>{Back}
      <h1>{n === null ? 'When is it?' : n > 1 ? <><b>{n}</b> days to go</> : n === 1 ? 'It’s tomorrow' : n === 0 ? 'It’s today' : 'It happened'}</h1>
      {n === null ? <Day quiet label="Date" value={s.date} set={(date) => put({ date })} /> : <p>{title(s)}, {fmt(s.date, { weekday: 'long', month: 'long', day: 'numeric', year: 'numeric' })}{s.venue && `, ${s.venue}`}</p>}
      {!bare && still.length > 0 && <p class="soon">The place fills in as you book it. Still to come: <a href={at('/plan/vendors')}>{list(still)}</a>.</p>}</header>
    <div class="stats glass"><Stat href={at('/plan/guests')} n={String(t.coming)} label="coming" /><Stat href={at('/plan/guests')} n={String(t.waiting)} label="yet to say" /><Stat href={at('/plan/money')} n={b.total ? usd(m.left) : '$'} label={b.total ? (m.left < 0 ? 'over budget' : 'not spoken for') : 'set a budget'} /><Stat href={at('/plan/todo')} n={String(b.tasks.filter((x) => !x.done).length)} label="to do" /></div>
    <div class="cols">
      <section class="box"><h2>{phase === 'after' ? 'Still open' : 'Next up'}</h2>
        {next.length ? <ul class="nexts">{next.map((x) => <li key={x.text + x.sort}>{x.done ? <button type="button" class="tickit" aria-label={`Done: ${x.text}`} onClick={x.done}><Icon i="check" size={16} /></button> : <a class="tickit pay" href={x.href} aria-label="Open vendors"><Icon i="money" size={16} /></a>}<span>{x.href ? <a href={x.href}>{x.text}</a> : x.text}</span><small class={x.late ? 'late' : ''}>{x.when}</small></li>)}</ul> : <p>{b.tasks.length ? 'Nothing for the next month. Go outside.' : 'Your to-dos will show up here as their days come round.'}</p>}
        <a class="more" href={at('/plan/todo')}>All to-dos</a></section>
      <section class="box"><h2>Latest replies</h2>
        {fresh.length ? <ul class="nexts">{fresh.map((g) => <li key={g.id}><i class={`dot ${g.status}`} /><span>{g.name}{g.plusName && ` and ${g.plusName}`}{g.message && <small class="say">“{g.message}”</small>}</span><small>{g.status === 'attending' ? 'Coming' : 'Can’t come'}</small></li>)}</ul> : <p>{b.visibility === 'draft' ? 'Replies land here once your site is online.' : 'None yet. They land here by themselves.'}</p>}
        <a class="more" href={at('/plan/guests')}>The guest list</a></section>
      <section class="box site"><h2>The site</h2>{b.visibility === 'draft' ? <p>{user ? 'Only you can see it so far.' : 'It’s kept in this browser until you make an account.'}</p> : <p><a href={linkTo()} target="_blank">{linkTo().replace(/^https?:\/\//, '')}</a></p>}<a class="btn small" href={at('/make')}>Open the site maker</a></section>
      {!b.total && <section class="box"><h2>What’s the budget?</h2><p>One number, and we’ll split it the way people usually do.</p><Budget /></section>}
    </div>
  </div>;
}
export function Budget() { let v = 0; return <form class="row" onSubmit={(e) => { e.preventDefault(); if (v > 0) setTotal(v); }}><Cash quiet label="Your budget" value={null} set={(x) => { v = x ?? 0; }} /><button class="btn small">Split it</button></form>; }
