import { useState } from 'preact/hooks';
import { newTask, type Task } from '../../lib/book';
import { bucket, whenWords, type Bucket } from '../../lib/plan-math';
import { hear } from '../../lib/sentence';
import { add, change, mayEdit, remove, seed, useStore } from '../store';
import { Field, Icon, Words, many } from '../ui';

const ORDER: Bucket[] = ['Late', 'This week', 'This month', 'Later', 'No date yet'];
function Item({ t, open, toggle }: { t: Task; open: boolean; toggle: () => void }) {
  const edit = mayEdit(), [pop, setPop] = useState(false);
  return <li data-done={t.done || undefined} data-pop={pop || undefined} data-open={open || undefined}>
    <div class="line"><button type="button" class="tick" role="checkbox" aria-checked={t.done} aria-label={t.title} disabled={!edit} onClick={() => { setPop(!t.done); change('tasks', t.id, { done: !t.done }); }}><Icon i="check" size={16} /></button>
      <button type="button" class="name" aria-expanded={open} onClick={toggle}>{t.title}{t.who && <small>{t.who}</small>}</button><small class={bucket(t.due) === 'Late' && !t.done ? 'late' : ''}>{whenWords(t.due)}</small></div>
    {open && <div class="stack body"><Field label="What" value={t.title} set={(title) => title && change('tasks', t.id, { title })} maxLength={200} /><div class="two"><Field label="By" type="date" value={t.due} set={(due) => change('tasks', t.id, { due })} /><Field label="Who" value={t.who} set={(who) => change('tasks', t.id, { who })} placeholder="A name" /></div><Words label="Notes" value={t.note} set={(note) => change('tasks', t.id, { note })} max={1000} /><button type="button" class="linkish" onClick={() => remove('tasks', [t.id], 'To-do removed.')}>Remove</button></div>}
  </li>;
}
export function Todo() {
  const { book: b } = useStore(), [open, setOpen] = useState(''), [text, setText] = useState(''), [old, setOld] = useState(false), edit = mayEdit();
  const left = b.tasks.filter((t) => !t.done), done = b.tasks.filter((t) => t.done), by = (x: Task, y: Task) => (x.due || '9').localeCompare(y.due || '9') || x.sort - y.sort;
  const go = (e: Event) => { e.preventDefault(); const raw = text.trim(); if (!raw) return; const date = hear(raw).date ?? ''; const title = date ? raw.replace(/\s*\b(?:by|on|before|due)?\s*(?:\w+\.?\s+\d{1,2}(?:st|nd|rd|th)?(?:,?\s+20\d\d)?|\d{1,2}\/\d{1,2}(?:\/\d{2,4})?|20\d\d-\d\d-\d\d)\s*$/i, '').trim() || raw : raw; add('tasks', [newTask({ title, due: date, sort: b.tasks.length })]); setText(''); };
  return <div class="todo-page"><header class="page"><h1>To-dos</h1><p>{left.length ? `${many(left.length, 'thing')} left. ${done.length ? `${done.length} done.` : ''}` : done.length ? 'All done. Every last one.' : 'Nothing here yet.'}</p></header>
    {edit && <form class="adder" onSubmit={go}><label class="sr" for="new-todo">Add a to-do</label><input id="new-todo" value={text} onInput={(e) => setText(e.currentTarget.value)} placeholder="Order the cake by May 20" maxLength={200} /><button class="round" aria-label="Add it"><Icon i="plus" /></button></form>}
    {!b.tasks.length && edit && <button type="button" class="btn" onClick={() => seed()}>Start from the usual list</button>}
    {ORDER.map((k) => { const rows = left.filter((t) => bucket(t.due) === k).sort(by); return rows.length > 0 && <section key={k}><h2>{k}</h2><ul class="tasks">{rows.map((t) => <Item key={t.id} t={t} open={open === t.id} toggle={() => setOpen(open === t.id ? '' : t.id)} />)}</ul></section>; })}
    {done.length > 0 && <section><button type="button" class="linkish" aria-expanded={old} onClick={() => setOld(!old)}>{old ? 'Hide what’s done' : `Show ${done.length} done`}</button>{old && <ul class="tasks">{done.map((t) => <Item key={t.id} t={t} open={open === t.id} toggle={() => setOpen(open === t.id ? '' : t.id)} />)}</ul>}</section>}
  </div>;
}
