// A guest at the door: which site, may they come in, and who are they.
import type { AstroCookies } from 'astro';
import { fromManifest, type Site } from '../lib/site';
import { seedOf } from '../lib/art';
import { roleOn, siteBySlug, type SiteRow } from './access';
import { currentUser } from './auth';
import { db, eq } from './db';
import type { Dict } from './http';
import { fromColumns } from './rows';
import { sha256, unseal } from './token';
import { passwordOf, served, visibilityOf, type Visibility } from './visibility';
import type { Guest } from '../lib/book';

export const doorKey = (row: SiteRow) => sha256(`${row.id}:${passwordOf(row.ai_manifest)}`).slice(0, 24);
export const doorCookie = (row: SiteRow) => `pl-in-${row.id.slice(0, 8)}`;
export interface Visit { row: SiteRow; site: Site; guest: Guest | null; state: 'open' | 'locked' | 'draft'; visibility: Visibility; host: boolean }

export async function visit(slug: string, cookies: AstroCookies, token = ''): Promise<Visit | null> {
  const row = await siteBySlug(slug);
  if (!row) return null;
  const visibility = visibilityOf(row.ai_manifest);
  const found = /^[\w-]{8,80}$/.test(token) ? await db.one<Dict>('guests', { site_id: eq(row.id), passport_token: eq(token) }) : null;
  const guest = found && (fromColumns('guests', found) as unknown as Guest);
  let host = false;
  if (visibility === 'draft' || visibility === 'password') { const user = await currentUser(cookies); host = !!user && !!(await roleOn(row, user.email)); }
  // A personal link is its own key; everyone else needs the password.
  const inside = visibility !== 'password' || host || !!guest || unseal<{ k: string }>('door', cookies.get(doorCookie(row))?.value)?.k === doorKey(row);
  const manifest = visibility === 'draft' ? row.ai_manifest : served(row);
  const names = (row.site_config ?? {}).names;
  return { row, site: fromManifest(manifest, names), guest, state: visibility === 'draft' ? 'draft' : inside ? 'open' : 'locked', visibility, host };
}
/** One mark per person coming. Seeds only: no names leave the guest list. */
export async function crowdOf(siteId: string): Promise<number[]> {
  const rows = await db.list<{ id: string; plus_one_name: string | null }>('guests', { site_id: eq(siteId), status: 'in.(attending,yes,accepted)', select: 'id,plus_one_name', order: 'responded_at.asc.nullslast', limit: 600 });
  return rows.flatMap((r) => (r.plus_one_name ? [seedOf(r.id), seedOf(`${r.id}+`)] : [seedOf(r.id)]));
}
export const guestPhotos = async (row: SiteRow) => (await db.list<{ url: string }>('guest_photos', { site_id: `in.(${row.id},${row.subdomain})`, status: 'eq.approved', select: 'url', order: 'created_at.asc', limit: 500 })).map((p) => p.url);
