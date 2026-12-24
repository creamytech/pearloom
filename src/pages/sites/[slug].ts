import type { APIRoute } from 'astro';
import { siteBySlug } from '../../server/access';
import { fromManifest } from '../../lib/site';
import { sitePath } from '../../server/origin';
export const prerender = false;
export const GET: APIRoute = async ({ params, url, redirect, rewrite }) => { const row = await siteBySlug(params.slug ?? ''); return row ? redirect(sitePath(fromManifest(row.ai_manifest).occasion, row.subdomain) + url.search, 301) : rewrite('/404'); };
