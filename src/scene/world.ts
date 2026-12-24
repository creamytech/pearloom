/**
 * One place behind a whole page. Each section says where the camera should be
 * for it; scrolling walks between them, and the sun moves with the day. On a
 * device that can't draw it, or one that asked for less motion, the sections
 * keep the pictures they came with and nothing here runs.
 *
 *   <section data-shot="aisle" data-shift="0,-.2" data-edge="0,0,0,.1" data-hour="dusk">
 */
import { compose, type Set3 } from './place';
import { ready } from './wake';
import { Stage } from './gl';
import { between, shot, type Shot, type ShotName } from './shots';
import type { Hour, Scene } from '../lib/scene';

interface Stop { el: HTMLElement; shot: ShotName; shift: number[]; edge: number[]; tallShift: number[]; tallEdge: number[]; hour: Hour; zoom: number; cover: boolean }
const nums = (s: string | undefined, or: number[]) => { const n = (s ?? '').split(',').map(Number); return s && n.every(Number.isFinite) ? n : or; };
export const readStop = (el: HTMLElement): Stop => { const d = el.dataset, shift = nums(d.shift, [0, 0]), edge = nums(d.edge, [0, 0, 0, 0]); return { el, shot: (d.shot ?? 'arrive') as ShotName, shift, edge, tallShift: nums(d.tallShift, [0, shift[1]]), tallEdge: nums(d.tallEdge, [0, edge[1], 0, edge[3]]), hour: (d.hour ?? 'golden') as Hour, zoom: Number(d.zoom ?? 1), cover: d.shot === 'none' }; };

/** Can this device draw it well? Software drawing can, but at a crawl. */
export function able(): boolean {
  try {
    if (new URLSearchParams(location.search).has('draw')) return true;
    if ((navigator as { connection?: { saveData?: boolean } }).connection?.saveData) return false;
    const gl = document.createElement('canvas').getContext('webgl2'); if (!gl) return false;
    const i = gl.getExtension('WEBGL_debug_renderer_info'), name = i ? String(gl.getParameter(i.UNMASKED_RENDERER_WEBGL)) : ''; gl.getExtension('WEBGL_lose_context')?.loseContext();
    return !/swiftshader|llvmpipe|software|basic render/i.test(name);
  } catch { return false; }
}
/** The camera for one stop, on a screen of this shape. */
export function frame(set: Set3, scene: Scene, s: Pick<Stop, 'shot' | 'shift' | 'edge' | 'tallShift' | 'tallEdge' | 'zoom'>, wide: boolean): Shot {
  const v = shot(set, s.shot, scene.seed, wide), [x, y] = wide ? s.shift : s.tallShift;
  if (s.zoom !== 1) v.fov /= s.zoom;
  return { ...v, shift: [x * 2, y * 2], edge: (wide ? s.edge : s.tallEdge) as Shot['edge'] };
}

export class World {
  stage: Stage; scene!: Scene; set!: Set3; private stops: Stop[] = []; private shots: Shot[] = []; private raf = 0; private wide = true; private lean = 0; private leanTo = 0; private turn = 0; private slow = 0; private last = 0;
  private calm = matchMedia('(prefers-reduced-motion: reduce)'); onMove?: (at: number) => void;

