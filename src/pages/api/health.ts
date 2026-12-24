import { db, hasDb } from '../../server/db';
import { json } from '../../server/http';
export const prerender = false;
export const GET = async () => { const ok = hasDb() && (await db.list('sites', { select: 'id', limit: 1 }).then(() => true, () => false)); return json({ ok }, ok ? 200 : 503); };
