import type { ComponentChildren, JSX } from 'preact';
import { useEffect, useId, useRef, useState } from 'preact/hooks';
import { call, CallError } from '../lib/call';
import { fmt } from '../lib/dates';
import { PLANS, type PlanId } from '../lib/plans';
import type { Job } from '../server/write';
import { check } from '../lib/forms';
import { arrows } from '../lib/keys';
import { S, set, signedIn, tell, trouble, useStore } from './store';

export { Cards, Check, Choose, Count, Day, Files, Slide, Suggest, Switch, Time } from './controls';

// ── Marks ─────────────────────────────────────────────────────────────
const D: Record<string, string> = {
  today: 'M12 3v2M12 19v2M3 12h2M19 12h2M5.6 5.6 7 7M17 17l1.4 1.4M5.6 18.4 7 17M17 7l1.4-1.4M12 8a4 4 0 1 0 0 8 4 4 0 0 0 0-8Z', guests: 'M9 11a3.5 3.5 0 1 0 0-7 3.5 3.5 0 0 0 0 7ZM2.5 20c.4-3.7 3-6 6.5-6s6.1 2.3 6.5 6M16 4.3a3.5 3.5 0 0 1 0 6.4M18 14.5c2 .8 3.2 2.7 3.5 5.5',
  todo: 'M4 6.5 6 8.5 9.5 4.5M13 6.5h7M4 16.5l2 2 3.5-4M13 16.5h7', money: 'M12 3c4 4.5 6.5 7.7 6.5 11a6.5 6.5 0 0 1-13 0C5.5 10.7 8 7.5 12 3ZM9 14.5a3 3 0 0 0 3 3', tables: 'M12 8a4 4 0 1 0 0 8 4 4 0 0 0 0-8ZM5 3.2a1.8 1.8 0 1 0 0 3.6 1.8 1.8 0 0 0 0-3.6ZM19 3.2a1.8 1.8 0 1 0 0 3.6 1.8 1.8 0 0 0 0-3.6ZM5 17.2a1.8 1.8 0 1 0 0 3.6 1.8 1.8 0 0 0 0-3.6ZM19 17.2a1.8 1.8 0 1 0 0 3.6 1.8 1.8 0 0 0 0-3.6Z',
  vendors: 'M4 9.5 5.5 4h13L20 9.5M4 9.5c0 3.3 5.3 3.3 5.3 0 0 3.3 5.4 3.3 5.4 0 0 3.3 5.3 3.3 5.3 0M5.5 12.5V20h13v-7.5', letters: 'M3.5 6h17v12.5h-17zM4 6.5l8 6.5 8-6.5', photos: 'M4 5h16v14H4zM4 16l5-5 4 4 2.5-2.5L20 17M15.5 9h.01', event: 'M12 4a8 8 0 1 0 0 16 8 8 0 0 0 0-16ZM8 12h.01M12 12h.01M16 12h.01',
  again: 'M19.5 12a7.5 7.5 0 1 1-2.3-5.4M19.5 3.500v4h-4', plus: 'M12 5v14M5 12h14', x: 'M6 6l12 12M18 6 6 18', check: 'M5 12.5l4.5 4.5L19 7', trash: 'M5 7h14M10 7V4.5h4V7M7 7l1 12.5h8L17 7', up: 'M12 19V5M6 11l6-6 6 6', down: 'M12 5v14M6 13l6 6 6-6', back: 'M19 12H5M11 6l-6 6 6 6', next: 'M5 12h14M13 6l6 6-6 6', copy: 'M9 9h11v11H9zM5 15H4V4h11v1', open: 'M14 4h6v6M20 4l-9 9M18 14v6H4V6h6', pen: 'M5 19l1-4L16 5l3 3L9 18l-4 1Z', look: 'M12 4a8 8 0 1 0 0 16c1.5 0 2-1 1.5-2.2-.6-1.5.3-2.8 2-2.8H18c1.2 0 2-1 2-2.5C20 7.5 16.5 4 12 4ZM8 11h.01M11 8h.01M15 8.5h.01', phone: 'M8 3h8v18H8zM11 18h2', call: 'M6.5 4 9 4.5 10 8.5 8 10c1 2.5 3.500 5 6 6l1.5-2 4 1 .5 2.5c0 1.5-1.5 2.5-3 2.5C10 19.5 4.5 14 4 7c0-1.5 1-3 2.5-3Z', wide: 'M3 5h18v11H3zM9 20h6', send: 'M4 12 20 5l-5 15-3.5-6L4 12Z', search: 'M10.5 4.5a6 6 0 1 0 0 12 6 6 0 0 0 0-12ZM15 15l5 5', gift: 'M4 9h16v4H4zM5.5 13v7h13v-7M12 9v11M12 9C9 9 7.5 7.5 8 6s3-1.5 4 3c1-4.5 3.5-4.5 4-3s-1 3-4 3',
};
export const Icon = ({ i, size = 22 }: { i: string; size?: number }) => <svg class="i" width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d={D[i]} /></svg>;
export const Pearl = () => <svg viewBox="0 0 40 40" aria-hidden="true" class="mark"><defs><radialGradient id="pearl" cx=".36" cy=".3" r=".78"><stop offset="0" stop-color="#fff" /><stop offset=".45" stop-color="#e8eff6" /><stop offset=".8" stop-color="#b9cee0" /><stop offset="1" stop-color="#d9c3a0" /></radialGradient></defs><circle cx="20" cy="20" r="18" fill="url(#pearl)" /><circle cx="20" cy="20" r="18.2" fill="none" stroke="#b58d52" stroke-width="1.6" /><ellipse cx="14.5" cy="12" rx="5.4" ry="3.4" fill="#fff" transform="rotate(-32 14.5 12)" /></svg>;
export const usd = (n: number) => `$${Math.round(n).toLocaleString('en-US')}`;
export const many = (n: number, one: string, more = `${one}s`) => `${n.toLocaleString('en-US')} ${n === 1 ? one : more}`;

