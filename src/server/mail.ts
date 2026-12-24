// Email, sent through Resend. Two voices: Pearloom's own (accounts), and a
// host's (invitations), which wear the colors of that host's site.
import { appendFile } from 'node:fs/promises';
import { FACES, colorway, face, inkOn, look } from '../lib/looks';
import { fmt } from '../lib/dates';
import { title, type Site } from '../lib/site';
import { db, eq, inList } from './db';
import { env } from './env';
import { seal, unseal } from './token';

export interface Mail { to: string; subject: string; html: string; text: string; from?: string; replyTo?: string; unsubscribe?: string }
export const canMail = () => !!(env('RESEND_API_KEY') || env('MAIL_OUTBOX'));

const bare = () => { const m = /<([^>]+)>/.exec(env('EMAIL_FROM')); return m?.[1] || env('EMAIL_FROM') || 'invites@pearloom.com'; };
const sender = (name = 'Pearloom') => `"${name.replace(/["\\\r\n<>]/g, '')}" <${bare()}>`;

/** Up to 100 at once. Returns how many were accepted. */
export async function send(mails: Mail[]): Promise<number> {
  const body = mails.map((m) => ({
    from: sender(m.from), to: [m.to], subject: m.subject.replace(/[\r\n]+/g, ' ').slice(0, 180), html: m.html, text: m.text, ...(m.replyTo ? { reply_to: m.replyTo } : {}),
    ...(m.unsubscribe ? { headers: { 'List-Unsubscribe': `<${m.unsubscribe}>`, 'List-Unsubscribe-Post': 'List-Unsubscribe=One-Click' } } : {}),
  }));
  if (env('MAIL_OUTBOX')) { await appendFile(env('MAIL_OUTBOX'), body.map((b) => JSON.stringify(b)).join('\n') + '\n'); return body.length; }
  if (!env('RESEND_API_KEY')) { console.warn('[mail] not set up; skipped', body.length); return 0; }
  const res = await fetch('https://api.resend.com/emails/batch', { method: 'POST', headers: { Authorization: `Bearer ${env('RESEND_API_KEY')}`, 'Content-Type': 'application/json' }, body: JSON.stringify(body), signal: AbortSignal.timeout(20_000) });
  if (!res.ok) { console.error('[mail] refused', res.status, (await res.text()).slice(0, 300)); return 0; }
  return body.length;
}

export const esc = (s: string) => s.replace(/[&<>"']/g, (c) => `&#${c.charCodeAt(0)};`);
const para = (s: string) => s.split(/\n{2,}/).map((p) => esc(p.trim()).replace(/\n/g, '<br>')).filter(Boolean).map((p) => `<p style="margin:0 0 16px">${p}</p>`).join('');
interface Paint { bg: string; ink: string; fill: string; on: string; heading: string; body: string }
const OURS: Paint = { bg: '#F2F5EE', ink: '#16241C', fill: '#17382A', on: '#FFFFFF', heading: "'Hedvig Letters Serif',Georgia,serif", body: "'Hanken Grotesk',Helvetica,Arial,sans-serif" };
const paintOf = (s: Site): Paint => { const l = look(s.look), c = colorway(l, s.colorway), f = FACES[face(s.face, l)]; return { bg: c.bg, ink: c.ink, fill: c.a, on: inkOn(c.a, c), heading: `'${f.heading}',Georgia,serif`, body: `'${f.body}',Helvetica,Arial,sans-serif` }; };

interface Letter { kicker?: string; head: string; words: string; facts?: string[]; button?: [label: string, href: string]; after?: string; foot?: string; unsubscribe?: string }
/** One table-free column that survives every mail client. */
function render(p: Paint, l: Letter) {
  const postal = env('EMAIL_POSTAL_ADDRESS');
  const foot = [l.foot, l.unsubscribe && `<a href="${esc(l.unsubscribe)}" style="color:${p.ink}">Stop these emails</a>`, postal && esc(postal)].filter(Boolean).join('<br>');
  const html = `<!doctype html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width"><meta name="color-scheme" content="light"><title>${esc(l.head)}</title></head><body style="margin:0;background:${p.bg};color:${p.ink}"><div style="max-width:520px;margin:0 auto;padding:48px 24px;font:17px/1.55 ${p.body};color:${p.ink}">`
    + (l.kicker ? `<p style="margin:0 0 12px">${esc(l.kicker)}</p>` : '') + `<h1 style="margin:0 0 24px;font:400 44px/1.05 ${p.heading};letter-spacing:-.02em">${esc(l.head)}</h1>${para(l.words)}`
    + (l.facts?.length ? `<p style="margin:0 0 24px;font-weight:600">${l.facts.map(esc).join('<br>')}</p>` : '')
    + (l.button ? `<p style="margin:28px 0"><a href="${esc(l.button[1])}" style="display:inline-block;background:${p.fill};color:${p.on};text-decoration:none;font-weight:600;font-size:18px;padding:16px 32px;border-radius:6px">${esc(l.button[0])}</a></p>` : '')
    + (l.after ? para(l.after) : '') + (foot ? `<p style="margin:40px 0 0;font-size:14px;line-height:1.6">${foot}</p>` : '') + '</div></body></html>';
  const text = [l.kicker, l.head, l.words, l.facts?.join('\n'), l.button && `${l.button[0]}: ${l.button[1]}`, l.after, l.foot?.replace(/<[^>]+>/g, ''), l.unsubscribe && `Stop these emails: ${l.unsubscribe}`, postal].filter(Boolean).join('\n\n');
  return { html, text };
}
export const ourLetter = (to: string, subject: string, l: Letter): Mail => ({ to, subject, ...render(OURS, l), unsubscribe: l.unsubscribe });

export type Channel = 'guest' | 'replies' | 'news';
export const stopLink = (origin: string, email: string, siteId: string | null, channel: Channel) => `${origin}/stop?t=${seal('stop', { e: email, s: siteId, c: channel })}`;
export const readStop = (t: string) => unseal<{ e: string; s: string | null; c: Channel }>('stop', t);
export async function optedOut(emails: string[], siteId: string): Promise<Set<string>> {
  const rows = emails.length ? await db.list<{ email: string; site_id: string | null }>('email_opt_outs', { email: inList(emails), select: 'email,site_id' }) : [];
  return new Set(rows.filter((r) => !r.site_id || r.site_id === siteId).map((r) => r.email.toLowerCase()));
}
export const muted = async (email: string, siteId: string) => !!(await db.one('email_opt_outs', { email: eq(email), site_id: eq(siteId), channel: 'eq.replies', select: 'id' }));

export const factsOf = (s: Site) => [fmt(s.date), s.time, [s.venue, s.city].filter(Boolean).join(', ')].filter(Boolean);
/** A letter from the host, in the colors of their own site. */
export function hostLetter(s: Site, to: string, subject: string, l: Letter, replyTo?: string): Mail {
  return { to, subject, from: title(s), replyTo, ...render(paintOf(s), { foot: `Sent for ${esc(title(s))} with Pearloom.`, ...l }), unsubscribe: l.unsubscribe };
}
