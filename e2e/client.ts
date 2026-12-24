// A tiny browser-less visitor: keeps cookies, speaks JSON.
import { readFileSync } from 'node:fs';
export const BASE = process.env.E2E_URL ?? 'http://127.0.0.1:4321';
export class Visitor {
  jar = new Map<string, string>();
  ip = Array.from({ length: 4 }, () => 1 + Math.floor(Math.random() * 250)).join('.');
  async raw(path: string, init: RequestInit = {}) {
    const res = await fetch(BASE + path, { redirect: 'manual', ...init, headers: { 'x-real-ip': this.ip, cookie: [...this.jar].map(([k, v]) => `${k}=${v}`).join('; '), ...init.headers } });
    for (const c of res.headers.getSetCookie()) { const [k, v] = c.split(';')[0].split(/=(.*)/s); if (v && !/max-age=0|expires=thu, 01 jan 1970/i.test(c)) this.jar.set(k, v); else this.jar.delete(k); }
    return res;
  }
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  async call(method: string, path: string, body?: unknown): Promise<{ status: number; body: any }> {
    const res = await this.raw(path, { method, body: body === undefined ? undefined : JSON.stringify(body) });
    return { status: res.status, body: await res.json().catch(() => null) };
  }
  get = (p: string) => this.call('GET', p);
  post = (p: string, b: unknown = {}) => this.call('POST', p, b);
}
export const unique = (name = 'e2e') => `${name}-${Date.now().toString(36)}${Math.random().toString(36).slice(2, 6)}@example.test`;
export const PASSWORD = 'quiet pear orchard';
export async function member(name = 'Maya') { const v = new Visitor(), email = unique(name.toLowerCase()); const r = await v.post('/api/auth/signup', { name, email, password: PASSWORD }); if (r.status !== 200) throw new Error(JSON.stringify(r)); return { v, email }; }
/** Letters land in a file on the local stack instead of going out. */
export const letters = (to: string) => { try { return readFileSync(process.env.MAIL_OUTBOX ?? '/tmp/s/outbox.jsonl', 'utf8').trim().split('\n').filter(Boolean).map((l) => JSON.parse(l)).filter((m) => m.to[0] === to) as { to: string[]; subject: string; text: string; html: string; from: string; headers?: Record<string, string> }[]; } catch { return []; } };
export const linkIn = (text: string, part: string) => new URL(text.match(new RegExp(`https?://\\S*${part}\\S*`))![0]);