// ── Fields ────────────────────────────────────────────────────────────
type InputProps = Omit<JSX.IntrinsicElements['input'], 'onInput' | 'value' | 'type' | 'required' | 'minLength'> & { label: string; value: string; set: (v: string) => void; hint?: string; quiet?: boolean; type?: 'text' | 'email' | 'tel' | 'url' | 'password'; need?: string; min?: number };
/** Text that saves as it is typed. The kind of text picks the keyboard on a phone; what's wrong with it is said by us. */
export function Field({ label, value, set: put, hint, quiet, class: cls, type = 'text', need, min, ...rest }: InputProps) {
  const id = useId(), [seen, setSeen] = useState(false), secret = type === 'password', kind = type === 'email' ? { inputMode: 'email', autocapitalize: 'off', spellcheck: false } : type === 'tel' ? { inputMode: 'tel' } : type === 'url' ? { inputMode: 'url', autocapitalize: 'off', spellcheck: false } : {};
  const input = <input {...(kind as object)} {...({ ...rest, type: secret && !seen ? 'password' : 'text' } as object)} id={id} class={secret ? '' : 'input'} value={value} data-need={need} data-kind={type === 'email' ? 'email' : undefined} data-min={min} aria-required={need ? true : undefined} aria-describedby={hint ? `${id}h` : undefined} onInput={(e) => put(e.currentTarget.value)} />;
  return <div class={`f ${cls ?? ''}`}><label for={id} class={quiet ? 'sr' : ''}>{label}</label>{secret ? <div class="input with">{input}<button type="button" class="show" aria-pressed={seen} onClick={() => setSeen(!seen)}>{seen ? 'Hide' : 'Show'}</button></div> : input}{hint && <small id={`${id}h`}>{hint}</small>}</div>;
}
/** A form that says what is missing in our own words. */
export const Form = ({ send, children, class: cls = 'stack' }: { send: (e: Event) => void; children: ComponentChildren; class?: string }) => <form class={cls} noValidate onSubmit={(e) => { e.preventDefault(); if (check(e.currentTarget)) send(e); }}>{children}</form>;
export function Words({ label, value, set: put, rows = 3, placeholder, quiet, max = 2000 }: { label: string; value: string; set: (v: string) => void; rows?: number; placeholder?: string; quiet?: boolean; max?: number }) {
  const id = useId();
  return <div class="f"><label for={id} class={quiet ? 'sr' : ''}>{label}</label><textarea id={id} class="input" rows={rows} maxLength={max} value={value} placeholder={placeholder} onInput={(e) => put(e.currentTarget.value)} /></div>;
}
/** Money typed the way people type it. Whole dollars unless cents are given. */
export function Cash({ label, value, set: put, quiet }: { label: string; value: number | null; set: (v: number | null) => void; quiet?: boolean }) {
  const [text, setText] = useState<string | null>(null), shown = value === null ? '' : value.toLocaleString('en-US', { maximumFractionDigits: 2 });
  return <Field class="cash" label={label} quiet={quiet} inputMode="decimal" placeholder="0" value={text ?? shown} onFocus={(e) => { setText(shown); const t = e.currentTarget; requestAnimationFrame(() => t.select()); }} onBlur={() => setText(null)} set={(v) => { setText(v); const n = parseFloat(v.replace(/[^\d.]/g, '')); put(v.trim() && Number.isFinite(n) ? n : null); }} />;
}
/** A row of choices under one piece of glass that slides to the one you pick. */
export function Pick<T extends string>({ label, value, set: put, options, small }: { label: string; value: T; set: (v: T) => void; options: [T, ComponentChildren][]; small?: boolean }) {
  const box = useRef<HTMLDivElement>(null), n = options.findIndex(([v]) => v === value);
  useEffect(() => { const el = box.current, b = el?.querySelectorAll<HTMLElement>('button')[n]; if (!el || !b) return; const fit = () => { el.style.setProperty('--x', `${b.offsetLeft}px`); el.style.setProperty('--w', `${b.offsetWidth}px`); }; fit(); const o = new ResizeObserver(fit); o.observe(el); return () => o.disconnect(); }, [n, options.length]);
  return <div class={`pick${small ? ' small' : ''}`} role="radiogroup" aria-label={label} ref={box} onKeyDown={arrows}>{options.map(([v, text]) => <button type="button" role="radio" aria-checked={v === value} tabIndex={v === value ? 0 : -1} onClick={() => put(v)}>{text}</button>)}</div>;
}

