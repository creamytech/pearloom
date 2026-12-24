//! The real place: the buildings, roads, water and trees that are on the map,
//! made into a model with the venue in the middle and its front to the reader.
//! The venue gets windows, a door and a proper roof. The neighbors are left
//! plain, the way an architect leaves them, so nobody has to ask which one it is.

use crate::maths::{len, lit, mix, rgb, step, Dice, Noise, Rgb};
use crate::outdoors::grass;
use crate::scene::{Ground, Land, Layout, Mark, Marks, Part, Placed, Scene, Season, Setting};
use crate::survey::{area, grain, inside, middle, off_line, off_ring, unpack, Shape, GRASS, GRID, HOUSE, P, REACH, ROAD, VENUE, WATER, WOOD};
use std::f64::consts::{PI, TAU};

/// Metres to one of ours.
const UNIT: f64 = 11.0;
/// How far the model runs before the page takes over.
pub const EDGE: f64 = REACH / UNIT - 0.6;

/// The paints, as the shader numbers them. Same order as `SLOTS` in paint.ts.
#[derive(Clone, Copy)]
#[repr(i8)]
enum Paint { Wall = 0, Trim = 1, Roof = 2, Stone = 3, Shutter = 4, Pane = 5, Wood = 7, White = 22 }

pub struct Real {
    noise: Noise, season: Season, heights: Vec<f64>, turn: (f64, f64), mid: P, zero: f64,
    pub shapes: Vec<Shape>,
    /// Town rather than country: the ground is paved and the trees keep to the streets.
    pub town: bool,
    /// Half as wide as the venue is.
    pub size: f64,
    /// Boxes round each building, so most questions are answered without asking its walls.
    boxes: Vec<[f64; 4]>,
}

fn boxed(p: &[P]) -> [f64; 4] { p.iter().fold([f64::MAX, f64::MAX, f64::MIN, f64::MIN], |b, q| [b[0].min(q.0), b[1].min(q.1), b[2].max(q.0), b[3].max(q.1)]) }
fn near(b: &[f64; 4], x: f64, y: f64, d: f64) -> bool { x > b[0] - d && y > b[1] - d && x < b[2] + d && y < b[3] + d }
pub fn wide(kind: u8) -> f64 { [0.10, 0.16, 0.24, 0.28, 0.42, 0.52, 0.66, 0.82, 1.1][usize::from(kind.saturating_sub(ROAD)).min(8)] }

impl Real {
    pub fn new(s: &Scene, saved: &[u8]) -> Option<Self> {
        let (heights, mut shapes) = unpack(saved)?;
        // The middle of what they hired, or the pin itself when it's a field or a beach.
        let venue: Vec<&Shape> = shapes.iter().filter(|s| s.kind == VENUE).collect();
        let whole = venue.iter().map(|s| area(&s.at)).sum::<f64>();
        let mid = if venue.is_empty() { (0.0, 0.0) } else { venue.iter().fold((0.0, 0.0), |m, s| { let (c, k) = (middle(&s.at), area(&s.at) / whole); (m.0 + c.0 * k, m.1 + c.1 * k) }) };
        // It faces the nearest road a car can use, square to its own walls.
        let mut front = (f64::MAX, (0.0, -1.0));
        for s in shapes.iter().filter(|s| s.kind >= ROAD + 2) {
            for w in s.at.windows(2) {
                let (dx, dy) = (w[1].0 - w[0].0, w[1].1 - w[0].1);
                let t = (((mid.0 - w[0].0) * dx + (mid.1 - w[0].1) * dy) / (dx * dx + dy * dy).max(1e-9)).clamp(0.0, 1.0);
                let q = (w[0].0 + dx * t - mid.0, w[0].1 + dy * t - mid.1);
                let d = len(q.0, q.1);
                if d > 4.0 && d < front.0 { front = (d, (q.0 / d, q.1 / d)); }
            }
        }
        let mut face = front.1 .1.atan2(front.1 .0);
        if let Some(big) = venue.iter().max_by(|a, b| area(&a.at).total_cmp(&area(&b.at))) { let g = grain(&big.at); face = g + ((face - g) / (PI / 2.0)).round() * (PI / 2.0); }
        // Turn everything so that way is toward us.
        let a = -PI / 2.0 - face;
        let turn = (a.cos(), a.sin());
        let place = |p: &P| { let (x, y) = (p.0 - mid.0, p.1 - mid.1); ((x * turn.0 - y * turn.1) / UNIT, (x * turn.1 + y * turn.0) / UNIT) };
        for s in &mut shapes { s.at = s.at.iter().map(place).collect(); s.tall /= UNIT; }
        let size = shapes.iter().filter(|s| s.kind == VENUE).flat_map(|s| s.at.iter()).map(|p| len(p.0, p.1)).fold(0.0, f64::max).clamp(0.9, 9.0);
        let built = shapes.iter().filter(|s| s.kind <= HOUSE).map(|s| (middle(&s.at), area(&s.at))).filter(|(m, _)| len(m.0, m.1) < 16.0).map(|(_, a)| a).sum::<f64>();
        let boxes = shapes.iter().map(|s| boxed(&s.at)).collect();
        let mut r = Real { noise: Noise::new(), season: s.season, heights, turn, mid, zero: 0.0, shapes, town: built / (PI * 256.0) > 0.17, size, boxes };
        r.zero = r.raw(0.0, 0.0);
        Some(r)
    }
    /// The height the map gives, smoothed between its points.
    fn raw(&self, x: f64, y: f64) -> f64 {
        let (u, v) = ((x * self.turn.0 + y * self.turn.1) * UNIT + self.mid.0, (y * self.turn.0 - x * self.turn.1) * UNIT + self.mid.1);
        let n = GRID as f64 - 1.0;
        let (gx, gy) = (((u / REACH + 1.0) / 2.0 * n).clamp(0.0, n - 1e-6), ((1.0 - v / REACH) / 2.0 * n).clamp(0.0, n - 1e-6));
        let (i, j) = (gx.floor(), gy.floor());
        let at = |i: f64, j: f64| self.heights[(j.clamp(0.0, n) as usize) * GRID + i.clamp(0.0, n) as usize];
        // A curve through four points that also passes through the two in the middle.
        let curve = |p: [f64; 4], t: f64| p[1] + 0.5 * t * (p[2] - p[0] + t * (2.0 * p[0] - 5.0 * p[1] + 4.0 * p[2] - p[3] + t * (3.0 * (p[1] - p[2]) + p[3] - p[0])));
        let row = |k: f64| curve([at(i - 1.0, j + k), at(i, j + k), at(i + 1.0, j + k), at(i + 2.0, j + k)], gx - i);
        curve([row(-1.0), row(0.0), row(1.0), row(2.0)], gy - j) / UNIT
    }
    fn on(&self, kind: u8, x: f64, y: f64) -> bool { self.shapes.iter().zip(&self.boxes).any(|(s, b)| s.kind == kind && near(b, x, y, 0.0) && inside(&s.at, x, y)) }
    /// How far from the nearest wall, up to a point.
    fn off_walls(&self, x: f64, y: f64, most: f64, venue: bool) -> f64 {
        self.shapes.iter().zip(&self.boxes).filter(|(s, b)| (s.kind == VENUE || !venue && s.kind == HOUSE) && near(b, x, y, most)).map(|(s, _)| if inside(&s.at, x, y) { 0.0 } else { off_ring(&s.at, x, y) }).fold(most, f64::min)
    }
    fn off_roads(&self, x: f64, y: f64, most: f64) -> f64 {
        self.shapes.iter().zip(&self.boxes).filter(|(s, b)| s.kind >= ROAD && near(b, x, y, most + 1.0)).map(|(s, _)| s.at.windows(2).map(|w| off_line(w[0], w[1], x, y)).fold(most + 1.0, f64::min) - wide(s.kind) / 2.0).fold(most, f64::min)
    }
    /// The nearest water worth pointing a camera at.
    fn shore(&self) -> Option<P> {
        self.shapes.iter().filter(|s| s.kind == WATER && area(&s.at) > 3.0).flat_map(|s| s.at.iter().copied()).filter(|p| len(p.0, p.1) < 15.0).min_by(|a, b| len(a.0, a.1).total_cmp(&len(b.0, b.1)))
    }
    /// The outlines to paint on the ground: kind, how wide, how many points, then the points.
    pub fn drawn(&self) -> Vec<f32> {
        let mut out = vec![];
        // A paved edge all round the venue, then what the map says.
        for s in self.shapes.iter().filter(|s| s.kind != HOUSE) {
            out.extend([f32::from(s.kind), if s.kind >= ROAD { wide(s.kind) as f32 } else if s.kind == VENUE { 0.46 } else { 0.0 }, s.at.len() as f32]);
            out.extend(s.at.iter().flat_map(|p| [p.0 as f32, p.1 as f32]));
        }
        out
    }
}

