import type { APIRoute } from 'astro';
import { LOOKS } from '../lib/looks';
import { OCCASIONS } from '../lib/occasions';
/** Our own pages only. Hosts' sites are theirs to share. */
export const GET: APIRoute = ({ site }) => {
  const paths = ['/', '/looks', '/events', '/pricing', '/privacy', '/terms', ...LOOKS.map((l) => `/looks/${l.id}`), ...OCCASIONS.filter((o) => o.id !== 'story').map((o) => `/events/${o.id}`)];
  return new Response(`<?xml version="1.0" encoding="UTF-8"?><urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">${paths.map((p) => `<url><loc>${new URL(p, site)}</loc></url>`).join('')}</urlset>`, { headers: { 'Content-Type': 'application/xml' } });
};
