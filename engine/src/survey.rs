//! Reads the map round an address and keeps what a model of it needs: the
//! outlines of buildings, the roads, the water, the woods. What comes out is
//! small enough to save with the site, so the map is only ever asked once.
//!
//! In: 625 heights (metres, as i16 tenths), then the tiles, each as x, y, length
//! and its bytes. Out: the same heights, then shapes, each as
//! `kind, height x2, r, g, b, points (u16), x y x y …` in tenths of a metre.

use std::f64::consts::TAU;

pub const GRID: usize = 25;
/// Metres from the middle to where the map stops.
pub const REACH: f64 = 340.0;
pub const VENUE: u8 = 1;
pub const HOUSE: u8 = 2;
pub const WATER: u8 = 3;
pub const WOOD: u8 = 4;
pub const GRASS: u8 = 5;
/// Roads are ten and up, wider as they go.
pub const ROAD: u8 = 10;

pub type P = (f64, f64);
#[derive(Clone, Debug)]
pub struct Shape { pub kind: u8, pub tall: f64, pub paint: [u8; 3], pub at: Vec<P> }

struct Bytes<'a> { b: &'a [u8], i: usize }
enum Field<'a> { Num(u64), Text(&'a [u8]), Four(u32), Eight(u64) }
impl<'a> Bytes<'a> {
    fn new(b: &'a [u8]) -> Self { Bytes { b, i: 0 } }
    fn num(&mut self) -> Option<u64> {
        let (mut r, mut s) = (0u64, 0);
        loop {
            let c = *self.b.get(self.i)?;
            self.i += 1;
            if s < 64 { r |= u64::from(c & 127) << s; }
            s += 7;
            if c < 128 { return Some(r); }
        }
    }
    fn next(&mut self) -> Option<(u32, Field<'a>)> {
        let t = self.num()?;
        let take = |s: &mut Self, n: usize| { let v = s.b.get(s.i..s.i.checked_add(n)?)?; s.i += n; Some(v) };
        let f = match t & 7 {
            0 => Field::Num(self.num()?),
            1 => Field::Eight(u64::from_le_bytes(take(self, 8)?.try_into().ok()?)),
            2 => { let n = self.num()? as usize; Field::Text(take(self, n)?) }
            5 => Field::Four(u32::from_le_bytes(take(self, 4)?.try_into().ok()?)),
            _ => return None,
        };
        Some(((t >> 3) as u32, f))
    }
}
#[derive(Clone)]
enum Value<'a> { Text(&'a [u8]), Num(f64) }
fn value(b: &[u8]) -> Value<'_> {
    match Bytes::new(b).next() {
        Some((1, Field::Text(t))) => Value::Text(t),
        Some((2, Field::Four(v))) => Value::Num(f64::from(f32::from_bits(v))),
        Some((3, Field::Eight(v))) => Value::Num(f64::from_bits(v)),
        Some((6, Field::Num(v))) => Value::Num(((v >> 1) as i64 ^ -((v & 1) as i64)) as f64),
        Some((_, Field::Num(v))) => Value::Num(v as f64),
        _ => Value::Num(0.0),
    }
}
fn list(b: &[u8]) -> Vec<u64> { let mut s = Bytes::new(b); std::iter::from_fn(|| s.num()).collect() }

pub fn area(p: &[P]) -> f64 { (0..p.len()).map(|i| { let (a, b) = (p[i], p[(i + 1) % p.len()]); a.0 * b.1 - b.0 * a.1 }).sum::<f64>() / 2.0 }
pub fn middle(p: &[P]) -> P {
    let a = area(p);
    if a.abs() < 1e-6 { let n = p.len().max(1) as f64; return (p.iter().map(|q| q.0).sum::<f64>() / n, p.iter().map(|q| q.1).sum::<f64>() / n); }
    let (mut x, mut y) = (0.0, 0.0);
    for i in 0..p.len() { let (q, r) = (p[i], p[(i + 1) % p.len()]); let c = q.0 * r.1 - r.0 * q.1; x += (q.0 + r.0) * c; y += (q.1 + r.1) * c; }
    (x / (6.0 * a), y / (6.0 * a))
}
pub fn inside(p: &[P], x: f64, y: f64) -> bool {
    let mut on = false;
    for i in 0..p.len() { let (a, b) = (p[i], p[(i + p.len() - 1) % p.len()]); if (a.1 > y) != (b.1 > y) && x < (b.0 - a.0) * (y - a.1) / (b.1 - a.1) + a.0 { on = !on; } }
    on
}
pub fn off_line(a: P, b: P, x: f64, y: f64) -> f64 {
    let (dx, dy) = (b.0 - a.0, b.1 - a.1);
    let t = (((x - a.0) * dx + (y - a.1) * dy) / (dx * dx + dy * dy).max(1e-9)).clamp(0.0, 1.0);
    crate::maths::len(x - a.0 - dx * t, y - a.1 - dy * t)
}
/// How far a point is from the edge of a shape.
pub fn off_ring(p: &[P], x: f64, y: f64) -> f64 { (0..p.len()).map(|i| off_line(p[i], p[(i + 1) % p.len()], x, y)).fold(f64::MAX, f64::min) }

