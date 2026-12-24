import { siteFor, siteById } from '../../../../server/access';
import { cleanSite, freeSlug, readBook, saveManifest, siteOf, withPlan } from '../../../../server/book';
import { db, eq } from '../../../../server/db';
import { dropPhoto, isKept } from '../../../../server/files';
import { limit } from '../../../../server/limit';
import { served, setVisibility, visibilityOf } from '../../../../server/visibility';
import { Fail, readBody, route, text } from '../../../../server/http';
import { slugify, toManifest } from '../../../../lib/site';
export const prerender = false;

export const GET = route(async (ctx) => { const { site, role } = await siteFor(ctx); return readBook(site, role); });

/** Autosave. A stale save is refused and answered with the newer copy. */
export const PUT = route(async (ctx) => {
  const { site: row } = await siteFor(ctx, 'editor');
  const body = await readBody(ctx.request);
  const next = withPlan(body.site ? toManifest(cleanSite(body.site), row.ai_manifest) : row.ai_manifest, body);
  const saved = await saveManifest(row, next, {}, text(body.updatedAt, 40) || row.updated_at);
  if (!saved) { const fresh = (await siteById(row.id))!; throw new Fail(409, 'Someone else just saved a change.', { site: siteOf(fresh), updatedAt: fresh.updated_at }); }
  return { updatedAt: saved.updated_at };
});

/** Publish, take down, change who can see it, or change the address. */
export const POST = route(async (ctx) => {
  const { site: row, role, user } = await siteFor(ctx, 'editor');
  await limit(`publish:${user.email}`, 120, 3600);
  const body = await readBody(ctx.request), action = text(body.action), now = new Date().toISOString();
  let m = row.ai_manifest;
  if (action === 'address') {
    if (role !== 'owner') throw new Fail(403, 'Only the host can change the address.');
    const slug = slugify(text(body.slug, 60));
    if (slug.length < 3) throw new Fail(400, 'Use at least three letters or numbers.');
    if (slug === row.subdomain) return { slug };
    await freeSlug(siteOf(row), slug);
    await db.update('sites', { id: eq(row.id) }, { subdomain: slug, site_config: { ...row.site_config, slug } });
    // The old link keeps working on every invitation already sent.
    await db.upsert('site_redirects', { old_subdomain: row.subdomain, new_subdomain: slug }, 'old_subdomain');
    await db.update('site_redirects', { new_subdomain: eq(row.subdomain) }, { new_subdomain: slug });
    return { slug, updatedAt: (await siteById(row.id))!.updated_at };
  }
  if (action === 'publish') {
    const site = siteOf(row);
    if (!site.a) throw new Fail(400, 'Add a name before publishing.');
    const want = text(body.visibility), password = text(body.password, 80);
    if (want === 'password' && password.length < 3) throw new Fail(400, 'Choose a password guests can type easily, at least three letters.');
    m = { ...m, published: true, publishedAt: m.publishedAt || now };
    if (['link', 'public', 'password'].includes(want)) m = setVisibility(m, want as 'link', password);
    else if (visibilityOf(m) === 'draft') m = setVisibility(m, ['bachelor-party', 'bachelorette-party'].includes(site.occasion) ? 'link' : 'public', '');
    const saved = await saveManifest(row, m, { published: true, published_at: row.published_at ?? now, published_manifest: m });
    if (!saved) throw new Fail(409, 'A change was still saving. Press publish again.');
    return { visibility: visibilityOf(m), updatedAt: saved.updated_at };
  }
  if (action === 'visibility') {
    const want = text(body.visibility), password = text(body.password, 80);
    if (!['link', 'public', 'password'].includes(want)) throw new Fail(400, 'Choose who can see the site.');
    if (want === 'password' && password.length < 3) throw new Fail(400, 'Choose a password guests can type easily, at least three letters.');
    m = setVisibility(m, want as 'link', password);
    const pub = { ...served(row), visibility: m.visibility, privacyGate: m.privacyGate, comingSoon: m.comingSoon };
    const saved = await saveManifest(row, m, row.published_manifest ? { published_manifest: pub } : {});
    if (!saved) throw new Fail(409, 'A change was still saving. Try again.');
    return { visibility: visibilityOf(m), updatedAt: saved.updated_at };
  }
  if (action === 'stills') {
    // Pictures of the place, taken in the host's browser after publishing. They
    // go on what guests see too, without publishing anything else.
    const now = body.stills && typeof body.stills === 'object' ? (body.stills as Record<string, unknown>) : {}, stills: Record<string, string> = { key: text(now.key, 40) };
    for (const [k, v] of Object.entries(now).slice(0, 40)) if (/^[a-z][a-z0-9-]{0,30}$/.test(k) && k !== 'key' && isKept(row.id, String(v))) stills[k] = String(v);
    if (!stills.key || !row.published_manifest) throw new Fail(409, 'The site isn’t online.');
    const old = Object.values((served(row).v2 as { stills?: Record<string, string> } | undefined)?.stills ?? {}), put = (x: typeof m) => ({ ...x, v2: { ...(x.v2 as object | undefined), stills } }) as typeof m;
    const saved = await saveManifest(row, put(m), { published_manifest: put(served(row)) });
    if (!saved) throw new Fail(409, 'A change was still saving. Try again.');
    await Promise.allSettled(old.filter((u) => u && !Object.values(stills).includes(u)).map((u) => dropPhoto(row.id, u)));
    return { updatedAt: saved.updated_at };
  }
  if (action === 'unpublish') {
    m = { ...m, published: false, publishedAt: '' };
    const saved = await saveManifest(row, m, { published: false, published_manifest: null });
    if (!saved) throw new Fail(409, 'A change was still saving. Try again.');
    return { visibility: 'draft', updatedAt: saved.updated_at };
  }
  throw new Fail(400, 'Nothing to do.');
});

export const DELETE = route(async (ctx) => {
  const { site } = await siteFor(ctx, 'owner');
  const { eraseSites } = await import('../../../../server/erase');
  await eraseSites([site.id]);
});
