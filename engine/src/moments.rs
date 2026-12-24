//! A small scene that stands in for a photo of a moment: the café where they
//! met, the road they drove, the first kitchen.

use crate::indoors::BOARD;
use crate::maths::{len, lit, mix, rgb, step, Dice, Noise, Rgb};
use crate::outdoors::grass;
use crate::scene::{Land, Layout, Mark, Marks, Moment, Part, Placed, Scene};

const SAND: Rgb = rgb(0xeedcc0);
const PAVE: Rgb = rgb(0xddd6cb);
const ROCK: Rgb = rgb(0xa9a198);
const SNOW: Rgb = rgb(0xf7f8fa);

pub struct Small { noise: Noise, kind: Moment, base: Rgb, reach: f64 }
impl Small {
    pub fn new(kind: Moment, s: &Scene) -> Self {
        let base = match kind {
            Moment::Kitchen | Moment::Books | Moment::Stage | Moment::Crib | Moment::Table => BOARD,
            Moment::Cafe | Moment::City | Moment::Bicycle => PAVE,
            Moment::Beach => SAND,
            _ => grass(s.season),
        };
        Small { noise: Noise::new(), kind, base, reach: if matches!(kind, Moment::Mountain | Moment::Sail) { 3.0 } else { 2.1 } }
    }
    fn water(&self, x: f64, y: f64) -> bool {
        match self.kind { Moment::Road => y > 1.55 + x.sin() * 0.1, Moment::Beach => y > 0.85 + (x * 1.3).sin() * 0.16, Moment::Sail => true, _ => false }
    }
    fn rise(&mut self, x: f64, y: f64) -> f64 {
        match self.kind {
            Moment::Balloon => self.noise.at(x + 2.0, y) * 0.16,
            Moment::Mountain => step(0.7, 3.0, y) * (1.3 + self.noise.at(x * 1.1 + 4.0, y) * 2.8),
            Moment::Stars => step(1.9, 0.2, len(x, y)) * 0.22,
            _ => 0.0,
        }
    }
}
impl Land for Small {
    fn size(&self) -> (f64, usize, f64) { (self.reach * 3.0, 130, 1.6) }
    fn hill(&mut self, x: f64, y: f64) -> f64 { if self.water(x, y) { -0.05 } else { self.rise(x, y) } }
    fn color(&mut self, x: f64, y: f64, z: f64) -> [u8; 4] {
        if self.water(x, y) { return lit(mix(rgb(0xa9d2cc), rgb(0x5f9db0), 0.55 + self.noise.at(x, y) * 0.3), 1.0, 0); }
        let boards = self.base == BOARD;
        let plank = x / 0.3;
        let n = if boards { self.noise.at(plank.floor() * 3.1, y * 0.5) } else { self.noise.at(x * 5.0, y * 5.0) };
        let seam = if boards && (plank - (plank + 0.5).floor()).abs() < 0.035 { 0.1 } else { 0.0 };
        let c = if z > 1.4 { mix(ROCK, SNOW, step(1.4, 2.1, z)) } else if z > 0.6 { mix(self.base, ROCK, step(0.6, 1.2, z)) } else { self.base };
        lit(c, 0.93 + n * 0.13 - seam, 255)
    }
}

