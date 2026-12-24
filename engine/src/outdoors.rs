//! A place under the sky: the country, the house, the ceremony, dinner, and
//! everything that grows round them.

use crate::maths::{len, lit, mix, rgb, step, Dice, Noise, Rgb};
use crate::scene::{Dining, Land, Layout, Mark, Marks, Part, Placed, Scene, Season, Setting};

/// The garden itself. Past this it is country.
const GARDEN: f64 = 8.3;
/// How far the country runs. Past this the page has long since taken over.
const EDGE: f64 = 64.0;

const SAND: Rgb = rgb(0xeedcc0);
const PATH: Rgb = rgb(0xe9dcc6);
const ROCK: Rgb = rgb(0xa9a198);
const SNOW: Rgb = rgb(0xf7f8fa);
const PAVE: Rgb = rgb(0xddd6cb);
const DUST: Rgb = rgb(0xdfb48c);
// Alpha under a half is water, so the shader can give it a surface. It slopes
// across the shore, which keeps the edge a line and not a staircase.
const SHALLOW: Rgb = rgb(0xa9d2cc);
const DEEP: Rgb = rgb(0x5f9db0);

pub fn grass(season: Season) -> Rgb {
    match season { Season::Spring => rgb(0xa9b47c), Season::Summer => rgb(0xa4a878), Season::Autumn => rgb(0xb3a270), Season::Winter => rgb(0xf1f3f5) }
}

pub struct Outdoors {
    noise: Noise,
    set: Setting,
    season: Season,
    seed: f64,
    /// Which side the ceremony is on.
    flip: f64,
    has: bool,
    half: (f64, f64),
    house: (f64, f64),
    scale: f64,
    /// The ceremony is turned a little toward the middle; dinner is across from it.
    vow: (f64, f64, f64),
    feast: (f64, f64, f64),
}

impl Outdoors {
    pub fn new(s: &Scene) -> Self {
        let (beach, lake) = (s.setting == Setting::Beach, s.setting == Setting::Lake);
        let flip = if s.seed % 2 == 1 { 1.0 } else { -1.0 };
        let half = s.building.half();
        Outdoors {
            noise: Noise::new(), set: s.setting, season: s.season, seed: f64::from(s.seed), flip, has: s.building != Part::None, half,
            house: (if beach { -flip * 4.3 } else if lake { -flip * 1.6 } else { 0.0 }, if beach { 1.2 } else { 2.7 }),
            scale: if beach || (lake && half.0 > 4.0) { 0.92 } else if half.0 > 4.0 { 1.08 } else { 1.25 },
            vow: if beach { (flip * 2.5, 0.9, flip * -0.12) } else { (flip * 3.9, if lake { -1.7 } else { -1.55 }, flip * 0.55) },
            feast: if beach { (-flip * 3.6, -3.4, flip * 0.3) } else { (-flip * 4.15, -2.35, flip * 0.3) },
        }
    }
    fn is(&self, s: Setting) -> bool { self.set == s }

