import type { APIRoute } from 'astro';
import { credentials, remember, signIn } from '../../../../server/auth';
import { db, eq } from '../../../../server/db';
import { env } from '../../../../server/env';
import { originOf } from '../../../../server/origin';
import { same, unseal } from '../../../../server/token';
export const prerender = false;
interface Claims { aud: string; iss: string; exp: number; email?: string; email_verified?: boolean; name?: string; nonce?: string }

export const GET: APIRoute = async ({ url, cookies, redirect, request }) => {
  const kept = unseal<{ nonce: string; next: string }>('google', cookies.get('pl-google')?.value), code = url.searchParams.get('code');
  cookies.delete('pl-google', { path: '/api/auth' });
  if (!kept || !code || !same(kept.nonce, url.searchParams.get('state') ?? '')) return redirect('/login?error=google');
  try {
    const res = await fetch('https://oauth2.googleapis.com/token', { method: 'POST', signal: AbortSignal.timeout(10_000), body: new URLSearchParams({
      code, client_id: env('GOOGLE_CLIENT_ID'), client_secret: env('GOOGLE_CLIENT_SECRET'), redirect_uri: `${originOf(request)}/api/auth/callback/google`, grant_type: 'authorization_code',
    }) });
    const { id_token } = (await res.json()) as { id_token?: string };
    // Straight from Google over TLS, so the claims need checking but not
    // the signature (OpenID Connect Core 3.1.3.7).
    const c = JSON.parse(Buffer.from((id_token ?? '').split('.')[1] ?? '', 'base64url').toString()) as Claims;
    const ok = c.aud === env('GOOGLE_CLIENT_ID') && /^(https:\/\/)?accounts\.google\.com$/.test(c.iss) && c.exp > Date.now() / 1000 && c.nonce === kept.nonce && c.email && c.email_verified;
    if (!ok) throw new Error('claims did not check out');
    const email = c.email!.toLowerCase();
    // A password set by someone who never proved this address was theirs
    // must not outlive its real owner turning up.
    const old = await credentials(email);
    if (old && !old.email_verified_at) await db.remove('account_credentials', { email: eq(email) });
    await signIn(cookies, { email, name: (await remember(email, c.name ?? '')) || '' });
    return redirect(kept.next);
  } catch (err) { console.error('[google]', err); return redirect('/login?error=google'); }
};