/// Greener than the country the engine makes up: from this high it is mostly lawn.
fn lawn(season: Season) -> Rgb { match season { Season::Spring => rgb(0xa3b876), Season::Summer => rgb(0x9db071), Season::Autumn => rgb(0xb0a56d), Season::Winter => grass(season) } }

impl Land for Real {
    fn size(&self) -> (f64, usize, f64) { (EDGE, 190, 1.35) }
    fn hill(&mut self, x: f64, y: f64) -> f64 {
        let up = self.raw(x, y) - self.zero;
        // Cliffs stay cliffs, but the model has to fit on the page.
        let up = up.signum() * 5.0 * (1.0 - (-up.abs() / 5.0).exp());
        let level = step(0.25, 2.2, self.off_walls(x, y, 2.2, true));
        let z = up * level;
        if self.on(WATER, x, y) { z - 0.09 } else { z }
    }
    fn color(&mut self, x: f64, y: f64, _: f64) -> [u8; 4] {
        let (g, winter) = (lawn(self.season), self.season == Season::Winter);
        let n = self.noise.at(x * 1.3, y * 1.3) * 0.5 + self.noise.at(x * 5.0, y * 5.0) * 0.5;
        let mut c: Rgb = if self.town { rgb(0xcfc7b9) } else { g };
        if !self.town && !winter { c = mix(c, rgb(0x87a05c), step(0.45, 0.8, self.noise.at(x * 0.32 + 21.0, y * 0.32)) * 0.3); }
        if !winter {
            let wood = self.shapes.iter().zip(&self.boxes).filter(|(s, b)| s.kind == WOOD && near(b, x, y, 0.6)).map(|(s, _)| { let d = off_ring(&s.at, x, y); if inside(&s.at, x, y) { d } else { -d } }).fold(-1.0, f64::max);
            c = mix(c, mix(rgb(0x6f8650), g, 0.2), step(-0.35, 0.5, wood) * 0.85);
        }
        // Buildings sit in a little shade of their own.
        let near = self.off_walls(x, y, 0.5, false);
        lit(c, (0.94 + n * 0.12) * (0.86 + 0.14 * step(0.0, 0.42, near)), 255)
    }
}

/// Corners and triangles, in the shape the graphics card wants.
#[derive(Default)]
struct Mesh { g: Ground }
type V = [f64; 3];
impl Mesh {
    /// A flat piece with straight sides. `tone` is how light each corner is, .5 being the paint itself.
    fn face(&mut self, p: &[V], up: V, paint: Paint, tone: &[f64], tint: [u8; 3]) {
        let (at, l) = ((self.g.pos.len() / 4) as u32, (up[0] * up[0] + up[1] * up[1] + up[2] * up[2]).sqrt().max(1e-9));
        for (i, q) in p.iter().enumerate() {
            self.g.pos.extend([q[0] as f32, q[1] as f32, q[2] as f32, tone[i % tone.len()] as f32]);
            self.g.nrm.extend([(up[0] / l * 127.0) as i8, (up[1] / l * 127.0) as i8, (up[2] / l * 127.0) as i8, paint as i8]);
            self.g.col.extend([tint[0], tint[1], tint[2], 255]);
        }
        for i in 1..p.len() as u32 - 1 { self.g.idx.extend([at, at + i, at + i + 1]); }
    }
    /// The same, working out for itself which way it faces.
    fn facet(&mut self, p: &[V], paint: Paint, tone: &[f64], tint: [u8; 3]) {
        let (a, b, c) = (p[0], p[1], p[2]);
        let (u, v) = ([b[0] - a[0], b[1] - a[1], b[2] - a[2]], [c[0] - a[0], c[1] - a[1], c[2] - a[2]]);
        self.face(p, [u[1] * v[2] - u[2] * v[1], u[2] * v[0] - u[0] * v[2], u[0] * v[1] - u[1] * v[0]], paint, tone, tint);
    }
    fn lid(&mut self, ring: &[P], z: f64, paint: Paint, tone: f64, tint: [u8; 3]) {
        for t in split(ring) { self.face(&[[t[0].0, t[0].1, z], [t[1].0, t[1].1, z], [t[2].0, t[2].1, z]], [0.0, 0.0, 1.0], paint, &[tone], tint); }
    }
}
const PLAIN: [u8; 3] = [255; 3];

