# Design

The same look as the games app: flat colors, light and dark following the phone, text no
smaller than 18px, buttons at least 44px tall, no emoji. `src/design.test.ts` checks the
sizes.

## The drawings

Every knot is drawn by hand in a 100 by 100 space (`src/knots.ts`) as points that a smooth
curve passes through (`src/rope.ts`). Rope is a dark edge with a light core, so a strand
passing over another shows a gap either side.

- **Laying order.** The rope is drawn from the standing part to the end, and later rope
  lies on top. A knot overrides that with `over` and `under` ranges (in point numbers),
  and `behind` for rope hidden by the post, rail or cleat.
- **Steps.** Each step names the point the rope has reached by its end. The animation lays
  the rope at a steady speed, then the last step pulls the knot tight (its points squeezed
  toward the middle, the ends left long). A step can instead move the rope already laid to
  new points (the Palomar's loop, laid hanging beside the hook, then passed over it), so a
  piece is never laid along a path that threads it through something.
- **Two ropes** (square knot, sheet bend) are drawn one after the other in two colors; a rope
  can have its own thickness. **Doubled rope** (figure-eight loop) is drawn as two strands
  with a fold leading, opening into the loop at the end.
- **Pulling tight** squeezes the knot toward its middle, or, where that can't give a neat
  knot (prusik), moves the same points to a pose placed by hand.
- **What it's tied to.** A post, rail, cleat, hook, ring (anchor bend) or another rope
  (prusik). A loop of cord (prusik) is a doubled rope whose start is a loop too: the open
  loop is laid first, then the other end wraps the rope and hooks through it.
- **Checking a knot.** Which piece goes over at each crossing is what makes a knot that knot
  and not another. `crossings()` lists them; `dev.html` marks them; `src/knots.test.ts` pins
  each knot's over-and-under pattern so a change to the points can't quietly break one. A
  figure-eight, for example, must alternate over, under all the way along, and so must a half
  hitch: over the line, behind it, then out over the rope below (tucked under that instead, the
  end just pulls out).

## In use

Each knot also has a zoomed-out scene showing where it's used (`src/scenes.ts`): firewood
for the square knot, a dock post for the bowline, a canoe on a roof rack for the trucker's
hitch, a fishing line for the hook knots, and so on. The knot's own drawing is placed into
the scene, scaled, and turned or mirrored if need be (a mirrored knot is the same knot tied
the other way round), so its crossings stay exactly as drawn and checked. Rope from the
scene (to the boat, the tent, the rod) joins the knot's rope end smoothly along its own
direction, and is drawn at the knot's scale so the outlines match. A scene can end with one
more beat once the knot is tight: the figure-eight slides up against the pulley block it
stops. Scene colors are fixed illustration colors (`.s-*` in `style.css`), like the green
board.

`dev.html?scene=<id>` shows a scene part-laid, laid, pulled tight and at work.

## Watching

The toggle at the top shows the knot alone (the default) or In use, the same steps in the
knot's scene; the choice is remembered. Under it is one row of icon buttons, the same in
both: Back, Again (show this step again) and Next animate one step and stop (Next on the last step goes back to the first), and Play plays
on from there to the end (it's Pause while playing, and plays again from the start at the
end). The buttons are named by their aria-labels. With the phone set to reduce motion, each step shows finished without
animating.

## The list

The chips at the top narrow the list to knots for one job. Each knot has a `level` (1 easy,
2 medium, 3 hard) that isn't shown: a narrowed list puts the easiest knots first, keeping the
list's order among knots of the same level. All shows every knot in the list's order.

## Compass

The Compass tab (`src/compass.ts`, drawn by `src/compassDraw.ts`) lists compass skills with
the same page as a knot: steps with Back, Again, Play and Next, what it's for and a way to
remember it. Each step is a picture of a baseplate compass seen from above, and names only
what it changes from the step before: the dial's bearing, the way you face, the compass's
place on a map, or a part to point out (the rest fades back, and a small part gets a ring).
The step animates the change, the short way round.

- **In the field** you face up the page, so turning yourself turns the land and the needle
  around you. Landmarks sit on the horizon at their bearings.
- **On a map**, north is up and the compass lies with its edge along the line between you
  and where you're going. The needle points to the map's magnetic north (its declination),
  which the declination mark in the corner shows, drawn wider than it is so it reads.

`src/compass.test.ts` checks that each field skill ends with red in the shed and the dial
matching the way you face, and that the map's line and the compass along it agree.

## Tabs

Knots and Compass are tabs along the bottom of the two lists. A knot or skill page has a
back link instead, and Settings and About go back to the tab they came from.
