/** The gallery's examples, with the pictures scripts/scenes.mjs took of them. */
import { existsSync } from 'node:fs';
import { sampleSite, type Site } from '../lib/site';
import { sceneOf } from '../lib/scene-of';
import { compose } from '../server/engine';
import { layout, standsOf, stillKey } from './layout';

export function exampleSite(id?: string, over: Partial<Site> = {}): Site {
  const s = sampleSite(id, over), scene = sceneOf(s), plan = layout(s, scene, compose(scene)), has = (n: string) => existsSync(`public/scenes/${n}.webp`), stills: Record<string, string> = { key: stillKey(scene, plan) };
  for (const slot of [...standsOf(plan).flatMap((x) => [x.slot, `${x.slot}-tall`]), ...plan.tales.map((_, i) => `tale-${i}`)]) if (has(`site-${s.look}-${slot}`)) stills[slot] = `/scenes/site-${s.look}-${slot}.webp`;
  return { ...s, stills };
}
