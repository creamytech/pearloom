import { need } from '../../../server/access';
import type { SiteRow } from '../../../server/access';
import { cleanSite, freeSlug, siteOf, withPlan } from '../../../server/book';
import { DbError, db, eq, inList } from '../../../server/db';
import { limit } from '../../../server/limit';
import { allow, alwaysFree } from '../../../server/plan';
import { putRows, isKind } from '../../../server/rows';
import { visibilityOf } from '../../../server/visibility';
import { Fail, readBody, route, text, type Dict } from '../../../server/http';
import { title, toManifest } from '../../../lib/site';
export const prerender = false;

/** Every event this person hosts or helps with. */
export const GET = route(async ({ cookies }) => {
  const user = await need(cookies);
  const helping = await db.list<{ site_id: string }>('cohosts', { email: eq(user.email), select: 'site_id' });
  const [own, shared] = await Promise.all([
    db.list<SiteRow>('sites', { creator_email: eq(user.email), order: 'updated_at.desc' }),
    helping.length ? db.list<SiteRow>('sites', { id: inList(helping.map((h) => h.site_id)), order: 'updated_at.desc' }) : [],
  ]);
  return { user, events: [...own.map((r) => [r, true] as const), ...shared.map((r) => [r, false] as const)].map(([r, mine]) => {
    const s = siteOf(r);
    return { id: r.id, slug: r.subdomain, title: title(s), occasion: s.occasion, date: s.date, look: s.look, colorway: s.colorway, mine, visibility: visibilityOf(r.ai_manifest) };
  }) };
});

/** Save a whole event to the account: the site and any planning done so far. */
export const POST = route(async ({ cookies, request }) => {
  const user = await need(cookies);
  await limit(`create:${user.email}`, 20, 3600);
  const body = await readBody(request, 3_500_000);
  const site = cleanSite(body.site), key = text(body.key, 60);
  if (!site.a) throw new Fail(400, 'Add a name first, so the site has something to be called.');
  // Pressing save twice, or coming back from sign-in twice, makes one event.
  const mine = await db.list<SiteRow>('sites', { creator_email: eq(user.email) });
  const again = key && mine.find((r) => r.site_config?.pressKey === key);
  if (again) return { id: again.id, slug: again.subdomain };
  await allow(user.email, 'sites', mine.filter((r) => !alwaysFree(r.ai_manifest?.occasion)).length + 1, site.occasion);
  const rows = (k: string) => (Array.isArray(body[k]) ? (body[k] as Dict[]) : []);
  if (rows('guests').length) await allow(user.email, 'guests', rows('guests').length, site.occasion);
  // Two couples with the same names can press at the same moment. Whoever
  // comes second gets the next free address rather than an error.
  let slug = '', row!: SiteRow;
  for (let tries = 0; !row; tries++) {
    slug = await freeSlug(site);
    try {
      [row] = await db.insert<SiteRow>('sites', {
        subdomain: slug, creator_email: user.email, ai_manifest: withPlan(toManifest(site), body), published: false,
        site_config: { slug, creator_email: user.email, names: [site.a, site.b], createdAt: new Date().toISOString(), ...(key ? { pressKey: key } : {}) },
      });
    } catch (err) { if (!(err instanceof DbError) || err.code !== '23505' || tries > 5) throw err; }
  }
  try {
    for (const kind of ['guests', 'tasks', 'costs', 'vendors']) if (isKind(kind) && rows(kind).length) await putRows(kind, row.id, rows(kind));
  } catch (err) {
    await db.remove('sites', { id: eq(row.id) });
    throw err;
  }
  return { id: row.id, slug };
});
