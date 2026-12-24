import { createHmac, randomBytes, scrypt, timingSafeEqual, createHash } from 'node:crypto';
import { secret } from './env';

export const randomToken = (bytes = 24) => randomBytes(bytes).toString('base64url');
export const sha256 = (s: string) => createHash('sha256').update(s).digest('hex');
export const same = (a: string, b: string) => { const x = Buffer.from(a), y = Buffer.from(b); return x.length === y.length && timingSafeEqual(x, y); };

// `purpose` is mixed into the signature: a link made to unsubscribe can
// never be replayed as a sign-in.
const mac = (purpose: string, payload: string) => createHmac('sha256', `${secret()}:${purpose}`).update(payload).digest('base64url');

export function seal(purpose: string, data: object, seconds?: number): string {
  const payload = Buffer.from(JSON.stringify(seconds ? { ...data, exp: Math.floor(Date.now() / 1000) + seconds } : data)).toString('base64url');
  return `${payload}.${mac(purpose, payload)}`;
}
export function unseal<T extends object>(purpose: string, token: string | undefined | null): T | null {
  const [payload, sig, extra] = (token ?? '').split('.');
  if (!payload || !sig || extra !== undefined || !same(sig, mac(purpose, payload))) return null;
  try {
    const data = JSON.parse(Buffer.from(payload, 'base64url').toString()) as T & { exp?: number };
    return data.exp && data.exp < Date.now() / 1000 ? null : data;
  } catch { return null; }
}

const COST = { N: 16384, r: 8, p: 1 } as const;
const derive = (password: string, salt: string, length: number) =>
  new Promise<Buffer>((ok, no) => scrypt(password, salt, length, COST, (err, key) => (err ? no(err) : ok(key))));
/** Same format existing accounts already use, so nobody has to reset. */
export async function hashPassword(password: string) {
  const salt = randomBytes(16).toString('hex');
  return `s2$${salt}$${(await derive(password, salt, 64)).toString('hex')}`;
}
export async function checkPassword(password: string, stored: string | null | undefined) {
  const [version, salt, hex] = (stored ?? '').split('$');
  // Do the same work when there is no account, so timing says nothing.
  const expected = Buffer.from(version === 's2' && hex ? hex : '00'.repeat(64), 'hex');
  const actual = await derive(password, salt || 'none', expected.length || 64);
  return version === 's2' && expected.length === actual.length && timingSafeEqual(expected, actual);
}
