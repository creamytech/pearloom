import { useEffect, useRef } from 'preact/hooks';
import type { Site } from '../../lib/site';
import type { Phase } from '../../looks/phase';
import { S, site as patch, tell } from '../store';

/** "story.2.title" → the change that makes to a site. */
export function edited(s: Site, path: string, value: string): Partial<Site> {
  const [k, i, f] = path.split('.') as [keyof Site, string?, string?];
  if (i === undefined) return { [k]: value } as Partial<Site>;
  const rows = s[k] as unknown as Record<string, string>[];
  return rows[+i] ? ({ [k]: rows.map((r, n) => (n === +i ? { ...r, [f!]: value } : r)) } as Partial<Site>) : {};
}
export interface LiveApi { go: (id: string) => void; from: (x: number, y: number) => void }

/** The real page, drawn by the server from the draft and swapped in without
 *  a flicker: a second frame loads behind, then takes the first one's place. */
export function Live({ site, phase, phone, openPart, api }: { site: Site; phase: Phase; phone: boolean; openPart: (id: string) => void; api: { current: LiveApi | null } }) {
  const box = useRef<HTMLDivElement>(null), me = useRef({ y: 0, busy: false, wait: false, timer: 0, shot: null as AbortController | null, last: '', look: '', blobs: new Map<string, string>(), at: null as null | [number, number], phase, go: '' }).current;
  me.phase = phase;
  const front = () => box.current?.querySelector<HTMLIFrameElement>('iframe:last-of-type:not(.next)') ?? box.current?.querySelector('iframe') ?? null;
  const say = (m: object, f = front()) => f?.contentWindow?.postMessage({ pl: 1, ...m }, '*');

  async function draw() {
    if (me.busy) { me.wait = true; return; }
    const photos: string[] = [], json = JSON.stringify({ site: S.book.site }, (_, v) => (typeof v === 'string' && v.startsWith('data:') ? `/__p/${photos.push(v) - 1}` : v));
    if (json === me.last) return;
    me.shot?.abort(); const shot = (me.shot = new AbortController());
    try {
      const res = await fetch('/preview', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: json, signal: shot.signal });
      if (!res.ok) { tell(await res.text(), { bad: true }); return; }
      const html = (await res.text()).replace(/\/__p\/(\d+)/g, (_, n) => { const d = photos[+n]; if (!d) return ''; if (!me.blobs.has(d)) { const [h, b] = d.split(','), bin = atob(b), u = new Uint8Array(bin.length); for (let i = 0; i < bin.length; i++) u[i] = bin.charCodeAt(i); me.blobs.set(d, URL.createObjectURL(new Blob([u], { type: /data:([^;]+)/.exec(h)![1] }))); } return me.blobs.get(d)!; });
      if (shot.signal.aborted || !box.current) return;
      me.last = json;
      const look = S.book.site.look + S.book.site.colorway, turn = !!me.look && look !== me.look; me.look = look;
      box.current.querySelectorAll('.next').forEach((x) => x.remove());
      const next = document.createElement('iframe'); next.title = 'Your site'; next.className = turn ? 'next turn' : 'next'; next.srcdoc = html;
      const r = box.current.getBoundingClientRect(), [x, y] = me.at ?? [r.left + r.width / 2, r.top]; next.style.setProperty('--ox', `${x - r.left}px`); next.style.setProperty('--oy', `${y - r.top}px`);
      next.addEventListener('load', () => {
        if (!next.isConnected) return;
        const w = next.contentWindow!; w.scrollTo({ top: me.y, behavior: 'instant' }); if (me.phase !== 'before') say({ t: 'phase', phase: me.phase, quiet: true }, next);
        const old = [...box.current!.querySelectorAll('iframe')].filter((f) => f !== next);
        requestAnimationFrame(() => requestAnimationFrame(() => { next.classList.add('in'); setTimeout(() => { old.forEach((f) => f.remove()); next.className = ''; if (me.go) { say({ t: 'go', id: me.go }); me.go = ''; } }, turn ? 760 : 40); }));
      });
      box.current.append(next);
    } catch (err) { if ((err as Error).name !== 'AbortError') { clearTimeout(me.timer); me.timer = window.setTimeout(draw, 3000); } }
  }
  useEffect(() => { clearTimeout(me.timer); me.timer = window.setTimeout(draw, me.last ? 170 : 0); }, [site]);
  useEffect(() => { say({ t: 'phase', phase }); }, [phase]);
  useEffect(() => {
    api.current = { go: (id) => { say({ t: 'go', id }); me.go = id; }, from: (x, y) => { me.at = [x, y]; } };
    const on = (e: MessageEvent) => {
      if (!e.data?.pl || ![...(box.current?.querySelectorAll('iframe') ?? [])].some((f) => f.contentWindow === e.source)) return;
      const m = e.data as { t: string; path: string; value: string; id: string; on: boolean; y: number; words: boolean };
      if (e.source === front()?.contentWindow && m.t === 'scroll') me.y = m.y;
      if (m.t === 'busy') { me.busy = m.on; if (!m.on && me.wait) { me.wait = false; draw(); } }
      if (m.t === 'edit') { me.wait = true; patch(edited(S.book.site, m.path, m.value)); }
      if (m.t === 'part' && m.id && !m.words) openPart(m.id);
    };
    addEventListener('message', on); return () => { removeEventListener('message', on); me.blobs.forEach((u) => URL.revokeObjectURL(u)); me.blobs.clear(); };
  }, []);
  return <div class={`live${phone ? ' phone' : ''}`}><div class="frame" ref={box} /></div>;
}
