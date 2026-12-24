import type { APIRoute } from 'astro';
import { env, isProd } from '../../../server/env';
import { safeNext } from '../../../server/http';
import { originOf } from '../../../server/origin';
import { randomToken, seal } from '../../../server/token';
export const prerender = false;
export const GET: APIRoute = ({ url, cookies, redirect, request }) => {
  if (!env('GOOGLE_CLIENT_ID')) return redirect('/login?error=google');
  const nonce = randomToken(), secure = isProd() && !env('INSECURE_COOKIES');
  cookies.set('pl-google', seal('google', { nonce, next: safeNext(url.searchParams.get('next')) }, 600), { path: '/api/auth', httpOnly: true, sameSite: 'lax', secure, maxAge: 600 });
  return redirect(`https://accounts.google.com/o/oauth2/v2/auth?${new URLSearchParams({
    client_id: env('GOOGLE_CLIENT_ID'), redirect_uri: `${originOf(request)}/api/auth/callback/google`, response_type: 'code', scope: 'openid email profile', state: nonce, nonce, prompt: 'select_account',
  })}`);
};
