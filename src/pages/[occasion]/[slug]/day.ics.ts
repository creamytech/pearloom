import type { APIRoute } from 'astro';
import { shiftDays } from '../../../lib/dates';
import { title } from '../../../lib/site';
import { minutes } from '../../../looks/phase';
import { originOf, sitePath } from '../../../server/origin';
import { visit } from '../../../server/visit';
export const prerender = false;
const safe = (s: string) => s.replace(/[\\;,]/g, '\\$&').replace(/\r?\n/g, '\\n');
export const GET: APIRoute = async ({ params, cookies, request }) => {
  const v = await visit(params.slug ?? '', cookies);
  if (!v || !v.site.date || (v.state === 'draft' && !v.host)) return new Response('Not found', { status: 404 });
  const s = v.site, day = s.date.replaceAll('-', ''), at = minutes(s.time || s.events[0]?.time || ''), t = (m: number) => `${String(Math.floor(m / 60)).padStart(2, '0')}${String(m % 60).padStart(2, '0')}00`;
  const locked = v.state === 'locked';
  // Times float: 4 PM means 4 PM where the event is, on any phone.
  const when = at === null ? [`DTSTART;VALUE=DATE:${day}`, `DTEND;VALUE=DATE:${shiftDays(s.date, 1).replaceAll('-', '')}`] : [`DTSTART:${day}T${t(at)}`, `DTEND:${at + 360 < 1440 ? `${day}T${t(at + 360)}` : `${day}T235900`}`];
  const lines = ['BEGIN:VCALENDAR', 'VERSION:2.0', 'PRODID:-//Pearloom//EN', 'BEGIN:VEVENT', `UID:${v.row.id}@pearloom.com`, `DTSTAMP:${new Date().toISOString().replace(/[-:]|\.\d+/g, '')}`, ...when, `SUMMARY:${safe(title(s))}`,
    ...(locked ? [] : [`LOCATION:${safe([s.venue, s.address].filter(Boolean).join(', '))}`]), `URL:${originOf(request)}${sitePath(s.occasion, v.row.subdomain)}`, 'END:VEVENT', 'END:VCALENDAR'];
  return new Response(lines.join('\r\n') + '\r\n', { headers: { 'Content-Type': 'text/calendar; charset=utf-8', 'Content-Disposition': `attachment; filename="${v.row.subdomain}.ics"`, 'Cache-Control': 'private, no-store' } });
};
