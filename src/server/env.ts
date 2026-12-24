/** Server settings. Names match what is already configured in Vercel. */
export const env = (key: string): string => (process.env[key] ?? '').trim();
export const isProd = () => process.env.NODE_ENV === 'production';

export function secret(): string {
  const s = env('NEXTAUTH_SECRET') || env('AUTH_SECRET');
  if (s) return s;
  if (isProd()) throw new Error('NEXTAUTH_SECRET is not set');
  return 'dev-only-secret';
}
