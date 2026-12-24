# Pearloom, for whoever works on it next

Read `BRAND.md` before you change anything people see.

## What it is
One event is one `Book` (`src/lib/book.ts`): the site, guests, to-dos, costs,
vendors and tables. The maker and the planner edit the same Book, which is why
booking a photographer moves the budget, ticks the to-do and shows up on the day.

## How it fits together
- **Saving.** `src/app/store.ts` holds the Book. Signed out, it is kept in the
  browser (`drafts.ts`). Making an account sends the whole thing up once
  (`POST /api/book`), and after that changes go up as they happen. Two people
  editing at once is settled field by field (`merge` in `plan-math.ts`).
- **Draft and published.** `sites.ai_manifest` is the working copy and
  `sites.published_manifest` is what guests see. Nothing reaches guests until
  someone presses publish.
- **One renderer.** `src/looks/Site.astro` draws every site: published, preview,
  gallery and the live one in the maker. A look is a stylesheet in `looks/css`
  and an opening in `looks/hero`. Sites made in the old app go through
  `fromManifest`, so they render too.
- **A page knows what day it is.** `looks/phase.ts` decides before, day or after,
  and the page changes itself.
- **The server.** Browser code never talks to Supabase. Routes in
  `src/pages/api` are thin; the rules are in `src/server`. `access.ts` decides
  who may do what, `visit.ts` what a guest may see, `plan.ts` what a plan holds.
- **Old addresses keep working.** Redirects are in `astro.config.mjs`,
  `pages/dashboard` and `pages/editor`.

## Rules that stay
- Plain words on every control. Never sell it as "AI-powered".
- Pearloom never touches gift money. Links go to the couple's own registry.
- Every look is free. Plans sell room (guests, events, photos, helpers), once,
  never by subscription. Numbers live in `src/lib/plans.ts` only.
- Memorials and funerals are always free, and never playful: no "It's today!",
  no bouncing, no confetti. `occasion().tone === 'gentle'` is the switch.
- Bachelor and bachelorette sites start as link-only.
- Don't sell what isn't built.
- A look must pass WCAG AA in all four of its colorways. `test/lib.test.ts` checks.
- Anything that deletes gets an Undo, or asks you to type its name.
- Respect `prefers-reduced-motion` everywhere.

## Before you say it works
`npm run check && npm test && npm run build`, then `npm run e2e`, then open it on
a phone-sized screen and look at it.

## The database
The schema is `supabase/migrations`, and the app uses a small part of it: `sites`,
`guests`, `event_tasks`, `budget_lines`, `site_vendors`, `account_credentials`, `user_plans`
and a few more. Many old tables are unused but still hold people's data, so
don't drop them without the owner's say-so.
