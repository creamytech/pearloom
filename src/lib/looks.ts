// The eight looks and their colorways. A look is a way of drawing the place,
// with type and a page to match, so its id is also a drawing style. A colorway
// is five inks. Contrast is pinned by test/lib.test.ts.
import type { Style } from './scene';

export interface Colors { bg: string; ink: string; a: string; b: string; c: string }
export interface Colorway extends Colors { id: string; name: string }
export interface Look {
  id: Style; name: string; line: string; face: FaceId;
  /** Light type on a dark page, at every hour. */
  dark?: boolean;
  colorways: Colorway[];
}
const cw = (id: string, name: string, bg: string, ink: string, a: string, b: string, c: string): Colorway => ({ id, name, bg, ink, a, b, c });

/** Type to choose from: the names and headings, and the words under them. `room` is how wide it runs, for sizing names. */
export const FACES = {
  italiana: { name: 'Italiana', about: 'Thin and tall', heading: 'Italiana', body: 'Hanken Grotesk', room: .5 },
  bodoni: { name: 'Bodoni', about: 'Crisp, like a fashion masthead', heading: 'Bodoni Moda', body: 'Hanken Grotesk', room: .55 },
  script: { name: 'Pinyon', about: 'A practiced hand', heading: 'Pinyon Script', body: 'EB Garamond', room: .46 },
  caslon: { name: 'Caslon', about: 'A printed invitation', heading: 'Libre Caslon Display', body: 'Libre Caslon Text', room: .5 },
  yeseva: { name: 'Yeseva', about: 'Full and friendly', heading: 'Yeseva One', body: 'Hanken Grotesk', room: .57 },
  upright: { name: 'Cormorant', about: 'Upright, with a flourish', heading: 'Cormorant Upright', body: 'EB Garamond', room: .46 },
  fredoka: { name: 'Fredoka', about: 'Round and easy', heading: 'Fredoka', body: 'Fredoka', room: .53 },
  poiret: { name: 'Poiret', about: 'Straight from 1925', heading: 'Poiret One', body: 'Jost', room: .56 },
  kalnia: { name: 'Kalnia', about: 'Wide and light', heading: 'Kalnia', body: 'Hanken Grotesk', room: .64 },
  jost: { name: 'Jost', about: 'As plain as it gets', heading: 'Jost', body: 'Jost', room: .53 },
} as const;
export type FaceId = keyof typeof FACES;

