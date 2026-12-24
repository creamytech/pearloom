/**
 * How wide a photo is for its height. A page can only be laid out well if it
 * knows that before the photo arrives, so the size is kept in the file's name:
 * `…/k3f9-1600x1067.webp`.
 */

/** Our own photos, used in the examples. */
const OURS: Record<string, number> = { balcony: .67, 'cake-figs': .66, cake: .67, bed: 1.45, centerpiece: .67, chapel: .67, dad: .67, flowergirl: .67, kids: .65, lawn: .67, magnolia: .67, newborn: .67, peony: 1.01, setting: .67, shore: .86, tent: 1.59, veil: .67, vest: .67, window: .67 };

/** Width over height, or 0 when nobody knows. */
export function shapeOf(src: string): number {
  const m = /-(\d{2,5})x(\d{2,5})\.\w{3,4}$/.exec(src); if (m) return +m[1] / +m[2];
  const own = /^\/photos\/([\w-]+)\.webp$/.exec(src)?.[1]; return own ? OURS[own] ?? 1.5 : 0;
}

/** The size written inside a JPEG, PNG or WebP, the way it will be shown. */
export function sizeIn(b: Uint8Array): [w: number, h: number] | null {
  const v = new DataView(b.buffer, b.byteOffset, b.byteLength), word = (i: number) => String.fromCharCode(...b.subarray(i, i + 4));
  try {
    if (b[0] === 0x89 && word(12) === 'IHDR') return [v.getUint32(16), v.getUint32(20)];
    if (word(0) === 'RIFF' && word(8) === 'WEBP') {
      const kind = word(12), three = (i: number) => b[i] | (b[i + 1] << 8) | (b[i + 2] << 16);
      if (kind === 'VP8X') return [three(24) + 1, three(27) + 1];
      if (kind === 'VP8L') { const n = v.getUint32(21, true); return [(n & 0x3fff) + 1, ((n >> 14) & 0x3fff) + 1]; }
      if (kind === 'VP8 ') return [v.getUint16(26, true) & 0x3fff, v.getUint16(28, true) & 0x3fff];
    }
    if (b[0] === 0xff && b[1] === 0xd8) {
      // Phones save photos on their side and leave a note saying which way is up.
      let turned = false;
      for (let i = 2; i < b.length - 9;) {
        if (b[i] !== 0xff) return null;
        const mark = b[i + 1], size = v.getUint16(i + 2);
        if (mark === 0xe1 && word(i + 4) === 'Exif') {
          const at = i + 10, small = b[at] === 0x49, dir = at + v.getUint32(at + 4, small);
          for (let k = 0; k < v.getUint16(dir, small); k++) if (v.getUint16(dir + 2 + k * 12, small) === 0x0112) turned = v.getUint16(dir + 10 + k * 12, small) >= 5;
        }
        if (mark >= 0xc0 && mark <= 0xcf && ![0xc4, 0xc8, 0xcc].includes(mark)) { const h = v.getUint16(i + 5), w = v.getUint16(i + 7); return turned ? [h, w] : [w, h]; }
        i += 2 + size;
      }
    }
  } catch { /* cut short, or not what it said it was */ }
  return null;
}
/** `-1600x1067`, or nothing. */
export const sizeName = (b: Uint8Array) => { const s = sizeIn(b); return s && s[0] > 9 && s[1] > 9 && s[0] < 1e5 && s[1] < 1e5 ? `-${s[0]}x${s[1]}` : ''; };

/** Splits an album into rows that each fill the width, as close to `want` wide-for-high as it can manage. Answers with how much of its row each photo takes. */
export function rowsOf(shapes: number[], want: number): { share: number; count: number }[] {
  const n = shapes.length, best = Array<number>(n + 1).fill(Infinity), from = Array<number>(n + 1).fill(0); best[0] = 0;
  for (let j = 1; j <= n; j++) for (let i = j - 1, sum = 0; i >= 0 && j - i <= 8; i--) {
    sum += shapes[i]; const off = Math.log(sum / want), cost = best[i] + off * off * (off < 0 ? 2.4 : 1);
    if (cost < best[j]) { best[j] = cost; from[j] = i; }
  }
  const out = Array<{ share: number; count: number }>(n);
  for (let j = n; j > 0; j = from[j]) { const row = shapes.slice(from[j], j), sum = row.reduce((a, b) => a + b, 0); row.forEach((r, k) => { out[from[j] + k] = { share: r / sum, count: row.length }; }); }
  return out;
}
