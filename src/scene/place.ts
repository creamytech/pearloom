/**
 * The place engine's front door. The work itself is in Rust (`engine/`), built
 * to WebAssembly so the browser and the server run the very same file:
 * `npm run engine` rebuilds it.
 */
import { DININGS, MOMENTS, SEASONS, SETTINGS, type Moment, type Scene } from '../lib/scene';

export interface Placed { part: string; x: number; y: number; z: number; r: number; s: number }
/** The land as triangles, ready for the graphics card. */
export interface Ground { pos: Float32Array; nrm: Int8Array; col: Uint8Array; idx: Uint32Array }
/** Places worth pointing a camera at: where, which way it faces, how tall. */
export interface Mark { x: number; y: number; z: number; r: number; h: number }
export interface Marks { home?: Mark; vow?: Mark; feast?: Mark; own?: Mark; shore?: Mark; mid: Mark }
export interface Set3 {
  items: Placed[]; marks: Marks; hill: (x: number, y: number) => number; ground: (paint: number) => Ground; shade: number; small: boolean;
  /** Only for a real place, built from the map: how big the venue is, whether it's in a town, how far the map runs, its buildings, and what to paint on the ground. */
  real?: { size: number; town: boolean; reach: number; built: () => Ground; lines: () => Float32Array };
}

interface Engine { memory: WebAssembly.Memory; ask(): number; lay(): number; out(): number; hill(x: number, y: number): number; dig(paint: number): number; pos(): number; nrm(): number; col(): number; idx(): number; names(): number; names_len(): number; raise(): number; count(): number; draw(): number; lines(): number; land(n: number): number; boil(lat: number, lng: number, slack: number, nth: number): number; kept(): number }
let engine: Engine | null = null, parts: string[] = [], held: Uint8Array | null = null;

/** Hands the engine over once it has been fetched or read. */
export function wake(made: WebAssembly.Instance) {
  engine = made.exports as unknown as Engine;
  const at = engine.names(), text = new TextDecoder().decode(new Uint8Array(engine.memory.buffer, at, engine.names_len()));
  parts = text.split('\n')[0].split(' ');
  return text;
}
export const awake = () => !!engine;

/** The engine holds one place at a time; this makes sure it is the right one. */
function hold(e: Engine, bytes: Uint8Array, map?: Uint8Array) {
  if (held === bytes) return 0;
  if (map) { const at = e.land(map.length); new Uint8Array(e.memory.buffer, at, map.length).set(map); }
  new Uint8Array(e.memory.buffer, e.ask(), 32).set(bytes); held = bytes; return e.lay();
}
const unpack = (s: string) => { try { return Uint8Array.from(atob(s), (c) => c.charCodeAt(0)); } catch { return new Uint8Array(); } };

/** Boils a stretch of map down to what a model of it needs, small enough to save with the site. */
export function boil(map: Uint8Array, lat: number, lng: number, slack = 0, nth = 0): Uint8Array {
  const e = engine; if (!e) throw new Error('The place engine is not awake yet');
  held = null; const at = e.land(map.length); new Uint8Array(e.memory.buffer, at, map.length).set(map);
  const n = e.boil(lat, lng, slack, nth); return new Uint8Array(e.memory.buffer, e.kept(), n).slice();
}

/** What stands where in a scene, or in a small one of a moment. */
export function compose(s: Scene, moment?: Moment): Set3 {
  const e = engine; if (!e) throw new Error('The place engine is not awake yet');
  const part = (p: string) => parts.indexOf(p), bytes = new Uint8Array(32), v = new DataView(bytes.buffer);
  bytes.set([SETTINGS.indexOf(s.setting), part(s.building), SEASONS.indexOf(s.season), part(s.ceremony), DININGS.indexOf(s.dining), moment ? MOMENTS.indexOf(moment) : 255]);
  v.setUint32(6, s.seed, true); bytes.set([s.trees.length, ...s.trees.map(part), s.extras.length, ...s.extras.map(part)], 10);
  const map = !moment && s.ground ? unpack(s.ground) : undefined; if (map) bytes[31] = 1;
  const n = hold(e, bytes, map), o = new Float64Array(e.memory.buffer, e.out(), 34 + n * 6).slice(), mark = (i: number): Mark | undefined => (o[i + 4] < 0 ? undefined : { x: o[i], y: o[i + 1], z: o[i + 2], r: o[i + 3], h: o[i + 4] });
  const mesh = (c: number): Ground => { const i = e.count(), m = e.memory.buffer; return { pos: new Float32Array(m, e.pos(), c * 4).slice(), nrm: new Int8Array(m, e.nrm(), c * 4).slice(), col: new Uint8Array(m, e.col(), c * 4).slice(), idx: new Uint32Array(m, e.idx(), i).slice() }; };
  return {
    items: Array.from({ length: n }, (_, i) => { const k = 34 + i * 6; return { part: parts[o[k]], x: o[k + 1], y: o[k + 2], z: o[k + 3], r: o[k + 4], s: o[k + 5] }; }),
    marks: { mid: mark(1)!, home: mark(6), vow: mark(11), feast: mark(16), own: mark(21), shore: mark(26) }, shade: o[0], small: !!moment,
    hill: (x, y) => { hold(e, bytes, map); return e.hill(x, y); },
    ground: (paint) => {
      hold(e, bytes, map); return mesh((e.dig(paint) + 1) ** 2);
    },
    ...(o[31] > 0 ? { real: { size: o[31], town: o[32] > 0, reach: o[33], built: () => { hold(e, bytes, map); return mesh(e.raise()); }, lines: () => { hold(e, bytes, map); const k = e.draw(); return new Float32Array(e.memory.buffer, e.lines(), k).slice(); } } } : {}),
  };
}
