// Resend tells us when a letter bounced, so hosts can fix the address.
import { createHmac } from 'node:crypto';
import type { APIRoute } from 'astro';
import { db, inList } from '../../../server/db';
import { env } from '../../../server/env';
import { asEmail } from '../../../server/http';
import { same } from '../../../server/token';
export const prerender = false;
const COLUMN: Record<string, string> = { 'email.bounced': 'email_bounced_at', 'email.complained': 'email_bounced_at', 'email.opened': 'email_opened_at', 'email.delivered': 'email_delivered_at' };
export const POST: APIRoute = async ({ request }) => {
  const body = await request.text(), h = request.headers, id = h.get('svix-id'), at = h.get('svix-timestamp'), key = env('RESEND_WEBHOOK_SECRET');
  const want = createHmac('sha256', Buffer.from(key.replace(/^whsec_/, ''), 'base64')).update(`${id}.${at}.${body}`).digest('base64');
  if (!key || Math.abs(Date.now() / 1000 - Number(at)) > 300 || !(h.get('svix-signature') ?? '').split(' ').some((s) => same(s.replace(/^v1,/, ''), want))) return new Response('Bad signature', { status: 401 });
  const event = JSON.parse(body) as { type: string; created_at?: string; data?: { to?: string[] | string } }, column = COLUMN[event.type];
  const to = [event.data?.to ?? []].flat().map(asEmail).filter(Boolean);
  if (column && to.length) await db.update('guests', { email: inList(to), email_sent_at: 'not.is.null' }, { [column]: event.created_at ?? new Date().toISOString() });
  return new Response('ok');
};