/// Cuts a shape into triangles, an ear at a time.
fn split(p: &[P]) -> Vec<[P; 3]> {
    let (mut left, mut out): (Vec<P>, Vec<[P; 3]>) = (p.to_vec(), vec![]);
    while left.len() > 3 {
        let n = left.len();
        let ear = (0..n).find(|&i| {
            let (a, b, c) = (left[(i + n - 1) % n], left[i], left[(i + 1) % n]);
            let side = |a: P, b: P, c: P| (b.0 - a.0) * (c.1 - a.1) - (b.1 - a.1) * (c.0 - a.0);
            side(a, b, c) > 1e-9 && !left.iter().enumerate().any(|(k, &q)| k != i && k != (i + 1) % n && k != (i + n - 1) % n && side(a, b, q) > 0.0 && side(b, c, q) > 0.0 && side(c, a, q) > 0.0)
        }).unwrap_or(0);
        out.push([left[(ear + n - 1) % n], left[ear], left[(ear + 1) % n]]);
        left.remove(ear);
    }
    if left.len() == 3 { out.push([left[0], left[1], left[2]]); }
    out
}

/// The wings of a building: the fewest rectangles that fill its outline, biggest
/// first, in a frame turned to its walls. Empty when it isn't built that way.
fn wings(ring: &[P], a: f64, most: usize) -> Vec<[f64; 4]> {
    let (c, s) = (a.cos(), a.sin());
    let p: Vec<P> = ring.iter().map(|q| (q.0 * c + q.1 * s, q.1 * c - q.0 * s)).collect();
    let (mut square, mut round) = (0.0, 0.0);
    for i in 0..p.len() { let (u, v) = (p[i], p[(i + 1) % p.len()]); let (dx, dy) = ((v.0 - u.0).abs(), (v.1 - u.1).abs()); let l = len(dx, dy); round += l; if dx.min(dy) < l * 0.2 { square += l; } }
    if square < round * 0.72 { return vec![]; }
    let lines = |mut v: Vec<f64>| { v.sort_by(f64::total_cmp); let mut o: Vec<f64> = vec![]; for x in v { if o.last().is_none_or(|l| x - l > 0.09) { o.push(x); } } o };
    let (xs, ys) = (lines(p.iter().map(|q| q.0).collect()), lines(p.iter().map(|q| q.1).collect()));
    let (w, h) = (xs.len().saturating_sub(1), ys.len().saturating_sub(1));
    if w == 0 || h == 0 || w > 30 || h > 30 { return vec![]; }
    let mut free: Vec<bool> = (0..w * h).map(|k| inside(&p, (xs[k % w] + xs[k % w + 1]) / 2.0, (ys[k / w] + ys[k / w + 1]) / 2.0)).collect();
    let full = free.clone();
    let cell = |k: usize| (xs[k % w + 1] - xs[k % w]) * (ys[k / w + 1] - ys[k / w]);
    let all: f64 = (0..w * h).filter(|&k| full[k]).map(cell).sum();
    let mut out = vec![];
    while out.len() < most {
        let mut best = (0.0, [0usize; 4]);
        for y0 in 0..h { for x0 in 0..w {
            let mut end = w;
            for y1 in y0..h {
                let mut x1 = x0;
                while x1 < end && full[y1 * w + x1] { x1 += 1; }
                end = x1;
                if end == x0 { break; }
                // What it would add, and a little for being a good solid block.
                let new: f64 = (y0..=y1).flat_map(|y| (x0..end).map(move |x| y * w + x)).filter(|&k| free[k]).map(cell).sum();
                let (bw, bh) = (xs[end] - xs[x0], ys[y1 + 1] - ys[y0]);
                if new > all * 0.02 && bw.min(bh) > 0.16 { let score = new * (1.0 + 0.15 * (bw.min(bh) / bw.max(bh))); if score > best.0 { best = (score, [x0, y0, end, y1 + 1]); } }
            }
        } }
        if best.0 <= 0.0 { break; }
        let [x0, y0, x1, y1] = best.1;
        for y in y0..y1 { for x in x0..x1 { free[y * w + x] = false; } }
        out.push([xs[x0], ys[y0], xs[x1], ys[y1]]);
    }
    out
}

