/**
 * Every control in Pearloom, drawn by us. Nothing here opens a browser menu,
 * calendar or slider, so it looks and behaves the same on every phone and
 * computer. The one thing no website can redraw is the device's own photo
 * library and keyboard.
 */
import type { ComponentChildren, RefObject } from 'preact';
import { useEffect, useId, useLayoutEffect, useMemo, useRef, useState } from 'preact/hooks';
import { fmt, shiftDays } from '../lib/dates';
import { dateIn } from '../lib/sentence';

const Chevron = () => <svg class="chev" width="14" height="14" viewBox="0 0 14 14" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="m3 5 4 4 4-4" /></svg>;
const Tick = () => <svg class="tick" width="16" height="16" viewBox="0 0 16 16" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="m3 8.5 3.2 3.2L13 5" /></svg>;
const Arrow = ({ back }: { back?: boolean }) => <svg width="18" height="18" viewBox="0 0 18 18" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d={back ? 'm11 4-5 5 5 5' : 'm7 4 5 5-5 5'} /></svg>;

/** A glass panel that hangs off a control. It sits above everything, so nothing can cut it off; on a phone it rises from the bottom. */
export function Hang({ from, close, children, label, role = 'dialog', wide, id }: { from: RefObject<HTMLElement | null>; close: () => void; children: ComponentChildren; label: string; role?: 'dialog' | 'listbox'; wide?: number; id?: string }) {
  const ref = useRef<HTMLDivElement>(null);
  useLayoutEffect(() => {
    const el = ref.current!, home = from.current!; el.showPopover?.();
    const place = () => {
      if (innerWidth < 620) { el.dataset.low = ''; el.style.cssText = ''; return; } delete el.dataset.low;
      const r = home.getBoundingClientRect(), w = Math.max(r.width, wide ?? 0, 180), h = el.scrollHeight, below = innerHeight - r.bottom - 16, up = below < Math.min(h, 260) && r.top > below, room = Math.max(160, Math.min(up ? r.top - 16 : below, 420));
      el.style.width = `${w}px`; el.style.maxHeight = `${room}px`; el.style.left = `${Math.max(10, Math.min(r.left, innerWidth - w - 10))}px`; el.style.top = up ? 'auto' : `${r.bottom + 8}px`; el.style.bottom = up ? `${innerHeight - r.top + 8}px` : 'auto'; el.dataset.up = up ? '1' : '';
    };
    place(); const out = (e: Event) => { const t = e.target as Node; if (!el.contains(t) && !home.contains(t)) close(); }, key = (e: KeyboardEvent) => { if (e.key === 'Escape') { e.stopPropagation(); e.preventDefault(); close(); home.focus(); } };
    document.addEventListener('pointerdown', out, true); document.addEventListener('focusin', out); document.addEventListener('keydown', key, true); addEventListener('scroll', place, true); addEventListener('resize', place);
    return () => { document.removeEventListener('pointerdown', out, true); document.removeEventListener('focusin', out); document.removeEventListener('keydown', key, true); removeEventListener('scroll', place, true); removeEventListener('resize', place); };
  }, []);
  return <div class="hang glass" popover="manual" ref={ref} role={role} aria-label={label} id={id}>{children}</div>;
}

