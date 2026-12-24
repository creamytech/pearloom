import { useEffect, useRef } from 'preact/hooks';
import type { Site } from '../../lib/site';
import type { Phase } from '../../looks/phase';
import { sizeName } from '../../lib/shape';
import { S, site as patch, tell } from '../store';

/** "story.2.title" → the change that makes to a site. */
export function edited(s: Site, path: string, value: string): Partial<Site> {
  const [k, i, f] = path.split('.') as [keyof Site, string?, string?];
  if (i === undefined) return { [k]: value } as Partial<Site>;
  const rows = s[k] as unknown as Record<string, string>[];
  return rows[+i] ? ({ [k]: rows.map((r, n) => (n === +i ? { ...r, [f!]: value } : r)) } as Partial<Site>) : {};
}
export interface LiveApi { go: (id: string) => void }

/** The real page, drawn by the server from the draft. It is loaded once; after
 *  that each new version is handed to it, and it changes under your eyes. */
export function Live({ site, phase, phone, openPart, api }: { site: Site; phase: Phase; phone: boolean; openPart: (id: string) => void; api: { current: LiveApi | null } }) {
  const frame = useRef<HTMLIFrameElement>(null), me = useRef({ up: false, busy: false, wait: false, timer: 0, shot: null as AbortController | null, last: '', next: '', blobs: new Map<string, { url: string; size: string }>(), phase }).current;
  me.phase = phase;
  const say = (m: object) => { if (me.up) frame.current?.contentWindow?.postMessage({ pl: 1, ...m }, '*'); };
  /** A photo that hasn't been saved yet stays in the browser: the page gets a local link to it. */
  const local = (d: string) => { if (!me.blobs.has(d)) { const [h, b] = d.split(','), bin = atob(b), u = new Uint8Array(bin.length); for (let i = 0; i < bin.length; i++) u[i] = bin.charCodeAt(i); me.blobs.set(d, { url: URL.createObjectURL(new Blob([u], { type: /data:([^;]+)/.exec(h)![1] })), size: sizeName(u) }); } return me.blobs.get(d)!; };

  async function draw() {
    if (me.busy) { me.wait = true; return; }
    const photos: string[] = [], json = JSON.stringify({ site: S.book.site }, (_, v) => (typeof v === 'string' && v.startsWith('data:') ? `/__p/${photos.push(v) - 1}${local(v).size}.webp` : v));
    if (json === me.last) return;
    me.shot?.abort(); const shot = (me.shot = new AbortController());
    try {
      const res = await fetch('/preview', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: json, signal: shot.signal });
      if (!res.ok) { tell(await res.text(), { bad: true }); return; }
      const html = (await res.text()).replace(/\/__p\/(\d+)[-\dx]*\.webp/g, (_, n) => (photos[+n] ? local(photos[+n]).url : ''));
      if (shot.signal.aborted || !frame.current) return;
      if (me.busy) { me.wait = true; return; }
      const first = !me.last; me.last = json;
      if (first) frame.current.srcdoc = html; else if (me.up) say({ t: 'html', html }); else me.next = html;
    } catch (err) { if ((err as Error).name !== 'AbortError') { clearTimeout(me.timer); me.timer = window.setTimeout(draw, 3000); } }
  }
  useEffect(() => { clearTimeout(me.timer); me.timer = window.setTimeout(draw, me.last ? 170 : 0); }, [site]);
  useEffect(() => { say({ t: 'phase', phase }); }, [phase]);
  useEffect(() => {
    api.current = { go: (id) => say({ t: 'go', id }) };
    const on = (e: MessageEvent) => {
      if (!e.data?.pl || e.source !== frame.current?.contentWindow) return;
      const m = e.data as { t: string; path: string; value: string; id: string; on: boolean; words: boolean };
      if (m.t === 'ready') { me.up = true; if (me.next) { say({ t: 'html', html: me.next }); me.next = ''; } if (me.phase !== 'before') say({ t: 'phase', phase: me.phase, quiet: true }); }
      if (m.t === 'busy') { me.busy = m.on; if (!m.on && me.wait) { me.wait = false; draw(); } }
      if (m.t === 'edit') { me.wait = true; patch(edited(S.book.site, m.path, m.value)); }
      if (m.t === 'part' && m.id && !m.words) openPart(m.id);
    };
    addEventListener('message', on); return () => { removeEventListener('message', on); me.blobs.forEach((u) => URL.revokeObjectURL(u.url)); me.blobs.clear(); };
  }, []);
  return <div class={`live${phone ? ' phone' : ''}`}><div class="frame"><iframe title="Your site" ref={frame} /></div></div>;
}