/// How a kind of building is put together.
struct Make { tall: f64, floor: f64, pitch: f64, open: (f64, f64), rise: f64, hip: bool, shutters: bool, flat: bool, eave: f64 }
fn make(b: Part, wide: f64) -> Make {
    let m = Make { tall: 0.0, floor: 0.34, pitch: 0.27, open: (0.095, 0.17), rise: 0.6, hip: true, shutters: false, flat: false, eave: 0.055 };
    match b {
        Part::Villa => Make { tall: 0.80, rise: 0.42, shutters: true, ..m },
        Part::Barn => Make { tall: 0.62, floor: 0.6, pitch: 0.52, open: (0.10, 0.15), rise: 0.95, hip: false, ..m },
        Part::Chapel => Make { tall: 0.95, floor: 0.95, pitch: 0.34, open: (0.11, 0.52), rise: 1.35, hip: false, eave: 0.04, ..m },
        Part::Manor => Make { tall: 1.08, floor: 0.36, open: (0.10, 0.20), rise: 0.8, ..m },
        Part::Palace => Make { tall: 1.25, floor: 0.42, pitch: 0.30, open: (0.115, 0.25), rise: 0.7, ..m },
        Part::Glasshouse => Make { tall: 0.62, floor: 0.62, pitch: 0.17, open: (0.135, 0.48), rise: 0.8, hip: false, eave: 0.02, ..m },
        Part::Cottage => Make { tall: 0.52, rise: 0.95, hip: false, shutters: true, ..m },
        Part::Lodge => Make { tall: 0.56, rise: 0.8, hip: false, eave: 0.10, ..m },
        Part::City => Make { tall: 1.3, floor: 0.32, pitch: 0.22, open: (0.10, 0.18), flat: true, ..m },
        // Nobody said, so let its size say.
        _ => if wide > 3.2 { Make { tall: 1.0, rise: 0.6, ..m } } else { Make { tall: 0.72, rise: 0.75, ..m } },
    }
}

/// A roof over one wing. Rows of tiles are a change of tone rather than more shape.
fn roof(m: &mut Mesh, r: [f64; 4], a: f64, z: f64, k: &Make, paint: Paint, tint: [u8; 3], fine: bool, wall: Paint) {
    let (c, s) = (a.cos(), a.sin());
    let at = |x: f64, y: f64, z: f64| [x * c - y * s, x * s + y * c, z];
    // Always along the longer side.
    let long = r[2] - r[0] >= r[3] - r[1];
    let (l, w, mx, my) = if long { ((r[2] - r[0]) / 2.0, (r[3] - r[1]) / 2.0, (r[0] + r[2]) / 2.0, (r[1] + r[3]) / 2.0) } else { ((r[3] - r[1]) / 2.0, (r[2] - r[0]) / 2.0, (r[0] + r[2]) / 2.0, (r[1] + r[3]) / 2.0) };
    let put = |u: f64, v: f64, z: f64| if long { at(mx + u, my + v, z) } else { at(mx - v, my + u, z) };
    let up = (w * k.rise).min(if k.hip { 1.0 } else { 1.3 });
    let (e, drop) = (k.eave, k.eave * up / w.max(1e-6));
    let (top, foot, end) = (z + up, z - drop, l + e);
    let ridge = if k.hip { (l - w).max(0.0) } else { end };
    let rows = if fine { ((w + e) / 0.075).ceil().clamp(3.0, 26.0) as usize } else { 1 };
    let mut slope = |a0: V, a1: V, b1: V, b0: V| {
        let mid = |p: V, q: V, t: f64| [p[0] + (q[0] - p[0]) * t, p[1] + (q[1] - p[1]) * t, p[2] + (q[2] - p[2]) * t];
        for i in 0..rows {
            let (t, u) = (i as f64 / rows as f64, (i + 1) as f64 / rows as f64);
            let (q, w) = ([mid(a0, b0, t), mid(a1, b1, t), mid(a1, b1, u), mid(a0, b0, u)], if fine { [0.62, 0.62, 0.42, 0.42] } else { [0.52; 4] });
            let v = [q[1][0] - q[0][0], q[1][1] - q[0][1], q[1][2] - q[0][2]];
            let x = [b0[0] - a0[0], b0[1] - a0[1], b0[2] - a0[2]];
            m.face(&q, [v[1] * x[2] - v[2] * x[1], v[2] * x[0] - v[0] * x[2], v[0] * x[1] - v[1] * x[0]], paint, &w, tint);
        }
    };
    slope(put(-end, -w - e, foot), put(end, -w - e, foot), put(ridge, 0.0, top), put(-ridge, 0.0, top));
    slope(put(end, w + e, foot), put(-end, w + e, foot), put(-ridge, 0.0, top), put(ridge, 0.0, top));
    if k.hip {
        slope(put(end, -w - e, foot), put(end, w + e, foot), put(ridge, 0.0, top), put(ridge, 0.0, top));
        slope(put(-end, w + e, foot), put(-end, -w - e, foot), put(-ridge, 0.0, top), put(-ridge, 0.0, top));
    } else {
        for q in [1.0, -1.0] { m.facet(&[put(l * q, -w * q, z), put(l * q, w * q, z), put(l * q, 0.0, top)], wall, &[0.5, 0.5, 0.55], tint); }
    }
    if fine {
        // The edge of the roof has a thickness, and a dark underside.
        let t = 0.035;
        let sides = [(-end, -w - e, end, -w - e), (end, w + e, -end, w + e), (end, -w - e, end, w + e), (-end, w + e, -end, -w - e)];
        for (i, &(x0, y0, x1, y1)) in sides.iter().enumerate() {
            if i < 2 || k.hip { m.facet(&[put(x0, y0, foot - t), put(x1, y1, foot - t), put(x1, y1, foot), put(x0, y0, foot)], Paint::Trim, &[0.42, 0.42, 0.5, 0.5], PLAIN); }
            else { let q = x0.signum(); for v in [-1.0, 1.0] { let (p0, p1) = (put(x0, (w + e) * v, foot), put(x0, 0.0, top)); let low = |p: V| [p[0], p[1], p[2] - t]; let f = [low(p0), low(p1), p1, p0]; let o = put(q, 0.0, 0.0); let z0 = put(0.0, 0.0, 0.0); m.face(&f, [o[0] - z0[0], o[1] - z0[1], 0.0], Paint::Trim, &[0.46], PLAIN); } }
        }
    }
}

