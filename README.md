# Pearloom

Websites and planning for weddings, and for every other day people gather.
Say one sentence, get a site with your names in it and a plan already filled in.

Built with Astro, a little Preact, and Supabase. Runs on Vercel.

## Run it

You need Node 22 and Postgres 16. No accounts, no Docker.

```sh
npm install
cp .env.example .env.local        # then set NEXTAUTH_SECRET
PGPASSWORD=… npm run db:migrate   # builds the database from supabase/migrations
PGPASSWORD=… npm run staging:rest & # stands in for Supabase on :54321
npm run dev                       # http://localhost:4321
```

Letters are written to `MAIL_OUTBOX` instead of being sent.

## Check it

```sh
npm run check   # types
npm test        # small, fast, needs nothing
npm run e2e     # needs the stack above and a built app: npm run build && npm start
```

`e2e/journey.test.ts` plans a whole wedding in a real browser, on a laptop and
on a phone: one sentence, an account, publishing, a letter, a guest's reply, a
seat at a table. If that passes, the product works.

## Where things are

| | |
|---|---|
| `src/pages` | Every address. Marketing pages are built ahead; the rest is made per visit. |
| `src/looks` | The eight looks. One page, `Site.astro`, and one stylesheet and one opening each. |
| `src/app` | The maker, the planner and the account page (Preact). |
| `src/server` | Everything that touches the database, money, mail or files. |
| `src/lib` | Plain functions shared by both sides. No browser, no server. |
| `CLAUDE.md` | How the pieces fit, and the rules that keep it good. |
| `BRAND.md` | How Pearloom looks, moves and talks. |
| `docs/LAUNCH.md` | What is left before opening the doors. |
