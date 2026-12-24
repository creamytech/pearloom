// Personal links printed on invitations before this version of Pearloom.
import type { APIRoute } from 'astro';
import { siteById } from '../../server/access';
import { fromManifest } from '../../lib/site';
import { db, eq } from '../../server/db';
import { sitePath } from '../../server/origin';
export const prerender = false;
export const GET: APIRoute = async ({ params, redirect, rewrite }) => {
  const token = params.token ?? '';
  const g = /^[\w-]{8,80}$/.test(token) ? await db.one<{ site_id: string }>('guests', { or: `(passport_token.eq.${token},guest_token.eq.${token})`, select: 'site_id' }) : null;
  const site = g && (await siteById(g.site_id));
  return site ? redirect(`${sitePath(fromManifest(site.ai_manifest).occasion, site.subdomain)}?g=${token}`) : rewrite('/404');
};