/// One wall of the venue, with its windows cut into it.
fn wall(m: &mut Mesh, a: P, b: P, low: f64, high: f64, k: &Make, door: bool) {
    let (dx, dy) = (b.0 - a.0, b.1 - a.1);
    let l = len(dx, dy);
    if l < 1e-4 { return; }
    let (tx, ty) = (dx / l, dy / l);
    let out = [ty, -tx, 0.0];
    let at = |u: f64, z: f64, o: f64| [a.0 + tx * u + ty * o, a.1 + ty * u - tx * o, z];
    let tone = |z: f64| 0.44 + 0.08 * ((z - low) / (high - low)).clamp(0.0, 1.0);
    let flat = |m: &mut Mesh, u0: f64, z0: f64, u1: f64, z1: f64, o: f64, p: Paint, t: [f64; 2]| if u1 > u0 && z1 > z0 { m.face(&[at(u0, z0, o), at(u1, z0, o), at(u1, z1, o), at(u0, z1, o)], out, p, &[t[0], t[0], t[1], t[1]], PLAIN); };
    // A strip that stands out from the wall: its face, its top and its underside.
    let band = |m: &mut Mesh, z0: f64, z1: f64, o: f64, p: Paint| {
        m.face(&[at(-o, z0, o), at(l + o, z0, o), at(l + o, z1, o), at(-o, z1, o)], out, p, &[0.48, 0.48, 0.53, 0.53], PLAIN);
        m.face(&[at(-o, z1, o), at(l + o, z1, o), at(l, z1, 0.0), at(0.0, z1, 0.0)], [0.0, 0.0, 1.0], p, &[0.55], PLAIN);
        m.face(&[at(0.0, z0, 0.0), at(l, z0, 0.0), at(l + o, z0, o), at(-o, z0, o)], [0.0, 0.0, -1.0], p, &[0.3], PLAIN);
    };
    let base = 0.07;
    let floors = (((high - low - base) / k.floor).round() as usize).clamp(1, 14);
    let step_up = (high - low - base) / floors as f64;
    let bays = ((l - 0.10) / k.pitch).floor().max(0.0) as usize;
    let (bay, tall) = (if bays > 0 { l / bays as f64 } else { l }, (k.open.1 / k.floor).min(0.8) * step_up);
    let w = k.open.0.min(bay * 0.72);
    let skip = if door { bays / 2 } else { usize::MAX };
    let mut z = low;
    flat(m, 0.0, low - 0.6, l, low, 0.0, Paint::Stone, [0.4, 0.44]);
    for f in 0..floors {
        let (z0, floor) = (low + base + step_up * (f as f64 + 0.5) - tall / 2.0 + step_up * 0.03, low + base + step_up * f as f64);
        let z1 = z0 + tall;
        flat(m, 0.0, z, l, z0, 0.0, Paint::Wall, [tone(z), tone(z0)]);
        let mut u = 0.0;
        for i in 0..bays {
            let (u0, u1) = (bay * (i as f64 + 0.5) - w / 2.0, bay * (i as f64 + 0.5) + w / 2.0);
            flat(m, u, z0, u0, z1, 0.0, Paint::Wall, [tone(z0), tone(z1)]);
            u = u1;
            if f == 0 && i == skip {
                // The way in: up two steps, through a door with a frame round it.
                let (d0, d1, dz) = ((u0 + u1) / 2.0 - w * 0.78, (u0 + u1) / 2.0 + w * 0.78, z1 + 0.03);
                flat(m, u0, z0, u1, z1, 0.0, Paint::Wall, [tone(z0), tone(z1)]);
                flat(m, d0 - 0.03, low, d1 + 0.03, dz + 0.035, 0.022, Paint::Trim, [0.5, 0.52]);
                flat(m, d0, low + 0.045, d1, dz, 0.026, Paint::Wood, [0.36, 0.46]);
                flat(m, (d0 + d1) / 2.0 - 0.003, low + 0.045, (d0 + d1) / 2.0 + 0.003, dz, 0.029, Paint::Trim, [0.3, 0.3]);
                for (o, h, g) in [(0.13, 0.045, 0.02), (0.20, 0.022, 0.05)] {
                    let (s0, s1, top) = (d0 - g, d1 + g, low + h);
                    m.face(&[at(s0, top, o), at(s1, top, o), at(s1, top, 0.0), at(s0, top, 0.0)], [0.0, 0.0, 1.0], Paint::Stone, &[0.56], PLAIN);
                    flat(m, s0, low - 0.3, s1, top, o, Paint::Stone, [0.42, 0.48]);
                    m.facet(&[at(s1, low - 0.3, o), at(s1, low - 0.3, 0.0), at(s1, top, 0.0), at(s1, top, o)], Paint::Stone, &[0.44], PLAIN);
                    m.facet(&[at(s0, low - 0.3, 0.0), at(s0, low - 0.3, o), at(s0, top, o), at(s0, top, 0.0)], Paint::Stone, &[0.44], PLAIN);
                }
                continue;
            }
            let (deep, rim) = (-0.022, 0.013);
            flat(m, u0, z0, u1, z1, deep, Paint::Pane, [0.36, 0.56]);
            m.face(&[at(u0, z0, 0.0), at(u1, z0, 0.0), at(u1, z0, deep), at(u0, z0, deep)], [0.0, 0.0, 1.0], Paint::Trim, &[0.5], PLAIN);
            m.face(&[at(u0, z1, deep), at(u1, z1, deep), at(u1, z1, 0.0), at(u0, z1, 0.0)], [0.0, 0.0, -1.0], Paint::Trim, &[0.4], PLAIN);
            m.face(&[at(u0, z0, 0.0), at(u0, z0, deep), at(u0, z1, deep), at(u0, z1, 0.0)], [tx, ty, 0.0], Paint::Trim, &[0.46], PLAIN);
            m.face(&[at(u1, z0, deep), at(u1, z0, 0.0), at(u1, z1, 0.0), at(u1, z1, deep)], [-tx, -ty, 0.0], Paint::Trim, &[0.46], PLAIN);
            let c = (u0 + u1) / 2.0;
            flat(m, c - 0.004, z0, c + 0.004, z1, deep + 0.004, Paint::Trim, [0.5, 0.5]);
            flat(m, u0, z0 + tall * 0.55, u1, z0 + tall * 0.55 + 0.007, deep + 0.004, Paint::Trim, [0.5, 0.5]);
            // A frame, a sill, and shutters where they'd have them.
            for (r0, s0, r1, s1) in [(u0 - rim, z0, u0, z1 + rim), (u1, z0, u1 + rim, z1 + rim), (u0, z1, u1, z1 + rim)] { flat(m, r0, s0, r1, s1, 0.005, Paint::Trim, [0.5, 0.52]); }
            flat(m, u0 - rim * 1.7, z0 - 0.016, u1 + rim * 1.7, z0, 0.016, Paint::Trim, [0.46, 0.54]);
            m.face(&[at(u0 - rim * 1.7, z0, 0.016), at(u1 + rim * 1.7, z0, 0.016), at(u1 + rim * 1.7, z0, 0.0), at(u0 - rim * 1.7, z0, 0.0)], [0.0, 0.0, 1.0], Paint::Trim, &[0.56], PLAIN);
            if k.shutters && bay > w * 2.1 { for s in [u0 - rim - w * 0.46, u1 + rim] { flat(m, s, z0, s + w * 0.46, z1, 0.010, Paint::Shutter, [0.42, 0.52]); } }
        }
        flat(m, u, z0, l, z1, 0.0, Paint::Wall, [tone(z0), tone(z1)]);
        z = z1;
        if f > 0 && floors > 1 && !k.shutters { band(m, floor - 0.012, floor + 0.012, 0.012, Paint::Trim); }
    }
    flat(m, 0.0, z, l, high, 0.0, Paint::Wall, [tone(z), tone(high)]);
    band(m, low - 0.02, low + base * 0.8, 0.018, Paint::Stone);
    if k.flat { band(m, high - 0.05, high + 0.09, 0.035, Paint::Trim); } else { band(m, high - 0.055, high - 0.005, 0.022, Paint::Trim); }
}

