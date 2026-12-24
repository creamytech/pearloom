//! Small sums the rest of the engine leans on.

pub type Rgb = [f64; 3];

/// Random numbers that come out the same every time for the same seed.
pub struct Dice(u32);
impl Dice {
    pub fn new(seed: u32) -> Self {
        let a = seed.wrapping_mul(2654435761);
        Dice(if a == 0 { 1 } else { a })
    }
    pub fn roll(&mut self) -> f64 {
        self.0 = self.0.wrapping_add(0x6d2b_79f5);
        let mut t = self.0;
        t = (t ^ (t >> 15)).wrapping_mul(t | 1);
        t ^= t.wrapping_add((t ^ (t >> 7)).wrapping_mul(t | 61));
        f64::from(t ^ (t >> 14)) / 4294967296.0
    }
    pub fn pick<T: Copy>(&mut self, from: &[T]) -> T {
        from[(self.roll() * from.len() as f64) as usize]
    }
}

/// Smooth noise over a grid. The corners are remembered, because a stretch of
/// ground asks for the same few over and over.
pub struct Noise(Vec<(i32, i32, f64)>);
const SLOTS: usize = 1 << 13;
impl Noise {
    pub fn new() -> Self {
        Noise(vec![(i32::MIN, 0, 0.0); SLOTS])
    }
    fn corner(&mut self, i: i32, j: i32) -> f64 {
        let slot = &mut self.0[(i.wrapping_mul(73) ^ j.wrapping_mul(1019)) as usize & (SLOTS - 1)];
        if slot.0 != i || slot.1 != j {
            let n = (f64::from(i) * 127.1 + f64::from(j) * 311.7).sin() * 43758.5453;
            *slot = (i, j, n - n.floor());
        }
        slot.2
    }
    pub fn at(&mut self, x: f64, y: f64) -> f64 {
        let (i, j) = (x.floor(), y.floor());
        let (f, g) = (x - i, y - j);
        let (u, v) = (f * f * (3.0 - 2.0 * f), g * g * (3.0 - 2.0 * g));
        let (i, j) = (i as i32, j as i32);
        (self.corner(i, j) * (1.0 - u) + self.corner(i + 1, j) * u) * (1.0 - v)
            + (self.corner(i, j + 1) * (1.0 - u) + self.corner(i + 1, j + 1) * u) * v
    }
}

pub fn step(a: f64, b: f64, x: f64) -> f64 {
    let t = ((x - a) / (b - a)).clamp(0.0, 1.0);
    t * t * (3.0 - 2.0 * t)
}
pub fn len(x: f64, y: f64) -> f64 {
    (x * x + y * y).sqrt()
}
pub const fn rgb(h: u32) -> Rgb {
    [(h >> 16) as f64, ((h >> 8) & 255) as f64, (h & 255) as f64]
}
pub fn mix(a: Rgb, b: Rgb, t: f64) -> Rgb {
    [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, a[2] + (b[2] - a[2]) * t]
}
/// A color under a little more or less light.
pub fn lit(c: Rgb, e: f64, a: u8) -> [u8; 4] {
    [(c[0] * e).min(255.0) as u8, (c[1] * e).min(255.0) as u8, (c[2] * e).min(255.0) as u8, a]
}