// ── Sheets ────────────────────────────────────────────────────────────
export function Sheet({ title, close, children, wide }: { title: string; close: () => void; children: ComponentChildren; wide?: boolean }) {
  const ref = useRef<HTMLDialogElement>(null);
  useEffect(() => { const d = ref.current!; if (!d.open) d.showModal(); return () => d.close(); }, []);
  return <dialog class={`sheet${wide ? ' wide' : ''}`} ref={ref} aria-label={title} onCancel={(e) => { e.preventDefault(); close(); }} onMouseDown={(e) => { if (e.target === ref.current) close(); }}>
    <div class="in"><header><h2>{title}</h2><button type="button" class="round" aria-label="Close" onClick={close}><Icon i="x" /></button></header>{children}</div>
  </dialog>;
}
export async function copy(text: string, said = 'Link copied.') { try { await navigator.clipboard.writeText(text); tell(said); } catch { tell(`Copy this: ${text}`, { for: 20000 }); } }

/** Sign up or in without leaving the page or losing anything on it. */
function SignSheet() {
  const { sign, google } = S, [mode, setMode] = useState<'signup' | 'login'>('signup'), [err, setErr] = useState(''), [busy, setBusy] = useState(false), [f, setF] = useState({ name: '', email: '', password: '' });
  if (!sign) return null;
  const go = async () => {
    setBusy(true); setErr('');
    try { await call(`/api/auth/${mode}`, 'POST', f); const me = await call<{ user: typeof S.user }>('/api/auth/me'); const { then } = sign; set({ user: me.user, sign: null }); then(); }
    catch (x) { setErr((x as Error).message); if ((x as CallError).data?.exists) setMode('login'); } finally { setBusy(false); }
  };
  const here = location.pathname + location.search;
  return <Sheet title={mode === 'signup' ? 'Keep this' : 'Welcome back'} close={() => set({ sign: null })}>
    <p class="lead">{sign.why}</p>
    {google && <><a class="btn line big full" href={`/api/auth/google?next=${encodeURIComponent(here)}`}>Continue with Google</a><p class="or">or</p></>}
    <Form send={go}>
      {mode === 'signup' && <Field label="Your name" autocomplete="name" value={f.name} set={(name) => setF({ ...f, name })} />}
      <Field label="Email" type="email" need="We need an address to sign you in with." autocomplete="email" value={f.email} set={(email) => setF({ ...f, email })} />
      <Field label="Password" type="password" need="Choose a password." min={mode === 'signup' ? 8 : 0} autocomplete={mode === 'signup' ? 'new-password' : 'current-password'} value={f.password} set={(password) => setF({ ...f, password })} hint={mode === 'signup' ? 'At least 8 characters.' : undefined} />
      {err && <p class="bad" role="alert">{err}</p>}
      <button class="btn big full" disabled={busy}>{mode === 'signup' ? 'Make an account' : 'Sign in'}</button>
    </Form>
    <p class="mid"><button type="button" class="linkish" onClick={() => { setErr(''); setMode(mode === 'signup' ? 'login' : 'signup'); }}>{mode === 'signup' ? 'I already have an account' : 'I need an account'}</button></p>
    {mode === 'signup' && <p class="mid fine">By making one you agree to the <a href="/terms" target="_blank">terms</a> and <a href="/privacy" target="_blank">privacy page</a>.</p>}
  </Sheet>;
}
export async function buy(plan: string) { try { const { url } = await call<{ url: string }>('/api/billing/checkout', 'POST', { plan, next: location.pathname + location.search }); location.assign(url); } catch (err) { trouble(err, () => buy(plan)); } }
function UpgradeSheet() {
  const { upgrade } = S, [busy, setBusy] = useState(false); if (!upgrade) return null;
  const p = PLANS[upgrade.plan as PlanId] ?? PLANS.pro;
  return <Sheet title="Room for more" close={() => set({ upgrade: null })}>
    <p class="lead">{upgrade.text}</p>
    <div class="offer"><strong>{p.name}</strong><span class="n">{usd(upgrade.price ?? p.price)}</span><span>One payment. No subscription.</span></div>
    <button class="btn big full" disabled={busy} onClick={() => { setBusy(true); buy(p.id).finally(() => setBusy(false)); }}>Get {p.name}</button>
    <p class="mid"><a href="/pricing" target="_blank">See what’s in each plan</a></p>
  </Sheet>;
}
export function Overlays() {
  const { note, sign, upgrade } = useStore();
  return <>{sign && <SignSheet />}{upgrade && <UpgradeSheet />}
    <div class="notes" role="status" aria-live="polite">{note && <p key={note.id} class={note.bad ? 'note bad' : 'note'}>{note.text}{note.act && <button type="button" onClick={note.act[1]}>{note.act[0]}</button>}</p>}</div></>;
}
export function Saved() {
  const { save, book, user } = useStore();
  const text = save === 'offline' ? 'Not saved yet' : save === 'saving' ? 'Saving' : book.id ? 'Saved' : user ? '' : book.site.a ? 'Kept in this browser' : '';
  return <span class="saved" data-s={save} role="status">{text && <><i />{text}</>}</span>;
}

