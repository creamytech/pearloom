import { useMemo, useState } from 'preact/hooks';
import { newCost } from '../../lib/book';
import { lines, money, type Line } from '../../lib/plan-math';
import { pack } from '../../lib/pack';
import { add, at, change, mayEdit, remove, setTotal, useStore } from '../store';
import { Cash, Field, Icon, Sheet, usd } from '../ui';
import { Budget } from './Today';

const INK = ['var(--petal)', 'var(--pear)', 'var(--sky)', 'var(--petal-2)'];
function Edit({ x, close }: { x: Line; close: () => void }) {
  const c = x.cost, put = (p: object) => change('costs', c.id, p);
  return <Sheet title={c.label || c.group} close={close}><div class="stack">
    <Field label="Name" value={c.label} set={(label) => label && put({ label, group: label })} maxLength={80} />
    <Cash label="Set aside" value={c.planned} set={(v) => put({ planned: v ?? 0 })} />
    {x.vendors.length > 0 && <p class="fine">{x.vendors.map((v) => `${v.name}, ${usd(v.cost ?? 0)}`).join('. ')}. Counted from <a href={at('/plan/vendors')}>your vendors</a>.</p>}
    <div class="two"><Cash label={x.vendors.length ? 'Agreed elsewhere' : 'Agreed'} value={c.agreed} set={(v) => put({ agreed: v ?? 0 })} /><Cash label={x.vendors.length ? 'Paid elsewhere' : 'Paid'} value={c.paid} set={(v) => put({ paid: v ?? 0 })} /></div>
    <div class="row"><button type="button" class="btn" onClick={close}>Done</button><button type="button" class="linkish" onClick={() => { remove('costs', [c.id], `${c.label} removed.`); close(); }}>Remove</button></div>
  </div></Sheet>;
}
export function Money() {
  const { book: b } = useStore(), all = lines(b).sort((x, y) => x.cost.sort - y.cost.sort), m = money(b), [open, setOpen] = useState(''), edit = mayEdit(), sheet = all.find((x) => x.cost.id === open);
  // A drop is as big as the money in it, or the money it has turned out to need.
  const size = (x: Line) => Math.max(x.cost.planned, x.agreed, 1), dots = useMemo(() => pack(all.map((x) => Math.sqrt(size(x))), 268), [all.map((x) => `${x.cost.id}${size(x)}`).join()]);
  if (!b.total && !b.costs.some((c) => c.planned)) return <div class="money-page"><header class="page"><h1>Money</h1><p>What would you like to spend, all in? We’ll split it the way people usually do, and you can push it around from there.</p></header><Budget /></div>;
  return <div class="money-page"><header class="page"><h1>Money</h1><p>{m.left >= 0 ? <>You have <strong>{usd(m.left)}</strong> not spoken for.</> : <>You’re <strong>{usd(-m.left)}</strong> over. Something has to give, or the number does.</>}</p></header>
    <div class="money-cols">
      <figure class="jar"><svg viewBox="0 0 560 560" role="img" aria-label="Your budget as drops. The list beside it says the same."><g filter="url(#goo)">{dots.map((d, i) => <circle key={all[i].cost.id} style={`transform:translate(${280 + d.x}px,${280 + d.y}px);r:${d.r}px`} fill={INK[i % 4]} />)}</g>
        {dots.map((d, i) => { const x = all[i], part = x.cost.planned ? Math.min(1, x.agreed / x.cost.planned) : 0, big = d.r > 40, size = Math.min(30, (d.r * 3) / Math.max(5, x.cost.label.length)), name = size >= 21; return <g key={x.cost.id} class="hit" style={`transform:translate(${280 + d.x}px,${280 + d.y}px)`} onClick={() => edit && setOpen(x.cost.id)}><title>{`${x.cost.label}, ${usd(x.cost.planned)}`}</title><circle r={d.r} fill="transparent" />{part > 0 && <circle r={Math.max(4, d.r * Math.sqrt(part) * 0.94)} fill="var(--plum)" fill-opacity={x.agreed > x.cost.planned ? 0.3 : 0.13} />}{big && <>{name && <text text-anchor="middle" font-size={size} y={-size * 0.15}>{x.cost.label}</text>}<text class="amt" text-anchor="middle" font-size={Math.max(21, Math.min(34, d.r / 3))} y={name ? Math.max(21, Math.min(34, d.r / 3)) : 7}>{usd(x.cost.planned)}</text></>}</g>; })}
      </svg></figure>
      <div>
        <div class="total"><Cash label="Everything" value={b.total || m.planned} set={(v) => v && v > 0 && edit && setTotal(v)} /><dl><div><dt>Agreed</dt><dd>{usd(m.agreed)}</dd></div><div><dt>Paid</dt><dd>{usd(m.paid)}</dd></div></dl></div>
        {b.total > 0 && m.planned !== b.total && <p class="fine">The parts add up to {usd(m.planned)}, {m.planned > b.total ? `${usd(m.planned - b.total)} more than the total` : `so ${usd(b.total - m.planned)} isn’t set aside for anything`}.</p>}
        <ul class="costs">{all.map((x, i) => <li key={x.cost.id}><button type="button" onClick={() => setOpen(x.cost.id)} disabled={!edit}><i style={`background:${INK[i % 4]}`} /><span>{x.cost.label}<small class={x.agreed > x.cost.planned ? 'late' : ''}>{x.agreed ? `${usd(x.agreed)} agreed, ${usd(x.paid)} paid` : 'Nothing agreed yet'}</small></span><strong>{usd(x.cost.planned)}</strong></button></li>)}</ul>
        {edit && <button type="button" class="helper" onClick={() => { const c = newCost({ group: 'Something else', label: 'Something else', sort: b.costs.length }); add('costs', [c]); setOpen(c.id); }}><Icon i="plus" size={18} />Add a part</button>}
      </div>
    </div>{sheet && <Edit x={sheet} close={() => setOpen('')} />}
  </div>;
}
