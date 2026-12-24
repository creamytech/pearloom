// One press stops the letters. Mail apps POST here by themselves.
import type { APIRoute } from 'astro';
import { db, eq } from '../server/db';
import { esc, readStop } from '../server/mail';
export const prerender = false;
const page = (head: string, words: string, status = 200) => new Response(`<!doctype html><html lang="en"><meta charset="utf-8"><meta name="viewport" content="width=device-width"><meta name="robots" content="noindex"><title>${head}</title><body style="margin:0;min-height:100vh;display:grid;place-content:center;text-align:center;padding:2rem;background:#FCEAF4;color:#3A0F37;font:18px/1.5 system-ui"><h1 style="font:500 3rem/1 Georgia,serif;margin:0 0 1rem">${head}</h1><p>${words}</p>`, { status, headers: { 'Content-Type': 'text/html; charset=utf-8' } });
async function stop(url: URL) {
  const t = readStop(url.searchParams.get('t') ?? '');
  if (!t) return page('That link is incomplete', 'Open it again from the email, or write to hello@pearloom.com.', 400);
  const where = { email: eq(t.e), site_id: t.s ? eq(t.s) : 'is.null', channel: eq(t.c) };
  if (!(await db.one('email_opt_outs', where))) await db.insert('email_opt_outs', { email: t.e, site_id: t.s, channel: t.c });
  return page('Done', `We won’t send ${t.c === 'replies' ? 'reply notices' : 'these emails'} to ${esc(t.e)} again.`);
}
export const POST: APIRoute = ({ url }) => stop(url);
/** Opening the link asks first: some mail scanners open every link. */
export const GET: APIRoute = ({ url }) => {
  const t = readStop(url.searchParams.get('t') ?? '');
  return t ? page('Stop these emails?', `<form method="post"><button style="font:600 18px system-ui;background:#3A0F37;color:#fff;border:0;border-radius:99px;padding:1rem 2rem;cursor:pointer">Yes, stop them</button></form>`) : page('That link is incomplete', 'Open it again from the email, or write to hello@pearloom.com.', 400);
};
