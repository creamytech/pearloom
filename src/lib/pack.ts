/** Settle circles against each other around the middle, inside `radius`.
 *  Used for budgets: each circle's area is its share. */
export function pack(sizes: number[], radius: number) {
  const placed: { x: number; y: number; r: number; i: number }[] = [], gap = 0.06;
  const order = sizes.map((r, i) => ({ r, i })).sort((p, q) => q.r - p.r);
  for (const { r, i } of order) {
    if (!placed.length) { placed.push({ x: 0, y: 0, r, i }); continue; }
    let best = { x: 0, y: 0, d: Infinity };
    // Try every way of touching two circles already down; keep the closest in.
    for (const p of placed) for (let k = 0; k < 48; k++) {
      const t = (k / 48) * Math.PI * 2, reach = (p.r + r) * (1 + gap), x = p.x + Math.cos(t) * reach, y = p.y + Math.sin(t) * reach, d = Math.hypot(x, y) + r * 0.4;
      if (d < best.d && placed.every((q) => Math.hypot(q.x - x, q.y - y) >= (q.r + r) * (1 + gap) - 1e-6)) best = { x, y, d };
    }
    placed.push({ x: best.x, y: best.y, r, i });
  }
  // Center on what was actually drawn, then scale to fit.
  const lo = (k: 'x' | 'y') => Math.min(...placed.map((p) => p[k] - p.r)), hi = (k: 'x' | 'y') => Math.max(...placed.map((p) => p[k] + p.r));
  const cx = (lo('x') + hi('x')) / 2, cy = (lo('y') + hi('y')) / 2, k = (radius * 2) / Math.max(hi('x') - lo('x'), hi('y') - lo('y'));
  return placed.sort((p, q) => p.i - q.i).map((p) => ({ x: Math.round((p.x - cx) * k), y: Math.round((p.y - cy) * k), r: Math.round(p.r * k) }));
}
