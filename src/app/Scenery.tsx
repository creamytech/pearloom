/** The place itself behind a screen: drawn live where that can be done well, a picture where it can't. */
import { useEffect, useRef, useState } from 'preact/hooks';
import type { Scene } from '../lib/scene';
import type { ShotName } from '../scene/shots';
import type { Stage } from '../scene/gl';
import type { Set3 } from '../scene/place';
import { able } from '../scene/able';

type Two = [number, number]; type Four = [number, number, number, number];
interface Props { scene: Scene; shot?: ShotName; shift?: Two; edge?: Four; tallShift?: Two; tallEdge?: Four; zoom?: number; /** Shown until the live one is ready, and instead of it where it can't be drawn. Empty for none; left out, a picture in the same style. */ still?: string; /** The same picture for a screen taller than it is wide. */ tall?: string; class?: string }
const calm = () => matchMedia('(prefers-reduced-motion: reduce)').matches;

export function Scenery({ scene, shot = 'arrive', shift = [0, -.2], edge = [0, 0, 0, .12], tallShift = shift, tallEdge = edge, zoom = 1, still, tall, class: cls = '' }: Props) {
  const canvas = useRef<HTMLCanvasElement>(null), [live, setLive] = useState(false), [off, setOff] = useState(() => !able());
  const me = useRef({ stage: null as Stage | null, set: null as Set3 | null, line: Promise.resolve() as Promise<unknown>, gone: false }).current, key = JSON.stringify(scene);
  const how = { shot, shift, edge, tallShift, tallEdge, zoom };
  useEffect(() => {
    if (off) return; me.gone = false;
    me.line = me.line.then(async () => {
      if (me.gone) return; const [{ ready }, { compose }, { Stage }, { frame }] = await Promise.all([import('../scene/wake'), import('../scene/place'), import('../scene/gl'), import('../scene/world')]); await ready(); if (me.gone || !canvas.current) return;
      const first = !me.stage, small = Math.min(screen.width, screen.height) < 700, stage = (me.stage ??= new Stage(canvas.current, { quality: small ? 'low' : 'high', density: small ? .8 : 1 })), set = (me.set = compose(scene));
      if (first) stage.fit(); await stage.show(set, scene, frame(set, scene, how, canvas.current.width >= canvas.current.height)); stage.hour(scene.hour, scene.hour, 0); if (me.gone) return;
      if (!first && !calm()) stage.rise(); if (first) { const on = () => { stage.onSettled = undefined; setLive(true); }; if (still) stage.onSettled = on; else on(); }
    }).catch((err) => { console.warn(err); setOff(true); });
  }, [key, off]);
  useEffect(() => {
    const el = canvas.current; if (!el) return;
    const fit = async () => { const { stage, set } = me; if (!stage || !set) return; const { frame } = await import('../scene/world'); stage.fit(); stage.aim(frame(set, scene, how, el.width >= el.height)); };
    const o = new ResizeObserver(() => void fit()); o.observe(el);
    const seen = new IntersectionObserver(([x]) => me.stage?.pause(!x.isIntersecting)); seen.observe(el);
    return () => { o.disconnect(); seen.disconnect(); };
  }, [key]);
  useEffect(() => () => { me.gone = true; me.stage?.destroy(); me.stage = null; }, []);
  return <div class={`set ${cls}`} aria-hidden="true" data-live={live || undefined}>{(still || (off && still === undefined)) && <picture key={still}>{tall && <source media="(max-aspect-ratio:1/1)" srcset={tall} />}<img src={still || `/scenes/style-${scene.style}.webp`} alt="" /></picture>}{!off && <canvas ref={canvas} />}</div>;
}
