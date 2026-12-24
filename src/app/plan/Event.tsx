import { useEffect, useState } from 'preact/hooks';
import { call } from '../../lib/call';
import { title } from '../../lib/site';
import { S, at, signedIn, tell, trouble, useStore } from '../store';
import { Field, Icon, copy } from '../ui';
import { Publish } from '../make/Publish';

interface People { owner: string; helpers: { email: string; role: string }[]; invites: { email: string; role: string; link: string }[]; mailed?: boolean }
const ROLE: Record<string, string> = { editor: 'Can change everything', 'guest-manager': 'Can look after guests', viewer: 'Can look' };
function Together() {
  const { book: b } = useStore(), [p, setP] = useState<People | null>(null), [email, setEmail] = useState(''), [role, setRole] = useState('editor'), [busy, setBusy] = useState(false), url = `/api/book/${b.id}/people`;
  useEffect(() => { if (b.id && b.role === 'owner') call<People>(url).then(setP, trouble); }, [b.id]);
  const go = (e?: Event) => { e?.preventDefault(); signedIn('To plan together you both need an account.', async () => { setBusy(true); try { const r = await call<People>(`/api/book/${S.book.id}/people`, 'POST', { email, role }); setP(r); tell(r.mailed ? `We’ve written to ${email}.` : 'They’re invited. Copy the link and send it to them.'); setEmail(''); } catch (err) { trouble(err, go); } finally { setBusy(false); } }); };
  if (b.role !== 'owner') return <p>You’re helping with this one. The host decides who else can.</p>;
  return <><ul class="helpers">{p?.helpers.map((h) => <li><span><strong>{h.email}</strong><small>{ROLE[h.role]}</small></span><button type="button" class="linkish" onClick={() => call<People>(url, 'DELETE', { email: h.email }).then(setP, trouble)}>Remove</button></li>)}
    {p?.invites.map((h) => <li><span><strong>{h.email}</strong><small>Invited, hasn’t joined yet</small></span><button type="button" class="round" aria-label={`Copy the invitation for ${h.email}`} onClick={() => copy(h.link)}><Icon i="copy" size={18} /></button><button type="button" class="linkish" onClick={() => call<People>(url, 'DELETE', { email: h.email }).then(setP, trouble)}>Take back</button></li>)}</ul>
    <form class="stack" onSubmit={go}><Field label="Their email" type="email" required value={email} set={setEmail} /><div class="f"><label for="role">What can they do?</label><select id="role" class="input" value={role} onChange={(e) => setRole(e.currentTarget.value)}>{Object.entries(ROLE).map(([k, v]) => <option value={k}>{v}</option>)}</select></div><button class="btn" disabled={busy}>Invite them</button></form></>;
}
export function Event() {
  const { book: b, events } = useStore(), [pub, setPub] = useState(false), [word, setWord] = useState(''), name = title(b.site);
  return <div class="event-page"><header class="page"><h1>This event</h1><p>Who’s planning it, who can see it, and how to put it away.</p></header>
    <div class="cols"><section class="box pearly"><h2>Plan it together</h2><Together /></section>
      <section class="box"><h2>The site</h2><p>{b.visibility === 'draft' ? 'Not online yet.' : { public: 'Online, for anyone.', link: 'Online, for people with the link.', password: 'Online, behind a password.' }[b.visibility]}</p>{(b.role === 'owner' || b.role === 'editor') && <button type="button" class="btn small" onClick={() => setPub(true)}>{b.visibility === 'draft' ? 'Put it online' : 'Address and privacy'}</button>}</section>
      <section class="box"><h2>Your events</h2><ul class="helpers">{events.map((e) => <li><a href={`/plan?e=${e.id}`} aria-current={e.id === b.id ? 'true' : undefined}><strong>{e.title}</strong></a>{!e.mine && <small>Helping</small>}</li>)}</ul><a class="helper" href="/make?new"><Icon i="plus" size={18} />Start another</a></section>
      {b.role === 'owner' && b.id && <section class="box"><h2>Delete it</h2><p>The site, guests, replies, photos and plans all go, straight away and for good.</p><form class="stack" onSubmit={async (e) => { e.preventDefault(); try { await call(`/api/book/${b.id}`, 'DELETE', {}); localStorage.removeItem('pl-last'); location.assign('/plan'); } catch (err) { trouble(err); } }}><Field label={`Type ${name} to be sure`} value={word} set={setWord} autocomplete="off" /><button class="btn small" style="--fill:var(--rust);--drop:#7d1c14" disabled={word.trim() !== name}>Delete this event</button></form></section>}
      <section class="box"><h2>Your account</h2><p>Your plan, your password, and a copy of everything.</p><a class="btn small soft" href="/account">Open it</a></section></div>
    {pub && <Publish close={() => setPub(false)} />}{!b.id && <p class="fine"><a href={at('/make')}>Back to the site maker</a></p>}
  </div>;
}
