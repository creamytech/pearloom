import type { APIContext, AstroCookies } from 'astro';
import { currentUser, type User } from './auth';
import { db, eq } from './db';
import { Fail, isUuid, type Dict } from './http';

export interface SiteRow {
  id: string; subdomain: string; creator_email: string | null; site_config: Dict | null; ai_manifest: Dict; published_manifest: Dict | null;
  published: boolean | null; published_at: string | null; updated_at: string; created_at: string;
}
export type Role = 'owner' | 'editor' | 'guest-manager' | 'viewer';
const RANK: Record<Role, number> = { viewer: 0, 'guest-manager': 1, editor: 2, owner: 3 };

export async function need(cookies: AstroCookies): Promise<User> {
  const user = await currentUser(cookies);
  if (!user) throw new Fail(401, 'Sign in to keep going.');
  return user;
}
export const siteBySlug = (slug: string) => (/^[a-z0-9-]{1,80}$/.test(slug) ? db.one<SiteRow>('sites', { subdomain: eq(slug) }) : Promise.resolve(null));
export const siteById = (id: string) => (isUuid(id) ? db.one<SiteRow>('sites', { id: eq(id) }) : Promise.resolve(null));

export async function roleOn(site: SiteRow, email: string): Promise<Role | null> {
  if ((site.creator_email ?? '').toLowerCase() === email) return 'owner';
  const row = await db.one<{ role: Role }>('cohosts', { site_id: eq(site.id), email: eq(email), select: 'role' });
  return row && row.role in RANK ? row.role : null;
}
/** The one door to a site's private data. A site you can't see is a 404. */
export async function siteFor(ctx: Pick<APIContext, 'cookies' | 'params'>, least: Role = 'viewer') {
  const user = await need(ctx.cookies);
  const site = await siteById(ctx.params.id ?? '');
  const role = site && (await roleOn(site, user.email));
  if (!site || !role) throw new Fail(404, 'That event could not be found on your account.');
  if (RANK[role] < RANK[least]) throw new Fail(403, 'You can look at this event but not change it. Ask the host for more access.');
  return { user, site, role };
}