/// The outline drawn in by `d` all the way round, or nothing if it would fold over itself.
fn shrink(p: &[P], d: f64) -> Option<Vec<P>> {
    let n = p.len();
    let turn = area(p).signum();
    let side = |i: usize| { let (a, b) = (p[i], p[(i + 1) % n]); let l = len(b.0 - a.0, b.1 - a.1).max(1e-9); ((b.0 - a.0) / l, (b.1 - a.1) / l) };
    let out: Vec<P> = (0..n).map(|i| {
        let (u, v) = (side((i + n - 1) % n), side(i));
        let (x, y) = (-(u.1 + v.1) * turn, (u.0 + v.0) * turn);
        let k = d / (1.0 + u.0 * v.0 + u.1 * v.1).max(0.35);
        (p[i].0 + x * k, p[i].1 + y * k)
    }).collect();
    let fine = (0..n).all(|i| { let (a, b, v) = (out[i], out[(i + 1) % n], side(i)); (b.0 - a.0) * v.0 + (b.1 - a.1) * v.1 > 0.0 })
        && out.iter().all(|q| inside(p, q.0, q.1) && (0..n).all(|i| off_line(p[i], p[(i + 1) % n], q.0, q.1) > d * 0.8));
    fine.then_some(out)
}

/// For a building that isn't made of straight wings: a slope up from every wall to a flat top.
fn mansard(m: &mut Mesh, ring: &[P], z: f64, k: &Make) -> bool {
    // Corners a hand's width apart are one corner.
    let mut p: Vec<P> = vec![];
    for &q in ring { if p.last().is_none_or(|l| len(q.0 - l.0, q.1 - l.1) > 0.12) { p.push(q); } }
    if p.len() > 3 && len(p[0].0 - p[p.len() - 1].0, p[0].1 - p[p.len() - 1].1) < 0.12 { p.pop(); }
    if p.len() < 3 { return false; }
    let Some((d, top)) = (0..12).map(|i| 0.62 - i as f64 * 0.045).find_map(|d| shrink(&p, d).map(|r| (d, r))) else { return false };
    let (n, turn, rows) = (p.len(), area(&p).signum(), (d / 0.075).ceil().max(3.0));
    let up = d * k.rise.max(0.55) * 1.25;
    let eave: Vec<P> = (0..n).map(|i| (p[i].0 + (p[i].0 - top[i].0) * k.eave / d, p[i].1 + (p[i].1 - top[i].1) * k.eave / d)).collect();
    let foot = z - k.eave * up / d;
    let at = |i: usize, t: f64| [eave[i].0 + (top[i].0 - eave[i].0) * t, eave[i].1 + (top[i].1 - eave[i].1) * t, foot + (z + up - foot) * t];
    for i in 0..n {
        let j = (i + 1) % n;
        let (dx, dy) = (p[j].0 - p[i].0, p[j].1 - p[i].1);
        let l = len(dx, dy).max(1e-9);
        let out = [dy / l * turn * up, -dx / l * turn * up, d];
        for r in 0..rows as usize { let (t, u) = (r as f64 / rows, (r + 1) as f64 / rows); m.face(&[at(i, t), at(j, t), at(j, u), at(i, u)], out, Paint::Roof, &[0.62, 0.62, 0.42, 0.42], PLAIN); }
        let (a, b) = (at(i, 0.0), at(j, 0.0));
        m.face(&[[a[0], a[1], foot - 0.035], [b[0], b[1], foot - 0.035], b, a], [out[0], out[1], 0.0], Paint::Trim, &[0.42, 0.42, 0.5, 0.5], PLAIN);
    }
    m.lid(&top, z + up, Paint::Roof, 0.6, PLAIN);
    true
}

fn chimney(m: &mut Mesh, x: f64, y: f64, a: f64, z0: f64, z1: f64) {
    let (c, s) = (a.cos(), a.sin());
    let (w, d) = (0.075, 0.05);
    let ring: Vec<P> = [(-w, -d), (w, -d), (w, d), (-w, d)].iter().map(|p| (x + p.0 * c - p.1 * s, y + p.0 * s + p.1 * c)).collect();
    for i in 0..4 { let (p, q) = (ring[i], ring[(i + 1) % 4]); m.facet(&[[p.0, p.1, z0], [q.0, q.1, z0], [q.0, q.1, z1], [p.0, p.1, z1]], Paint::Stone, &[0.42, 0.42, 0.5, 0.5], PLAIN); }
    m.lid(&ring, z1, Paint::Stone, 0.4, PLAIN);
}