export const LOOKS: Look[] = [
  { id: 'natural', name: 'Natural', line: 'Quiet type and your photos as big as they go.', face: 'italiana', colorways: [
    cw('olive', 'Olive', '#FBFAF5', '#2A3125', '#5E6B45', '#B58D52', '#DCE7EA'),
    cw('sky', 'Clear sky', '#FFFFFF', '#1B2A3A', '#2F5877', '#B58D52', '#C9DCEC'),
    cw('rose', 'Rose', '#FDF8F5', '#3B2429', '#9A4B54', '#C79A6B', '#F0DAD6'),
    cw('wheat', 'Wheat', '#FBF6EA', '#35291A', '#8A5A22', '#6F7B52', '#EADFC4'),
  ] },
  { id: 'porcelain', name: 'Porcelain', line: 'Portraits in ovals, blue on white, one thin gold line.', face: 'bodoni', colorways: [
    cw('blue', 'Blue and white', '#FFFFFF', '#172B52', '#2B4C8C', '#B58D52', '#DCE6F2'),
    cw('celadon', 'Celadon', '#FBFDFB', '#1F3A34', '#3F7265', '#B58D52', '#D5E6DE'),
    cw('blush', 'Blush', '#FFFCFB', '#47262C', '#A45566', '#B58D52', '#F3DFDD'),
    cw('bone', 'Bone', '#FAF8F4', '#1E1C1A', '#1E1C1A', '#B58D52', '#E6E1D8'),
  ] },
  { id: 'watercolor', name: 'Watercolor', line: 'Photos that bleed into thick paper, names by hand.', face: 'script', colorways: [
    cw('wisteria', 'Wisteria', '#FDFCFA', '#33304F', '#6C63A0', '#7E9A7A', '#DEDAEE'),
    cw('garden', 'Garden', '#FCFCF7', '#27382B', '#4F7A54', '#C9737B', '#DCE8D6'),
    cw('coast', 'Coast', '#FBFCFC', '#1E3A46', '#2F7286', '#D98E6A', '#D2E5E8'),
    cw('peach', 'Peach', '#FEFAF5', '#4A2C22', '#B05A3C', '#7D8F5E', '#F6DFCD'),
  ] },
  { id: 'ink', name: 'Engraved', line: 'One ink on good paper. Every photo goes black and white.', face: 'caslon', colorways: [
    cw('black', 'Black', '#FBFAF6', '#1A1A1A', '#1A1A1A', '#8A8377', '#E9E6DD'),
    cw('navy', 'Navy', '#FAFAF7', '#16264A', '#16264A', '#8F99AE', '#E2E5EA'),
    cw('bottle', 'Bottle green', '#FAFAF4', '#143528', '#143528', '#8CA093', '#E0E7DE'),
    cw('oxblood', 'Oxblood', '#FBF8F4', '#4F161B', '#4F161B', '#B08F86', '#EDE1DB'),
  ] },
  { id: 'papercut', name: 'Paper', line: 'White-bordered prints, a little crooked, on colored card.', face: 'yeseva', colorways: [
    cw('party', 'Garden party', '#FDF6EE', '#3A2434', '#BC4631', '#3F7D6B', '#F7DCC4'),
    cw('kite', 'Kite', '#EFF5F8', '#1D3247', '#B8492B', '#2F6B8F', '#C8DEE9'),
    cw('mint', 'Mint', '#F1F6EF', '#1F3A30', '#BA4630', '#2F7A5E', '#CFE3D3'),
    cw('lilac', 'Lilac', '#F6F2F9', '#372650', '#8A55A8', '#C2633C', '#DFD3EC'),
  ] },
  { id: 'candlelit', name: 'Candlelit', line: 'After dark, with the photos coming up out of the black.', face: 'upright', dark: true, colorways: [
    cw('midnight', 'Midnight', '#10182B', '#F3EBDD', '#E9C27E', '#8FA0C8', '#1E2A45'),
    cw('wine', 'Wine', '#25101A', '#F7E9E2', '#E8B98A', '#C77D8A', '#3B1B29'),
    cw('forest', 'Forest', '#0E2019', '#EFEFE0', '#E3C27C', '#8DB39A', '#1A3429'),
    cw('smoke', 'Smoke', '#18191B', '#F1EDE6', '#DDBE8C', '#9C9A96', '#2A2C2F'),
  ] },
  { id: 'clay', name: 'Clay', line: 'Round corners and bright slabs of color. Nothing too serious.', face: 'fredoka', colorways: [
    cw('sunny', 'Sunny', '#FFF9EC', '#3A2A1C', '#BE4A17', '#2E7F86', '#FCE7B6'),
    cw('bubble', 'Bubblegum', '#FFF5F5', '#43202F', '#C43A5D', '#3877A6', '#FBD9DE'),
    cw('bigsky', 'Big sky', '#F0F8FD', '#1B3350', '#2672B8', '#BC5A16', '#C5E2F5'),
    cw('meadow', 'Meadow', '#F4FAEF', '#22381F', '#3B7D3D', '#C0521C', '#D0E8C0'),
  ] },
  { id: 'gilded', name: 'Gilded', line: 'Deep lacquer and gold leaf, for when everyone dresses up.', face: 'poiret', dark: true, colorways: [
    cw('emerald', 'Emerald', '#0B2A22', '#F6EFDD', '#DDB76A', '#7FB59B', '#134034'),
    cw('sapphire', 'Sapphire', '#0E1F40', '#F3EEDF', '#DDB76A', '#8AA6D8', '#1A3260'),
    cw('ruby', 'Ruby', '#3A0D18', '#F9EDE0', '#E2BC74', '#D98A8A', '#551826'),
    cw('onyx', 'Onyx', '#141210', '#F5EEE0', '#D9B36A', '#A9998A', '#28231E'),
  ] },
];
/** Sites made with the first eight looks open in the nearest new one. */
const WAS: Record<string, Style> = { meld: 'natural', marquee: 'papercut', picnic: 'watercolor', postmark: 'natural', nocturne: 'candlelit', folio: 'ink', bloom: 'watercolor', balloon: 'clay' };
const BY_ID = new Map<string, Look>(LOOKS.map((l) => [l.id, l]));
export const look = (id: string | undefined | null): Look => BY_ID.get(id ?? '') ?? BY_ID.get(WAS[id ?? ''] ?? '') ?? LOOKS[0];
export const colorway = (l: Look, id: string | undefined | null): Colorway => l.colorways.find((c) => c.id === id) ?? l.colorways[0];
export const face = (id: string | undefined | null, l: Look): FaceId => (id && id in FACES ? (id as FaceId) : l.face);

const channel = (v: number) => (v <= 0.03928 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4);
export function luminance(hex: string) {
  const n = parseInt(hex.slice(1), 16);
  return 0.2126 * channel(((n >> 16) & 255) / 255) + 0.7152 * channel(((n >> 8) & 255) / 255) + 0.0722 * channel((n & 255) / 255);
}
export function contrast(x: string, y: string) {
  const [hi, lo] = [luminance(x), luminance(y)].sort((p, q) => q - p);
  return (hi + 0.05) / (lo + 0.05);
}
/** Whichever of the site's own two poles reads better on a fill. */
export const inkOn = (fill: string, c: Colors) => {
  const options = [c.ink, c.bg, '#FFFFFF', '#141414'];
  return options.find((o) => contrast(fill, o) >= 4.5) ?? options.sort((p, q) => contrast(fill, q) - contrast(fill, p))[0];
};
export const colorVars = (c: Colors) =>
  `--bg:${c.bg};--ink:${c.ink};--a:${c.a};--b:${c.b};--c:${c.c};--on-a:${inkOn(c.a, c)};--on-b:${inkOn(c.b, c)};--on-c:${inkOn(c.c, c)}`;
