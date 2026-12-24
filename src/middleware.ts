import { defineMiddleware } from 'astro:middleware';
import { env, isProd } from './server/env';
import { GATE_COOKIE, gateOpen, gateToken } from './server/gate';

// Photos come from our own storage. On a laptop or in CI that is plain http, which has to be named.
const STORE = /^http:\/\/[^/]+/.exec(env('NEXT_PUBLIC_SUPABASE_URL'))?.[0] ?? '';
const CSP = [
  "default-src 'self'", "script-src 'self' 'unsafe-inline' 'wasm-unsafe-eval'", "style-src 'self' 'unsafe-inline'", `img-src 'self' data: blob: https: ${STORE}`.trim(), "font-src 'self' data:",
  "connect-src 'self'", "frame-src 'self'", "object-src 'none'", "base-uri 'self'", "form-action 'self' https://checkout.stripe.com", "frame-ancestors 'self'",
].join('; ');

export const onRequest = defineMiddleware(async (ctx, next) => {
  const { pathname } = ctx.url;
  if (ctx.isPrerendered) return next();

  // Cookies are SameSite=Lax; this closes what is left of cross-site posting.
  if (!['GET', 'HEAD', 'OPTIONS'].includes(ctx.request.method) && !/^\/api\/(webhooks\/|(billing|stripe)\/webhook$)/.test(pathname)) {
    const origin = ctx.request.headers.get('origin');
    const host = ctx.request.headers.get('x-forwarded-host') ?? ctx.request.headers.get('host');
    if (origin && new URL(origin === 'null' ? 'null://x' : origin).host !== host) return new Response('Cross-site requests are not allowed.', { status: 403 });
  }
  if (!gateOpen() && !/^\/(api|try|cards)\//.test(pathname) && !['/soon', '/stop', '/robots.txt', '/sitemap.xml'].includes(pathname) && ctx.cookies.get(GATE_COOKIE)?.value !== gateToken()) {
    return ctx.redirect(`/soon?next=${encodeURIComponent(pathname + ctx.url.search)}`);
  }
  const res = await next();
  const h = res.headers;
  h.set('Content-Security-Policy', CSP); h.set('X-Content-Type-Options', 'nosniff'); h.set('Referrer-Policy', 'strict-origin-when-cross-origin');
  h.set('Permissions-Policy', 'camera=(), microphone=(), geolocation=()'); h.set('X-Frame-Options', 'SAMEORIGIN');
  if (isProd() && !env('INSECURE_COOKIES')) h.set('Strict-Transport-Security', 'max-age=63072000; includeSubDomains');
  return res;
});
