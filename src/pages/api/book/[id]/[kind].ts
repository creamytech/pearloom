import { siteFor } from '../../../../server/access';
import { db, eq } from '../../../../server/db';
import { allow } from '../../../../server/plan';
import { dropRows, isKind, patchRow, putRows } from '../../../../server/rows';
import { Fail, readBody, route, type Dict } from '../../../../server/http';
import type { APIContext } from 'astro';
export const prerender = false;

async function open(ctx: APIContext) {
  const kind = ctx.params.kind;
  if (!isKind(kind)) throw new Fail(404, 'Not found.');
  return { kind, ...(await siteFor(ctx, kind === 'guests' ? 'guest-manager' : 'editor')), body: await readBody(ctx.request, 3_000_000) };
}
export const POST = route(async (ctx) => {
  const { kind, site, body } = await open(ctx);
  const rows = (Array.isArray(body.rows) ? body.rows : []) as Dict[];
  if (kind === 'guests') await allow(site.creator_email!, 'guests', (await db.count('guests', { site_id: eq(site.id) })) + rows.length, site.ai_manifest.occasion);
  return { rows: await putRows(kind, site.id, rows) };
});
export const PATCH = route(async (ctx) => { const { kind, site, body } = await open(ctx); return { row: await patchRow(kind, site.id, body) }; });
export const DELETE = route(async (ctx) => { const { kind, site, body } = await open(ctx); await dropRows(kind, site.id, body.ids); });
