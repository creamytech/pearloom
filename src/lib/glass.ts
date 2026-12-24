/**
 * Bends what is behind a piece of glass along its edges, the way a real lens
 * does. Only Chromium can do this to the page behind; everywhere else the same
 * element keeps its plain frosted glass from the stylesheet.
 */
const can = () => { const b = (navigator as { userAgentData?: { brands: { brand: string }[] } }).userAgentData?.brands; return !!b?.some((x) => /Chromium/.test(x.brand)) && !matchMedia('(prefers-reduced-transparency: reduce)').matches; };
let n = 0;

/** A picture whose red and green say how far to look sideways at each point. */
function map(w: number, h: number, r: number, rim: number): string {
  const c = document.createElement('canvas'), k = Math.min(1, 420 / Math.max(w, h)), W = (c.width = Math.max(8, Math.round(w * k))), H = (c.height = Math.max(8, Math.round(h * k))), x = c.getContext('2d')!, d = x.createImageData(W, H);
  for (let j = 0; j < H; j++) for (let i = 0; i < W; i++) {
    const px = (i + .5) / k - w / 2, py = (j + .5) / k - h / 2, qx = Math.abs(px) - (w / 2 - r), qy = Math.abs(py) - (h / 2 - r), ax = Math.max(qx, 0), ay = Math.max(qy, 0), out = Math.hypot(ax, ay), dist = r - out - Math.min(Math.max(qx, qy), 0);
    const t = Math.max(0, 1 - Math.max(0, dist) / rim), bend = t * t * (1.4 - .4 * t); let nx = 0, ny = 0; if (out > 0) { nx = (ax / out) * Math.sign(px); ny = (ay / out) * Math.sign(py); } else if (qx > qy) nx = Math.sign(px); else ny = Math.sign(py);
    const o = (j * W + i) * 4; d.data[o] = 128 - nx * bend * 127; d.data[o + 1] = 128 - ny * bend * 127; d.data[o + 2] = 128; d.data[o + 3] = 255;
  }
  x.putImageData(d, 0, 0); return c.toDataURL();
}
export function lens(el: HTMLElement) {
  if (!can()) return;
  const id = `lens${n++}`, NS = 'http://www.w3.org/2000/svg', svg = document.createElementNS(NS, 'svg'); svg.setAttribute('style', 'position:absolute;width:0;height:0'); svg.setAttribute('aria-hidden', 'true'); document.body.append(svg);
  let was = '';
  const fit = () => {
    const w = el.offsetWidth, h = el.offsetHeight; if (!w || !h || was === `${w} ${h}`) return; was = `${w} ${h}`;
    const r = Math.min(parseFloat(getComputedStyle(el).borderTopLeftRadius) || 0, h / 2, w / 2), rim = Math.min(26, h * .42);
    svg.innerHTML = `<filter id="${id}" x="0" y="0" width="${w}" height="${h}" filterUnits="userSpaceOnUse" primitiveUnits="userSpaceOnUse" color-interpolation-filters="sRGB"><feImage href="${map(w, h, r, rim)}" x="0" y="0" width="${w}" height="${h}" preserveAspectRatio="none" result="m"/><feGaussianBlur in="SourceGraphic" stdDeviation="2.4" result="s"/><feDisplacementMap in="s" in2="m" scale="${Math.round(rim * 2.1)}" xChannelSelector="R" yChannelSelector="G"/></filter>`;
    el.style.setProperty('--lens', `url(#${id}) saturate(1.45) brightness(1.03)`);
  };
  fit(); new ResizeObserver(fit).observe(el);
}
export const lenses = (root: ParentNode = document) => root.querySelectorAll<HTMLElement>('.glass.lens').forEach(lens);