fn venue(m: &mut Mesh, s: &Shape, b: Part, wide: f64, door: bool) {
    let k = make(b, wide);
    let ring = &s.at;
    // The map says five metres when it doesn't know, and that is never a wedding venue.
    let told = (s.tall * UNIT - 5.0).abs() > 0.3;
    let (body, a) = (area(ring), grain(ring));
    let parts = if k.flat { vec![] } else { wings(ring, a, 9) };
    let up = |r: &[f64; 4]| ((r[2] - r[0]).min(r[3] - r[1]) / 2.0 * k.rise).min(1.0);
    let crown = parts.iter().map(up).fold(0.0, f64::max);
    let tall = if told { (s.tall * 1.15 - crown * 0.4).max(k.tall * 0.62) } else { k.tall * if door { 1.0 } else { 0.8 } * (body / 3.0).clamp(0.7, 1.15) };
    let (low, high) = (0.0, tall);
    // The door goes in the longest wall that faces us, near the middle.
    let n = ring.len();
    let front = (0..n).max_by(|&i, &j| { let f = |i: usize| { let (p, q) = (ring[i], ring[(i + 1) % n]); let l = len(q.0 - p.0, q.1 - p.1); let face = (q.0 - p.0) / l.max(1e-9); if face < 0.8 { return -1.0; } l - (p.0 + q.0).abs() * 0.25 - (p.1 + q.1) * 0.2 }; f(i).total_cmp(&f(j)) });
    for i in 0..n { wall(m, ring[i], ring[(i + 1) % n], low, high, &k, door && front == Some(i)); }
    let sloped = parts.is_empty() && !k.flat && body.abs() > 1.6 && mansard(m, ring, high, &k);
    if !sloped { m.lid(ring, high, if parts.is_empty() { Paint::Stone } else { Paint::Roof }, 0.5, PLAIN); }
    if parts.is_empty() && !k.flat && !sloped {
        // Round, or cut on the slant: one roof that comes to a point, if it isn't too big for that.
        let c = middle(ring);
        let far = ring.iter().map(|p| len(p.0 - c.0, p.1 - c.1)).fold(0.0, f64::max);
        if inside(ring, c.0, c.1) && far < 1.6 { for i in 0..n { let (p, q) = (ring[i], ring[(i + 1) % n]); let o = |p: P| [p.0 + (p.0 - c.0) * 0.06, p.1 + (p.1 - c.1) * 0.06, high]; m.facet(&[o(p), o(q), [c.0, c.1, high + far * 0.7]], Paint::Roof, &[0.58, 0.58, 0.42], PLAIN); } }
    }
    for (i, r) in parts.iter().enumerate() {
        roof(m, *r, a, high, &k, Paint::Roof, PLAIN, true, Paint::Wall);
        let (w, h) = (r[2] - r[0], r[3] - r[1]);
        if matches!(b, Part::Villa | Part::Manor | Part::Palace | Part::Cottage | Part::Lodge | Part::None) && w.min(h) > 0.5 && i < 4 {
            let (mx, my, off) = ((r[0] + r[2]) / 2.0, (r[1] + r[3]) / 2.0, (w.max(h) - w.min(h) * if k.hip { 1.0 } else { 0.3 }).max(0.0) / 2.0);
            for q in if i == 0 && off > 0.4 { vec![1.0, -1.0] } else { vec![1.0] } {
                let (x, y) = if w >= h { (mx + off * q, my) } else { (mx, my + off * q) };
                chimney(m, x * a.cos() - y * a.sin(), x * a.sin() + y * a.cos(), a, high, high + up(r) + 0.17);
            }
        }
    }
}

/// Everybody else: a plain block with a plain roof.
fn house(m: &mut Mesh, s: &Shape, low: f64, seed: f64, town: bool) {
    let (ring, n) = (&s.at, s.at.len());
    let (body, told) = (area(ring), (s.tall * UNIT - 5.0).abs() > 0.3);
    let small = body < 2.6 && s.tall < 1.4;
    let v = 236.0 + seed * 14.0;
    let (side, top) = ([v as u8, (v - 5.0) as u8, (v - 14.0) as u8], [(v - 34.0) as u8, (v - 40.0) as u8, (v - 48.0) as u8]);
    // Kept low, so the one that matters stands above the rest.
    let tall = if told { (0.26 + s.tall * 0.42).min(1.25) } else { 0.36 + body.sqrt().min(3.0) * 0.12 + seed * 0.06 };
    let parts = if small && !town { wings(ring, grain(ring), 3) } else { vec![] };
    let (high, foot) = (low + if parts.is_empty() { tall } else { (tall * 0.72).max(0.26) }, low - 0.8);
    for i in 0..n {
        let (p, q) = (ring[i], ring[(i + 1) % n]);
        m.facet(&[[p.0, p.1, foot], [q.0, q.1, foot], [q.0, q.1, low], [p.0, p.1, low]], Paint::White, &[0.44], side);
        m.facet(&[[p.0, p.1, low], [q.0, q.1, low], [q.0, q.1, high], [p.0, p.1, high]], Paint::White, &[0.44, 0.44, 0.52, 0.52], side);
    }
    m.lid(ring, high, Paint::White, 0.5, if parts.is_empty() { side } else { top });
    let k = Make { rise: 0.75, hip: seed > 0.62, eave: 0.03, ..make(Part::Cottage, 1.0) };
    for r in &parts { roof(m, *r, grain(ring), high, &k, Paint::White, top, false, Paint::White); }
}

/// The buildings, as one piece.
pub fn built(land: &mut Real, s: &Scene) -> Ground {
    let mut m = Mesh::default();
    let shapes = land.shapes.clone();
    let main = shapes.iter().enumerate().filter(|(_, s)| s.kind == VENUE).max_by(|a, b| area(&a.1.at).total_cmp(&area(&b.1.at))).map(|x| x.0);
    for (i, h) in shapes.iter().enumerate() {
        if h.kind == VENUE { venue(&mut m, h, s.building, land.size, Some(i) == main); }
        if h.kind != HOUSE { continue; }
        let c = middle(&h.at);
        if len(c.0, c.1) > EDGE - 1.0 { continue; }
        let low = h.at.iter().map(|p| land.hill(p.0, p.1)).fold(f64::MAX, f64::min).max(land.hill(c.0, c.1) - 0.5);
        let seed = ((c.0 * 12.9898 + c.1 * 78.233).sin() * 43758.5453).rem_euclid(1.0);
        house(&mut m, h, low, seed, land.town);
    }
    m.g
}

