import { env } from './env';
/** The address people are using right now. Production links always say
 *  pearloom.com; previews and local copies link to themselves. */
export function originOf(request: Request): string {
  if (env('VERCEL_ENV') === 'production' && env('NEXT_PUBLIC_SITE_URL')) return env('NEXT_PUBLIC_SITE_URL').replace(/\/$/, '');
  const h = request.headers, host = h.get('x-forwarded-host') ?? h.get('host') ?? 'localhost';
  return `${h.get('x-forwarded-proto') ?? (/^(localhost|127\.)/.test(host) ? 'http' : 'https')}://${host}`;
}
export const sitePath = (occasion: string, slug: string) => `/${occasion}/${slug}`;
