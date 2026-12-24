import { need } from '../../../server/access';
import { Fail, readBody, route, safeNext, text } from '../../../server/http';
import { limit } from '../../../server/limit';
import { originOf } from '../../../server/origin';
import { planOf } from '../../../server/plan';
import { grant, stripe, type Session } from '../../../server/stripe';
import { PLANS, type PlanId } from '../../../lib/plans';
export const prerender = false;
export const POST = route(async ({ cookies, request }) => {
  const user = await need(cookies), body = await readBody(request, 4000), id = text(body.plan) as PlanId, have = PLANS[await planOf(user.email)];
  if (id !== 'pro' && id !== 'premium') throw new Fail(400, 'Choose a plan.');
  await limit(`pay:${user.email}`, 20, 3600);
  const plan = PLANS[id];
  if (have.price >= plan.price) throw new Fail(409, `You already have ${have.name}.`);
  // Moving from Pass to Keepsake costs the difference, not the full price twice.
  const due = plan.price - have.price, origin = originOf(request), back = safeNext(body.next, '/account');
  const session = await stripe<Session>('checkout/sessions', {
    mode: 'payment', customer_email: user.email, client_reference_id: user.email, allow_promotion_codes: 'true',
    'line_items[0][quantity]': '1', 'line_items[0][price_data][currency]': 'usd', 'line_items[0][price_data][unit_amount]': String(due * 100),
    'line_items[0][price_data][product_data][name]': `Pearloom ${plan.name}`, 'line_items[0][price_data][product_data][description]': 'One payment. Yours for good.',
    'metadata[kind]': 'plan_upgrade', 'metadata[planId]': id, 'metadata[userEmail]': user.email,
    success_url: `${origin}/account?paid={CHECKOUT_SESSION_ID}&next=${encodeURIComponent(back)}`, cancel_url: `${origin}/pricing`,
  });
  return { url: session.url };
});
/** Back from Stripe: apply the plan now, even if the webhook is late. */
export const GET = route(async ({ cookies, url }) => {
  const user = await need(cookies), id = url.searchParams.get('session') ?? '';
  if (!/^cs_[\w]+$/.test(id)) throw new Fail(400, 'That payment could not be found.');
  const s = await stripe<Session>(`checkout/sessions/${id}`);
  if (s.metadata?.userEmail !== user.email) throw new Fail(404, 'That payment could not be found.');
  return { paid: await grant(s), plan: await planOf(user.email) };
});