pub fn lay(kind: Moment, s: &Scene, land: &mut Small) -> Layout {
    let mut dice = Dice::new(s.seed + Moment::NAMES[kind as usize].len() as u32 * 7);
    let mut items: Vec<Placed> = Vec::with_capacity(12);
    let mut put = |part: Part, x: f64, y: f64, r: f64, s: f64| items.push(Placed { part, x, y, z: 0.0, r, s });
    let tree = s.trees.first().copied().unwrap_or(Part::Olive);
    // Cypresses are too thin to sit under.
    let shady = |or: Part| if tree == Part::Cypress { or } else { tree };
    match kind {
        Moment::Cafe => { put(Part::Cafe, 0.0, 0.35, 0.0, 1.0); put(Part::Lamp, -1.45, -0.7, 0.0, 1.0); }
        Moment::Kitchen => put(Part::Kitchen, 0.0, 0.1, 0.0, 1.0),
        Moment::Road => { put(Part::Road, 0.0, 0.0, 0.0, 1.0); put(Part::Car, 0.2, -0.12, 0.3, 1.0); put(tree, -1.2, 1.15, 0.0, 0.75); put(tree, 1.3, 1.2, 2.0, 0.6); put(Part::Rocks, 1.2, -1.2, 1.0, 0.8); }
        Moment::Books => put(Part::Books, 0.0, 0.45, 0.0, 1.0),
        Moment::Stage => put(Part::Stage, 0.0, 0.35, 0.0, 1.0),
        Moment::Bench => { put(Part::Bench, 0.1, -0.1, 0.15, 1.15); put(shady(Part::Oak), -0.7, 0.9, 1.0, 0.85); put(Part::Lamp, 1.2, 0.3, 0.0, 0.95); }
        Moment::Tentcamp => { put(Part::Tentcamp, -0.45, 0.1, 0.35, 1.15); put(Part::Campfire, 0.85, -0.65, 0.0, 0.75); for (x, y, k) in [(-1.5, 0.9, 0.75), (-0.5, 1.5, 0.9), (0.7, 1.45, 0.7), (1.45, 0.75, 0.6)] { put(Part::Pine, x, y, dice.roll() * 6.0, k); } }
        Moment::Beach => { put(Part::Umbrella, -0.3, -0.35, 0.2, 1.15); put(Part::Palm, 1.15, -0.1, 2.4, 0.85); put(Part::Surfboards, -1.35, 0.1, 0.2, 0.9); }
        Moment::Sail => { put(Part::Sailboat, 0.0, -0.1, 0.45, 1.35); put(Part::Rocks, 2.1, 1.1, 0.0, 1.2); }
        Moment::Balloon => { put(Part::Hotairballoon, 0.1, 0.2, 0.5, 1.0); put(tree, -1.3, 0.6, 0.0, 0.7); put(Part::Picnic, 0.9, -0.95, 0.4, 0.85); }
        Moment::Picnic => { put(Part::Picnic, 0.2, -0.35, 0.25, 1.3); put(shady(Part::Olive), -0.75, 0.8, 2.0, 1.1); put(Part::Bush, 1.3, 0.7, 0.0, 1.0); }
        Moment::Home => { put(Part::Cottage, 0.0, 0.5, 0.0, 0.72); put(Part::Bush, -1.35, -0.7, 0.0, 1.0); put(Part::Bicycle, 1.1, -1.05, 0.3, 1.1); }
        Moment::Mountain => { put(Part::Lodge, -0.6, 0.1, 0.25, 0.62); for (x, y, k) in [(1.0, 0.4, 0.7), (1.6, -0.2, 0.6), (-2.1, 0.2, 0.65), (0.7, -1.2, 0.5)] { put(Part::Pine, x, y, dice.roll() * 6.0, k); } }
        Moment::City => { put(Part::City, 0.0, 0.75, 0.0, 0.42); put(Part::Lamp, -1.1, -0.8, 0.0, 0.6); put(Part::Bench, 0.2, -0.95, 0.0, 0.6); put(Part::Birch, 1.25, -0.55, 0.0, 0.42); }
        Moment::Crib => put(Part::Crib, -0.15, 0.1, 0.2, 1.45),
        Moment::Chapel => { put(Part::Chapel, 0.0, 0.6, 0.1, 0.6); put(tree, -1.4, 0.2, 0.0, 0.6); put(tree, 1.4, 0.5, 0.0, 0.7); }
        Moment::Table => put(Part::Roundtable, 0.0, 0.0, 0.3, 1.6),
        Moment::Bicycle => { put(Part::Bicycle, 0.0, -0.4, 0.25, 1.9); put(Part::Lamp, -1.2, 0.5, 0.0, 1.0); put(Part::Bush, 1.2, 0.6, 0.0, 1.1); }
        Moment::Stars => { put(Part::Telescope, 0.35, -0.2, 2.4, 1.7); put(Part::Picnic, -0.7, -0.5, 0.4, 0.85); put(Part::Pine, -1.1, 1.0, 0.0, 0.8); put(Part::Pine, 1.3, 1.0, 2.0, 0.65); }
    }
    if let Some(&pet) = s.extras.iter().find(|e| matches!(e, Part::Dog | Part::Cat)) {
        if !matches!(kind, Moment::Sail | Moment::Kitchen) { put(pet, 0.75, if kind == Moment::Cafe { -1.05 } else { -1.2 }, 3.9, if kind == Moment::City { 0.9 } else { 1.25 }); }
    }
    for p in &mut items {
        p.z = match (kind, p.part) { (Moment::Sail, _) => -0.05, (Moment::Balloon, Part::Hotairballoon) => 0.1, _ => land.rise(p.x, p.y) };
    }
    Layout { items, marks: Marks { mid: Mark { x: 0.0, y: 0.0, z: 0.55, r: 0.0, h: 1.6 }, ..Marks::default() }, shade: land.reach * 1.5 }
}
