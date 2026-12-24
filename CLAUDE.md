# Pearloom, for whoever works on it next

Read `BRAND.md` before you change anything people see.

## What it is
One event is one `Book` (`src/lib/book.ts`): the site, guests, to-dos, costs,
vendors and tables. The maker and the planner edit the same Book, which is why
booking a photographer moves the budget, ticks the to-do and shows up on the day.

Every site leads with the hosts' own photos, and has one drawing of the place:
the real one when there's an address, or one made from what they said about it.

## How it fits together
- **Saving.** `src/app/store.ts` holds the Book. Signed out, it is kept in the
  browser (`drafts.ts`). Making an account sends the whole thing up once
  (`POST /api/book`), and after that changes go up as they happen. Two people
  editing at once is settled field by field (`merge` in `plan-math.ts`).
- **Draft and published.** `sites.ai_manifest` is the working copy and
  `sites.published_manifest` is what guests see. Nothing reaches guests until
  someone presses publish.
- **One renderer.** `src/looks/Site.astro` draws every site: published, preview,
  gallery and the live one in the maker. A look is `looks/skin/<id>.css`, a face
  is `looks/type/<id>.css`, and `looks/layout.ts` decides where each section
  stands. Sites made in the old app go through `fromManifest`, so they render too.
- **A page knows what day it is.** `looks/phase.ts` decides before, day or after,
  and the page changes itself.
- **The server.** Browser code never talks to Supabase. Routes in
  `src/pages/api` are thin; the rules are in `src/server`. `access.ts` decides
  who may do what, `visit.ts` what a guest may see, `plan.ts` what a plan holds.
- **Old addresses keep working.** Redirects are in `astro.config.mjs`,
  `pages/dashboard` and `pages/editor`.

## Photos first
`site.cover` and `site.gallery` open the site (`open` says how, `focus` what stays
in view). `site.draw` is how much the drawing does: `''` is once, by the details;
`'all'` walks through the whole page; `'none'` is off. The example sites are in
`sampleSite`, with stand-in photos from `public/photos`. `scripts/covers.mjs`
photographs how each design opens, for the picker and the gallery. The logo,
icons and share cards come from `brand/pear.py` and `src/lib/pear.ts`.

## From an address to a place
1. `app/map.ts` asks `/api/ground` once an address is typed. `server/ground.ts`
   finds it with OpenStreetMap, takes the map tiles from OpenFreeMap and the hills
   from public elevation tiles. Only the address is sent.
2. `engine/src/survey.rs` boils that down to a few KB, saved with the site as
   `site.map` and handed to the scene as `scene.ground`. The map is asked once.
3. `engine/src/real.rs` raises it: the venue with its roof, windows and door, plain
   neighbors, trees, water and paths. One unit is 11 metres.
4. If the address changes, `mapped()` stops using it. "Draw it from my words"
   sets `map.off`. If it can't be read, the words are used.
Google's terms don't allow building models from their 3D maps, so we don't.
The example venues are kept in `looks/grounds.json` by `scripts/grounds.mjs`.

## From a sentence to a place
1. `lib/read-place.ts` turns words into a `Scene` (`lib/scene.ts`): setting,
   building, trees, season, hour, colors, what's lying about, drawing style.
2. The engine (`engine/`, Rust, built to `src/scene/place.wasm` with
   `npm run engine`) arranges it: where the building goes, what grows, the
   lights, the table. Same scene, same place, in the browser and on the server.
3. `scene/shots.ts` stands the camera somewhere, `scene/gl.ts` draws it, and
   `scene/world.ts` moves it as the page scrolls.
4. The parts are modelled in `models/parts.py` and built to `public/kit` with
   `python models/build.py <part>` (needs `pip install bpy`).
5. Devices that can't draw it live get pictures. Ours are in `public/scenes`,
   retaken with `scripts/scenes.mjs` from a build made with `LAB=1`. A host's are taken by `scene/stills.ts`
   in their own browser when they put the site online.

The live camera and the pictures must agree, or the page jumps as one takes over.
After changing `gl.ts`, `shots.ts`, a model or the engine, retake ours and raise
`DRAWING` in `looks/layout.ts` so hosts' own are taken again next time they publish.

## Rules that stay
- Plain words on every control. Never sell it as "AI-powered".
- No native browser fields or popups anywhere. See "Our own controls" in BRAND.md.
- Pearloom never touches gift money. Links go to the couple's own registry.
- Every look is free. Plans sell room (guests, events, photos, helpers), once,
  never by subscription. Numbers live in `src/lib/plans.ts` only.
- Memorials and funerals are always free, and never playful: no "It's today!",
  no bouncing, no balloons. `occasion().tone === 'gentle'` is the switch, and
  `MERRY` in `lib/scene.ts` lists what never goes in the drawing.
- Bachelor and bachelorette sites start as link-only.
- Don't sell what isn't built.
- A look must pass WCAG AA in all four of its colorways. `test/lib.test.ts` checks.
- Anything that deletes gets an Undo, or asks you to type its name.
- Respect `prefers-reduced-motion` everywhere.

## Before you say it works
`npm run check && npm test && npm run build`, then `npm run e2e`, then open it on
a phone-sized screen and look at it. `cargo test --release` in `engine/` if you
touched it.

## The database
The schema is `supabase/migrations`, and the app uses a small part of it: `sites`,
`guests`, `event_tasks`, `budget_lines`, `site_vendors`, `account_credentials`, `user_plans`
and a few more. Many old tables are unused but still hold people's data, so
don't drop them without the owner's say-so.
