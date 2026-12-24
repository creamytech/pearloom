//! What goes in and what comes out. The lists are in the same order as the ones
//! in `src/lib/scene.ts`, and a test holds the two together.

macro_rules! names {
    ($name:ident { $($v:ident = $s:literal),* $(,)? }) => {
        #[derive(Clone, Copy, PartialEq, Eq, Debug)]
        #[repr(u8)]
        pub enum $name { $($v),* }
        impl $name {
            pub const ALL: &'static [$name] = &[$($name::$v),*];
            pub const NAMES: &'static [&'static str] = &[$($s),*];
            pub fn from(i: u8) -> Self { Self::ALL[(i as usize).min(Self::ALL.len() - 1)] }
        }
    };
}

names!(Setting { Garden = "garden", Vineyard = "vineyard", Farm = "farm", Beach = "beach", Lake = "lake", Mountain = "mountain", Forest = "forest", Desert = "desert", City = "city", Room = "room" });
names!(Season { Spring = "spring", Summer = "summer", Autumn = "autumn", Winter = "winter" });
names!(Dining { Long = "long", Round = "round", None = "none" });
names!(Moment { Cafe = "cafe", Kitchen = "kitchen", Road = "road", Books = "books", Stage = "stage", Bench = "bench", Tentcamp = "tentcamp", Beach = "beach", Sail = "sail", Balloon = "balloon", Picnic = "picnic", Home = "home", Mountain = "mountain", City = "city", Crib = "crib", Chapel = "chapel", Table = "table", Bicycle = "bicycle", Stars = "stars" });

// Every modelled part. Buildings, trees, ceremonies and extras are looked up by name.
names!(Part {
    Villa = "villa", Barn = "barn", Chapel = "chapel", Manor = "manor", Tent = "tent", Glasshouse = "glasshouse", Cottage = "cottage", City = "city", Palace = "palace", Lodge = "lodge",
    Cypress = "cypress", Olive = "olive", Oak = "oak", Pine = "pine", Palm = "palm", Birch = "birch", Blossom = "blossom", Cactus = "cactus",
    CypressFar = "cypress.far", OliveFar = "olive.far", OakFar = "oak.far", PineFar = "pine.far", BirchFar = "birch.far", BlossomFar = "blossom.far",
    Ring = "ring", Canopy = "canopy", Mandap = "mandap",
    Dog = "dog", Cat = "cat", Car = "car", Van = "van", Bicycle = "bicycle", Sailboat = "sailboat", Rowboat = "rowboat", Piano = "piano", Campfire = "campfire", Picnic = "picnic", Telescope = "telescope", Surfboards = "surfboards", Hotairballoon = "hotairballoon", Balloons = "balloons", Cake = "cake", Bar = "bar", Dancefloor = "dancefloor", Umbrella = "umbrella", Bench = "bench", Stage = "stage", Crib = "crib",
    Chairs = "chairs", Longtable = "longtable", Roundtable = "roundtable", Lights = "lights", Dock = "dock", Lavender = "lavender", Rocks = "rocks", Bush = "bush", Meadow = "meadow", Tuft = "tuft", Reeds = "reeds", Vines = "vines", VinesFar = "vines.far",
    Cafe = "cafe", Lamp = "lamp", Kitchen = "kitchen", Road = "road", Books = "books", Tentcamp = "tentcamp",
    None = "none",
});

impl Part {
    /// Half its width and depth, for the buildings.
    pub fn half(self) -> (f64, f64) {
        match self {
            Part::Villa => (5.0, 2.6), Part::Barn => (4.1, 2.2), Part::Chapel => (1.5, 3.0), Part::Manor => (3.5, 2.8), Part::Tent => (3.5, 2.0),
            Part::Glasshouse => (3.2, 1.9), Part::Cottage => (2.2, 2.3), Part::City => (4.3, 1.7), Part::Palace => (3.2, 1.8), Part::Lodge => (2.0, 2.6),
            _ => (0.0, 0.0),
        }
    }
    pub fn tall(self) -> f64 {
        match self {
            Part::Villa => 5.2, Part::Barn => 4.3, Part::Chapel => 5.4, Part::Manor => 4.1, Part::Tent => 3.0, Part::Glasshouse => 4.1,
            Part::Cottage => 3.1, Part::City => 7.2, Part::Palace => 5.6, Part::Lodge => 3.5, _ => 4.0,
        }
    }
    /// How much room it wants round it.
    pub fn room(self) -> f64 {
        match self {
            Part::Dog | Part::Surfboards => 0.3, Part::Cat => 0.25, Part::Car => 0.95, Part::Van => 1.0, Part::Bicycle => 0.45, Part::Piano | Part::Umbrella => 0.75,
            Part::Campfire => 0.9, Part::Picnic => 0.7, Part::Telescope | Part::Cake => 0.35, Part::Balloons => 0.4, Part::Bar => 0.85,
            Part::Dancefloor | Part::Stage => 1.35, Part::Bench => 0.65, Part::Crib => 0.8,
            Part::Cypress => 0.42, Part::Olive => 0.75, Part::Oak => 1.2, Part::Pine | Part::Palm => 0.8, Part::Birch => 0.7, Part::Blossom => 0.9, Part::Cactus => 0.6,
            _ => 0.6,
        }
    }
    /// The lighter model used in the distance, where there is one.
    pub fn far(self) -> Part {
        match self {
            Part::Cypress => Part::CypressFar, Part::Olive => Part::OliveFar, Part::Oak => Part::OakFar, Part::Pine => Part::PineFar, Part::Birch => Part::BirchFar, Part::Blossom => Part::BlossomFar,
            Part::Vines => Part::VinesFar, p => p,
        }
    }
}

