import { renderSVG } from 'uqr';
import { useEffect, useMemo, useState } from 'preact/hooks';
import { call } from '../../lib/call';
import { siteSlug, slugify } from '../../lib/site';
import type { Visibility } from '../../lib/book';
import { S, at, notice, set, settle, signedIn, tell, trouble, useStore } from '../store';
import { Field, Icon, Sheet, copy } from '../ui';

const WHO: [Exclude<Visibility, 'draft'>, string, string][] = [['public', 'Anyone', 'It can turn up in a search.'], ['link', 'People with the link', 'Search engines are asked to leave it out.'], ['password', 'People with a password', 'You choose the word. Personal links skip it.']];
export const linkTo = () => `${location.origin}/${S.book.site.occasion}/${S.book.slug || siteSlug(S.book.site)}`;

export function Publish({ close }: { close: () => void }) {
  const { book } = useStore(), live = book.visibility !== 'draft', quiet = book.site.occasion.startsWith('bach');
  const [slug, setSlug] = useState(book.slug || siteSlug(book.site)), [typed, setTyped] = useState(false), [who, setWho] = useState<Exclude<Visibility, 'draft'>>(book.visibility === 'draft' ? (quiet ? 'link' : 'public') : book.visibility), [word, setWord] = useState(book.password), [busy, setBusy] = useState(false), [done, setDone] = useState(false);
  useEffect(() => { if (book.slug && !typed) setSlug(book.slug); }, [book.slug]);
  const post = async (body: object) => { const r = await call<{ visibility?: Visibility; slug?: string; updatedAt?: string }>(`/api/book/${S.book.id}`, 'POST', body); set({ book: { ...S.book, ...(r.visibility ? { visibility: r.visibility, password: who === 'password' ? word : '' } : {}), ...(r.slug ? { slug: r.slug } : {}), ...(r.updatedAt ? { updatedAt: r.updatedAt } : {}) } }); return r; };
  const go = () => signedIn('Your site needs an account to live in. Everything you’ve made comes with you.', async () => {
    setBusy(true);
    try {
      const want = slugify(slug); await settle();
      // Unless they chose the address, the free one we were given is fine.
      if (typed && want && want !== S.book.slug && S.book.role === 'owner') await post({ action: 'address', slug: want });
      await post({ action: 'publish', visibility: who, password: word }); set({ book: { ...S.book, unpublished: false } }); notice(); setDone(true);
    } catch (err) { trouble(err, go); } finally { setBusy(false); }
  });
  const qr = useMemo(() => (live || done ? renderSVG(linkTo(), { border: 1, whiteColor: 'transparent', blackColor: '#3A0F37' }) : ''), [live, done, book.slug, book.site.occasion]);
  if (done) return <Sheet title="You’re online" close={close}>
    <div class="cheer" aria-hidden="true"><i /><i /><i /><i /><i /><i /><i /></div>
    <a class="address" href={linkTo()} target="_blank">{linkTo().replace(/^https?:\/\//, '')}</a>
    <div class="row wrapit"><button class="btn" onClick={() => copy(linkTo())}><Icon i="copy" />Copy the link</button>{'share' in navigator && <button class="btn soft" onClick={() => navigator.share({ url: linkTo() }).catch(() => {})}><Icon i="send" />Share</button>}<a class="btn soft" href={linkTo()} target="_blank"><Icon i="open" />See it</a></div>
    <div class="qr"><span dangerouslySetInnerHTML={{ __html: qr }} /><p>Point a phone at this. <button type="button" class="linkish" onClick={() => { const a = document.createElement('a'); a.href = URL.createObjectURL(new Blob([renderSVG(linkTo(), { border: 2 })], { type: 'image/svg+xml' })); a.download = `${S.book.slug}-code.svg`; a.click(); }}>Download it</button> for menus and signs.</p></div>
    <a class="btn big full pear" href={at('/plan/guests')}>Next, your guests<Icon i="next" /></a>
  </Sheet>;
  return <Sheet title={live ? 'Your site is online' : 'Put it online'} close={close}>
    <div class="stack">
      {live && <div class="row wrapit"><a class="address" href={linkTo()} target="_blank">{linkTo().replace(/^https?:\/\//, '')}</a><button class="round" aria-label="Copy the link" onClick={() => copy(linkTo())}><Icon i="copy" size={18} /></button></div>}
      <div class="f"><label for="slug">Address</label><div class="slug"><span>{location.host}/{book.site.occasion}/</span><input id="slug" value={slug} disabled={book.role !== 'owner'} spellcheck={false} autocapitalize="off" onInput={(e) => { setTyped(true); setSlug(e.currentTarget.value); }} onBlur={() => setSlug(slugify(slug) || siteSlug(book.site))} /></div>{live && <small>Old links keep working if you change it.</small>}</div>
      <fieldset class="who"><legend>Who can open it?</legend>{WHO.map(([v, l, d]) => <label><input type="radio" name="who" checked={who === v} onChange={() => setWho(v)} /><span><strong>{l}</strong>{d}</span></label>)}</fieldset>
      {who === 'password' && <Field label="Password" value={word} set={setWord} placeholder="glasshouse" autocapitalize="off" />}
      <button class="btn big full pear" disabled={busy} onClick={go}>{busy ? 'One moment' : live ? 'Update the site' : 'Put it online'}</button>
      <p class="mid fine">{live ? 'Guests see your changes once you press this.' : 'You can change anything later, and take it down whenever you want.'}</p>
      {live && <p class="mid"><button type="button" class="linkish" onClick={async () => { try { await settle(); await post({ action: 'unpublish' }); tell('Taken down. The link shows nothing until you put it back.'); close(); } catch (err) { trouble(err); } }}>Take it down</button></p>}
    </div>
  </Sheet>;
}
