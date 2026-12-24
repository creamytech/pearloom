//! A room: a floor and the evening set out in it.

use crate::maths::{lit, rgb, Dice, Noise, Rgb};
use crate::scene::{Dining, Land, Layout, Mark, Marks, Part, Placed, Scene};

pub const BOARD: Rgb = rgb(0xc8a27a);

pub struct Indoors(Noise);
impl Indoors { pub fn new() -> Self { Indoors(Noise::new()) } }
impl Land for Indoors {
    fn size(&self) -> (f64, usize, f64) { (6.4 * 2.6, 190, 1.4) }
    fn hill(&mut self, _: f64, _: f64) -> f64 { 0.0 }
    fn color(&mut self, x: f64, y: f64, _: f64) -> [u8; 4] {
        let plank = x / 0.32;
        let seam = if (plank - (plank + 0.5).floor()).abs() < 0.03 { 0.12 } else { 0.0 };
        lit(BOARD, 0.92 + self.0.at(plank.floor() * 3.1, y * 0.4) * 0.16 - seam, 255)
    }
}

pub fn lay(s: &Scene) -> Layout {
    let mut dice = Dice::new(s.seed + 11);
    let mut items = Vec::with_capacity(24);
    let mut put = |part: Part, x: f64, y: f64, r: f64, s: f64, z: f64| items.push(Placed { part, x, y, z, r, s });
    if s.ceremony != Part::None { put(s.ceremony, 0.0, 2.6, 0.0, 1.1, 0.0); }
    match s.dining {
        Dining::Long => for x in [-3.2, 3.2] { put(Part::Longtable, x, -0.8, std::f64::consts::FRAC_PI_2, 1.0, 0.0); },
        Dining::Round => for (x, y) in [(-3.6, 0.2), (-3.3, -2.3), (3.6, 0.2), (3.3, -2.3), (-1.2, -4.0), (1.2, -4.0)] { put(Part::Roundtable, x, y, dice.roll() * 3.0, 1.1, 0.0); },
        Dining::None => {}
    }
    // The floor and the piano get the middle.
    let mut order = s.extras.clone();
    order.sort_by_key(|e| !matches!(e, Part::Dancefloor | Part::Piano));
    for (e, (x, y, r)) in order.into_iter().zip([(0.0, -0.9, 0.0), (-2.4, 3.9, 0.3), (2.5, 3.9, -0.3), (-4.6, 2.6, 0.6), (4.6, 2.6, -0.6), (0.0, 4.4, 0.0)]) { put(e, x, y, r, 1.25, 0.0); }
    put(Part::Lights, 0.0, -0.6, 0.0, 1.9, -0.6);
    for (x, y) in [(-5.0, 0.9), (5.0, 0.9), (-4.3, -3.6), (4.3, -3.6), (-1.6, 5.2), (1.6, 5.2)] { put(Part::Bush, x, y, dice.roll() * 6.0, 1.15, 0.0); }
    let flat = |x: f64, y: f64, z: f64| Mark { x, y, z, r: 0.0, h: 1.6 };
    let marks = Marks {
        mid: flat(0.0, 0.0, 0.8),
        vow: (s.ceremony != Part::None).then(|| flat(0.0, 2.6, 0.0)),
        feast: Some(if s.dining == Dining::Long { flat(3.2, -0.8, 0.0) } else { flat(-3.3, -2.3, 0.0) }),
        ..Marks::default()
    };
    Layout { items, marks, shade: 8.6 }
}
