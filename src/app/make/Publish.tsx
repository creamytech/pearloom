import { renderSVG } from 'uqr';
import { useEffect, useMemo, useState } from 'preact/hooks';
import { call } from '../../lib/call';
import { siteSlug, slugify, type Site } from '../../lib/site';
import { able } from '../../scene/able';
import { colorVars, colorway, look } from '../../lib/looks';
import type { Visibility } from '../../lib/book';
import { S, at, notice, set, settle, signedIn, tell, trouble, useStore } from '../store';
import { Cards, Field, Icon, Sheet, copy } from '../ui';

const WHO: [Exclude<Visibility, 'draft'>, string, string][] = [['public', 'Anyone', 'It can turn up in a search.'], ['link', 'People with the link', 'Search engines are asked to leave it out.'], ['password', 'People with a password', 'You choose the word. Personal links skip it.']];
export const linkTo = () => `${location.origin}/${S.book.site.occasion}/${S.book.slug || siteSlug(S.book.site)}`;

/** After it goes online: photograph the place from every spot the page stops at, so guests never wait for it. */
const OWED = 'pl-owed', owed = () => { try { return (localStorage.getItem(OWED) ?? '').split(':'); } catch { return ['']; } }, owe = (v: string) => { try { if (v) localStorage.setItem(OWED, v); else localStorage.removeItem(OWED); } catch { /* private window */ } };
/** If the page was closed halfway through, finish the job next time. Twice at most, in case it was the drawing that closed it. */
export function finishPictures() { const [id, tries] = owed(), b = S.book; if (id && id === b.id && b.visibility !== 'draft' && !b.unpublished && Number(tries) < 3) void picture(b.site, () => {}).catch(() => {}); }
async function picture(s: Site, say: (p: { n: number; of: number; first?: string } | null) => void) {
  if (s.draw === 'none' || !able()) return;
  // Let the good news land first: taking pictures keeps a slow computer busy.
  await new Promise((r) => setTimeout(r, 900));
  const { pictureKey, takePictures } = await import('../../scene/stills'), key = await pictureKey(s), id = S.book.id; if (s.stills.key === key) return owe('');
  const [was, tries] = owed(); owe(`${id}:${was === id ? Number(tries) + 1 : 1}`);
  const stills: Record<string, string> = { key }; let first = '';
  await takePictures(s, async ({ slot, blob }, n, of) => { if (S.book.id !== id) throw new Error('moved on'); if (slot === 'card') first = URL.createObjectURL(blob); stills[slot] = (await call<{ url: string }>(`/api/book/${id}/photo`, 'POST', blob)).url; say({ n, of, first }); });
  await settle(); const r = await call<{ updatedAt: string }>(`/api/book/${id}`, 'POST', { action: 'stills', stills });
  set({ book: { ...S.book, updatedAt: r.updatedAt, site: { ...S.book.site, stills } } }); owe('');
}