/// What grows there, and where a camera would want to look.
pub fn lay(s: &Scene, land: &mut Real) -> Layout {
    let mut dice = Dice::new(s.seed.wrapping_add(77));
    let kinds: Vec<Part> = if s.trees.is_empty() { vec![Part::Oak] } else { s.trees.iter().copied().filter(|t| *t != Part::Cactus).chain(s.trees.iter().copied().filter(|t| *t != Part::Cactus)).collect() };
    let kinds = if kinds.is_empty() { vec![Part::Olive] } else { kinds };
    let (mut items, mut spots, mut whole): (Vec<Placed>, Vec<P>, usize) = (vec![], vec![], 0);
    let mut plant = |land: &mut Real, dice: &mut Dice, x: f64, y: f64, apart: f64, big: f64, clear: f64| {
        let d = len(x, y);
        if d > EDGE - 2.0 || spots.iter().any(|p| (p.0 - x).abs() < apart && (p.1 - y).abs() < apart && len(p.0 - x, p.1 - y) < apart) { return false; }
        if land.off_walls(x, y, clear + 0.3, false) < clear || land.off_roads(x, y, 0.4) < 0.06 || land.on(WATER, x, y) { return false; }
        // Nothing tall right in front of the door.
        if y < 0.0 && x.abs() < land.size * 0.7 && y > -land.size - 3.2 { return false; }
        spots.push((x, y));
        let part = dice.pick(&kinds);
        let k = big * (0.8 + dice.roll() * 0.45) * match part { Part::Cypress => 0.95, Part::Palm => 0.9, Part::Olive | Part::Blossom => 0.85, _ => 1.0 };
        let z = land.hill(x, y) - 0.02;
        // The few you can see the leaves of are modelled leaf by leaf.
        let close = d < 8.0 && whole < 14;
        if close { whole += 1; }
        items.push(Placed { part: if close { part } else { part.far() }, x, y, z, r: dice.roll() * TAU, s: k });
        true
    };
    // Woods first, then the streets, then a few standing on their own.
    let (mut left, gap) = (430, 0.74);
    for ring in 0..34 {
        let d = 1.0 + f64::from(ring) * gap * 0.82;
        let n = (TAU * d / (gap * if d > 13.0 { 1.5 } else { 1.0 })) as i32;
        for i in 0..n {
            let (a, r) = ((f64::from(i) + dice.roll()) / f64::from(n) * TAU, d + (dice.roll() - 0.5) * gap);
            let (x, y) = (a.cos() * r, a.sin() * r);
            if left > 0 && land.on(WOOD, x, y) && plant(land, &mut dice, x, y, gap * 0.72, 0.36, 0.42) { left -= 1; }
        }
    }
    let mut left = if land.town { 170 } else { 60 };
    let streets: Vec<(Vec<P>, f64)> = land.shapes.iter().filter(|s| s.kind >= ROAD + if land.town { 4 } else { 2 } && s.kind < ROAD + 7).map(|s| (s.at.clone(), wide(s.kind))).collect();
    for (at, w) in &streets {
        let mut next = 0.6;
        for q in at.windows(2) {
            let (dx, dy) = (q[1].0 - q[0].0, q[1].1 - q[0].1);
            let l = len(dx, dy);
            while next < l {
                let (x, y, o) = (q[0].0 + dx * next / l, q[0].1 + dy * next / l, w / 2.0 + 0.13);
                if len(x, y) < 15.0 { for v in [1.0, -1.0] { if left > 0 && dice.roll() < 0.72 && plant(land, &mut dice, x - dy / l * o * v, y + dx / l * o * v, 0.62, 0.24, 0.17) { left -= 1; } } }
                next += if land.town { 0.85 } else { 1.5 };
            }
            next -= l;
        }
    }
    let mut left = if land.town { 40 } else { 90 };
    for _ in 0..900 {
        if left == 0 { break; }
        let (a, d) = (dice.roll() * TAU, land.size * 0.8 + dice.roll().sqrt() * 17.0);
        let (x, y) = (a.cos() * d, a.sin() * d);
        let grows = if land.town { land.on(GRASS, x, y) } else { land.noise.at(x * 0.33 + 9.0, y * 0.33) > 0.52 || d < land.size + 2.0 && dice.roll() < 0.3 };
        if grows && plant(land, &mut dice, x, y, 0.8, 0.40, 0.42) { left -= 1; }
    }
    let has = land.shapes.iter().any(|s| s.kind == VENUE);
    let mut marks = Marks { mid: Mark { z: 0.25, ..Mark::default() }, ..Marks::default() };
    let tall = land.shapes.iter().filter(|s| s.kind == VENUE).map(|s| s.tall).fold(0.9, f64::max) + 0.35;
    marks.home = Some(Mark { h: tall, ..Mark::default() });
    if let Some((x, y)) = land.shore() { let z = land.hill(x, y); marks.shore = Some(Mark { x, y, z, r: 0.0, h: 0.0 }); }
    if !has {
        // A field, a beach, a clearing: whatever they're putting up goes on the spot itself.
        let up = match s.building { b @ (Part::Tent | Part::Barn | Part::Chapel | Part::Cottage | Part::Lodge) if s.setting != Setting::Room => b, _ => Part::None };
        if up == Part::None { items.push(Placed { part: if s.ceremony == Part::None { Part::Oak } else { s.ceremony }, x: 0.0, y: 0.0, z: 0.0, r: 0.0, s: 0.42 }); } else { items.push(Placed { part: up, x: 0.0, y: 0.0, z: 0.0, r: 0.0, s: 0.28 }); }
    }
    Layout { items, marks, shade: (land.size + 9.0).min(17.0) }
}
