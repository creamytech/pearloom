// Paying for a plan: one payment, no subscription. Stripe over REST.
import { createHmac } from 'node:crypto';
import { PLANS, planId } from '../lib/plans';
import { db, eq } from './db';
import { env } from './env';
import { Fail } from './http';
import { same } from './token';

export interface Session { id: string; url?: string; payment_status: string; customer: string | null; customer_email: string | null; metadata: Record<string, string> | null }
export const canPay = () => !!env('STRIPE_SECRET_KEY');
export async function stripe<T>(path: string, form?: Record<string, string>): Promise<T> {
  if (!canPay()) throw new Fail(503, 'Payments aren’t switched on here yet.');
  const res = await fetch(`https://api.stripe.com/v1/${path}`, { method: form ? 'POST' : 'GET', headers: { Authorization: `Bearer ${env('STRIPE_SECRET_KEY')}` }, body: form && new URLSearchParams(form), signal: AbortSignal.timeout(15_000) });
  const body = (await res.json()) as T & { error?: { message: string } };
  if (!res.ok) { console.error('[stripe]', path, body.error?.message); throw new Fail(502, 'The payment page didn’t open. Nothing was charged; try again in a minute.'); }
  return body;
}
/** Never moves anyone down: a second, smaller purchase keeps the larger. */
export async function grant(s: Session) {
  const email = (s.metadata?.userEmail || s.customer_email || '').toLowerCase(), plan = planId(s.metadata?.planId);
  if (s.payment_status !== 'paid' || s.metadata?.kind !== 'plan_upgrade' || !email || plan === 'free') return false;
  const old = await db.one<{ plan: string }>('user_plans', { user_email: eq(email), select: 'plan' });
  if (PLANS[planId(old?.plan)].price >= PLANS[plan].price) return true;
  await db.upsert('user_plans', { user_email: email, plan, ...(s.customer ? { stripe_customer_id: s.customer } : {}), updated_at: new Date().toISOString() }, 'user_email');
  return true;
}
export function signedByStripe(body: string, header: string | null, now = Date.now() / 1000) {
  const key = env('STRIPE_WEBHOOK_SECRET'), parts = (header ?? '').split(',').map((p) => p.split('=', 2)), t = parts.find(([k]) => k === 't')?.[1] ?? '';
  if (!key || Math.abs(now - Number(t)) > 300) return false;
  const want = createHmac('sha256', key).update(`${t}.${body}`).digest('hex');
  return parts.some(([k, v]) => k === 'v1' && same(v ?? '', want));
}
export async function hook({ request }: { request: Request }) {
  const body = await request.text();
  if (!signedByStripe(body, request.headers.get('stripe-signature'))) return new Response('Bad signature', { status: 400 });
  const event = JSON.parse(body) as { type: string; data: { object: Session } };
  if (event.type === 'checkout.session.completed' || event.type === 'checkout.session.async_payment_succeeded') await grant(event.data.object);
  return new Response('ok');
}
