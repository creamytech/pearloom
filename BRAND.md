# Pearloom, the brand

**A printed thing, about real people.** Pearloom should feel like a good
invitation: heavy paper, one strong color, a photograph worth looking at. The
people come first, then the place, then us.

## The mark
A pear cut like an old printing block, deep green and pear yellow, next to the
name. It is drawn by code in `brand/pear.py`, which writes `src/lib/pear.ts`,
the icons and the picture used in letters. Never outline it, tilt it, add a
shine or put it in a circle. In one color it goes all green, or all pear on
green.

## Colors
| | | Use it for |
|---|---|---|
| Ink | `#16241C` | Words |
| Green | `#17382A` | Buttons, and whole sections when something matters |
| Pear | `#DCDC78` | Headings on green, what's picked, one thing at a time |
| Pale pear | `#F3F4D3` | Something found, something new |
| Moss | `#5A651B` | Pear when it has to be read on white |
| Mist | `#F2F5EE` | Panels and rows |
| White | `#FFFFFF` | Paper |
| Rust | `#A63D2B` | Went wrong. Nothing else |

Flat color only. No glass, no blur, no gradients behind words, no glow. Lines
are one pixel, corners are nearly square.

## Type
**Hedvig Letters Serif** for headings, names and numbers worth noticing, set
tight. **Hanken Grotesk** for everything you read or press. Body is 17px or
bigger, and nothing goes below 14.5px.

## Photographs
- People's own photos lead every site. The names sit on one, or beside it, and
  the rest run down the page at different sizes.
- Ours are stand-ins on example sites only (`public/photos/SOURCES.md`). Never
  put one on somebody's real site.
- Keep faces out from under words. Hosts choose what stays in view.

## The drawing
One picture of the place itself, where the details are. The host can turn it up
to fill the page or turn it off.
- With an address, it is the real one: the outline of the building, the paths,
  the water, the trees and the hills, from OpenStreetMap, which gets a credit
  beside it. Without one it is made from what they said.
- The venue stands out. The neighbors are plain blocks, kept low.
- It is crisp. No haze, no soft focus, no grain. It ends the way its own style
  would: torn, washed out, a rim of blue, the side of a slab.
- It never waits. A picture is there at once, and the live one takes over when
  it is ready, if the device can draw it.

## Movement
- Things settle, they don't perform. `--ease` for what arrives, `--drop` for the
  few that were touched: a picked color, a ticked box. A little give, once.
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

## The eight designs
A design is a way of opening on a photo, type to match, and a way of drawing the
place.

| Design | The drawing | Ends by |
|---|---|---|
| Natural | Real sun and real colors | Fading into the page |
| Porcelain | Blue painted on white glaze | A blue rim |
| Watercolor | Loose washes, still a little wet | Running out in blooms |
| Engraved | One ink, fine lines | Lines thinning out |
| Paper | Cut and stacked sheets | A torn edge |
| Candlelit | After dark, everything lit | Dark |
| Clay | Round and bright | The side of the slab |
| Gilded | Lacquer and gold leaf | Breaking into leaf |

Each has four colorways, and its accent has to read as text on its page. A
memorial is never offered Clay or Gilded.

## Getting places right
People will look for their own. A synagogue has no steeple, a temple is not a
chapel, a chuppah is for a wedding, June in Sydney is winter, and it doesn't
snow in Udaipur. When we can't tell, we say so and draw something plain. When we
find the wrong building, the way to say so is right there.
