# Pearloom, the brand

**Your place, before you get there.** Everybody planning something is picturing
a place. Pearloom draws it: the villa, the hills behind it, the table, the dog.
The drawing is the brand, so the rest of Pearloom stays quiet and lets it talk.

The mark is a pearl with a gold rim. It is the only round thing we draw for its
own sake.

## Colors
| | | Use it for |
|---|---|---|
| Ink | `#1B2A3A` | Words and main buttons |
| Sky | `#C9DCEC` | The top of a page, fading to white |
| Mist | `#EEF3F7` | Panels and rows |
| White | `#FFFFFF` | Paper |
| Gilt | `#B58D52` | Thin lines and small labels, never a fill. `--gilt-2` when it is a word |
| Leaf, rust | `#33684A` `#A13A2A` | Saved. Went wrong. Nothing else |

A page is a sky: color at the top, white by the time you are reading.

## Type
**Kalnia**, light and wide, for headings and numbers worth noticing. **Hanken
Grotesk** for everything you read or press. Body is 17px or bigger, and nothing
goes below 14.5px.

## Glass
`.glass` is for controls that float over a drawing: the menu, a card, a
question. `.lens` bends what is behind its rim. Use it where there is something
to see through it, never on plain white, and never two panes deep. Words on
glass must pass AA over the busiest thing that can pass behind them.

## The drawing
- It goes into the page. No frames, no circles, no hard edge: it fades, tears,
  washes out or dissolves in the way its own style would.
- No two openings the same. `shots.ts` has thirteen places to stand and
  `layout.ts` picks between them by who and where the event is.
- The words come first. The drawing gives way to them, from the side on a wide
  screen and from above on a narrow one.
- It never waits. A picture of it is there at once, and the live one takes over
  when it is ready, if the device can draw it.

## Movement
- Scrolling walks you through the place. That is the one big movement.
- `--ease` for things that arrive, `--drop` for the few that were touched: a
  picked color, a ticked box. A little give, once.
- Everything holds still under `prefers-reduced-motion`, and the page still works.

## Our own controls
Nothing on screen is the browser's: no native selects, date pickers, checkboxes,
number arrows, file buttons, error bubbles or alerts. Build with `app/ui.tsx`,
`app/controls.tsx` and `components/Field.astro`. They work by keyboard and say
their names to a screen reader. The phone's keyboard, its photo picker and the
print window are the only things we can't draw.

## Words
Like a friend who has done this before and isn't making a fuss.
- Say what the button does: "Put it online", not "Publish site".
- Short. If a sentence needs a second comma, it is two sentences.
- Say what happened and what to do next: "Table 4 is full. Add a chair to it, or
  pick another."
- A dry joke is welcome when things are fine. Never when something broke, and
  never near a memorial.
- No exclamation marks, no "AI-powered", no "seamless", no "journey".

## The eight looks
A look is a way of drawing the place, with type and a page to match.

| Look | The idea | Goes into the page by |
|---|---|---|
| Natural | Soft sun and real colors | Fading like haze |
| Porcelain | White glaze with a gold line | Fading into the white |
| Watercolor | Loose washes, still a little wet | Running out in blooms |
| Engraved | One ink, fine lines | Lines thinning out |
| Paper | Cut and stacked sheets | A torn edge |
| Candlelit | After dark, everything lit | Dark |
| Clay | Round and bright | Fading |
| Gilded | Lacquer and gold leaf | Breaking into leaf |

Each has four colorways, and its accent has to read as text on its page. A
memorial is never offered Clay or Gilded.

## Getting places right
People will look for their own. A synagogue has no steeple, a temple is not a
chapel, a chuppah is for a wedding, June in Sydney is winter. When the reader in
`read-place.ts` can't tell, it says so and draws something plain.
