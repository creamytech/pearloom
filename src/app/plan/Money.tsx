import { useState } from 'preact/hooks';
import { newCost } from '../../lib/book';
import { lines, money, type Line } from '../../lib/plan-math';
import { add, at, change, mayEdit, remove, setTotal, useStore } from '../store';
import { Cash, Field, Icon, Sheet, usd } from '../ui';
import { Budget } from './Today';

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
/** One bar, cut into what is paid, what is agreed and what is still free. */
const parts = (planned: number, agreed: number, paid: number) => [['solid', Math.min(paid, agreed)], ['hatch', Math.max(0, Math.min(agreed, planned || agreed) - paid)], ['bare', Math.max(0, planned - agreed)], ['over', planned ? Math.max(0, agreed - Math.max(planned, paid)) : 0]].filter(([, n]) => n) as [string, number][];
export function Money() {
  const { book: b } = useStore(), all = lines(b).sort((x, y) => x.cost.sort - y.cost.sort), m = money(b), [open, setOpen] = useState(''), edit = mayEdit(), sheet = all.find((x) => x.cost.id === open);
  if (!b.total && !b.costs.some((c) => c.planned)) return <div class="money-page"><header class="page"><h1>Money</h1><p>What would you like to spend, all in? We’ll split it the way people usually do, and you can push it around from there.</p></header><Budget /></div>;
  const whole = b.total || m.planned, most = Math.max(1, ...all.map((x) => Math.max(x.cost.planned, x.agreed))), over = m.left < 0;
  return <div class="money-page"><header class="page"><h1>Money</h1><p>{over ? <>You’re <strong>{usd(-m.left)}</strong> over. Something has to give, or the number does.</> : <>You have <strong>{usd(m.left)}</strong> not spoken for.</>}</p></header>
    <div class="whole"><Cash label="Everything" value={whole} set={(v) => v && v > 0 && edit && setTotal(v)} />
      <div class="bar-all" aria-hidden="true">{parts(whole, m.agreed, m.paid).map(([k, n]) => <i key={k} class={k} style={{ flex: `${n} 1 0` }} />)}</div>
      <dl class="key"><div><dt><i class="solid" />Paid</dt><dd>{usd(m.paid)}</dd></div><div><dt><i class="hatch" />Agreed, not paid yet</dt><dd>{usd(Math.max(0, m.agreed - m.paid))}</dd></div>{over ? <div><dt><i class="over" />Over</dt><dd>{usd(-m.left)}</dd></div> : <div><dt><i class="bare" />Still yours to place</dt><dd>{usd(m.left)}</dd></div>}</dl></div>
    {b.total > 0 && m.planned !== b.total && <p class="fine">The parts add up to {usd(m.planned)}, {m.planned > b.total ? `${usd(m.planned - b.total)} more than the total` : `so ${usd(b.total - m.planned)} isn’t set aside for anything`}.</p>}
    <ul class="costs">{all.map((x) => { const big = Math.max(x.cost.planned, x.agreed); return <li key={x.cost.id}><button type="button" onClick={() => setOpen(x.cost.id)} disabled={!edit}><span>{x.cost.label}<small class={x.agreed > x.cost.planned ? 'late' : ''}>{x.agreed > x.cost.planned ? `${usd(x.agreed)} agreed, ${usd(x.agreed - x.cost.planned)} over` : x.agreed ? `${usd(x.agreed)} agreed, ${usd(x.paid)} paid` : 'Nothing agreed yet'}</small></span><span class="bars" style={`--w:${(big / most).toFixed(3)}`} aria-hidden="true">{parts(x.cost.planned, x.agreed, x.paid).map(([k, n]) => <i key={k} class={k} style={{ flex: `${n} 1 0` }} />)}</span><strong>{usd(x.cost.planned)}</strong></button></li>; })}</ul>
    {edit && <button type="button" class="helper" onClick={() => { const c = newCost({ group: 'Something else', label: 'Something else', sort: b.costs.length }); add('costs', [c]); setOpen(c.id); }}><Icon i="plus" size={18} />Add a part</button>}
    {sheet && <Edit x={sheet} close={() => setOpen('')} />}
  </div>;
}