/// Leaves out the points nobody would miss.
fn thin(p: &[P], by: f64) -> Vec<P> {
    if p.len() < 3 { return p.to_vec(); }
    let (a, b) = (p[0], p[p.len() - 1]);
    let (i, d) = (1..p.len() - 1).map(|i| (i, off_line(a, b, p[i].0, p[i].1))).fold((0, 0.0), |m, x| if x.1 > m.1 { x } else { m });
    if d <= by { return vec![a, b]; }
    let mut out = thin(&p[..=i], by);
    out.pop();
    out.extend(thin(&p[i..], by));
    out
}
fn thin_ring(p: &[P], by: f64) -> Vec<P> {
    if p.len() < 5 { return p.to_vec(); }
    let far = (1..p.len()).fold(1, |m, i| if crate::maths::len(p[i].0 - p[0].0, p[i].1 - p[0].1) > crate::maths::len(p[m].0 - p[0].0, p[m].1 - p[0].1) { i } else { m });
    let mut out = thin(&p[..=far], by);
    out.pop();
    let mut rest = p[far..].to_vec();
    rest.push(p[0]);
    out.extend(thin(&rest, by));
    out.pop();
    out
}
/// Cuts a shape off where the map stops.
fn crop(p: &[P]) -> Vec<P> {
    let mut out = p.to_vec();
    for side in 0..4 {
        let d = |q: P| REACH - match side { 0 => q.0, 1 => -q.0, 2 => q.1, _ => -q.1 };
        let from = std::mem::take(&mut out);
        for i in 0..from.len() {
            let (a, b) = (from[(i + from.len() - 1) % from.len()], from[i]);
            let (u, v) = (d(a), d(b));
            if (u >= 0.0) != (v >= 0.0) { let t = u / (u - v); out.push((a.0 + (b.0 - a.0) * t, a.1 + (b.1 - a.1) * t)); }
            if v >= 0.0 { out.push(b); }
        }
    }
    out
}
fn road(class: &[u8]) -> Option<u8> {
    Some(ROAD + match class { b"path" => 0, b"track" => 1, b"service" => 2, b"minor" => 4, b"tertiary" => 5, b"secondary" => 6, b"primary" | b"trunk" => 7, b"motorway" => 8, _ => return None })
}
fn paint(v: &[u8]) -> [u8; 3] {
    let t = std::str::from_utf8(v).unwrap_or("").trim_start_matches('#');
    u32::from_str_radix(t, 16).ok().filter(|_| t.len() == 6).map_or([0; 3], |n| [(n >> 16) as u8, (n >> 8) as u8, n as u8])
}

