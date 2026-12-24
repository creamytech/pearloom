import { renderSVG } from 'uqr';
import { useEffect, useMemo, useState } from 'preact/hooks';
import { title } from '../../lib/site';
import { call } from '../../lib/call';
import { S, at, mayEdit, trouble, useStore } from '../store';
import { Icon, copy, many } from '../ui';
import { linkTo } from '../make/Publish';

interface Photo { id: string; by: string; url: string; shown: boolean }
export function Photos() {
  const { book: b } = useStore(), [all, setAll] = useState<Photo[] | null>(null), url = `/api/book/${b.id}/photo`;
  useEffect(() => { if (S.book.id) call<{ photos: Photo[] }>(url).then((r) => setAll(r.photos), trouble); else setAll([]); }, [b.id]);
  const to = async (ids: string[], where: 'approved' | 'pending' | 'remove') => { const was = all!; setAll(where === 'remove' ? was.filter((p) => !ids.includes(p.id)) : was.map((p) => (ids.includes(p.id) ? { ...p, shown: where === 'approved' } : p))); try { await call(url, 'PATCH', { ids, to: where }); } catch (err) { setAll(was); trouble(err); } };
  const live = b.visibility !== 'draft', code = useMemo(() => (live ? renderSVG(`${linkTo()}#snaps`, { border: 0, whiteColor: 'transparent', blackColor: '#1b2a3a' }) : ''), [live, b.slug]);
  const [gone, setGone] = useState(''), fresh = all?.filter((p) => !p.shown) ?? [], shown = all?.filter((p) => p.shown) ?? [];
  const Grid = ({ rows }: { rows: Photo[] }) => <ul class="snaps">{rows.map((p) => <li key={p.id}><img src={p.url} alt={p.by ? `From ${p.by}` : 'A guest’s photo'} loading="lazy" /><small>{p.by || 'A guest'}</small>{mayEdit() && <div class="row"><button type="button" class={`btn small ${p.shown ? 'soft' : 'pear'}`} onClick={() => to([p.id], p.shown ? 'pending' : 'approved')}>{p.shown ? 'Take it off' : 'Put it on the site'}</button><button type="button" class="linkish" onClick={() => { if (gone === p.id) { setGone(''); to([p.id], 'remove'); } else setGone(p.id); }}>{gone === p.id ? 'Sure? Delete it' : 'Delete'}</button></div>}</li>)}</ul>;
  return <div class="photos-page"><header class="page"><h1>Photos from guests</h1><p>{all?.length ? `${many(all.length, 'photo')}. ${fresh.length ? `${fresh.length} waiting for you to look.` : 'All of them seen.'}` : 'On the day, the site starts asking guests for the photos they took. They come here first, and you choose what goes on the page.'}</p></header>
    {fresh.length > 0 && <section><div class="row between"><h2>New</h2>{fresh.length > 1 && mayEdit() && <button type="button" class="btn small line" onClick={() => to(fresh.map((p) => p.id), 'approved')}>Put all {fresh.length} on the site</button>}</div><Grid rows={fresh} /></section>}
    {shown.length > 0 && <section><h2>On the site</h2><Grid rows={shown} /></section>}
    <section class="sign-row"><div class="sign"><i /><i /><h2>Took a good one?</h2>{live ? <span dangerouslySetInnerHTML={{ __html: code }} /> : <span class="soon" />}<p>Point your phone here and send it to {title(b.site)}.</p></div>
      <div class="stack"><h2>A sign for the tables</h2><p>Print it, prop it up by the flowers, and the photos come to you instead of staying on forty phones.</p>{live ? <div class="row wrapit"><button type="button" class="btn" onClick={() => print()}>Print it</button><button type="button" class="btn line" onClick={() => copy(`${linkTo()}#snaps`)}><Icon i="copy" size={18} />Copy the link</button></div> : <p><a href={at('/make')}>Put your site online</a> and the code fills itself in.</p>}</div></section>
  </div>;
}