    fn shore(&self, x: f64) -> f64 {
        2.6 + (x * 0.55 + self.seed).sin() * 0.55 + x.clamp(-9.0, 9.0) * self.flip * -0.16 + (x * 0.11 + self.seed).sin() * 1.1 * step(6.0, 16.0, x.abs())
    }
    fn pond(&mut self, x: f64, y: f64) -> f64 {
        let oval = |u: f64, v: f64, w: f64, h: f64| len((x - u) / w, (y - v) / h);
        oval(self.flip * 4.6, 3.3, 3.7, 2.7).min(oval(self.flip * 9.5, 11.5, 11.0, 8.6)) + (self.noise.at(x * 0.6 + 9.0, y * 0.6) - 0.5) * 0.16
    }
    fn path_x(&self, y: f64) -> f64 {
        self.house.0 + ((y - 0.3) * 0.32).sin() * 0.8 * if y < 0.3 { 1.0 } else { 0.0 }
    }
    /// How far this is from the middle of the path.
    fn off_path(&self, x: f64, y: f64) -> f64 {
        if self.is(Setting::Beach) || !self.has { return 9.0; }
        if y < self.house.1 - self.half.1 * self.scale + 0.5 && y > -26.0 { (x - self.path_x(y)).abs() } else { 9.0 }
    }
    /// Beyond the garden the land rolls, then climbs in ridges behind the house.
    fn far(&mut self, x: f64, y: f64) -> f64 {
        let (d, seed, n) = (len(x, y), self.seed, &mut self.noise);
        match self.set {
            Setting::City => 0.0,
            Setting::Beach => {
                let head = step(15.0, 30.0, -self.flip * x + y * 0.25) * step(46.0, 28.0, d);
                if head == 0.0 { 0.0 } else { head * (1.5 + n.at(x * 0.16, y * 0.16) * 6.5) }
            }
            _ => {
                let out = step(9.0, 26.0, d);
                if out == 0.0 { return 0.0; }
                let behind = step(-6.0, 20.0, y);
                let roll = n.at(x * 0.085 + seed, y * 0.085) + n.at(x * 0.19 + 7.0, y * 0.19) * 0.35;
                match self.set {
                    Setting::Desert => {
                        let k = n.at(x * 0.075 + seed, y * 0.06 + 3.0);
                        let mesa = step(0.56, 0.64, k) * (3.4 + k * 4.0) * step(17.0, 25.0, d);
                        out * roll * 1.6 + mesa * (0.35 + behind * 0.65)
                    }
                    Setting::Mountain => {
                        let ridge = 1.0 - (n.at(x * 0.07 + seed, y * 0.075) * 2.0 - 1.0).abs();
                        let fine = 1.0 - (n.at(x * 0.22 + 5.0, y * 0.22) * 2.0 - 1.0).abs();
                        out * (roll * 1.4 + behind * step(13.0, 40.0, d) * (4.0 + ridge * 13.0 + fine * 4.0 + n.at(x * 0.7, y * 0.7) * 1.2))
                    }
                    set => {
                        let climb = match set { Setting::Vineyard => 5.4, Setting::Lake => 6.4, _ => 4.4 };
                        out * (roll - 0.35) * (1.7 + behind * climb * step(12.0, 44.0, d))
                    }
                }
            }
        }
    }
    fn wet(&mut self, x: f64, y: f64) -> bool { self.depth(x, y) > 0.0 }
    /// Roughly how far out in the water this is. Less than nothing is dry land.
    fn depth(&mut self, x: f64, y: f64) -> f64 {
        match self.set {
            Setting::Beach => (y - self.shore(x)).min((0.25 - self.far(x, y)) * 6.0),
            Setting::Lake => (1.0 - self.pond(x, y)) * 3.0,
            _ => -9.0,
        }
    }
}

impl Land for Outdoors {
    fn size(&self) -> (f64, usize, f64) { (EDGE, 230, 2.1) }

    fn hill(&mut self, x: f64, y: f64) -> f64 {
        if self.is(Setting::City) { return 0.0; }
        if self.is(Setting::Beach) {
            let (w, l) = (y - self.shore(x), self.far(x, y));
            return if w > 0.0 && l < 0.25 { -0.05 - (w * 0.2).min(0.35) } else { (-w * 0.085).clamp(0.0, 0.42) + self.noise.at(x * 0.8, y * 0.8) * 0.06 + l };
        }
        // Level where people sit, walk and dance; rolling everywhere else.
        let ((bx, _), (cx, cy, turn), (tx, ty, _)) = (self.house, self.vow, self.feast);
        let near = (len((x - bx) * 0.7, y + 0.4) - 2.6).min(len(x - cx - turn.sin() * 1.8, y - cy + turn.cos() * 1.8) - 2.1).min(len((x - tx) * 0.75, y - ty) - 2.1);
        let base = (self.noise.at(x * 0.28 + 3.0, y * 0.28 + self.seed) - 0.3) * 0.5 * step(0.0, 2.6, near);
        let rise = match self.set { Setting::Mountain => 0.3, Setting::Vineyard => 1.25, _ => 0.7 };
        let z = base + step(3.6, 8.6, y) * rise * step(24.0, 9.0, len(x, y)) + self.far(x, y);
        if self.is(Setting::Lake) {
            let p = self.pond(x, y);
            return if p < 1.0 { -0.06 - 0.3 * (1.0 - p) } else { z * step(1.0, 1.6, p) };
        }
        z
    }

