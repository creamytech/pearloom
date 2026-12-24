// The one place prices and limits live. Pricing page, checkout and the
// server's checks all read this; test/plans.test.ts holds it to the doc.
export type PlanId = 'free' | 'pro' | 'premium';
export interface Plan { id: PlanId; name: string; price: number; sites: number; guests: number; photos: number; helpers: number; drafts: number }
export const PLANS: Record<PlanId, Plan> = {
  free: { id: 'free', name: 'Page', price: 0, sites: 2, guests: 100, photos: 50, helpers: 1, drafts: 15 },
  pro: { id: 'pro', name: 'Pass', price: 89, sites: 10, guests: 500, photos: 500, helpers: Infinity, drafts: Infinity },
  premium: { id: 'premium', name: 'Keepsake', price: 199, sites: Infinity, guests: Infinity, photos: Infinity, helpers: Infinity, drafts: Infinity },
};
/** Older names stay honored: nobody loses what they bought. */
const ALIAS: Record<string, PlanId> = { pro: 'pro', pass: 'pro', atelier: 'pro', premium: 'premium', keepsake: 'premium', legacy: 'premium' };
export const planId = (raw: string | null | undefined): PlanId => ALIAS[(raw ?? '').toLowerCase()] ?? 'free';
