import { useEffect, useState } from 'preact/hooks';
import { call } from '../lib/call';
import { PLANS, type PlanId } from '../lib/plans';
import { set, tell, trouble, useStore } from './store';
import { Field, Icon, Overlays, Pear, buy } from './ui';

interface Me { user: { email: string; name: string }; plan: PlanId; password: boolean; confirmed: boolean }
const say = (n: number, what: string) => (n === Infinity ? `as many ${what} as you like` : `${n} ${what}`);

export default function Account() {
  const { user } = useStore(), [me, setMe] = useState<Me | null>(null), [name, setName] = useState(''), [now, setNow] = useState(''), [next, setNext] = useState(''), [word, setWord] = useState(''), [thanks, setThanks] = useState('');
  useEffect(() => {
    const q = new URLSearchParams(location.search), clean = () => history.replaceState(null, '', '/account');
    void (async () => {
      try {
        const got = await call<Me>('/api/account'); setMe(got); setName(got.user.name); set({ user: got.user, ready: true });
        const paid = q.get('paid'), want = q.get('buy'), ok = q.get('confirmed');
        if (paid) { const r = await call<{ paid: boolean; plan: PlanId }>(`/api/billing/checkout?session=${encodeURIComponent(paid)}`); const back = q.get('next') ?? ''; setMe({ ...got, plan: r.plan }); setThanks(/^\/(?!\/)/.test(back) && back !== '/account' ? back : '/plan'); clean(); if (!r.paid) tell('Your bank is still thinking about it. We’ll switch your plan over the moment it says yes.', { for: 9000 }); }
        else if (want === 'pro' || want === 'premium') { clean(); if (PLANS[got.plan].price < PLANS[want].price) await buy(want); else tell(`You already have ${PLANS[got.plan].name}.`); }
        else if (ok) { clean(); tell(ok === 'yes' ? 'Your address is confirmed.' : 'That link has run out. Send yourself another one below.', { bad: ok !== 'yes' }); }
      } catch (err) { if ((err as { status?: number }).status === 401) location.replace(`/login?next=${encodeURIComponent(location.pathname + location.search)}`); else trouble(err); }
    })();
  }, []);
  if (!me) return <div class="lost" aria-busy="true"><Pear /><Overlays /></div>;
  const plan = PLANS[me.plan], up = (['pro', 'premium'] as const).filter((id) => PLANS[id].price > plan.price);
  return <div class="account">
    <header class="bar"><a class="brand" href="/" aria-label="Pearloom"><Pear /></a><a class="btn small soft" href="/plan">Back to planning</a></header>
    <main>
      <header class="page"><h1>{thanks ? `${plan.name} is yours` : 'Your account'}</h1><p>{thanks ? 'One payment, and that was it. A receipt is on its way to your inbox.' : me.user.email}</p>{thanks && <p><a class="btn" href={thanks}>Carry on</a></p>}</header>
      {!me.confirmed && <p class="nudge"><span>Confirm your address so guests get your letters.</span><button type="button" class="btn small" onClick={() => call('/api/auth/confirm', 'POST', {}).then(() => tell(`Sent to ${me.user.email}.`), trouble)}>Send me the link</button></p>}
      <div class="cols">
        <section class="box pearly"><h2>{plan.name}</h2><p>You can have {say(plan.sites, 'events')}, {say(plan.guests, 'guests')} at each, and {say(plan.photos, 'photos')} from them.</p>
          {up.map((id) => <button type="button" class="btn small" onClick={() => buy(id).catch(trouble)}>{PLANS[id].name}, ${PLANS[id].price - plan.price} once</button>)}{up.length > 0 && <a class="more" href="/pricing">What’s the difference?</a>}</section>
        <section class="box"><h2>You</h2><form class="stack" onSubmit={async (e) => { e.preventDefault(); try { const r = await call<{ user: Me['user'] }>('/api/account', 'PATCH', { name }); setMe({ ...me, user: r.user }); set({ user: r.user }); tell('Saved.'); } catch (err) { trouble(err); } }}>
          <Field label="Your name" value={name} set={setName} autocomplete="name" maxLength={80} hint="Guests see it on letters you send." /><button class="btn small" disabled={name.trim() === (user?.name ?? '')}>Save</button></form></section>
        <section class="box"><h2>Password</h2><form class="stack" onSubmit={async (e) => { e.preventDefault(); try { await call('/api/account', 'PATCH', { password: next, current: now }); setMe({ ...me, password: true }); setNow(''); setNext(''); tell('Your password is changed.'); } catch (err) { trouble(err); } }}>
          <input type="email" value={me.user.email} autocomplete="username" hidden readOnly />{me.password ? <Field label="The one you have" type="password" value={now} set={setNow} autocomplete="current-password" required /> : <p>You sign in with Google. Add a password if you’d like another way in.</p>}<Field label="A new one" type="password" value={next} set={setNext} autocomplete="new-password" required minLength={8} hint="Eight characters or more." /><button class="btn small" disabled={!next}>Change it</button></form></section>
        <section class="box"><h2>Everything you’ve made</h2><p>Your events, guests, replies and plans in one file. It’s yours, so take it whenever you like.</p><a class="btn small soft" href="/api/account?export" download><Icon i="down" size={18} />Download it</a></section>
        <section class="box"><h2>This device</h2><button type="button" class="btn small soft" onClick={() => call('/api/auth/logout', 'POST', {}).then(() => { localStorage.removeItem('pl-last'); location.assign('/'); }, trouble)}>Sign out</button></section>
        <section class="box"><h2>Close your account</h2><p>Every event, guest, photo and plan goes, straight away and for good. Payments aren’t refunded by this, so write to us first if you want one.</p><form class="stack" onSubmit={async (e) => { e.preventDefault(); try { await call('/api/account', 'DELETE', { email: word }); localStorage.removeItem('pl-last'); location.assign('/'); } catch (err) { trouble(err); } }}><Field label="Type your email address to be sure" type="email" value={word} set={setWord} autocomplete="off" /><button class="btn small" style="--fill:var(--rust);--drop:#7d1c14" disabled={word.trim().toLowerCase() !== me.user.email}>Close it</button></form></section>
      </div>
    </main><Overlays />
  </div>;
}
