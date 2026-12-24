// Every reply adds one thing to the page, and each look adds its own kind.
import { flower, rng, blob } from '../lib/art';

export const GUEST_LINE: Record<string, [none: string, one: string, many: string]> = {
  meld: ['The first reply starts the pool.', 'One drop in the pool', '# drops in the pool'],
  marquee: ['The first reply takes the front row.', 'One ticket gone', '# tickets gone'],
  picnic: ['The first reply brings the first cherry.', 'One person at the table', '# people at the table'],
  postmark: ['The first reply sticks the first stamp.', 'One reply in the mailbag', '# replies in the mailbag'],
  nocturne: ['The first reply lights the first star.', 'One star out already', '# stars out already'],
  folio: ['The first reply goes at the top of the list.', 'One person coming', '# people coming'],
  bloom: ['The first reply plants the first flower.', 'One flower in the garden', '# flowers in the garden'],
  balloon: ['The first reply blows up the first balloon.', 'One balloon up', '# balloons up'],
};

function shape(look: string, seed: number): string {
  const r = rng(seed), ink = ['var(--a)', 'var(--b)', 'var(--c)'], fill = ink[Math.floor(r() * 3)], tilt = Math.round((r() - 0.5) * 30);
  switch (look) {
    case 'meld': return `<path d="${blob(seed, 15 + r() * 13, 6, 0.3)}" fill="${r() > 0.5 ? 'var(--a)' : 'var(--b)'}"/>`;
    case 'marquee': return `<path transform="rotate(${tilt})" d="M-17-10H17V-4a4 4 0 0 0 0 8V10H-17V4a4 4 0 0 0 0-8Z" fill="${r() > 0.35 ? 'var(--c)' : 'var(--bg)'}"/>`;
    case 'picnic': return `<g transform="rotate(${tilt})"><path d="M-7 4Q-3-12 6-16 8-4 8 5" fill="none" stroke="var(--ink)" stroke-width="1.8"/><circle cx="-7" cy="8" r="7.5" fill="var(--a)"/><circle cx="8" cy="9" r="7.5" fill="var(--a)"/><circle cx="-9.5" cy="5.5" r="1.9" fill="#fff" opacity=".7"/><circle cx="5.5" cy="6.5" r="1.9" fill="#fff" opacity=".7"/></g>`;
    case 'postmark': return `<g transform="rotate(${tilt})"><rect x="-13" y="-16" width="26" height="32" fill="var(--bg)" stroke="var(--bg)" stroke-width="5" stroke-dasharray="3 2.2"/><rect x="-10.5" y="-13.5" width="21" height="27" fill="${fill === 'var(--c)' ? 'var(--ink)' : fill}"/><circle cx="${Math.round(r() * 8 - 4)}" cy="-5" r="3.6" fill="var(--bg)"/><path d="M-10.5 7Q-4 0 2 6T10.5 4V13.5H-10.5Z" fill="var(--bg)" opacity=".55"/></g>`;
    case 'nocturne': { const k = 6 + r() ** 2 * 13; return `<path d="M0-${k}Q${k * 0.12}-${k * 0.12} ${k} 0 ${k * 0.12} ${k * 0.12} 0 ${k}-${k * 0.12} ${k * 0.12}-${k} 0-${k * 0.12}-${k * 0.12} 0-${k}Z" fill="${r() > 0.3 ? 'var(--a)' : 'var(--ink)'}"/>`; }
    case 'bloom': { const f = flower(`g${seed}`), a = r() > 0.4 ? 'var(--a)' : 'var(--c)', b = a === 'var(--a)' ? 'var(--c)' : 'var(--a)'; return `<g transform="scale(${(0.15 + r() * 0.1).toFixed(3)}) rotate(${tilt})">${f.petals.filter((p) => p.ring < 2).map((p) => `<path d="${p.d}" transform="rotate(${p.turn})" fill="${p.ring ? `color-mix(in srgb,${a} 70%,#fff)` : a}"/>`).join('')}<circle r="17" fill="${b}"/></g>`; }
    case 'balloon': { const skin = ['var(--a)', 'var(--b)', '#fff'][Math.floor(r() * 3)]; return `<g transform="rotate(${tilt / 2})"><path d="M0 14q5 9-1 20" fill="none" stroke="var(--ink)" stroke-width="1.2"/><path d="M0-18c10 0 15 7 15 15S7 14 0 14-15 5-15-3-10-18 0-18Z" fill="${skin}"/><ellipse cx="-6" cy="-8" rx="2.5" ry="4.5" fill="#fff" opacity=".6" transform="rotate(25 -6 -8)"/></g>`; }
    default: return `<circle r="${(5 + r() * 12).toFixed(1)}" fill="${r() > 0.72 ? 'var(--a)' : 'none'}" stroke="var(--a)" stroke-width="1.5"/>`;
  }
}

export const countLine = (look: string, n: number) => { const [none, one, many] = GUEST_LINE[look]; return n === 0 ? none : n === 1 ? one : many.replace('#', String(n)); };

/** Guests sit in reply order, outward from the middle like seeds in a sunflower. */
export function crowd(look: string, seeds: number[], w = 1000, h = 300) {
  const n = Math.max(seeds.length, 6), s = Math.min(3.2, Math.sqrt((w * h) / n) / 70);
  return seeds.map((seed, i) => {
    const t = i * 2.39996, d = seeds.length === 1 ? 0 : Math.sqrt((i + 0.5) / n);
    const x = w / 2 + Math.cos(t) * d * (w / 2 - 34 * s), y = h / 2 + Math.sin(t) * d * (h / 2 - 34 * s);
    return `<g transform="translate(${x.toFixed(1)} ${y.toFixed(1)}) scale(${s.toFixed(2)})"><g class="g" style="--k:${Math.min(i, 60)}">${shape(look, seed)}</g></g>`;
  }).join('');
}
