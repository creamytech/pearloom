// The picture that shows up when somebody pastes a site into a chat.
// Drawn from the same look, colors, names and date as the site itself.
import { existsSync, mkdirSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { Resvg } from '@resvg/resvg-js';
import { blob, flower, moonPath, moonPhase, seedOf, sky } from '../lib/art';
import { fmt } from '../lib/dates';
import { colorway, inkOn, look } from '../lib/looks';
import { title, type Site } from '../lib/site';

const FONTS = import.meta.glob<string>('./fonts/*.ttf', { eager: true, query: '?inline', import: 'default' });
let files: string[] | null = null;
/** The renderer wants paths, so the bundled fonts are written out once. */
function fontFiles() {
  if (files) return files;
  const dir = join(tmpdir(), 'pearloom-fonts');
  mkdirSync(dir, { recursive: true });
  files = Object.entries(FONTS).map(([path, data]) => {
    const to = join(dir, path.split('/').pop()!);
    if (!existsSync(to)) writeFileSync(to, Buffer.from(data.split(',')[1], 'base64'));
    return to;
  });
  return files;
}
const W = 1200, H = 630;
const draw = (svg: string, width = W) => new Resvg(svg, { fitTo: { mode: 'width', value: width }, font: { fontFiles: fontFiles(), loadSystemFonts: false, defaultFontFamily: 'card-text' } });
const esc = (s: string) => s.replace(/[&<>"]/g, (c) => `&#${c.charCodeAt(0)};`);
const frame = (inner: string) => `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${W} ${H}" width="${W}" height="${H}">${inner}</svg>`;

interface Box { x: number; y: number; w: number; h: number; align: 'start' | 'middle'; fill: string }
/** Set lines as large as the box allows, measured rather than guessed. */
function set(lines: string[], font: string, b: Box, upper = false) {
  const text = lines.map((l) => (upper ? l.toUpperCase() : l)), size = 100, lead = upper ? 1.02 : 0.98;
  const widths = text.map((l) => { const box = draw(frame(`<text x="0" y="200" font-family="${font}" font-size="${size}">${esc(l)}</text>`)).getBBox(); return box?.width || l.length * 50; });
  const k = Math.min(b.w / Math.max(...widths), b.h / (text.length * size * lead)) * size, x = b.align === 'middle' ? b.x + b.w / 2 : b.x, top = b.y + (b.h - text.length * k * lead) / 2;
  return text.map((l, i) => `<text x="${x}" y="${(top + k * (0.79 + i * lead)).toFixed(1)}" font-family="${font}" font-size="${k.toFixed(1)}" text-anchor="${b.align}" fill="${b.fill}">${esc(l)}</text>`).join('');
}

export function card(s: Site, width = W): Uint8Array {
  const l = look(s.look), c = colorway(l, s.colorway), name = title(s), seed = seedOf(name), lines = s.b ? [`${s.a} &`, s.b] : [s.a || name];
  const facts = [fmt(s.date, { month: 'long', day: 'numeric', year: 'numeric' }), s.city || s.venue].filter(Boolean);
  const rect = (fill: string) => `<rect width="${W}" height="${H}" fill="${fill}"/>`, small = (x: number, y: number, align: string, fill: string) => `<text x="${x}" y="${y}" font-family="card-text" font-size="34" text-anchor="${align}" fill="${fill}">${facts.map((f, i) => `<tspan${i ? ' dx="28"' : ''}>${esc(f)}</tspan>`).join('')}</text>`;
  const bloom = () => { const f = flower(name); return f.petals.map((p) => `<path d="${p.d}" transform="rotate(${p.turn})" fill="${p.ring ? c.c : c.a}" fill-opacity="${p.ring === 1 ? 1 : 0.92}"/>`).join('') + `<circle r="${f.core}" fill="${c.ink}"/>`; };
  const scenes: Record<string, () => [art: string, box: Box, foot: string]> = {
    meld: () => [`${rect(c.bg)}<path d="${blob(seed, 330, 7, 0.26, 400, 290)}" fill="${c.a}"/><path d="${blob(seed + 9, 300, 7, 0.26, 800, 360)}" fill="${c.b}"/>`, { x: 190, y: 110, w: 820, h: 350, align: 'middle', fill: c.ink }, small(600, 540, 'middle', c.ink)],
    marquee: () => [rect(c.a), { x: 60, y: 40, w: 1080, h: 460, align: 'start', fill: inkOn(c.a, c) }, small(62, 575, 'start', inkOn(c.a, c))],
    picnic: () => { const q = 75, band = (n: number, f: (i: number) => string) => Array.from({ length: n }, (_, i) => (i % 2 ? '' : f(i * q))).join(''); return [`${rect(c.bg)}<g fill="${c.a}" fill-opacity=".42">${band(9, (y) => `<rect y="${y}" width="${W}" height="${q}"/>`)}${band(16, (x) => `<rect x="${x}" width="${q}" height="${H}"/>`)}</g><rect x="150" y="95" width="900" height="440" rx="60" fill="#fff"/>`, { x: 220, y: 135, w: 760, h: 290, align: 'middle', fill: c.ink }, small(600, 490, 'middle', c.ink)]; },
    postmark: () => [`${rect('#fff')}${Array.from({ length: 24 }, (_, i) => `<path d="M${i * 80 - 640} ${H}l${H} -${H}h40l-${H} ${H}z" fill="${i % 2 ? c.a : c.b}"/>`).join('')}<rect x="45" y="45" width="1110" height="540" fill="${c.bg}"/>`, { x: 120, y: 95, w: 960, h: 330, align: 'middle', fill: c.ink }, small(600, 515, 'middle', c.ink)],
    nocturne: () => { const k = sky(name, W, H); return [`${rect(c.bg)}${k.stars.map((t) => `<circle cx="${t.x}" cy="${t.y}" r="${t.r}" fill="${c.ink}" opacity="${t.o}"/>`).join('')}<g transform="translate(965 220)"><circle r="150" fill="${c.c}"/><path d="${moonPath(s.date ? moonPhase(s.date) : 0.5, 150)}" fill="${c.a}"/></g>`, { x: 80, y: 130, w: 700, h: 330, align: 'start', fill: c.ink }, small(82, 545, 'start', c.a)]; },
    folio: () => [`${rect(c.bg)}<circle cx="1010" cy="190" r="120" fill="none" stroke="${c.a}" stroke-width="3"/><circle cx="905" cy="190" r="120" fill="none" stroke="${c.a}" stroke-width="3"/>`, { x: 70, y: 250, w: 760, h: 240, align: 'start', fill: c.ink }, small(72, 560, 'start', c.ink)],
    bloom: () => [`${rect(c.bg)}<g transform="translate(925 300) scale(2.5)">${bloom()}</g>`, { x: 70, y: 110, w: 560, h: 350, align: 'start', fill: c.ink }, small(72, 550, 'start', c.ink)],
    balloon: () => [`${rect(c.bg)}${[[150, 150, c.a], [1050, 170, c.b], [330, 90, c.c], [900, 80, c.a], [90, 400, c.b], [1110, 430, c.c]].map(([x, y, f]) => `<path d="M${x} ${+y + 92}q24 60-6 150" stroke="${c.ink}" stroke-width="4" fill="none"/><ellipse cx="${x}" cy="${y}" rx="78" ry="92" fill="${f}"/><ellipse cx="${+x - 30}" cy="${+y - 38}" rx="13" ry="22" fill="#fff" opacity=".6"/>`).join('')}`, { x: 230, y: 140, w: 740, h: 330, align: 'middle', fill: c.ink }, small(600, 560, 'middle', c.ink)],
  };
  const [art, box, foot] = scenes[l.id]();
  // Letters outside the drawn set would come out as boxes: show the art alone.
  const plain = /^[\u0020-\u00ff\u2018-\u201d\u2013\u2014]*$/;
  return draw(frame(art + (plain.test(lines.join('')) ? set(lines, `card-${l.id}`, box, l.id === 'marquee') : '') + (plain.test(facts.join('')) ? foot : '')), width).render().asPng();
}

/** Pearloom's own card: the two drops, meeting. */
export const ours = () => draw(frame(`<rect width="${W}" height="${H}" fill="#FFFAFD"/><path d="${blob(7, 330, 7, 0.2, 395, 300)}" fill="#FF9CCB"/><path d="${blob(21, 310, 7, 0.2, 800, 345)}" fill="#D3E24A"/>${set(['Two names in.', 'One website out.'], 'card-meld', { x: 210, y: 150, w: 780, h: 300, align: 'middle', fill: '#3A0F37' })}<text x="600" y="545" font-family="card-meld" font-size="46" text-anchor="middle" fill="#3A0F37">Pearloom</text>`)).render().asPng();
