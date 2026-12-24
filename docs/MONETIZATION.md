# How Pearloom makes money

One payment per household, never a subscription. The free plan is generous on
purpose: every free site is seen by a hundred guests.

| | **Page** | **Pass** | **Keepsake** |
|---|---|---|---|
| Price | $0 | **$89** once | **$199** once |
| Stored as (`user_plans.plan`) | `free` | `pro` | `premium` |
| Events | 2 | 10 | Unlimited |
| Guests per event | 100 | 500 | Unlimited |
| Guest photos per event | 50 | 500 | Unlimited |
| People planning with you | 1 | Unlimited | Unlimited |
| Writing help | 15 drafts a month | Unlimited | Unlimited |

The numbers live in `src/lib/plans.ts`. The pricing page, the checkout and the
server's limits all read them from there, and `test/lib.test.ts` holds this table
to them.

- **Every look is free.** A plain free site would hurt us more than a pretty one
  costs. Plans sell room, never beauty.
- **Memorials and funerals are always free**, whatever their size.
- **Moving up costs the difference.** Pass to Keepsake is $110.
- **Limits stop new things.** They never hide or remove what is already there.
- **Older plans are honored.** Anyone who bought Atelier has Pass, and Legacy has
  Keepsake (`planId`).
- **We never touch gift money.** Registry links go to the couple's own accounts.
- **Published sites stay up**, free, for good.

Don't test other prices until a couple of hundred events are live. Before that the
numbers are noise.
