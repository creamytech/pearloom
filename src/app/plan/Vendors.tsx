import { useRef, useState } from 'preact/hooks';
import { newVendor, type Vendor } from '../../lib/book';
import { payments, whenWords, bucket } from '../../lib/plan-math';
import { safeUrl } from '../../lib/site';
import { add, change, mayEdit, remove, useStore } from '../store';
import { Cash, Clock, Field, Icon, Pick, Sheet, Toggle, Words, usd } from '../ui';

function Edit({ v, close }: { v: Vendor; close: () => void }) {
  const { book: b } = useStore(), put = (p: Partial<Vendor>) => change('vendors', v.id, p), kinds = [...new Set([...b.costs.map((c) => c.label), v.kind, 'Other'])].filter(Boolean);
  return <Sheet title={v.name} close={close} wide><div class="vendor-form">
    <div class="stack"><Field label="Name" value={v.name} set={(name) => name && put({ name })} />
      <div class="f"><label for="v-kind">Comes out of</label><select id="v-kind" class="input" value={v.kind} onChange={(e) => put({ kind: e.currentTarget.value })}>{kinds.map((k) => <option>{k}</option>)}</select></div>
      <Field label="Who you talk to" value={v.contact} set={(contact) => put({ contact })} /><div class="two"><Field label="Phone" type="tel" value={v.phone} set={(phone) => put({ phone })} /><Clock label="Arrives at" value={v.arrives} set={(arrives) => put({ arrives })} /></div>
      <Field label="Email" type="email" value={v.email} set={(email) => { if (!email || /^\S+@\S+\.\S{2,}$/.test(email)) put({ email }); }} /><Field label="Website" value={v.website} set={(website) => put({ website })} /></div>
    <div class="stack"><Pick label="Where are you with them?" value={v.status} set={(status) => put({ status, ...(status === 'paid' ? { depositPaid: !!v.deposit || v.depositPaid, balancePaid: true } : {}) })} options={[['considering', 'Thinking'], ['booked', 'Booked'], ['paid', 'Paid']]} />
      <div class="two"><Cash label="Price" value={v.cost} set={(cost) => put({ cost })} /><Cash label="Deposit" value={v.deposit} set={(deposit) => put({ deposit })} /></div>
      <div class="two"><Field label="Deposit due" type="date" value={v.depositDue} set={(depositDue) => put({ depositDue })} /><Field label="Rest due" type="date" value={v.balanceDue} set={(balanceDue) => put({ balanceDue })} /></div>
      <Toggle label="Deposit paid" on={v.depositPaid} set={(depositPaid) => put({ depositPaid })} /><Toggle label="Rest paid" on={v.balancePaid} set={(balancePaid) => put({ balancePaid, ...(balancePaid ? { status: 'paid' as const } : v.status === 'paid' ? { status: 'booked' as const } : {}) })} />
      <Words label="Notes" value={v.notes} set={(notes) => put({ notes })} rows={4} /></div>
    <div class="row"><button type="button" class="btn" onClick={close}>Done</button><button type="button" class="linkish" onClick={() => { close(); remove('vendors', [v.id], `${v.name} removed.`); }}>Remove</button></div>
  </div></Sheet>;
}
export function Vendors() {
  const { book: b } = useStore(), [open, setOpen] = useState(''), [name, setName] = useState(''), [kind, setKind] = useState(''), box = useRef<HTMLInputElement>(null), edit = mayEdit(), v = b.vendors.find((x) => x.id === open), due = payments(b.vendors);
  const go = (e: Event) => { e.preventDefault(); if (!name.trim()) return; const n = newVendor({ name: name.trim(), kind: kind || b.costs[0]?.label || 'Other' }); add('vendors', [n]); setName(''); setKind(''); setOpen(n.id); };
  const missing = b.costs.map((c) => c.label).filter((l) => !/everything else|travel/i.test(l) && !b.vendors.some((x) => x.kind === l));
  const groups: [Vendor['status'][], string][] = [[['booked', 'paid'], 'Booked'], [['considering'], 'Thinking about']];
  return <div class="vendors-page"><header class="page"><h1>Vendors</h1><p>Book one here and your budget, to-dos and the running sheet for the day all know about it.</p></header>
    {edit && <form class="adder" onSubmit={go}><label class="sr" for="new-vendor">Add a vendor</label><input id="new-vendor" value={name} onInput={(e) => setName(e.currentTarget.value)} ref={box} placeholder={kind ? `${kind}: who are you talking to?` : 'Who are you talking to?'} maxLength={120} /><button class="round" aria-label="Add them"><Icon i="plus" /></button></form>}
    {edit && missing.length > 0 && <div class="still"><span>Still to find</span>{missing.map((l) => <button type="button" class="bud" aria-pressed={kind === l} onClick={() => { setKind(kind === l ? '' : l); box.current?.focus(); }}>{l}</button>)}</div>}
    {due.length > 0 && <section><h2>Payments coming up</h2><ul class="dues">{due.map((p) => <li class={bucket(p.due) === 'Late' ? 'is-late' : ''}><strong>{p.amount ? usd(p.amount) : 'Amount to come'}</strong><span>{p.vendor.name}, {p.what === 'deposit' ? 'deposit' : 'the rest'}</span><small>{whenWords(p.due)}</small>{edit && <button type="button" class="linkish" onClick={() => change('vendors', p.vendor.id, p.what === 'deposit' ? { depositPaid: true } : { balancePaid: true, status: 'paid' })}>Paid it</button>}</li>)}</ul></section>}
    {groups.map(([st, label]) => { const rows = b.vendors.filter((x) => st.includes(x.status)); return rows.length > 0 && <section key={label}><h2>{label}</h2><ul class="vendors">{rows.map((x) => <li key={x.id}><button type="button" onClick={() => edit && setOpen(x.id)}><small>{x.kind}</small><strong>{x.name}</strong><span>{x.cost ? usd(x.cost) : 'No price yet'}{x.arrives && `, arrives ${x.arrives}`}</span></button><span class="row">{x.phone && <a class="round" href={`tel:${x.phone.replace(/[^\d+]/g, '')}`} aria-label={`Call ${x.name}`}><Icon i="call" size={18} /></a>}{x.email && <a class="round" href={`mailto:${x.email}`} aria-label={`Email ${x.name}`}><Icon i="letters" size={18} /></a>}{safeUrl(x.website) && <a class="round" href={safeUrl(x.website)} target="_blank" rel="noopener" aria-label={`${x.name}’s website`}><Icon i="open" size={18} /></a>}</span></li>)}</ul></section>; })}
    {!b.vendors.length && <p class="empty">The place, the photographer, the friend with the van. Anyone who has to turn up.</p>}
    {v && <Edit v={v} close={() => setOpen('')} />}
  </div>;
}