/// Everything on one tile that a model would show.
fn tile(b: &[u8], tx: f64, ty: f64, lat: f64, lng: f64, out: &mut Vec<Shape>, whole: &mut Vec<Vec<P>>) {
    let n = 16384.0;
    let (cx, cy) = ((lng + 180.0) / 360.0 * n, (1.0 - lat.to_radians().tan().asinh() / std::f64::consts::PI) / 2.0 * n);
    let metres = 40_075_016.686 * lat.to_radians().cos() / n;
    let mut layers = Bytes::new(b);
    while let Some((f, v)) = layers.next() {
        let (3, Field::Text(layer)) = (f, v) else { continue };
        let (mut name, mut keys, mut vals, mut feats, mut extent) = (&b""[..], vec![], vec![], vec![], 4096.0);
        let mut l = Bytes::new(layer);
        while let Some((f, v)) = l.next() {
            match (f, v) { (1, Field::Text(t)) => name = t, (2, Field::Text(t)) => feats.push(t), (3, Field::Text(t)) => keys.push(t), (4, Field::Text(t)) => vals.push(value(t)), (5, Field::Num(e)) => extent = e as f64, _ => {} }
        }
        if ![&b"building"[..], b"water", b"landcover", b"park", b"landuse", b"transportation"].contains(&name) { continue; }
        for feat in feats {
            let (mut tags, mut geo, mut l) = (vec![], vec![], Bytes::new(feat));
            while let Some((f, v)) = l.next() { match (f, v) { (2, Field::Text(t)) => tags = list(t), (4, Field::Text(t)) => geo = list(t), _ => {} } }
            let tag = |k: &[u8]| tags.chunks_exact(2).find(|t| keys.get(t[0] as usize).is_some_and(|x| *x == k)).and_then(|t| vals.get(t[1] as usize).cloned());
            let word = |k: &[u8]| match tag(k) { Some(Value::Text(t)) => t, _ => b"" };
            let num = |k: &[u8]| match tag(k) { Some(Value::Num(v)) => v, _ => 0.0 };
            let class = word(b"class");
            let (kind, tall, color) = match name {
                b"building" => (HOUSE, num(b"render_height").clamp(2.5, 127.0), paint(word(b"colour"))),
                b"water" if class != b"swimming_pool" => (WATER, 0.0, [0; 3]),
                b"landcover" if class == b"wood" => (WOOD, 0.0, [0; 3]),
                b"landcover" if class == b"grass" || class == b"farmland" => (GRASS, 0.0, [0; 3]),
                b"transportation" if word(b"brunnel") != b"tunnel" => match road(class) { Some(k) => (k, 0.0, [0; 3]), None => continue },
                _ => continue,
            };
            let (mut i, mut x, mut y, mut run, mut runs) = (0, 0i64, 0i64, vec![], vec![]);
            while i < geo.len() {
                let (cmd, k) = (geo[i] & 7, geo[i] >> 3);
                i += 1;
                if cmd == 7 { continue; }
                for _ in 0..k {
                    let (Some(&a), Some(&b)) = (geo.get(i), geo.get(i + 1)) else { break };
                    i += 2;
                    x += (a >> 1) as i64 ^ -((a & 1) as i64);
                    y += (b >> 1) as i64 ^ -((b & 1) as i64);
                    if cmd == 1 && !run.is_empty() { runs.push(std::mem::take(&mut run)); }
                    run.push(((tx + x as f64 / extent - cx) * metres, (cy - ty - y as f64 / extent) * metres));
                }
            }
            runs.push(run);
            for r in runs {
                if kind >= ROAD {
                    let mut part: Vec<P> = vec![];
                    let done = |p: &mut Vec<P>, out: &mut Vec<Shape>| { if p.len() > 1 { out.push(Shape { kind, tall, paint: color, at: thin(p, 0.8) }); } p.clear(); };
                    for q in r { if q.0.abs() <= REACH + 40.0 && q.1.abs() <= REACH + 40.0 { part.push(q); } else { done(&mut part, out); } }
                    done(&mut part, out);
                    continue;
                }
                // Outlines run one way and the holes in them the other. North is up here, so it is turned about.
                if r.len() < 3 || area(&r) >= 0.0 { continue; }
                let mut at: Vec<P> = if kind == HOUSE { r } else { crop(&r) };
                at.reverse();
                let at = thin_ring(&at, if kind == HOUSE { 0.45 } else { 1.6 });
                if at.len() < 3 || area(&at) < if kind == HOUSE { 12.0 } else { 60.0 } { continue; }
                if kind == HOUSE && num(b"hide_3d") > 0.0 { whole.push(at); continue; }
                out.push(Shape { kind, tall, paint: color, at });
            }
        }
    }
}

