// Accounts: email and password, or Google. The email address is the
// account; everything a person owns is keyed by it.
import type { AstroCookies } from 'astro';
import { db, eq, hasDb } from './db';
import { seal, unseal, sha256 } from './token';
import { isProd } from './env';

export interface User { email: string; name: string }
interface Session extends User { fp: string }
const COOKIE = 'pl-session', DAYS = 60;

export interface Credentials { email: string; password_hash: string; display_name: string | null; email_verified_at: string | null; reset_token_hash: string | null; reset_expires_at: string | null; verify_token_hash: string | null }
export const credentials = (email: string) => db.one<Credentials>('account_credentials', { email: eq(email) });

// The fingerprint ties a session to the password it was opened with, so
// changing a password signs every other device out.
/** Stands in for a password on Google accounts until one is chosen. */
export const LOCKED = 'locked';
const fingerprint = (c: Credentials | null) => (c && c.password_hash !== LOCKED ? sha256(c.password_hash).slice(0, 16) : '');
const seen = new Map<string, { fp: string; until: number }>();
async function currentFingerprint(email: string) {
  const hit = seen.get(email);
  if (hit && hit.until > Date.now()) return hit.fp;
  const fp = fingerprint(await credentials(email));
  if (seen.size > 5000) seen.clear();
  seen.set(email, { fp, until: Date.now() + 60_000 });
  return fp;
}

export async function signIn(cookies: AstroCookies, user: User) {
  seen.delete(user.email);
  const fp = await currentFingerprint(user.email);
  cookies.set(COOKIE, seal('session', { ...user, fp }, DAYS * 86400), { path: '/', httpOnly: true, sameSite: 'lax', secure: isProd() && !process.env.INSECURE_COOKIES, maxAge: DAYS * 86400 });
}
export const signOut = (cookies: AstroCookies) => cookies.delete(COOKIE, { path: '/' });

export async function currentUser(cookies: AstroCookies): Promise<User | null> {
  const s = unseal<Session>('session', cookies.get(COOKIE)?.value);
  if (!s?.email || !hasDb()) return null;
  return (await currentFingerprint(s.email)) === s.fp ? { email: s.email, name: s.name } : null;
}

/** An account exists if anything has ever been kept under this address. */
export async function accountExists(email: string) {
  const [c, ...rest] = await Promise.all([
    credentials(email), db.one('user_preferences', { email: eq(email), select: 'email' }), db.one('sites', { creator_email: eq(email), select: 'id' }), db.one('cohosts', { email: eq(email), select: 'email' }), db.one('user_plans', { user_email: eq(email), select: 'plan' }),
  ]);
  return { any: !!c || rest.some(Boolean), credentials: c };
}
export async function remember(email: string, name: string) {
  const old = await db.one<{ display_name: string | null }>('user_preferences', { email: eq(email), select: 'display_name' });
  if (!old) await db.insert('user_preferences', { email, display_name: name || null, onboarded_at: new Date().toISOString(), terms_accepted_at: new Date().toISOString() });
  return old?.display_name || name;
}
/** Google proves the address itself; a password account confirms by email. */
export const isConfirmed = async (email: string) => { const c = await credentials(email); return !c || !!c.email_verified_at; };
export const passwordProblem = (p: string) => (p.length < 8 ? 'Use at least 8 characters. A few words you’ll remember works well.' : p.length > 200 ? 'Keep it under 200 characters.' : '');
