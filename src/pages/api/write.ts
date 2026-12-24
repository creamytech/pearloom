import { need } from '../../server/access';
import { cleanSite } from '../../server/book';
import { db, eq } from '../../server/db';
import { Fail, readBody, route, text } from '../../server/http';
import { limit } from '../../server/limit';
import { alwaysFree, planOf } from '../../server/plan';
import { JOBS, draft, type Job } from '../../server/write';
import { PLANS } from '../../lib/plans';
export const prerender = false;

export const POST = route(async ({ cookies, request }) => {
  const user = await need(cookies), body = await readBody(request), job = text(body.job) as Job, site = cleanSite(body.site);
  if (!Object.hasOwn(JOBS, job)) throw new Fail(400, 'Choose what to write.');
  await limit(`write:${user.email}`, 12, 60, 'Give it a minute, then try again.');
  await limit(`write-day:${user.email}`, 120, 86400, 'That’s a lot of drafts for one day. More tomorrow.');
  const now = new Date(), month = new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth())).toISOString();
  const max = alwaysFree(site.occasion) ? Infinity : PLANS[await planOf(user.email)].drafts;
  const used = max === Infinity ? 0 : await db.count('product_events', { event: 'eq.draft', email: eq(user.email), created_at: `gte.${month}` });
  if (used >= max) throw new Fail(402, `That’s all ${max} drafts for this month. Pass has no limit, for $${PLANS.pro.price} once.`, { upgrade: 'pro' });
  const versions = await draft(job, site, text(body.words, 2000));
  if (max !== Infinity) await db.insert('product_events', { event: 'draft', email: user.email, props: { job } }).catch((err) => console.error('[write count]', err));
  return { versions, left: max === Infinity ? null : max - used - 1 };
});
