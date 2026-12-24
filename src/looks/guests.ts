// Every yes lights a lamp. The strings hang over the reply form, and there is
// always a little more string than there are people.
import { rng } from '../lib/art';

export const countLine = (n: number) => (n === 0 ? 'The first yes lights the first lamp.' : n === 1 ? 'One lamp lit. One person is coming.' : `${n} lamps lit, one for everyone coming.`);

/** Strings of lamps across `w` by `h`: `on` of them lit, in the order people said yes. */
export function lamps(on: number, seed = 1, w = 1000, h = 260) {
  const r = rng(seed), room = Math.max(24, Math.ceil(on * 1.3)), rows = Math.min(5, 2 + Math.floor(room / 40)), per = Math.ceil(room / rows), size = Math.min(.8, 15 / per + .24);
  let wires = '', bulbs = '';
  // Fill evenly across the strings rather than one string at a time.
  const spot: [x: number, y: number, tilt: number][] = [];
  for (let k = 0; k < rows; k++) {
    const y0 = 6 + r() * 34 + k * 16, y1 = 6 + r() * 34 + k * 16, sag = (h - 70) * (.42 + .5 * (k + 1) / rows) * (.85 + r() * .3), at = (t: number): [number, number] => [t * w, y0 + (y1 - y0) * t + sag * 4 * t * (1 - t)];
    const pts = Array.from({ length: 25 }, (_, i) => at(i / 24)); wires += `<path d="M${pts.map(([x, y]) => `${x.toFixed(0)} ${Math.min(h - 26, y).toFixed(1)}`).join('L')}"/>`;
    for (let i = 0; i < per; i++) { const [x, y] = at((i + .5 + (r() - .5) * .16) / per); spot.push([x, Math.min(h - 26, y), (r() - .5) * 14]); }
  }
  const order = spot.map((_, i) => ({ i, n: (i % per) * 7919 % per + Math.floor(i / per) / rows })).sort((a, b) => a.n - b.n);
  order.slice(0, room).forEach(({ i }, n) => { const [x, y, tilt] = spot[i], lit = n < on; bulbs += `<g transform="translate(${x.toFixed(1)} ${y.toFixed(1)}) rotate(${tilt.toFixed(1)}) scale(${size.toFixed(2)})"><g class="g${lit ? ' on' : ''}" style="--k:${n}">${lit ? '<circle class="glow" cy="12" r="24"/>' : ''}<path class="cap" d="M-3 0h6v5h-6z"/><path class="glass" d="M-3 5c0 3-5 5-5 11a8 8 0 0 0 16 0c0-6-5-8-5-11z"/></g></g>`; });
  return `<g class="wire">${wires}</g>${bulbs}`;
}
