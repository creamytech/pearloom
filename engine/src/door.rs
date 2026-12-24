//! The way in from JavaScript: a byte buffer to write the scene into, and plain
//! pointers to read the answer from. The page is single-threaded, so one place
//! is held at a time.

use crate::scene::{Dining, Ground, Mark, Moment, Part, Scene, Season, Setting};
use crate::{ground, moment, place, Place};
use std::cell::UnsafeCell;

struct Room { ask: [u8; 32], place: Option<Place>, out: Vec<f64>, ground: Ground, names: String }
struct Cell(UnsafeCell<Room>);
// WebAssembly runs this on one thread.
unsafe impl Sync for Cell {}
static ROOM: Cell = Cell(UnsafeCell::new(Room { ask: [0; 32], place: None, out: Vec::new(), ground: Ground { pos: Vec::new(), nrm: Vec::new(), col: Vec::new(), idx: Vec::new() }, names: String::new() }));
#[allow(clippy::mut_from_ref)]
fn room() -> &'static mut Room { unsafe { &mut *ROOM.0.get() } }

/// Where to write the scene: setting, building, season, ceremony, dining, a
/// moment or 255, the seed (4 bytes), then trees and extras, each after its count.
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
    let p = if m == 255 { place(&s) } else { moment(Moment::from(m), &s) };
    r.out.clear();
    r.out.push(p.layout.shade);
    let k = &p.layout.marks;
    for m in [Some(k.mid), k.home, k.vow, k.feast, k.own, k.shore] {
        let Mark { x, y, z, r: turn, h } = m.unwrap_or(Mark { h: -1.0, ..Mark::default() });
        r.out.extend([x, y, z, turn, h]);
    }
    for i in &p.layout.items { r.out.extend([f64::from(i.part as u8), i.x, i.y, i.z, i.r, i.s]); }
    let n = p.layout.items.len();
    r.place = Some(p);
    n
}
#[no_mangle]
pub extern "C" fn out() -> *const f64 { room().out.as_ptr() }

/// How high the ground is, in the place last laid out.
#[no_mangle]
pub extern "C" fn hill(x: f64, y: f64) -> f64 { room().place.as_mut().map_or(0.0, |p| p.land.hill(x, y)) }

/// Builds the ground of the place last laid out. Answers with the corners along one side.
#[no_mangle]
pub extern "C" fn dig(paint: i32) -> usize {
    let r = room();
    let Some(p) = r.place.as_mut() else { return 0 };
    let n = p.land.size().1;
    r.ground = ground(p.land.as_mut(), paint as i8);
    n
}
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
