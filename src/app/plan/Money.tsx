import { useMemo, useState } from 'preact/hooks';
import { newCost } from '../../lib/book';
import { lines, money, type Line } from '../../lib/plan-math';
import { pack } from '../../lib/pack';
import { add, at, change, mayEdit, remove, setTotal, useStore } from '../store';
import { Cash, Field, Icon, Sheet, usd } from '../ui';
import { Budget } from './Today';

const TINT = ['#c9dcec', '#eadbc3', '#d3dfd0', '#ecd5d1'];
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
  // A pearl is as big as the money in it, or the money it has turned out to need.
  const size = (x: Line) => Math.max(x.cost.planned, x.agreed, 1), dots = useMemo(() => pack(all.map((x) => Math.sqrt(size(x))), 268), [all.map((x) => `${x.cost.id}${size(x)}`).join()]);
  if (!b.total && !b.costs.some((c) => c.planned)) return <div class="money-page"><header class="page"><h1>Money</h1><p>What would you like to spend, all in? We’ll split it the way people usually do, and you can push it around from there.</p></header><Budget /></div>;
  return <div class="money-page"><header class="page"><h1>Money</h1><p>{m.left >= 0 ? <>You have <strong>{usd(m.left)}</strong> not spoken for.</> : <>You’re <strong>{usd(-m.left)}</strong> over. Something has to give, or the number does.</>}</p></header>
    <div class="money-cols">
      <figure class="jar"><svg viewBox="0 0 560 560" role="img" aria-label="Your budget as pearls, filled as far as they’re spoken for. The list beside it says the same."><defs><radialGradient id="shell" cx=".36" cy=".28" r=".85"><stop offset="0" stop-color="#fff" /><stop offset=".62" stop-color="#f7fafc" /><stop offset="1" stop-color="#d5e1eb" /></radialGradient><radialGradient id="shine" cx=".36" cy=".26" r=".8"><stop offset="0" stop-color="#fff" stop-opacity=".75" /><stop offset=".4" stop-color="#fff" stop-opacity=".1" /><stop offset="1" stop-color="#1b2a3a" stop-opacity=".1" /></radialGradient></defs>
        {dots.map((d, i) => { const x = all[i], part = x.cost.planned ? Math.min(1, x.agreed / x.cost.planned) : 0, over = x.agreed > x.cost.planned, r = Math.max(4, d.r - 3), big = d.r > 40, size = Math.min(30, (d.r * 3) / Math.max(5, x.cost.label.length)), name = size >= 21, wave = Math.min(9, r * .09); return <g key={x.cost.id} class="hit" style={`transform:translate(${280 + d.x}px,${280 + d.y}px)`} onClick={() => edit && setOpen(x.cost.id)}><g><title>{`${x.cost.label}, ${usd(x.cost.planned)}`}</title><clipPath id={`in${i}`}><circle r={r} /></clipPath><circle r={r} fill="url(#shell)" stroke={over ? '#a4472f' : '#b58d52'} stroke-width={over ? 2.5 : 1} />
          {part > 0 && <g clip-path={`url(#in${i})`}><g class="fill" style={`transform:translateY(${r - part * (2 * r + wave) + (part < 1 ? wave * .5 : 0)}px)`}><path class="wave" style={`--lap:${2 * r}px`} d={`M${-3 * r} 0${`q${r / 2} ${-wave} ${r} 0t${r} 0`.repeat(3)}V${2 * r + 20}H${-3 * r}Z`} fill={TINT[i % 4]} /></g></g>}<circle r={r} fill="url(#shine)" />
          {big && <>{name && <text text-anchor="middle" font-size={size} y={-size * 0.15}>{x.cost.label}</text>}<text class="amt" text-anchor="middle" font-size={Math.max(21, Math.min(34, d.r / 3))} y={name ? Math.max(21, Math.min(34, d.r / 3)) : 7}>{usd(x.cost.planned)}</text></>}</g></g>; })}
      </svg><figcaption>Each pearl fills up as you agree prices.</figcaption></figure>
      <div>
        <div class="total"><Cash label="Everything" value={b.total || m.planned} set={(v) => v && v > 0 && edit && setTotal(v)} /><dl><div><dt>Agreed</dt><dd>{usd(m.agreed)}</dd></div><div><dt>Paid</dt><dd>{usd(m.paid)}</dd></div></dl></div>
        {b.total > 0 && m.planned !== b.total && <p class="fine">The parts add up to {usd(m.planned)}, {m.planned > b.total ? `${usd(m.planned - b.total)} more than the total` : `so ${usd(b.total - m.planned)} isn’t set aside for anything`}.</p>}
        <ul class="costs">{all.map((x, i) => <li key={x.cost.id}><button type="button" onClick={() => setOpen(x.cost.id)} disabled={!edit}><i style={`background:${TINT[i % 4]}`} /><span>{x.cost.label}<small class={x.agreed > x.cost.planned ? 'late' : ''}>{x.agreed ? `${usd(x.agreed)} agreed, ${usd(x.paid)} paid` : 'Nothing agreed yet'}</small></span><strong>{usd(x.cost.planned)}</strong></button></li>)}</ul>
        {edit && <button type="button" class="helper" onClick={() => { const c = newCost({ group: 'Something else', label: 'Something else', sort: b.costs.length }); add('costs', [c]); setOpen(c.id); }}><Icon i="plus" size={18} />Add a part</button>}
      </div>
    </div>{sheet && <Edit x={sheet} close={() => setOpen('')} />}
  </div>;
}