/// The map, boiled down. `slack` is how far from the pin the building could be, when
/// the pin is for a whole estate. `nth` picks the next likeliest when the first guess was the shed.
pub fn survey(input: &[u8], lat: f64, lng: f64, slack: f64, nth: usize) -> Option<Vec<u8>> {
    let heights = input.get(..GRID * GRID * 2)?;
    let (mut i, mut found, mut whole) = (GRID * GRID * 2, vec![], vec![]);
    while i + 12 <= input.len() {
        let n = |k: usize| u32::from_le_bytes(input[i + k..i + k + 4].try_into().unwrap());
        let (x, y, len) = (n(0), n(4), n(8) as usize);
        tile(input.get(i + 12..i + 12 + len)?, f64::from(x), f64::from(y), lat, lng, &mut found, &mut whole);
        i += 12 + len;
    }
    // Which one is theirs? The one the pin is in, or a good-sized one close to it.
    let far = |p: &[P]| if inside(p, 0.0, 0.0) { 0.0 } else { off_ring(p, 0.0, 0.0) };
    let mut near: Vec<(f64, usize, bool)> = found.iter().enumerate().filter(|(_, s)| s.kind == HOUSE).map(|(i, s)| (i, &s.at, false)).chain(whole.iter().enumerate().map(|(i, p)| (i, p, true)))
        .map(|(i, p, w)| ((far(p) - slack).max(0.0) - area(p).sqrt().min(70.0) * 0.9 - if slack < 30.0 && inside(p, 0.0, 0.0) { 90.0 } else { 0.0 }, i, w)).filter(|(d, ..)| *d < 60.0).collect();
    near.sort_by(|a, b| a.0.total_cmp(&b.0));
    if let Some(&(_, i, w)) = near.get(nth % near.len().max(1)) {
        if w { for s in found.iter_mut().filter(|s| s.kind == HOUSE) { let m = middle(&s.at); if inside(&whole[i], m.0, m.1) { s.kind = VENUE; } } } else { found[i].kind = VENUE; }
    }
    let room = |k: u8| match k { VENUE => 3000, HOUSE => 7000, WATER => 1600, WOOD => 2400, GRASS => 700, _ => 3000 };
    let rank = |s: &Shape| match s.kind { HOUSE => { let m = middle(&s.at); crate::maths::len(m.0, m.1) } k if k >= ROAD => { let d = s.at.windows(2).map(|w| off_line(w[0], w[1], 0.0, 0.0)).fold(f64::MAX, f64::min); d - f64::from(k - ROAD) * 40.0 } _ => -area(&s.at) };
    found.sort_by(|a, b| a.kind.cmp(&b.kind).then(rank(a).total_cmp(&rank(b))));
    let (mut out, mut used) = (heights.to_vec(), [0usize; 32]);
    for s in &found {
        if s.kind == HOUSE { let m = middle(&s.at); if m.0.abs() > REACH - 20.0 || m.1.abs() > REACH - 20.0 { continue; } }
        let k = usize::from(s.kind.min(ROAD)); let size = 7 + s.at.len() * 4;
        if used[k] + size > room(s.kind.min(ROAD)) { continue; }
        used[k] += size;
        out.extend([s.kind, (s.tall * 2.0) as u8, s.paint[0], s.paint[1], s.paint[2]]);
        out.extend((s.at.len() as u16).to_le_bytes());
        for p in &s.at { for v in [p.0, p.1] { out.extend(((v * 10.0).round().clamp(-32000.0, 32000.0) as i16).to_le_bytes()); } }
    }
    Some(out)
}

/// The other way: from what was saved, back to heights and shapes.
pub fn unpack(b: &[u8]) -> Option<(Vec<f64>, Vec<Shape>)> {
    let two = |i: usize| b.get(i..i + 2).map(|x| i16::from_le_bytes([x[0], x[1]]));
    let heights = (0..GRID * GRID).map(|i| two(i * 2).map(|v| f64::from(v) / 10.0)).collect::<Option<Vec<_>>>()?;
    let (mut i, mut out) = (GRID * GRID * 2, vec![]);
    while let Some(h) = b.get(i..i + 7) {
        let n = usize::from(u16::from_le_bytes([h[5], h[6]]));
        let at = (0..n).map(|k| Some((f64::from(two(i + 7 + k * 4)?) / 10.0, f64::from(two(i + 9 + k * 4)?) / 10.0))).collect::<Option<Vec<P>>>()?;
        i += 7 + n * 4;
        if n >= if h[0] >= ROAD { 2 } else { 3 } { out.push(Shape { kind: h[0], tall: f64::from(h[1]) / 2.0, paint: [h[2], h[3], h[4]], at }); }
    }
    Some((heights, out))
}

/// The way most of a building's walls run, as an angle under a quarter turn.
pub fn grain(p: &[P]) -> f64 {
    let (mut x, mut y) = (0.0, 0.0);
    for i in 0..p.len() { let (a, b) = (p[i], p[(i + 1) % p.len()]); let (dx, dy) = (b.0 - a.0, b.1 - a.1); let (l, t) = (crate::maths::len(dx, dy), dy.atan2(dx) * 4.0); x += t.cos() * l; y += t.sin() * l; }
    (y.atan2(x) / 4.0).rem_euclid(TAU / 4.0)
}
