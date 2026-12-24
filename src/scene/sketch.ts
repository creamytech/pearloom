/** Small drawings of single moments, taken one after another on a canvas nobody sees. */
import { compose } from './place';
import { ready } from './wake';
import { Stage } from './gl';
import { shot } from './shots';
import type { Moment, Scene } from '../lib/scene';

let stage: Stage | null = null, line: Promise<unknown> = Promise.resolve();
export function sketch(scene: Scene, moment: Moment, w = 1000, h = 800): Promise<Blob> {
  const job = line.then(async () => {
    await ready(); const s = { ...scene, hour: scene.hour === 'night' && scene.style !== 'candlelit' ? 'golden' as const : scene.hour }, set = compose(s, moment);
    stage ??= new Stage(document.createElement('canvas'), { quality: 'high', frames: 24 }); await stage.show(set, s, { ...shot(set, 'close', scene.seed + moment.length), edge: [.06, .06, .06, .06] }); return stage.still(w, h);
  });
  line = job.catch(() => {}); return job;
}