export interface Option<T extends string> { value: T; label: string; note?: string; group?: string }
/** Pick one from a list. Type to jump, arrows to move. */
export function Choose<T extends string>({ label, value, set, options, quiet, placeholder = 'Choose', class: cls, face, wide }: { label: string; value: T | ''; set: (v: T) => void; options: Option<T>[]; quiet?: boolean; placeholder?: string; class?: string; face?: ComponentChildren; wide?: number }) {
  const id = useId(), btn = useRef<HTMLButtonElement>(null), list = useRef<HTMLUListElement>(null), [open, setOpen] = useState(false), [at, setAt] = useState(0), word = useRef(''), clock = useRef(0), long = options.length > 14, [find, setFind] = useState('');
  const shown = find ? options.filter((o) => `${o.label} ${o.note ?? ''} ${o.group ?? ''}`.toLowerCase().includes(find.toLowerCase())) : options, now = options.find((o) => o.value === value);
  const start = () => { setFind(''); setAt(Math.max(0, options.findIndex((o) => o.value === value))); setOpen(true); }, stop = () => setOpen(false), take = (o?: Option<T>) => { if (o) set(o.value); stop(); btn.current?.focus(); };
  useEffect(() => { if (open) list.current?.querySelector('[data-at]')?.scrollIntoView({ block: 'nearest' }); }, [at, open, find]);
  const keys = (e: KeyboardEvent) => {
    if (!open) { if (['ArrowDown', 'ArrowUp', 'Enter', ' '].includes(e.key)) { e.preventDefault(); start(); } return; }
    const go = (n: number) => { e.preventDefault(); setAt(Math.max(0, Math.min(shown.length - 1, n))); };
    if (e.key === 'ArrowDown') go(at + 1); else if (e.key === 'ArrowUp') go(at - 1); else if (e.key === 'Home' && !long) go(0); else if (e.key === 'End' && !long) go(shown.length - 1); else if (e.key === 'Enter' || (e.key === ' ' && !long)) { e.preventDefault(); take(shown[at]); } else if (e.key === 'Tab') stop();
    else if (!long && e.key.length === 1) { clearTimeout(clock.current); word.current += e.key.toLowerCase(); clock.current = window.setTimeout(() => { word.current = ''; }, 600); const n = options.findIndex((o) => o.label.toLowerCase().startsWith(word.current)); if (n >= 0) setAt(n); }
  };
  let group = '';
  return <div class={`f ${cls ?? ''}`}>
    <span id={`${id}l`} class={quiet || face ? 'sr' : 'l'}>{label}</span>
    <button type="button" ref={btn} class={face ? 'face' : 'input choose'} role="combobox" aria-haspopup="listbox" aria-expanded={open} aria-controls={`${id}p`} aria-labelledby={`${id}l ${id}v`} aria-activedescendant={open && !long ? `${id}-${at}` : undefined} onClick={() => (open ? stop() : start())} onKeyDown={long && open ? undefined : keys}>
      <span id={`${id}v`} class={now ? '' : 'none'}>{face ?? now?.label ?? placeholder}</span><Chevron />
    </button>
    {open && <Hang from={btn} close={stop} label={label} wide={wide}>
      {long && <input class="seek" placeholder="Find" aria-label={`Find in ${label}`} role="combobox" aria-expanded="true" aria-controls={`${id}p`} aria-activedescendant={`${id}-${at}`} autocomplete="off" spellcheck={false} value={find} ref={(el) => { if (el && innerWidth > 620 && document.activeElement !== el) el.focus({ preventScroll: true }); }} onInput={(e) => { setFind(e.currentTarget.value); setAt(0); }} onKeyDown={keys} />}
      <ul id={`${id}p`} role="listbox" aria-label={label} ref={list}>{shown.map((o, i) => { const head = o.group && o.group !== group ? (group = o.group) : ''; return <>{head && <li role="presentation" class="head">{head}</li>}<li role="option" id={`${id}-${i}`} aria-selected={o.value === value} data-at={i === at ? '' : undefined} onPointerMove={() => i !== at && setAt(i)} onClick={() => take(o)}><span>{o.label}{o.note && <small>{o.note}</small>}</span>{o.value === value && <Tick />}</li></>; })}{!shown.length && <li role="presentation" class="head">Nothing called that</li>}</ul>
    </Hang>}
  </div>;
}

