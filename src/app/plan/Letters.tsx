import { useEffect, useMemo, useState } from 'preact/hooks';
import type { Guest } from '../../lib/book';
import { call, CallError } from '../../lib/call';
import { fmt } from '../../lib/dates';
import { occasion } from '../../lib/occasions';
import type { LetterKind } from '../../server/letters';
import { S, change, set, settle, signedIn, tell, trouble, useStore } from '../store';
import { Pick, Sheet, Words, Writer, many } from '../ui';

const day = (iso: string | null | undefined) => (iso ? fmt(iso.slice(0, 10), { month: 'short', day: 'numeric' }) : '');
/** Who each letter is usually for. */
const usual: Record<LetterKind, (g: Guest) => boolean> = { save: (g) => !g.invitedAt, invite: (g) => g.status === 'pending' && !g.invitedAt, reminder: (g) => g.status === 'pending', update: (g) => g.status !== 'declined', thanks: (g) => g.status === 'attending' };

export function Letters({ only, close }: { only: string[]; close: () => void }) {
  const { book: b } = useStore(), gentle = occasion(b.site.occasion).tone === 'gentle', mailable = b.guests.filter((g) => g.email);
  const [kind, setKind] = useState<LetterKind>(only.length || !b.guests.some((g) => g.invitedAt) ? 'invite' : 'reminder'), [note, setNote] = useState(''), [html, setHtml] = useState(''), [subject, setSubject] = useState(''), [busy, setBusy] = useState(''), [off, setOff] = useState<Set<string>>(new Set()), [list, setList] = useState(false);
  const to = useMemo(() => (only.length ? mailable.filter((g) => only.includes(g.id)) : mailable.filter(usual[kind])).filter((g) => !off.has(g.id)), [kind, off, b.guests]), pool = only.length ? mailable.filter((g) => only.includes(g.id)) : mailable.filter(usual[kind]);
  const url = `/api/book/${b.id}/send`, bare = b.guests.filter((g) => !g.email).length;
  useEffect(() => { setOff(new Set()); }, [kind]);
  useEffect(() => { if (!S.book.id) return; const t = setTimeout(async () => { try { await settle(); const r = await call<{ html: string; subject: string }>(url, 'POST', { kind, note: note || (kind === 'update' ? 'Your news goes here.' : ''), preview: true }); setHtml(r.html); setSubject(r.subject); } catch (err) { trouble(err); } }, html ? 450 : 0); return () => clearTimeout(t); }, [kind, note, b.id]);
  const fail = (err: unknown) => { const e = err as CallError; if (e.data?.confirm) tell(e.message, { bad: true, act: ['Send it again', () => call('/api/auth/confirm', 'POST', {}).then(() => tell('Sent. Open it, then come back here.'), trouble)] }); else trouble(err); };
  const go = async () => {
    setBusy('0'); let sent = 0, skipped = 0;
    try {
      await settle();
      for (let i = 0; i < to.length; i += 50) { const part = to.slice(i, i + 50), r = await call<{ sent: number; skipped: number; at: string; ids: string[] }>(url, 'POST', { kind, note, ids: part.map((g) => g.id) }); sent += r.sent; skipped += r.skipped; const got = new Set(r.ids); set({ book: { ...S.book, guests: S.book.guests.map((g) => (got.has(g.id) ? { ...g, invitedAt: r.at } : g)) } }); setBusy(String(sent)); }
      tell(`${many(sent, 'letter')} on the way.${skipped ? ` ${skipped} skipped: they’ve asked not to get email.` : ''}`);
      if (kind === 'save' || kind === 'invite') S.book.tasks.filter((t) => !t.done && (kind === 'save' ? /^send save/i : /^send inv/i).test(t.title)).forEach((t) => change('tasks', t.id, { done: true }));
      close();
    } catch (err) { if (sent) tell(`${sent} went out before this stopped. ${(err as Error).message}`, { bad: true, for: 9000 }); else fail(err); } finally { setBusy(''); }
  };
  if (!b.id) return <Sheet title="Send a letter" close={close}><p class="lead">Letters go out from your account, so replies can find their way back to you.</p><button type="button" class="btn big full" onClick={() => signedIn('Make an account and everything here comes with you.', () => {})}>Make an account</button></Sheet>;
  const names: [LetterKind, string][] = gentle ? [['invite', 'Details'], ['update', 'News'], ['thanks', 'Thanks']] : [['save', 'Save the date'], ['invite', 'Invitation'], ['reminder', 'Reminder'], ['update', 'News'], ['thanks', 'Thanks']];
  return <Sheet title="Send a letter" close={close} wide><div class="letter">
    <div class="stack"><div class="scroll-x"><Pick small label="Which letter?" value={kind} set={setKind} options={names} /></div>
      <Words label={kind === 'update' ? 'Your news' : 'In your own words'} value={note} set={setNote} rows={5} placeholder={kind === 'update' ? 'The bus now leaves at 2:30.' : 'Leave empty to use ours'} />
      <Writer job="letter" ask={`What should this ${kind === 'save' ? 'save the date' : kind === 'invite' ? 'invitation' : 'letter'} say?`} take={setNote} />
      <div class="to"><button type="button" class="linkish" aria-expanded={list} onClick={() => setList(!list)}>To {many(to.length, 'person', 'people')}</button>{list && <ul>{pool.map((g) => <li><label><input type="checkbox" checked={!off.has(g.id)} onChange={(e) => { const n = new Set(off); if (e.currentTarget.checked) n.delete(g.id); else n.add(g.id); setOff(n); }} /><span>{g.name}</span><small>{g.invitedAt ? `Last wrote ${day(g.invitedAt)}` : g.email}</small></label></li>)}</ul>}
        {bare > 0 && !only.length && <p class="fine">{many(bare, 'guest has', 'guests have')} no email address. Copy their own link from the list and send it however you talk.</p>}{!pool.length && <p class="fine">Nobody fits this one right now.</p>}</div>
      <div class="row wrapit"><button type="button" class="btn big pear" disabled={!!busy || !to.length || (kind === 'update' && !note.trim())} onClick={go}>{busy ? `Sending ${busy}` : `Send ${to.length || ''}`}</button><button type="button" class="btn soft" disabled={!!busy} onClick={async () => { try { await settle(); await call(url, 'POST', { kind, note, test: true }); tell(`A copy is on its way to ${S.user!.email}.`); } catch (err) { fail(err); } }}>Send me one first</button></div></div>
    <figure class="mail"><figcaption>{subject || ' '}</figcaption><iframe title="How the letter looks" srcdoc={html} sandbox="" /></figure>
  </div></Sheet>;
}
