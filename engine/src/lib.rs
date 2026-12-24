//! Pearloom's place engine. A scene goes in as a few bytes; out come the parts,
//! where each one stands, and the ground. The same file runs in the browser and
//! on the server, so both agree on every inch. Nothing here draws.

mod indoors;
mod maths;
mod moments;
mod outdoors;
mod real;
mod scene;
mod survey;
mod door;

pub use maths::Dice;
pub use scene::{ground, Dining, Ground, Land, Layout, Mark, Moment, Part, Placed, Scene, Season, Setting};

/// A scene laid out, ready to be asked about.
pub struct Place { pub land: Box<dyn Land>, pub layout: Layout }

pub fn place(s: &Scene) -> Place {
    if s.setting == Setting::Room {
        return Place { land: Box::new(indoors::Indoors::new()), layout: indoors::lay(s) };
    }
    let mut land = outdoors::Outdoors::new(s);
    let layout = outdoors::lay(s, &mut land);
    Place { land: Box::new(land), layout }
}
/// The real one, from what was saved of the map. `None` when that can't be read.
pub fn real(s: &Scene, saved: &[u8]) -> Option<(real::Real, Layout)> {
    let mut land = real::Real::new(s, saved)?;
    let layout = real::lay(s, &mut land);
    Some((land, layout))
}
pub fn moment(kind: Moment, s: &Scene) -> Place {
    let mut land = moments::Small::new(kind, s);
    let layout = moments::lay(kind, s, &mut land);
    Place { land: Box::new(land), layout }
}

#[cfg(test)]
mod tests {
    use super::*;

    fn scene(setting: Setting, building: Part, seed: u32) -> Scene {
        Scene { setting, building, trees: vec![Part::Cypress, Part::Oak], season: Season::Summer, ceremony: Part::Ring, dining: Dining::Long, extras: vec![Part::Dog, Part::Piano], seed }
    }
    fn every() -> impl Iterator<Item = Scene> {
        Setting::ALL.iter().flat_map(|&s| [Part::Villa, Part::Barn, Part::Palace, Part::None].into_iter().enumerate().map(move |(i, b)| scene(s, b, i as u32 * 7919 + 3)))
    }

    #[test]
    fn same_scene_same_place() {
        for s in every() { assert_eq!(place(&s).layout.items, place(&s).layout.items); }
    }
    #[test]
    fn another_seed_is_another_place() {
        assert_ne!(place(&scene(Setting::Garden, Part::Villa, 1)).layout.items, place(&scene(Setting::Garden, Part::Villa, 3)).layout.items);
    }
    #[test]
    fn what_was_asked_for_is_there() {
        for s in every() {
            let p = place(&s).layout;
            for want in [s.ceremony, Part::Longtable, Part::Dog, Part::Piano] { assert!(p.items.iter().any(|i| i.part == want), "{want:?} missing in {:?}", s.setting); }
            assert!(p.marks.vow.is_some() && p.marks.feast.is_some());
        }
    }
    #[test]
    fn trees_stay_out_of_the_water_and_off_the_table() {
        for s in every() {
            let mut p = place(&s);
            let feast = p.layout.marks.feast.unwrap();
            let trees: Vec<_> = p.layout.items.iter().filter(|i| matches!(i.part, Part::Cypress | Part::Oak | Part::CypressFar | Part::OakFar)).copied().collect();
            for t in trees {
                assert!(p.land.color(t.x, t.y, t.z)[3] != 0, "a tree in the water, {:?}", s.setting);
                assert!((t.x - feast.x).hypot(t.y - feast.y) > 1.2, "a tree on the table, {:?}", s.setting);
            }
        }
    }
    #[test]
    fn the_ground_is_whole() {
        for s in every() {
            let g = ground(place(&s).land.as_mut(), 9);
            let corners = (g.pos.len() / 4) as u32;
            assert!(g.pos.iter().all(|v| v.is_finite()) && g.idx.iter().all(|&i| i < corners));
            assert_eq!((g.nrm.len(), g.col.len()), (g.pos.len(), g.pos.len()));
            assert!(g.nrm.chunks_exact(4).all(|n| n[2] >= 0 && n[3] == 9), "ground facing down");
        }
    }
    #[test]
    fn every_moment_has_something_in_it() {
        for &m in Moment::ALL { assert!(!moment(m, &scene(Setting::Garden, Part::Villa, 5)).layout.items.is_empty()); }
    }
}
