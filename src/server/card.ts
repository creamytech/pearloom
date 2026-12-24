// The picture that shows up when somebody pastes a site into a chat.
// Made of the same photo, colors, names and date as the site itself.
import { existsSync, mkdirSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { Resvg } from '@resvg/resvg-js';
import { fmt } from '../lib/dates';
import { colorway, face, look } from '../lib/looks';
import { NAME, PEAR, PEAR_BOLD } from '../lib/pear';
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

interface Box { x: number; y: number; w: number; h: number; fill: string }
/** Set lines as large as the box allows, measured rather than guessed. */
function set(lines: string[], font: string, b: Box) {
  const size = 100, lead = 0.98, widths = lines.map((l) => { const box = draw(frame(`<text x="0" y="200" font-family="${font}" font-size="${size}">${esc(l)}</text>`)).getBBox(); return box?.width || l.length * 50; });
  const k = Math.min(b.w / Math.max(...widths), b.h / (lines.length * size * lead)) * size, top = b.y + (b.h - lines.length * k * lead) / 2;
  return lines.map((l, i) => `<text x="${b.x + b.w / 2}" y="${(top + k * (0.79 + i * lead)).toFixed(1)}" font-family="${font}" font-size="${k.toFixed(1)}" text-anchor="middle" fill="${b.fill}">${esc(l)}</text>`).join('');
}
/** A picture as bytes the renderer can read: a photo of the hosts cut to the card, or the drawing of their place. */
export type Art = { bytes: Uint8Array; type: string; photo?: boolean } | null;
const href = (a: NonNullable<Art>) => `data:${a.type};base64,${Buffer.from(a.bytes).toString('base64')}`;
/** A breath of the page's own color behind the words, so trees never run through a name. */
const veil = (lo: string, hi: string) => `<defs><linearGradient id="v" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="${hi}" stop-opacity=".95"/><stop offset=".62" stop-color="${lo}" stop-opacity=".72"/><stop offset="1" stop-color="${lo}" stop-opacity="0"/></linearGradient></defs><rect width="${W}" height="400" fill="url(#v)"/>`;

export function card(s: Site, width = W, art: Art = null): Uint8Array {
  const l = look(s.look), c = colorway(l, s.colorway), name = title(s), oneLine = s.b ? `${s.a} & ${s.b}` : s.a || name, photo = !!art?.photo;
  const lines = [...oneLine].length > 17 && s.b ? [`${s.a} &`, s.b] : [oneLine], two = lines.length > 1, facts = [fmt(s.date, { month: 'long', day: 'numeric', year: 'numeric' }), s.city || s.venue].filter(Boolean).join('   ');
  const box = photo ? { x: 70, y: two ? 270 : 360, w: 1060, h: two ? 250 : 160 } : art ? { x: 90, y: 44, w: 1020, h: two ? 250 : 170 } : { x: 110, y: 130, w: 980, h: 300 };
  const deep = l.dark ? c.bg : c.ink, ground = l.dark ? c.c : art ? c.bg : c.c, words = photo ? '#fff' : l.dark ? c.a : c.ink;
  const back = photo ? `<image width="${W}" height="${H}" preserveAspectRatio="xMidYMid slice" href="${href(art!)}"/><defs><linearGradient id="d" x1="0" y1="0" x2="0" y2="1"><stop offset=".3" stop-color="${deep}" stop-opacity="0"/><stop offset="1" stop-color="${deep}" stop-opacity=".86"/></linearGradient></defs><rect width="${W}" height="${H}" fill="url(#d)"/>`
    : art ? `<image x="0" y="-60" width="${W}" height="750" preserveAspectRatio="xMidYMax slice" href="${href(art)}"/>${veil(c.bg, l.dark ? c.bg : c.c)}` : '';
  // Letters outside the drawn set would come out as boxes: show the picture alone.
  const plain = /^[\u0020-\u00ff\u2018-\u201d\u2013\u2014]*$/;
  return draw(frame(`<rect width="${W}" height="${H}" fill="${ground}"/>${back}` + (plain.test(oneLine) ? set(lines, `card-${face(s.face, l)}`, { ...box, fill: words }) : '')
    + (plain.test(facts) ? `<text x="${W / 2}" y="${photo ? 572 : art ? box.y + box.h + 44 : 520}" font-family="card-text" font-size="32" text-anchor="middle" fill="${photo ? '#fff' : c.ink}" xml:space="preserve">${esc(facts)}</text>` : '')), width).render().asPng();
}

/** Pearloom's own card: the pear and the name on green, beside a photo. */
export const ours = (art: Art) => draw(frame(`<rect width="${W}" height="${H}" fill="#17382a"/>${art ? `<image x="700" width="500" height="${H}" preserveAspectRatio="xMidYMid slice" href="${href(art)}"/>` : ''}<g fill="#dcdc78"><path transform="translate(54 66) scale(1.24)" d="${PEAR}"/><path transform="translate(190 188) scale(1)" d="${NAME}"/></g>${['Plan the day.', 'Invite everyone.'].map((t, i) => `<text x="68" y="${430 + i * 76}" font-family="card-hedvig" font-size="74" letter-spacing="-1.6" fill="#fff">${t}</text>`).join('')}<text x="70" y="566" font-family="card-text" font-size="28" fill="#d3ddd5">Websites and planning for every day you gather</text>`)).render().asPng();

/** The pear at the size a phone's home screen wants. */
export const icon = () => draw(`<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 180 180"><rect width="180" height="180" fill="#17382a"/><path transform="translate(24 22) scale(1.2)" fill="#dcdc78" d="${PEAR_BOLD}"/></svg>`, 180).render().asPng();
