// The picture that shows up when somebody pastes a site into a chat.
// Drawn from the same look, colors, names and date as the site itself.
import { existsSync, mkdirSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { Resvg } from '@resvg/resvg-js';
import { fmt } from '../lib/dates';
import { colorway, face, look } from '../lib/looks';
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
/** A picture of the place, if one has been taken, as bytes. */
export type Art = { bytes: Uint8Array; type: string } | null;
const under = (art: Art) => (art ? `<image x="0" y="-60" width="${W}" height="750" preserveAspectRatio="xMidYMax slice" href="data:${art.type};base64,${Buffer.from(art.bytes).toString('base64')}"/>` : '');

/** A breath of the page's own color behind the words, so trees never run through a name. */
const veil = (lo: string, hi = lo) => `<defs><linearGradient id="v" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="${hi}" stop-opacity=".95"/><stop offset=".62" stop-color="${lo}" stop-opacity=".72"/><stop offset="1" stop-color="${lo}" stop-opacity="0"/></linearGradient></defs><rect width="${W}" height="400" fill="url(#v)"/>`;

export function card(s: Site, width = W, art: Art = null): Uint8Array {
  const l = look(s.look), c = colorway(l, s.colorway), name = title(s), oneLine = s.b ? `${s.a} & ${s.b}` : s.a || name;
  const lines = [...oneLine].length > 17 && s.b ? [`${s.a} &`, s.b] : [oneLine], facts = [fmt(s.date, { month: 'long', day: 'numeric', year: 'numeric' }), s.city || s.venue].filter(Boolean).join('   ');
  const sky = l.dark ? [c.bg, c.c, c.c] : [c.c, c.bg, c.bg], box = art ? { x: 90, y: 44, w: 1020, h: lines.length > 1 ? 250 : 170 } : { x: 110, y: 120, w: 980, h: 300 };
  const rim = `<rect x="34" y="34" width="${W - 68}" height="${H - 68}" fill="none" stroke="${c.b}" stroke-width="1.5"/>`;
  // Letters outside the drawn set would come out as boxes: show the place alone.
  const plain = /^[\u0020-\u00ff\u2018-\u201d\u2013\u2014]*$/;
  return draw(frame(`<defs><linearGradient id="g" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="${sky[0]}"/><stop offset=".62" stop-color="${sky[1]}"/><stop offset="1" stop-color="${sky[2]}"/></linearGradient></defs><rect width="${W}" height="${H}" fill="url(#g)"/>${under(art)}${art ? veil(c.bg, l.dark ? c.bg : c.c) : rim}`
    + (plain.test(oneLine) ? set(lines, `card-${face(s.face, l)}`, { ...box, fill: l.dark ? c.a : c.ink }) : '') + (plain.test(facts) ? `<text x="${W / 2}" y="${art ? box.y + box.h + 44 : 500}" font-family="card-text" font-size="32" text-anchor="middle" fill="${c.ink}" xml:space="preserve">${esc(facts)}</text>` : '')), width).render().asPng();
}

/** Pearloom's own card: the villa from the home page, under the promise. */
export const ours = (art: Art) => draw(frame(`<defs><linearGradient id="g" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#c9dcec"/><stop offset=".7" stop-color="#fff"/></linearGradient></defs><rect width="${W}" height="${H}" fill="url(#g)"/>${under(art)}${veil('#ffffff', '#c9dcec')}${set(['Pearloom'], 'card-kalnia', { x: 250, y: 40, w: 700, h: 150, fill: '#1b2a3a' })}<text x="600" y="236" font-family="card-text" font-size="33" text-anchor="middle" fill="#1b2a3a">A website built around your place, for weddings and every other event</text>`)).render().asPng();

/** The mark at the size a phone's home screen wants. */
export const icon = (mark: string) => draw(`<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 180 180"><defs><linearGradient id="g" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#c9dcec"/><stop offset="1" stop-color="#fff"/></linearGradient></defs><rect width="180" height="180" fill="url(#g)"/>${mark.replace('<svg ', '<svg x="32" y="32" width="116" height="116" ')}</svg>`, 180).render().asPng();