  constructor(private canvas: HTMLCanvasElement) {
    const small = Math.min(screen.width, screen.height) < 700; this.stage = new Stage(canvas, { quality: small ? 'low' : 'high', density: small ? .8 : 1 });
    const again = () => this.nudge(); addEventListener('scroll', again, { passive: true }); addEventListener('resize', () => { this.fit(); this.nudge(); });
    document.addEventListener('visibilitychange', () => this.stage.pause(document.hidden));
    if (matchMedia('(hover:hover)').matches) addEventListener('pointermove', (e) => { this.leanTo = (e.clientX / innerWidth - .5) * -5; this.nudge(); }, { passive: true });
  }
  async open(scene: Scene, stops: HTMLElement[]) { this.stops = stops.map(readStop); await this.place(scene); }
  /** Put up a different place, letting it grow. */
  async place(scene: Scene, grow = false) {
    await ready(); const set = compose(scene); this.scene = scene; this.set = set; this.fit(false);
    const at = this.now(); await this.stage.show(set, scene, at.shot); this.stage.hour(at.a, at.b, at.t); if (grow && !this.calm.matches) this.stage.rise(); this.nudge();
  }
  private fit(redraw = true) { this.stage.fit(); this.wide = this.canvas.width >= this.canvas.height; if (this.set) this.shots = this.stops.map((s) => (s.cover ? null! : frame(this.set, this.scene, s, this.wide))); this.shots.forEach((s, i) => { if (!s) this.shots[i] = this.shots[i - 1] ?? this.shots.find(Boolean)!; }); if (redraw) this.stage.touch(); }
  /** Which two stops the page is between, and how far along. Each holds still while it is being read. */
  private now() {
    const mid = innerHeight / 2, y = this.stops.map((s) => { const r = s.el.getBoundingClientRect(); return [r.top + Math.min(mid, r.height / 2), r.bottom - Math.min(mid, r.height / 2)]; });
    let i = 0; while (i < y.length - 1 && (y[i][1] + y[i + 1][0]) / 2 < mid && y[i + 1][0] <= mid) i++;
    let j = i, t = 0; if (i < y.length - 1 && y[i][1] < mid) { j = i + 1; t = (mid - y[i][1]) / Math.max(1, y[j][0] - y[i][1]); }
    t = Math.min(1, Math.max(0, (t - .14) / .72)); t = t * t * t * (t * (t * 6 - 15) + 10); if (this.calm.matches || this.stops[i]?.cover || this.stops[j]?.cover) t = Math.round(t);
    return { shot: t ? between(this.shots[i], this.shots[j], t) : this.shots[i], a: this.stops[i].hour, b: this.stops[j].hour, t, at: i + t, hidden: this.stops[t < .5 ? i : j].cover };
  }
  private seen = '';
  nudge() { if (!this.raf && this.set) this.raf = requestAnimationFrame(this.step); }
  private step = (time: number) => {
    this.raf = 0; const n = this.now(); this.lean += (this.leanTo - this.lean) * .07; this.turn *= n.at > .02 ? .9 : 1; const yaw = (this.calm.matches ? 0 : this.lean) + this.turn, key = `${n.at.toFixed(4)} ${yaw.toFixed(2)}`;
    if (key !== this.seen) {
      this.seen = key; this.stage.view.yaw = yaw; this.stage.hour(n.a, n.b, n.t); this.stage.aim(n.shot); this.onMove?.(n.at);
      // If this device can't keep up while moving, draw a smaller picture until it stops.
      const ms = time - this.last; if (ms < 400) { this.slow = this.slow * .9 + ms * .1; if (this.slow > 34 && this.stage.density > .5) { this.stage.density *= .8; this.stage.fit(); this.slow = 16; } } this.last = time;
    }
    if (Math.abs(this.leanTo - this.lean) > .02 || (n.at > .02 && Math.abs(this.turn) > .05)) this.nudge();
  };
  /** Let someone turn the place with a finger or a mouse. */
  handle(el: HTMLElement) {
    let x = 0, on = false;
    el.addEventListener('pointerdown', (e) => { if ((e.target as Element).closest('button,a,input,textarea,[role=listbox],label')) return; on = true; x = e.clientX; el.setPointerCapture(e.pointerId); el.dataset.held = ''; });
    el.addEventListener('pointermove', (e) => { if (!on) return; this.turn = Math.max(-70, Math.min(70, this.turn - (e.clientX - x) * .16)); x = e.clientX; this.nudge(); });
    for (const t of ['pointerup', 'pointercancel']) el.addEventListener(t, () => { on = false; delete el.dataset.held; });
  }
}
