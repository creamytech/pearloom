# Opening the doors

Merging to `main` puts the new Pearloom on pearloom.com. The wall stays up until
you take it down, so merging and launching are two separate days if you like.

## Before you merge
1. Open the preview link on the pull request and make a site with it. Previews
   use the real database, so delete the event afterwards (Plan, Event, Delete it).

## Before you take the wall down
1. **Email.** In Resend, check that pearloom.com shows SPF, DKIM and DMARC as
   verified. Without them invitations land in spam.
2. **A postal address.** Set `EMAIL_POSTAL_ADDRESS` in Vercel. US law asks for one
   at the foot of invitations and reminders. A PO box counts.
3. **Payments.** Check `STRIPE_SECRET_KEY` starts with `sk_live_`, and that the
   Stripe webhook points at `https://pearloom.com/api/stripe/webhook` with
   `checkout.session.completed` turned on. Buy a Pass yourself and refund it.
4. **The map.** Venues are found with OpenStreetMap's free search, which allows
   about one lookup a second and asks callers to say who they are. Set
   `MAP_AGENT` in Vercel to your site's name and an address they can write to.
   Answers are saved with each site, so a venue is looked up once.
5. **Read the privacy and terms pages.** They are written in plain words and
   describe what the code does. A lawyer should look at them once.

## Launch
Set `SITE_GATE_ENABLED` to `false` in Vercel and redeploy.

What the wall covers until then: the maker, the planner, signing up, and guests'
sites. The home page, looks, events, pricing, privacy and terms are already open.

## If something is wrong
In Vercel, open Deployments, find the last good one and press Promote. The old
app and the new one share the same database and no tables were changed, so going
back is safe. Sites edited in the new app keep their words in the old one, but
not their new look.

## Worth doing soon after
- Upstash Redis, so sign-in limits are shared between servers.
- If more than a few hundred people a day are adding addresses, move the search
  to a paid host. It is two web addresses in `src/server/ground.ts`.
- Turn on Supabase point-in-time recovery before the first hundred weddings.