    fn color(&mut self, x: f64, y: f64, z: f64) -> [u8; 4] {
        let out = self.depth(x, y);
        let edge = (127.5 - out / 0.9 * 127.5).clamp(0.0, 255.0) as u8;
        if out > 0.0 {
            let q = if self.is(Setting::Beach) { (y - self.shore(x)) / 5.4 } else { (1.0 - self.pond(x, y)) * 1.6 };
            return lit(mix(SHALLOW, DEEP, q.min(1.0)), 1.0, edge.min(126));
        }
        let (g, winter, d) = (grass(self.season), self.season == Season::Winter, len(x, y));
        let n = self.noise.at(x * 1.3, y * 1.3) * 0.5 + self.noise.at(x * 5.0, y * 5.0) * 0.5;
        let mut c = match self.set { Setting::City => PAVE, Setting::Beach => SAND, Setting::Desert => DUST, _ => g };
        let grows = !matches!(self.set, Setting::City | Setting::Beach | Setting::Desert);
        if !winter && grows {
            // Fields: a patchwork that only shows from a distance.
            let away = step(13.0, 20.0, d) * if matches!(self.set, Setting::Mountain | Setting::Forest) { 0.25 } else { 0.8 };
            if away > 0.0 {
                let (u, v) = (x * 0.8 + y * 0.35, y * 0.9 - x * 0.25);
                let (i, j) = ((u / 9.0 + self.noise.at(v * 0.1, 3.0) * 0.6).floor(), (v / 6.5).floor());
                let field = [rgb(0xc2b377), rgb(0x94a067), rgb(0xb7ae74), g][(self.noise.at(i * 7.7 + self.seed, j * 5.3) * 3.99) as usize];
                c = mix(c, mix(field, g, 0.35), away);
            }
            let close = step(16.0, 8.0, d);
            if close > 0.0 { c = mix(c, rgb(0x8f9a64), step(0.5, 0.78, self.noise.at(x * 0.42 + 21.0, y * 0.42)) * 0.35 * close); }
        }
        match self.set {
            Setting::Beach => {
                let dune = step(0.55, 0.85, self.noise.at(x * 0.45 + 5.0, y * 0.45)) * step(-1.5, -4.0, y) * 0.8;
                let head = step(0.3, 1.4, self.far(x, y));
                c = mix(c, mix(g, SAND, 0.35), dune.max(head));
            }
            Setting::Mountain if z > 3.6 => c = mix(c, if z > 7.4 + n * 2.6 || winter { SNOW } else { ROCK }, step(3.6, 6.2, z + n)),
            Setting::Desert if z > 2.0 => c = mix(rgb(0xcd8f68), rgb(0xe9bf97), 0.5 + 0.5 * (z * 5.0).sin()),
            Setting::Vineyard if y > 4.6 => c = mix(c, rgb(0xc9ad86), 0.5),
            _ => {}
        }
        let p = self.off_path(x, y) + (n - 0.5) * 0.08;
        if p < 0.5 { c = mix(c, if winter { rgb(0xdcd6cc) } else { PATH }, 1.0 - step(0.42, 0.5, p)); }
        lit(c, 0.93 + n * 0.13, edge.max(129))
    }
}