const MONTHS = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'], pad = (n: number) => String(n).padStart(2, '0');
const today = () => { const d = new Date(); return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`; };
/** A month you can page through, with the days that matter marked. */
export function Calendar({ value, set, marks }: { value: string; set: (iso: string) => void; marks?: Record<string, string> }) {
  const [at, setAt] = useState(value || today()), [years, setYears] = useState(false), grid = useRef<HTMLDivElement>(null), moved = useRef(false), [y, m] = at.split('-').map(Number);
  const lead = new Date(Date.UTC(y, m - 1, 1)).getUTCDay(), days = new Date(Date.UTC(y, m, 0)).getUTCDate(), to = (yy: number, mm: number) => { const d = new Date(Date.UTC(yy, mm - 1, 1)), last = new Date(Date.UTC(d.getUTCFullYear(), d.getUTCMonth() + 1, 0)).getUTCDate(); setAt(`${d.getUTCFullYear()}-${pad(d.getUTCMonth() + 1)}-${pad(Math.min(Number(at.slice(8)), last))}`); };
  useEffect(() => { if (moved.current) grid.current?.querySelector<HTMLElement>('[tabindex="0"]')?.focus(); moved.current = false; }, [at]);
  const keys = (e: KeyboardEvent) => { const by: Record<string, number> = { ArrowLeft: -1, ArrowRight: 1, ArrowUp: -7, ArrowDown: 7 }; if (by[e.key]) { e.preventDefault(); moved.current = true; setAt(shiftDays(at, by[e.key])); } else if (e.key === 'PageUp' || e.key === 'PageDown') { e.preventDefault(); moved.current = true; to(y, m + (e.key === 'PageUp' ? -1 : 1)); } };
  return <div class="cal">
    <header><button type="button" class="turn" aria-label="Month before" onClick={() => to(y, m - 1)}><Arrow back /></button><button type="button" class="month" aria-expanded={years} onClick={() => setYears(!years)} aria-live="polite">{MONTHS[m - 1]} {y}<Chevron /></button><button type="button" class="turn" aria-label="Month after" onClick={() => to(y, m + 1)}><Arrow /></button></header>
    {years ? <div class="far"><div class="ys">{Array.from({ length: 6 }, (_, i) => new Date().getFullYear() - 1 + i).map((n) => <button type="button" aria-pressed={n === y} onClick={() => to(n, m)}>{n}</button>)}</div><div class="ms">{MONTHS.map((n, i) => <button type="button" aria-pressed={i === m - 1} onClick={() => { to(y, i + 1); setYears(false); }}>{n.slice(0, 3)}</button>)}</div></div>
      : <div class="days" role="grid" aria-label={`${MONTHS[m - 1]} ${y}`} ref={grid} onKeyDown={keys}><div role="row">{['S', 'M', 'T', 'W', 'T', 'F', 'S'].map((d, i) => <span role="columnheader" aria-label={['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'][i]}>{d}</span>)}</div>
        {Array.from({ length: Math.ceil((lead + days) / 7) }, (_, w) => <div role="row">{Array.from({ length: 7 }, (_, d) => { const n = w * 7 + d - lead + 1; if (n < 1 || n > days) return <i role="gridcell" />; const iso = `${y}-${pad(m)}-${pad(n)}`; return <button type="button" role="gridcell" tabIndex={iso === at ? 0 : -1} aria-selected={iso === value} aria-current={iso === today() ? 'date' : undefined} aria-label={fmt(iso, { weekday: 'long', month: 'long', day: 'numeric' }) + (marks?.[iso] ? `, ${marks[iso]}` : '')} data-mark={marks?.[iso] ? '' : undefined} onClick={() => set(iso)}>{n}</button>; })}</div>)}</div>}
  </div>;
}
/** A day: type it any way you'd say it, or pick it. */
export function Day({ label, value, set, quiet, hint, placeholder = 'June 12, or pick it' }: { label: string; value: string; set: (iso: string) => void; quiet?: boolean; hint?: string; placeholder?: string }) {
  const id = useId(), box = useRef<HTMLDivElement>(null), [open, setOpen] = useState(false), [text, setText] = useState<string | null>(null), said = value ? fmt(value, { weekday: 'short', month: 'long', day: 'numeric', year: 'numeric' }) : '', [lost, setLost] = useState(false);
  const read = () => { if (text === null) return; const t = text.trim(), d = t ? dateIn(t, new Date())?.[0] : ''; if (d !== undefined) { set(d ?? ''); setLost(false); } else setLost(true); setText(null); };
  return <div class="f"><label for={id} class={quiet ? 'sr' : 'l'}>{label}</label>
    <div class="input with" ref={box}><input id={id} autocomplete="off" value={text ?? said} placeholder={placeholder} aria-describedby={lost || hint ? `${id}h` : undefined} onFocus={(e) => { const t = e.currentTarget; requestAnimationFrame(() => t.select()); }} onInput={(e) => setText(e.currentTarget.value)} onBlur={read} onKeyDown={(e) => { if (e.key === 'Enter' && text !== null) { e.preventDefault(); read(); } if (e.key === 'ArrowDown') { e.preventDefault(); setOpen(true); } }} />
      <button type="button" class="open" aria-label={`${label}: open the calendar`} aria-expanded={open} onClick={() => setOpen(!open)}><svg width="20" height="20" viewBox="0 0 20 20" fill="none" stroke="currentColor" stroke-width="1.4" stroke-linecap="round" aria-hidden="true"><rect x="2.8" y="4" width="14.4" height="13" rx="3" /><path d="M3 8h14M7 2.5V5M13 2.5V5" /></svg></button></div>
    {(lost || hint) && <small id={`${id}h`} role={lost ? 'alert' : undefined}>{lost ? 'That didn’t read as a date. Try “June 12”.' : hint}</small>}
    {open && <Hang from={box} close={() => setOpen(false)} label={label} wide={320}><Calendar value={value} set={(d) => { set(d); setText(null); setLost(false); setOpen(false); }} />{value && <button type="button" class="linkish clear" onClick={() => { set(''); setOpen(false); }}>No date yet</button>}</Hang>}
  </div>;
}

export const sayTime = (v: string): string | null => { const m = /^\s*(\d{1,2})(?::?([0-5]\d))?\s*([ap])?\.?m?\.?\s*$/i.exec(v); if (/^\s*noon\s*$/i.test(v)) return '12:00 PM'; if (!m || +m[1] > 23) return null; const h = +m[1], pm = m[3] ? m[3].toLowerCase() === 'p' : h >= 12 || h < 8; return `${h % 12 || 12}:${m[2] ?? '00'} ${pm ? 'PM' : 'AM'}`; };
const TIMES = Array.from({ length: 48 }, (_, i) => { const h = (Math.floor(i / 2) + 7) % 24; return `${h % 12 || 12}:${i % 2 ? '30' : '00'} ${h < 12 ? 'AM' : 'PM'}`; });
/** A time: "4", "4pm", "16:30", or from the list. */
export function Time({ label, value, set, quiet }: { label: string; value: string; set: (v: string) => void; quiet?: boolean }) {
  const id = useId(), box = useRef<HTMLDivElement>(null), list = useRef<HTMLUListElement>(null), [open, setOpen] = useState(false), near = Math.max(0, TIMES.indexOf(sayTime(value) ?? (value ? '' : '4:00 PM')));
  useEffect(() => { if (open) list.current?.children[near]?.scrollIntoView({ block: 'center' }); }, [open]);
  return <div class="f"><label for={id} class={quiet ? 'sr' : 'l'}>{label}</label>
    <div class="input with" ref={box}><input id={id} autocomplete="off" value={value} placeholder="4:00 PM" onInput={(e) => set(e.currentTarget.value)} onBlur={(e) => { const t = sayTime(e.currentTarget.value); if (t) set(t); }} onKeyDown={(e) => { if (e.key === 'ArrowDown') { e.preventDefault(); setOpen(true); } }} />
      <button type="button" class="open" aria-label={`${label}: pick a time`} aria-expanded={open} onClick={() => setOpen(!open)}><svg width="20" height="20" viewBox="0 0 20 20" fill="none" stroke="currentColor" stroke-width="1.4" stroke-linecap="round" aria-hidden="true"><circle cx="10" cy="10" r="7.2" /><path d="M10 5.8V10l2.8 1.8" /></svg></button></div>
    {open && <Hang from={box} close={() => setOpen(false)} label={label}><ul role="listbox" aria-label={label} ref={list}>{TIMES.map((t, i) => <li role="option" tabIndex={-1} aria-selected={t === value} data-at={i === near ? '' : undefined} onClick={() => { set(t); setOpen(false); }}>{t}</li>)}</ul></Hang>}
  </div>;
}

export function Check({ label, on, set, children, bare, class: cls }: { label?: string; on: boolean; set: (v: boolean) => void; children?: ComponentChildren; bare?: boolean; class?: string }) {
  return <button type="button" role="checkbox" aria-checked={on} aria-label={bare ? label : undefined} class={`check ${cls ?? ''}`} onClick={() => set(!on)}><i><Tick /></i>{!bare && <span>{children ?? label}</span>}</button>;
}
export function Switch({ label, on, set, hint }: { label: string; on: boolean; set: (v: boolean) => void; hint?: string }) {
  const id = useId(); return <button type="button" role="switch" aria-checked={on} aria-labelledby={`${id}l`} aria-describedby={hint ? `${id}h` : undefined} class="toggle" onClick={() => set(!on)}><span class="track"><i /></span><span><span id={`${id}l`}>{label}</span>{hint && <small id={`${id}h`}>{hint}</small>}</span></button>;
}
/** A slider: drag anywhere on it, or use the arrows. */
export function Slide({ label, value, set, min = 0, max = 100, step = 1, say = String, quiet }: { label: string; value: number; set: (n: number) => void; min?: number; max?: number; step?: number; say?: (n: number) => string; quiet?: boolean }) {
  const id = useId(), bar = useRef<HTMLDivElement>(null), held = useRef(false), put = (n: number) => set(Math.max(min, Math.min(max, Math.round(n / step) * step))), from = (x: number) => { const r = bar.current!.getBoundingClientRect(); put(min + ((x - r.left - 21) / (r.width - 42)) * (max - min)); };
  const keys = (e: KeyboardEvent) => { const by: Record<string, number> = { ArrowLeft: -step, ArrowDown: -step, ArrowRight: step, ArrowUp: step, PageDown: -step * 10, PageUp: step * 10 }; if (by[e.key]) { e.preventDefault(); put(value + by[e.key]); } else if (e.key === 'Home') { e.preventDefault(); put(min); } else if (e.key === 'End') { e.preventDefault(); put(max); } };
  return <div class="f"><span class={quiet ? 'sr' : 'l'} id={id}>{label}</span><div class="slide" ref={bar} role="slider" tabIndex={0} aria-labelledby={id} aria-valuemin={min} aria-valuemax={max} aria-valuenow={value} aria-valuetext={say(value)} style={`--p:${(value - min) / (max - min)}`} onKeyDown={keys}
    onPointerDown={(e) => { held.current = true; e.currentTarget.setPointerCapture(e.pointerId); from(e.clientX); }} onPointerMove={(e) => held.current && from(e.clientX)} onPointerUp={() => { held.current = false; }} onPointerCancel={() => { held.current = false; }}><i /></div></div>;
}
export function Count({ label, value, set, min = 0, max = 999, quiet }: { label: string; value: number; set: (n: number) => void; min?: number; max?: number; quiet?: boolean }) {
  const id = useId(), put = (n: number) => set(Math.max(min, Math.min(max, n)));
  return <div class="f"><label for={id} class={quiet ? 'sr' : 'l'}>{label}</label><div class="count"><button type="button" aria-label={`Fewer: ${label}`} disabled={value <= min} onClick={() => put(value - 1)}>−</button><input id={id} inputMode="numeric" autocomplete="off" value={value} onInput={(e) => { const n = parseInt(e.currentTarget.value.replace(/\D/g, ''), 10); if (Number.isFinite(n)) put(n); }} /><button type="button" aria-label={`More: ${label}`} disabled={value >= max} onClick={() => put(value + 1)}>+</button></div></div>;
}
/** Files: drop them, or press to look through the device. */
export function Files({ label, note, take, accept = 'image/*', many, busy, class: cls, children }: { label: string; note?: string; take: (f: File[]) => void; accept?: string; many?: boolean; busy?: boolean; class?: string; children?: ComponentChildren }) {
  const input = useRef<HTMLInputElement>(null), [over, setOver] = useState(false), ok = useMemo(() => accept.split(',').map((a) => a.trim()), [accept]);
  const fits = (f: File) => ok.some((a) => (a.startsWith('.') ? f.name.toLowerCase().endsWith(a) : a.endsWith('/*') ? f.type.startsWith(a.slice(0, -1)) : f.type === a));
  return <button type="button" class={`drop ${cls ?? ''}`} data-over={over ? '' : undefined} aria-busy={busy} onClick={() => input.current?.click()} onDragOver={(e) => { e.preventDefault(); setOver(true); }} onDragLeave={() => setOver(false)} onDrop={(e) => { e.preventDefault(); setOver(false); const f = [...(e.dataTransfer?.files ?? [])].filter(fits); if (f.length) take(many ? f : f.slice(0, 1)); }}>
    {children ?? <><svg width="26" height="26" viewBox="0 0 26 26" fill="none" stroke="currentColor" stroke-width="1.4" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M13 17V5M8.500 9 13 4.500 17.500 9M4.500 16v3.500a2 2 0 0 0 2 2h13a2 2 0 0 0 2-2V16" /></svg><span>{busy ? 'One moment' : label}{note && <small>{note}</small>}</span></>}
    <input ref={input} type="file" hidden tabIndex={-1} accept={accept} multiple={many} onClick={(e) => e.stopPropagation()} onChange={(e) => { const f = [...(e.currentTarget.files ?? [])]; e.currentTarget.value = ''; if (f.length) take(f); }} />
  </button>;
}

/** Text with a few likely answers underneath. */
export function Suggest({ label, value, set, options, placeholder, hint }: { label: string; value: string; set: (v: string) => void; options: string[]; placeholder?: string; hint?: string }) {
  const id = useId(), box = useRef<HTMLInputElement>(null), [open, setOpen] = useState(false), [at, setAt] = useState(-1), q = value.trim().toLowerCase(), shown = options.filter((o) => o.toLowerCase() !== q && (!q || o.toLowerCase().includes(q))).slice(0, 8), up = open && shown.length > 0;
  const take = (v: string) => { set(v); setOpen(false); setAt(-1); };
  return <div class="f"><label for={id} class="l">{label}</label><input id={id} ref={box} class="input" role="combobox" aria-expanded={up} aria-controls={`${id}p`} aria-activedescendant={up && at >= 0 ? `${id}-${at}` : undefined} aria-describedby={hint ? `${id}h` : undefined} autocomplete="off" value={value} placeholder={placeholder} onFocus={() => setOpen(true)} onInput={(e) => { set(e.currentTarget.value); setOpen(true); setAt(-1); }}
    onKeyDown={(e) => { if (!up) return; if (e.key === 'ArrowDown' || e.key === 'ArrowUp') { e.preventDefault(); setAt((at + (e.key === 'ArrowDown' ? 1 : -1) + shown.length) % shown.length); } else if (e.key === 'Enter' && at >= 0) { e.preventDefault(); take(shown[at]); } }} />
    {hint && <small id={`${id}h`}>{hint}</small>}
    {up && <Hang from={box} close={() => setOpen(false)} label={label} role="listbox" id={`${id}p`}><ul>{shown.map((o, i) => <li role="option" id={`${id}-${i}`} aria-selected={false} data-at={i === at ? '' : undefined} onPointerDown={(e) => e.preventDefault()} onClick={() => take(o)}>{o}</li>)}</ul></Hang>}
  </div>;
}
/** Arrow keys move between the choices in a group, the way radio buttons do. */
export const arrows = (e: KeyboardEvent) => {
  const by = { ArrowRight: 1, ArrowDown: 1, ArrowLeft: -1, ArrowUp: -1 }[e.key]; if (!by) return;
  const all = [...(e.currentTarget as HTMLElement).querySelectorAll<HTMLElement>('[role=radio]')], i = all.indexOf(document.activeElement as HTMLElement); if (i < 0) return;
  e.preventDefault(); const next = all[(i + by + all.length) % all.length]; next.focus(); next.click();
};
/** A few choices that each need a sentence. */
export function Cards<T extends string>({ label, value, set, options }: { label: string; value: T; set: (v: T) => void; options: [T, string, string][] }) {
  const id = useId();
  return <div class="f"><span class="l" id={id}>{label}</span><div class="choices" role="radiogroup" aria-labelledby={id} onKeyDown={arrows}>{options.map(([v, l, d]) => <button type="button" role="radio" aria-checked={v === value} tabIndex={v === value ? 0 : -1} onClick={() => set(v)}><i /><span><strong>{l}</strong>{d}</span></button>)}</div></div>;
}
