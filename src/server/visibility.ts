import type { Dict } from './http';
import type { SiteRow } from './access';

export type Visibility = 'draft' | 'link' | 'public' | 'password';
const obj = (v: unknown): Dict => (v && typeof v === 'object' ? (v as Dict) : {});
const str = (v: unknown) => (typeof v === 'string' ? v.trim() : '');

export const passwordOf = (m: Dict) => {
  const old = obj(m.comingSoon);
  return (old.passwordProtected ? str(old.password) : '') || str(obj(m.privacyGate).password);
};
/** Read from the working copy, so taking a site down works at once. */
export function visibilityOf(m: Dict): Visibility {
  if (!(m.published === true || str(m.publishedAt))) return 'draft';
  const v = str(m.visibility);
  if (v === 'draft') return 'draft';
  if (passwordOf(m) && v !== 'public' && v !== 'link-only') return 'password';
  if (v === 'public') return 'public';
  return v || ['bachelor-party', 'bachelorette-party'].includes(str(m.occasion)) ? (v === 'password' ? 'public' : 'link') : 'public';
}
export const setVisibility = (m: Dict, v: Exclude<Visibility, 'draft'>, password: string): Dict => ({
  ...m, visibility: v === 'link' ? 'link-only' : v, comingSoon: { enabled: false }, privacyGate: v === 'password' ? { enabled: true, password } : { enabled: false },
});
/** Guests see the last published copy, never edits in progress. */
export const served = (row: SiteRow): Dict => row.published_manifest ?? row.ai_manifest;
