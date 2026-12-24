// The eight looks and their colorways. A colorway is five inks; each look
// decides how to spend them. Contrast is pinned by test/looks.test.ts.
export interface Colors { bg: string; ink: string; a: string; b: string; c: string }
export interface Colorway extends Colors { id: string; name: string }
export interface Look {
  id: string; name: string; line: string;
  /** Families used on share cards and emails, where webfonts may not load. */
  heading: string; body: string;
  colorways: Colorway[];
}
const cw = (id: string, name: string, bg: string, ink: string, a: string, b: string, c: string): Colorway => ({ id, name, bg, ink, a, b, c });

export const LOOKS: Look[] = [
  { id: 'meld', name: 'Meld', line: 'Two drops, one shape. The names flow together as you scroll.', heading: 'Sansita Swashed', body: 'Figtree', colorways: [
    cw('petal', 'Petal and pear', '#FCEFF6', '#3A0F37', '#FF9CCB', '#D3E24A', '#FFD0E4'),
    cw('pool', 'Pool', '#EAF3FF', '#102A56', '#7DB7FF', '#FFC94D', '#C4DEFF'),
    cw('sorbet', 'Sorbet', '#FFF1E8', '#4A1626', '#FF9478', '#FFD15C', '#FFD3C2'),
    cw('grape', 'Grape', '#F2ECFF', '#2B1354', '#B08CFF', '#9FE3B4', '#DCCDFF'),
  ] },
  { id: 'marquee', name: 'Marquee', line: 'A poster for one night only, names as big as the wall allows.', heading: 'Anton', body: 'Instrument Sans', colorways: [
    cw('tomato', 'Tomato', '#F5EBDD', '#1D1512', '#DC371E', '#1D1512', '#F2B632'),
    cw('cobalt', 'Cobalt', '#EDF0F2', '#0C1C4D', '#1F47F0', '#0C1C4D', '#FF8FB4'),
    cw('billiard', 'Billiard', '#EFF1DF', '#0E2B1D', '#0D7A48', '#0E2B1D', '#FF9F45'),
    cw('mono', 'Black and white', '#FFFFFF', '#101010', '#101010', '#101010', '#D6D6D6'),
  ] },
  { id: 'picnic', name: 'Long lunch', line: 'Gingham, a scalloped plate, and a day that reads like a menu.', heading: 'Caprasimo', body: 'Figtree', colorways: [
    cw('cherry', 'Cherry', '#FFFFFF', '#5C1118', '#D9303E', '#FFD94A', '#FBE3E4'),
    cw('olive', 'Olive grove', '#FFFFFF', '#28330F', '#7E9A2F', '#F07B3F', '#EAF0D5'),
    cw('blueberry', 'Blueberry', '#FFFFFF', '#152252', '#4C6FE0', '#FFC2D6', '#E1E8FC'),
    cw('lemon', 'Lemon', '#FFFFFF', '#4B3300', '#F2C21B', '#3E8E5A', '#FFF5D0'),
  ] },
  { id: 'postmark', name: 'Postmark', line: 'Stamps, airmail stripes and a boarding pass for the people coming far.', heading: 'Bricolage Grotesque', body: 'Bricolage Grotesque', colorways: [
    cw('airmail', 'Airmail', '#E7EFF5', '#14304A', '#D5402E', '#2C6FB0', '#FFFFFF'),
    cw('lagoon', 'Lagoon', '#DDF1EC', '#0B3B3C', '#F06A4B', '#10847A', '#FFFFFF'),
    cw('sunset', 'Sunset', '#FFE3D3', '#4C1A3D', '#D13C6E', '#F09A2A', '#FFFFFF'),
    cw('pine', 'Pine', '#E3EBDD', '#1C3424', '#B5532A', '#3E7A52', '#FFFFFF'),
  ] },
  { id: 'nocturne', name: 'Nocturne', line: 'The real moon from your night, over the real date.', heading: 'Gloock', body: 'Instrument Sans', colorways: [
    cw('midnight', 'Midnight', '#0E1638', '#EEF0FF', '#F7DE9A', '#8FA4F5', '#1B2555'),
    cw('plum', 'Plum sky', '#2A1036', '#FBEAFF', '#FFC1D8', '#B48BE8', '#411B52'),
    cw('forest', 'Forest', '#0B2620', '#E9F7EF', '#F4D58A', '#74C2A0', '#143A31'),
    cw('ember', 'Ember', '#2B110D', '#FFEDE4', '#FFB37A', '#E77F6A', '#451D16'),
  ] },
  { id: 'folio', name: 'Folio', line: 'Quiet type, long margins, your photographs doing the talking.', heading: 'Instrument Sans', body: 'Instrument Sans', colorways: [
    cw('paper', 'White', '#FFFFFF', '#16181A', '#16181A', '#8A9096', '#EEF0F1'),
    cw('stone', 'Sage gray', '#E9EDE9', '#1E2A24', '#3D5A4C', '#7C8F84', '#D9E0DA'),
    cw('dusk', 'Dusk blue', '#E8ECF3', '#1B2638', '#3C5681', '#7B8BA6', '#D8DFEB'),
    cw('rosewood', 'Rosewood', '#F4EBEC', '#35181E', '#7F3444', '#A67A83', '#E8D9DB'),
  ] },
  { id: 'bloom', name: 'Bloom', line: 'A flower no one else has, grown from the letters of your names.', heading: 'Young Serif', body: 'Figtree', colorways: [
    cw('poppy', 'Poppy', '#EDF6EA', '#173B24', '#F0553A', '#267A41', '#FFC247'),
    cw('iris', 'Iris', '#F1EEFC', '#2A1C5A', '#7A5AE0', '#2F7A5B', '#FFC857'),
    cw('peony', 'Peony', '#FFF0F3', '#5A1231', '#EC5E90', '#447F3B', '#FFD166'),
    cw('marigold', 'Marigold', '#FFF7DC', '#4A2A08', '#F28A1C', '#4A7526', '#C9371F'),
  ] },
  { id: 'balloon', name: 'Balloon', line: 'Every letter of the name, blown up and tied to a string.', heading: 'Bagel Fat One', body: 'Figtree', colorways: [
    cw('party', 'Party', '#CDE9FF', '#1A2057', '#FF5C8A', '#FFCF33', '#3DBE7B'),
    cw('candy', 'Candy', '#FFE0EF', '#50113F', '#F0479A', '#FF9E3D', '#8E7BFF'),
    cw('mint', 'Mint', '#D5F5E3', '#0F3D33', '#FF7A59', '#FFD84D', '#2FA9A0'),
    cw('butter', 'Butter', '#FFF3B8', '#47230B', '#FF6A3D', '#4FA8F0', '#F48FB8'),
  ] },
];
const BY_ID = new Map(LOOKS.map((l) => [l.id, l]));
export const look = (id: string | undefined | null): Look => BY_ID.get(id ?? '') ?? LOOKS[0];
export const colorway = (l: Look, id: string | undefined | null): Colorway => l.colorways.find((c) => c.id === id) ?? l.colorways[0];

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
