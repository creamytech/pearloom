//! The way in from JavaScript: a byte buffer to write the scene into, and plain
//! pointers to read the answer from. The page is single-threaded, so one place
//! is held at a time.

use crate::scene::{Dining, Ground, Land, Layout, Mark, Marks, Moment, Part, Scene, Season, Setting};
use crate::real::{built, Real, EDGE};
use crate::{ground, moment, place, real, survey, Place};
use std::cell::UnsafeCell;

struct Room { ask: [u8; 32], place: Option<Place>, real: Option<Real>, out: Vec<f64>, ground: Ground, names: String, bytes: Vec<u8>, lines: Vec<f32> }
struct Cell(UnsafeCell<Room>);
// WebAssembly runs this on one thread.
unsafe impl Sync for Cell {}
const BARE: Ground = Ground { pos: Vec::new(), nrm: Vec::new(), col: Vec::new(), idx: Vec::new() };
static ROOM: Cell = Cell(UnsafeCell::new(Room { ask: [0; 32], place: None, real: None, out: Vec::new(), ground: BARE, names: String::new(), bytes: Vec::new(), lines: Vec::new() }));
#[allow(clippy::mut_from_ref)]
fn room() -> &'static mut Room { unsafe { &mut *ROOM.0.get() } }

/// Where to write the scene: setting, building, season, ceremony, dining, a
/// moment or 255, the seed (4 bytes), then trees and extras, each after its count.
/// The last byte is 1 when the place is a real one, whose map is in `land`.
#[no_mangle]
pub extern "C" fn ask() -> *mut u8 { room().ask.as_mut_ptr() }

fn heard(a: &[u8; 32]) -> (Scene, u8) {
    let mut at = 10;
    let mut parts = || { let n = usize::from(a[at]).min(8); let v = a[at + 1..at + 1 + n].iter().map(|&i| Part::from(i)).collect::<Vec<_>>(); at += n + 1; v };
    let (trees, extras) = (parts(), parts());
    (Scene { setting: Setting::from(a[0]), building: Part::from(a[1]), season: Season::from(a[2]), ceremony: Part::from(a[3]), dining: Dining::from(a[4]), trees, extras, seed: u32::from_le_bytes([a[6], a[7], a[8], a[9]]) }, a[5])
}

/// Lays out what was asked for. Answers with how many parts it took.
#[no_mangle]
pub extern "C" fn lay() -> usize {
    let r = room();
    let (s, m) = heard(&r.ask);
    let found = if r.ask[31] == 1 { real(&s, &r.bytes) } else { None };
    let (land, layout) = match found {
        Some((land, layout)) => { r.place = None; (Some(land), layout) }
        None => { let p = if m == 255 { place(&s) } else { moment(Moment::from(m), &s) }; r.place = Some(Place { land: p.land, layout: Layout { items: vec![], marks: Marks::default(), shade: p.layout.shade } }); (None, p.layout) }
    };
    r.out.clear();
    r.out.push(layout.shade);
    let k = &layout.marks;
    for m in [Some(k.mid), k.home, k.vow, k.feast, k.own, k.shore] {
        let Mark { x, y, z, r: turn, h } = m.unwrap_or(Mark { h: -1.0, ..Mark::default() });
        r.out.extend([x, y, z, turn, h]);
    }
    // How big the real one is, or nothing, whether it's in a town, and how far it runs.
    r.out.extend(land.as_ref().map_or([0.0; 3], |l| [l.size, f64::from(u8::from(l.town)), EDGE]));
    for i in &layout.items { r.out.extend([f64::from(i.part as u8), i.x, i.y, i.z, i.r, i.s]); }
    r.real = land;
    layout.items.len()
}
#[no_mangle]
pub extern "C" fn out() -> *const f64 { room().out.as_ptr() }

/// How high the ground is, in the place last laid out.
#[no_mangle]
pub extern "C" fn hill(x: f64, y: f64) -> f64 {
    let r = room();
    if let Some(l) = r.real.as_mut() { return l.hill(x, y); }
    r.place.as_mut().map_or(0.0, |p| p.land.hill(x, y))
}

/// Builds the ground of the place last laid out. Answers with the corners along one side.
#[no_mangle]
pub extern "C" fn dig(paint: i32) -> usize {
    let r = room();
    let land: &mut dyn Land = if let Some(l) = r.real.as_mut() { l } else if let Some(p) = r.place.as_mut() { p.land.as_mut() } else { return 0 };
    let n = land.size().1;
    r.ground = ground(land, paint as i8);
    n
}
/// Puts up the buildings of a real place. Read them from `pos`, `nrm`, `col` and
/// `idx` as with the ground. Answers with how many corners; `count` has the rest.
#[no_mangle]
pub extern "C" fn raise() -> usize {
    let r = room();
    let (s, _) = heard(&r.ask);
    r.ground = r.real.as_mut().map_or(BARE, |l| built(l, &s));
    r.ground.pos.len() / 4
}
#[no_mangle]
pub extern "C" fn count() -> usize { room().ground.idx.len() }
/// The roads, water and woods to paint on the ground of a real place, as numbers.
#[no_mangle]
pub extern "C" fn draw() -> usize {
    let r = room();
    r.lines = r.real.as_ref().map_or(vec![], Real::drawn);
    r.lines.len()
}
#[no_mangle]
pub extern "C" fn lines() -> *const f32 { room().lines.as_ptr() }

/// Room for this many bytes of map.
#[no_mangle]
pub extern "C" fn land(n: usize) -> *mut u8 { let r = room(); r.bytes = vec![0; n]; r.bytes.as_mut_ptr() }
/// Boils down the map in `land` to what a model needs. Answers with how many
/// bytes that is; they are in `land` again, at `kept`.
#[no_mangle]
pub extern "C" fn boil(lat: f64, lng: f64, slack: f64, nth: usize) -> usize {
    let r = room();
    r.bytes = survey::survey(&r.bytes, lat, lng, slack, nth).unwrap_or_default();
    r.bytes.len()
}
#[no_mangle]
pub extern "C" fn kept() -> *const u8 { room().bytes.as_ptr() }
#[no_mangle]
pub extern "C" fn pos() -> *const f32 { room().ground.pos.as_ptr() }
#[no_mangle]
pub extern "C" fn nrm() -> *const i8 { room().ground.nrm.as_ptr() }
#[no_mangle]
pub extern "C" fn col() -> *const u8 { room().ground.col.as_ptr() }
#[no_mangle]
pub extern "C" fn idx() -> *const u32 { room().ground.idx.as_ptr() }

/// The names behind the numbers, a list per line, so nothing has to be kept in step by hand.
#[no_mangle]
pub extern "C" fn names() -> *const u8 {
    room().names = [Part::NAMES, Setting::NAMES, Season::NAMES, Dining::NAMES, Moment::NAMES].map(|l| l.join(" ")).join("\n");
    room().names.as_ptr()
}
#[no_mangle]
pub extern "C" fn names_len() -> usize { room().names.len() }