/// What has been put down so far, and the room it takes up.
struct Table<'a> { land: &'a mut Outdoors, items: Vec<Placed>, taken: Vec<(f64, f64, f64)> }
impl Table<'_> {
    fn put(&mut self, part: Part, x: f64, y: f64, r: f64, s: f64) {
        let z = self.land.hill(x, y);
        self.put_at(part, x, y, z, r, s);
    }
    fn put_at(&mut self, part: Part, x: f64, y: f64, z: f64, r: f64, s: f64) { self.items.push(Placed { part, x, y, z, r, s }); }
    fn take(&mut self, x: f64, y: f64, r: f64) { self.taken.push((x, y, r)); }
    fn free(&self, x: f64, y: f64, r: f64) -> bool {
        self.land.off_path(x, y) > r * 0.6 + 0.55 && self.taken.iter().all(|&(a, b, q)| (x - a).powi(2) + (y - b).powi(2) > (r + q).powi(2))
    }
    fn clear(&self, x: f64, y: f64, r: f64) -> bool { len(x, y) < GARDEN - r * 0.75 && self.free(x, y, r) }
}

pub fn lay(s: &Scene, land: &mut Outdoors) -> Layout {
    let mut dice = Dice::new(s.seed + 11);
    let seed = f64::from(s.seed);
    let [beach, lake, city] = [Setting::Beach, Setting::Lake, Setting::City].map(|k| s.setting == k);
    let (flip, has, big, bs) = (land.flip, land.has, land.half, land.scale);
    let ((bx, by), (cx, cy, turn), (tx, ty, tt)) = (land.house, land.vow, land.feast);
    let mut marks = Marks { mid: Mark { x: 0.0, y: 0.0, z: 0.8, r: 0.0, h: 2.0 }, ..Marks::default() };
    let mut t = Table { land, items: Vec::with_capacity(1400), taken: Vec::with_capacity(160) };

    // The place.
    if has {
        let (z, r) = if beach { (t.land.hill(bx, by) - 0.02, flip * 0.28) } else { (0.0, 0.0) };
        t.put_at(s.building, bx, by, z, r, bs);
        marks.home = Some(Mark { x: bx, y: by, z, r, h: s.building.tall() * bs });
        let (w, d) = big;
        let (side, n) = (w - 1.0, ((w - 1.0) * 2.0 / 1.3).ceil().max(1.0) as usize);
        for i in 0..=n {
            let x = side * (i as f64 / n as f64 * 2.0 - 1.0);
            for y in [-d * 0.6, 0.0, d * 0.5] { t.take(bx + x * bs, by + y * bs, 1.15 * bs); }
        }
        if city {
            for (x, y, k) in [(-11.2, by, 1.06), (11.2, by, 1.14), (-22.0, by, 1.2), (22.0, by, 1.05), (-6.0, 12.0, 1.7), (9.0, 13.0, 1.95), (-20.0, 13.0, 1.8), (24.0, 12.0, 1.6)] { t.put(Part::City, x, y, 0.0, k * bs); }
        }
    }
    // The ceremony.
    if s.ceremony != Part::None {
        t.put(s.ceremony, cx, cy, turn, 1.02);
        t.take(cx, cy, 1.1);
        marks.vow = Some(Mark { x: cx, y: cy, z: t.land.hill(cx, cy), r: turn, h: 2.2 });
        let back = |d: f64| (cx + turn.sin() * d, cy - turn.cos() * d);
        let (x, y) = back(0.75);
        t.put(Part::Chairs, x, y, turn, 1.0);
        for d in [1.4, 2.3, 3.2] { let (x, y) = back(d); t.take(x, y, 1.35); }
    }
    // Dinner under the lights.
    match s.dining {
        Dining::Long => {
            for q in [-0.78, 0.78] { t.put(Part::Longtable, tx - tt.sin() * q, ty + tt.cos() * q, tt, 1.0); }
            t.put(Part::Lights, tx, ty, tt, 1.12);
            for q in [-1.6, 0.0, 1.6] { t.take(tx + tt.cos() * q, ty + tt.sin() * q, 1.75); }
        }
        Dining::Round => {
            for (a, b) in [(-1.7, 0.85), (0.0, 0.95), (1.7, 0.8), (-0.95, -0.75), (0.9, -0.8)] {
                let (x, y) = (tx + a * tt.cos() - b * tt.sin(), ty + a * tt.sin() + b * tt.cos());
                t.put(Part::Roundtable, x, y, dice.roll() * 3.0, 1.0);
                t.take(x, y, 0.85);
            }
            t.put(Part::Lights, tx, ty, tt, 1.18);
            t.take(tx, ty, 1.7);
        }
        Dining::None => {}
    }
    if s.dining != Dining::None { marks.feast = Some(Mark { x: tx, y: ty, z: t.land.hill(tx, ty), r: tt, h: 2.0 }); }

    // Their own things, each to the best free spot for it.
    for &e in &s.extras {
        let sail = e == Part::Sailboat;
        if e == Part::Hotairballoon { t.put_at(e, -flip * 7.4, 9.0, 4.2, 0.4, 1.5); continue; }
        if sail || e == Part::Rowboat {
            if beach {
                t.put_at(e, flip * if sail { 4.6 } else { -0.8 }, if sail { 7.7 } else { 5.0 }, -0.06, flip * 0.5, if sail { 1.35 } else { 1.0 });
            } else if lake {
                t.put_at(e, flip * if sail { 6.0 } else { 3.7 }, if sail { 7.1 } else { 3.0 }, -0.05, 0.6, if sail { 1.2 } else { 1.0 });
            } else if let Some((x, y)) = spot(&mut t, &mut dice, 0.8) {
                t.put(e, x, y, dice.roll() * 6.0, 1.0);
                t.take(x, y, 0.8);
            }
            continue;
        }
        let r = e.room();
        if let Some((x, y)) = spot(&mut t, &mut dice, r) {
            let pet = matches!(e, Part::Dog | Part::Cat);
            let facing = match e {
                Part::Dog | Part::Cat => 3.6 + dice.roll() * 1.6,
                Part::Stage | Part::Bench => x.atan2(-y) * 0.5,
                Part::Car | Part::Van => (dice.roll() - 0.5) * 1.1 - 0.35,
                _ => (dice.roll() - 0.5) * 1.1,
            };
            t.put(e, x, y, facing, if pet { 1.5 } else { 1.12 });
            t.take(x, y, r);
            if marks.own.is_none() { marks.own = Some(Mark { x, y, z: t.land.hill(x, y), r: 0.0, h: r * 1.3 }); }
        }
    }
    if lake {
        t.put_at(Part::Dock, flip * 3.1, 0.75, 0.0, -flip * 0.25, 1.0);
        t.take(flip * 3.1, 0.75, 0.5);
        marks.shore = Some(Mark { x: flip * 3.6, y: 2.4, z: 0.0, r: 0.0, h: 0.6 });
    } else if beach {
        marks.shore = Some(Mark { x: flip * 1.2, y: t.land.shore(flip * 1.2), z: 0.0, r: 0.0, h: 0.6 });
    }

    plant(s, &mut t, &mut dice, seed);
    Layout { items: t.items, marks, shade: 12.5 }
}