export function Publish({ close }: { close: () => void }) {
  const { book } = useStore(), live = book.visibility !== 'draft', quiet = book.site.occasion.startsWith('bach');
  const [slug, setSlug] = useState(book.slug || siteSlug(book.site)), [typed, setTyped] = useState(false), [who, setWho] = useState<Exclude<Visibility, 'draft'>>(book.visibility === 'draft' ? (quiet ? 'link' : 'public') : book.visibility), [word, setWord] = useState(book.password), [busy, setBusy] = useState(false), [done, setDone] = useState(false), [shots, setShots] = useState<{ n: number; of: number; first?: string } | null>(null);
  useEffect(() => { if (book.slug && !typed) setSlug(book.slug); }, [book.slug]);
  const post = async (body: object) => { const r = await call<{ visibility?: Visibility; slug?: string; updatedAt?: string }>(`/api/book/${S.book.id}`, 'POST', body); set({ book: { ...S.book, ...(r.visibility ? { visibility: r.visibility, password: who === 'password' ? word : '' } : {}), ...(r.slug ? { slug: r.slug } : {}), ...(r.updatedAt ? { updatedAt: r.updatedAt } : {}) } }); return r; };
  const go = () => signedIn('Your site needs an account to live in. Everything you’ve made comes with you.', async () => {
    setBusy(true);
    try {
      const want = slugify(slug); await settle();
      // Unless they chose the address, the free one we were given is fine.
      if (typed && want && want !== S.book.slug && S.book.role === 'owner') await post({ action: 'address', slug: want });
      await post({ action: 'publish', visibility: who, password: word }); set({ book: { ...S.book, unpublished: false } }); notice(); setDone(true); const sent = S.book.site; void picture(sent, setShots).then(() => setShots((x) => x && { ...x, n: x.of }), (err) => { console.warn(err); setShots(null); });
    } catch (err) { trouble(err, go); } finally { setBusy(false); }
  });
  // Their own place or nothing: a stand-in here would be somebody else's.
  const first = book.site.cover || shots?.first || book.site.stills.card;
  const qr = useMemo(() => (live || done ? renderSVG(linkTo(), { border: 1, whiteColor: 'transparent', blackColor: '#17382a' }) : ''), [live, done, book.slug, book.site.occasion]);
  if (done) return <Sheet title="You’re online" close={close}>
    {(first || (book.site.draw !== 'none' && able())) && <div class="cheer" aria-hidden="true" style={colorVars(colorway(look(book.site.look), book.site.colorway))}>{first && <img key={first} src={first} alt="" />}</div>}
    <a class="address" href={linkTo()} target="_blank">{linkTo().replace(/^https?:\/\//, '')}</a>
    <div class="row wrapit"><button class="btn" onClick={() => copy(linkTo())}><Icon i="copy" />Copy the link</button>{'share' in navigator && <button class="btn line" onClick={() => navigator.share({ url: linkTo() }).catch(() => {})}><Icon i="send" />Share</button>}<a class="btn line" href={linkTo()} target="_blank"><Icon i="open" />See it</a></div>
    <div class="qr"><span dangerouslySetInnerHTML={{ __html: qr }} /><p>Point a phone at this. <button type="button" class="linkish" onClick={() => { const a = document.createElement('a'); a.href = URL.createObjectURL(new Blob([renderSVG(linkTo(), { border: 2 })], { type: 'image/svg+xml' })); a.download = `${S.book.slug}-code.svg`; a.click(); }}>Download it</button> for menus and signs.</p></div>
    {shots && <p class="mid fine" role="status">{shots.n < shots.of ? `Taking pictures of your place, so it opens quickly for everyone: ${shots.n} of ${shots.of}. Keep this open a moment.` : 'Your place has had its picture taken from every side.'}</p>}
    <a class="btn big full" href={at('/plan/guests')}>Next, your guests<Icon i="next" /></a>
  </Sheet>;
  return <Sheet title={live ? 'Your site is online' : 'Put it online'} close={close}>
    <div class="stack">
      {live && <div class="row wrapit"><a class="address" href={linkTo()} target="_blank">{linkTo().replace(/^https?:\/\//, '')}</a><button class="round" aria-label="Copy the link" onClick={() => copy(linkTo())}><Icon i="copy" size={18} /></button></div>}
      <div class="f"><label for="slug">Address</label><div class="slug input"><span>{location.host}/{book.site.occasion}/</span><input id="slug" value={slug} disabled={book.role !== 'owner'} spellcheck={false} autocapitalize="off" onInput={(e) => { setTyped(true); setSlug(e.currentTarget.value); }} onBlur={() => setSlug(slugify(slug) || siteSlug(book.site))} /></div>{live && <small>Old links keep working if you change it.</small>}</div>
      <Cards label="Who can open it?" value={who} set={setWho} options={WHO} />
      {who === 'password' && <Field label="Password" value={word} set={setWord} placeholder="glasshouse" autocapitalize="off" />}
      <button class="btn big full" disabled={busy} onClick={go}>{busy ? 'One moment' : live ? 'Update the site' : 'Put it online'}</button>
      <p class="mid fine">{live ? 'Guests see your changes once you press this.' : 'You can change anything later, and take it down whenever you want.'}</p>
      {live && <p class="mid"><button type="button" class="linkish" onClick={async () => { try { await settle(); await post({ action: 'unpublish' }); tell('Taken down. The link shows nothing until you put it back.'); close(); } catch (err) { trouble(err); } }}>Take it down</button></p>}
    </div>
  </Sheet>;
}