// ── "Write it for me" ─────────────────────────────────────────────────
export function Writer({ job, ask, take, label = 'Write it for me' }: { job: Job; ask: string; take: (text: string) => void; label?: string }) {
  const [on, setOn] = useState(false), [words, setWords] = useState(''), [busy, setBusy] = useState(false), [out, setOut] = useState<string[]>([]);
  const go = () => signedIn('Writing help needs an account, so it knows who’s asking. Everything here comes with you.', async () => {
    setBusy(true);
    try { const clean = JSON.parse(JSON.stringify(S.book.site), (_, v) => (typeof v === 'string' && v.startsWith('data:') ? '' : v)); setOut((await call<{ versions: string[] }>('/api/write', 'POST', { job, words, site: clean })).versions); } catch (err) { trouble(err, go); } finally { setBusy(false); }
  });
  if (!on) return <button type="button" class="helper" onClick={() => setOn(true)}><Icon i="pen" size={18} />{label}</button>;
  return <div class="writer">
    {!out.length ? <><Words label={ask} value={words} set={setWords} rows={3} /><div class="row"><button type="button" class="btn small" disabled={busy} onClick={go}>{busy ? 'Writing' : 'Write three versions'}</button><button type="button" class="linkish" onClick={() => setOn(false)}>Never mind</button></div>{busy && <span class="drip" aria-hidden="true"><i /><i /><i /></span>}</>
      : <><p class="fine">Pick one. You can change it after.</p>{out.map((v, i) => <button type="button" class="version" style={`--n:${i}`} onClick={() => { take(v); setOut([]); setOn(false); setWords(''); }}>{v}</button>)}<div class="row"><button type="button" class="linkish" onClick={go} disabled={busy}>{busy ? 'Writing' : 'Three more'}</button><button type="button" class="linkish" onClick={() => { setOut([]); setOn(false); }}>None of these</button></div></>}
  </div>;
}
export const dayWords = (d: string) => fmt(d, { month: 'long', day: 'numeric', year: 'numeric' });