pub struct Scene {
    pub setting: Setting,
    pub building: Part,
    pub trees: Vec<Part>,
    pub season: Season,
    pub ceremony: Part,
    pub dining: Dining,
    pub extras: Vec<Part>,
    pub seed: u32,
}

#[derive(Clone, Copy, PartialEq, Debug)]
pub struct Placed { pub part: Part, pub x: f64, pub y: f64, pub z: f64, pub r: f64, pub s: f64 }

/// A place worth pointing a camera at: where, which way it faces, how tall.
#[derive(Clone, Copy, Default, PartialEq, Debug)]
pub struct Mark { pub x: f64, pub y: f64, pub z: f64, pub r: f64, pub h: f64 }

#[derive(Default)]
pub struct Marks { pub home: Option<Mark>, pub vow: Option<Mark>, pub feast: Option<Mark>, pub own: Option<Mark>, pub shore: Option<Mark>, pub mid: Mark }

pub struct Layout { pub items: Vec<Placed>, pub marks: Marks, pub shade: f64 }

/// Ready for the graphics card: four numbers a corner, and a normal in bytes
/// whose last one says which paint to use.
#[derive(Default)]
pub struct Ground { pub pos: Vec<f32>, pub nrm: Vec<i8>, pub col: Vec<u8>, pub idx: Vec<u32> }

/// Something that can be stood on.
pub trait Land {
    fn hill(&mut self, x: f64, y: f64) -> f64;
    fn color(&mut self, x: f64, y: f64, z: f64) -> [u8; 4];
    /// How far it runs, how fine the grid is, and how much of the grid gathers
    /// in the middle, where the camera is.
    fn size(&self) -> (f64, usize, f64);
}

pub fn ground(land: &mut dyn Land, paint: i8) -> Ground {
    let (reach, n, pull) = land.size();
    let count = (n + 1) * (n + 1);
    let mut g = Ground { pos: Vec::with_capacity(count * 4), nrm: Vec::with_capacity(count * 4), col: Vec::with_capacity(count * 4), idx: Vec::with_capacity(n * n * 6) };
    for i in 0..=n {
        for j in 0..=n {
            let (u, v) = (i as f64 / n as f64 * 2.0 - 1.0, j as f64 / n as f64 * 2.0 - 1.0);
            let (a, b) = (u * (1.0 - v * v / 2.0).sqrt(), v * (1.0 - u * u / 2.0).sqrt());
            let k = (crate::maths::len(a, b) + 1e-6).powf(pull - 1.0) * reach;
            let (x, y) = (a * k, b * k);
            let z = land.hill(x, y);
            g.pos.extend([x as f32, y as f32, z as f32, 0.5]);
            g.col.extend(land.color(x, y, z));
        }
    }
    let w = n as u32 + 1;
    for i in 0..n as u32 {
        for j in 0..n as u32 {
            let a = i * w + j;
            g.idx.extend([a, a + w, a + w + 1, a, a + w + 1, a + 1]);
        }
    }
    // Each corner leans the way its triangles do, the big ones counting for more.
    let mut lean = vec![[0f32; 3]; count];
    for t in g.idx.chunks_exact(3) {
        let at = |k: usize| { let i = t[k] as usize * 4; [g.pos[i], g.pos[i + 1], g.pos[i + 2]] };
        let (a, b, c) = (at(0), at(1), at(2));
        let (u, v) = ([b[0] - a[0], b[1] - a[1], b[2] - a[2]], [c[0] - a[0], c[1] - a[1], c[2] - a[2]]);
        let up = [u[1] * v[2] - u[2] * v[1], u[2] * v[0] - u[0] * v[2], u[0] * v[1] - u[1] * v[0]];
        for &i in t { for k in 0..3 { lean[i as usize][k] += up[k]; } }
    }
    for l in lean {
        let d = 127.0 / (l[0] * l[0] + l[1] * l[1] + l[2] * l[2]).sqrt().max(1e-9);
        g.nrm.extend([(l[0] * d) as i8, (l[1] * d) as i8, (l[2] * d) as i8, paint]);
    }
    g
}