fn spot(t: &mut Table, dice: &mut Dice, r: f64) -> Option<(f64, f64)> {
    let f = t.land.flip;
    for (x, y) in [(f * 1.75, -5.4), (-f * 1.7, -6.1), (f * 0.9 + f, -3.7), (-f * 1.35, -4.2), (f * 3.4, -6.6), (-f * 3.9, -6.6), (f * 6.0, -4.0), (f * 6.4, 0.5), (-f * 6.6, 0.8)] {
        if t.clear(x, y, r) && !t.land.wet(x, y) { return Some((x, y)); }
    }
    for _ in 0..260 {
        let (a, d) = (dice.roll() * 6.283, dice.roll().sqrt() * (GARDEN - r - 0.5));
        let (x, y) = (a.cos() * d, a.sin() * d * 0.9 - 0.8);
        if y < 2.0 && t.clear(x, y, r) && !t.land.wet(x, y) { return Some((x, y)); }
    }
    None
}

/// Everything that grows, from the cypresses by the door to the far hills.
fn plant(s: &Scene, t: &mut Table, dice: &mut Dice, seed: f64) {
    let [beach, lake, city, mountain, desert, vines, forest] = [Setting::Beach, Setting::Lake, Setting::City, Setting::Mountain, Setting::Desert, Setting::Vineyard, Setting::Forest].map(|k| s.setting == k);
    let (has, big, by, winter) = (t.land.has, t.land.half, t.land.house.1, s.season == Season::Winter);
    let usual = [if desert { Part::Cactus } else { Part::Olive }];
    let trees: &[Part] = if s.trees.is_empty() { &usual } else { &s.trees };

    if has && !beach && !lake && trees.contains(&Part::Cypress) {
        for x in [-(big.0 + 0.65), -(big.0 + 1.35), big.0 + 0.65, big.0 + 1.35] {
            if len(x, by - 0.6) < GARDEN - 0.5 {
                let y = by + 0.35 - x.abs() * 0.06;
                let (r, k) = (dice.roll() * 6.0, 0.9 + dice.roll() * 0.3);
                t.put(Part::Cypress, x, y, r, k);
                t.take(x, y, 0.45);
            }
        }
    }
    let want = if city { 7 } else if forest { 40 } else if desert { 13 } else if mountain { 20 } else if beach { 11 } else { 17 };
    let mut n = 0;
    for _ in 0..900 {
        if n >= want { break; }
        let p = dice.pick(trees);
        let k = 0.72 + dice.roll() * 0.45;
        let r = p.room() * k * 0.8;
        let (a, d) = (dice.roll() * 6.283, GARDEN * (0.25 + dice.roll() * 0.75).sqrt() - 0.3);
        let (x, y) = (a.cos() * d, a.sin() * d);
        let blocks_view = p == Part::Cypress && y < 0.5 || matches!(p, Part::Pine | Part::Oak) && y < -3.0 && x.abs() < 6.0 || y < -5.2 && x.abs() < 3.0;
        if blocks_view || !t.clear(x, y, r) || t.land.wet(x, y) || beach && y > t.land.shore(x) - 0.7 || vines && y > 4.4 { continue; }
        t.put(p, x, y, dice.roll() * 6.283, k);
        t.take(x, y, r);
        n += 1;
    }

    // Then out over the country, in groves rather than evenly.
    let (wide, total) = (if beach { 34.0 } else { 46.0 }, if city { 26 } else if forest { 420 } else if mountain { 260 } else if desert || beach { 60 } else if vines { 90 } else { 190 });
    let mut n = 0;
    for _ in 0..total * 9 {
        if n >= total { break; }
        let (a, d) = (dice.roll() * 6.283, GARDEN + 1.5 + (wide - GARDEN) * dice.roll().powf(1.25));
        let (x, y) = (a.cos() * d, a.sin() * d);
        let g = t.land.noise.at(x * 0.13 + 40.0, y * 0.13 + seed);
        if y < -5.0 && x.abs() < 7.0 - y * 0.16 || !forest && !city && g < 0.5 || t.land.off_path(x, y) < 1.6 || city && (y - 1.0).abs() > 3.0 && y > 0.0 || vines && y > 4.0 && g < 0.74 { continue; }
        if t.land.wet(x, y) || beach && y > t.land.shore(x) - 1.4 && t.land.far(x, y) < 0.3 { continue; }
        let z = t.land.hill(x, y);
        if mountain && z > 5.6 + g * 2.0 || desert && z > 2.2 { continue; }
        let p = dice.pick(trees);
        let k = 0.8 + dice.roll() * 0.55;
        t.put_at(if d > 13.0 { p.far() } else { p }, x, y, z - 0.04, dice.roll() * 6.283, k);
        n += 1;
    }
    if vines {
        for r in 0..40 {
            let y = 5.0 + f64::from(r) * 0.74;
            let mut x = -26.0 + f64::from(r % 3);
            while x <= 26.0 {
                let row = t.land.noise.at(((x + 40.0) / 11.0).floor() * 3.3, (y / 8.0).floor() * 2.1 + seed);
                if x.abs() < 9.0 + f64::from(r) * 0.7 && row > 0.24 && !t.taken.iter().any(|&(a, b, q)| (b - y).abs() < q + 0.2 && (a - x).abs() < q + 1.6) {
                    let z = t.land.hill(x, y) - 0.03;
                    t.put_at(if y > 9.5 { Part::VinesFar } else { Part::Vines }, x, y, z, 0.0, 0.8);
                }
                x += 3.3;
            }
        }
    }
    if has && !beach && !city && !desert && !winter {
        let mut y = -0.6;
        while y > -9.4 {
            for q in [-1.0, 1.0] {
                let x = t.land.path_x(y) + q * 0.62;
                if t.taken.iter().all(|&(a, b, k)| len(x - a, y - b) > k) { t.put(Part::Lavender, x, y, std::f64::consts::FRAC_PI_2 + ((y - 0.3) * 0.32).cos() * -0.25, 1.0); }
            }
            y -= 1.02;
        }
    }
    let mut n = 0;
    for _ in 0..300 {
        if n >= if city { 10 } else if desert || beach { 9 } else { 14 } { break; }
        let (a, d) = (dice.roll() * 6.283, GARDEN * 1.5 * dice.roll().sqrt());
        let (x, y) = (a.cos() * d, a.sin() * d);
        if t.free(x, y, 0.35) && !t.land.wet(x, y) && (y < 5.0 || d > GARDEN) {
            let stone = desert || mountain && dice.roll() > 0.4 || beach && dice.roll() > 0.5;
            let (r, k) = (dice.roll() * 6.0, 0.8 + dice.roll() * 0.5);
            t.put(if stone { Part::Rocks } else { Part::Bush }, x, y, r, k);
            t.take(x, y, 0.4);
            n += 1;
        }
    }
    // Grass up close, longer and full of flowers where nobody walks.
    if !city && !desert && !winter {
        let mut n = 0;
        for _ in 0..2600 {
            if n >= if beach { 160 } else { 620 } { break; }
            let (a, d) = (dice.roll() * 6.283, 13.5 * dice.roll().sqrt());
            let (x, y) = (a.cos() * d, a.sin() * d);
            if y > 5.0 || t.land.wet(x, y) || t.land.off_path(x, y) < 0.8 || beach && (y > t.land.shore(x) - 1.8 || t.land.noise.at(x * 0.45 + 5.0, y * 0.45) < 0.55) { continue; }
            let near = |k: f64, m: f64| t.taken.iter().any(|&(p, q, r)| r > m && (x - p).powi(2) + (y - q).powi(2) < (r * k).powi(2));
            let busy = near(0.92, 0.0);
            if busy && near(1.0, 0.9) { continue; }
            let part = if !busy && t.land.noise.at(x * 0.4 + 21.0, y * 0.4 + seed) > 0.56 { Part::Meadow } else { Part::Tuft };
            let z = t.land.hill(x, y) - 0.015;
            let (r, k) = (dice.roll() * 6.283, 0.75 + dice.roll() * 0.6);
            t.put_at(part, x, y, z, r, k);
            n += 1;
        }
    }
    if lake {
        let mut n = 0;
        for _ in 0..500 {
            if n >= 26 { break; }
            let (x, y) = (t.land.flip * (dice.roll() * 13.0 - 1.0), dice.roll() * 7.0 - 1.0);
            let p = t.land.pond(x, y);
            if p > 0.96 && p < 1.12 && t.free(x, y, 0.4) {
                let (r, k) = (dice.roll() * 6.0, 0.8 + dice.roll() * 0.5);
                t.put_at(Part::Reeds, x, y, -0.04, r, k);
                n += 1;
            }
        }
    }
}
