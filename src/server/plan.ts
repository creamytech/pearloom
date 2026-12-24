import { db, eq } from './db';
import { Fail } from './http';
import { PLANS, planId, type PlanId } from '../lib/plans';

export async function planOf(email: string): Promise<PlanId> {
  const row = await db.one<{ plan: string }>('user_plans', { user_email: eq(email), select: 'plan' });
  return planId(row?.plan);
}
/** Remembering someone is never charged for, whatever its size. */
export const alwaysFree = (occasion: unknown) => occasion === 'memorial' || occasion === 'funeral';

const NOUN = { sites: ['event', 'events'], guests: ['guest', 'guests'], photos: ['photo', 'photos'], helpers: ['person helping', 'people helping'] };
/** Limits stop new things. They never hide or take away what is there. */
export async function allow(email: string, what: keyof typeof NOUN, wouldHave: number, occasion?: unknown) {
  if (alwaysFree(occasion)) return;
  const plan = await planOf(email), max = PLANS[plan][what];
  if (wouldHave <= max) return;
  const next = plan === 'free' ? PLANS.pro : PLANS.premium, more = next[what] === Infinity ? 'as many as you like' : next[what];
  throw new Fail(402, `The ${PLANS[plan].name} plan holds ${max} ${NOUN[what][max === 1 ? 0 : 1]}. ${next.name} holds ${more}, for $${next.price - PLANS[plan].price} once.`, { upgrade: next.id, price: next.price - PLANS[plan].price });
}
