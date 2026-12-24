/** The gallery's examples, with the pictures scripts/scenes.mjs took of them. */
import { existsSync } from 'node:fs';
import { sampleSite, spot, whereOf, type Site } from '../lib/site';
import { sceneOf } from '../lib/scene-of';
import { compose } from '../server/engine';
import { layout, standsOf, stillKey } from './layout';
import grounds from './grounds.json';

/** Four of them are set in real places, and this is what the map says is there. */
export function placed(s: Site): Site { const g = (grounds as Record<string, { name: string; lat: number; data: string }>)[s.look]; return g ? { ...s, map: spot({ at: whereOf(s), ...g }) } : s; }

export function exampleSite(id?: string, over: Partial<Site> = {}): Site {
  const s = placed(sampleSite(id, over)), scene = sceneOf(s), plan = layout(s, scene, compose(scene)), has = (n: string) => existsSync(`public/scenes/${n}.webp`), stills: Record<string, string> = { key: stillKey(scene, plan) };
  for (const slot of [...standsOf(plan).flatMap((x) => [x.slot, `${x.slot}-tall`]), ...plan.tales.map((_, i) => `tale-${i}`)]) if (has(`site-${s.look}-${slot}`)) stills[slot] = `/scenes/site-${s.look}-${slot}.webp`;
  return { ...s, stills };
}
