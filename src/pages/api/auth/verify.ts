import type { APIRoute } from 'astro';
import { db, eq } from '../../../server/db';
import { unseal } from '../../../server/token';
export const prerender = false;
export const GET: APIRoute = async ({ url, redirect }) => {
  const t = unseal<{ e: string }>('verify', url.searchParams.get('t'));
  if (!t) return redirect('/account?confirmed=no');
  await db.update('account_credentials', { email: eq(t.e), email_verified_at: 'is.null' }, { email_verified_at: new Date().toISOString() });
  return redirect('/account?confirmed=yes');
};
