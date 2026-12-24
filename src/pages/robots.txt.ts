import type { APIRoute } from 'astro';
export const GET: APIRoute = ({ site }) => new Response(`User-agent: *\nDisallow: /api/\nDisallow: /account\nDisallow: /plan\nDisallow: /make\nDisallow: /try/\nDisallow: /join/\nDisallow: /g/\n\nSitemap: ${new URL('/sitemap.xml', site)}\n`);
