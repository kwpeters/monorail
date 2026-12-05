# Mille Bornes web: a car-style gauge for each team

Status: done.

## Intent

A bare team number beside the player pills is too minimal:
it does not say that it is the team number.
Label each lane clearly as "TEAM N", with racing flair,
and spend no more screen space than today
(the lane's miles column and its thin progress bar are two things that say one thing).

Replace the miles column, the progress bar and the number title
with one car-style gauge.
The mockups are in `.superpowers/brainstorm/94-1796427600/content/team-gauge-v4b.html` (idea F1).

## Goals

- One gauge per lane:
  a ring that sweeps 240 degrees from the 8:00 position clockwise over the top to 4:00,
  filling in proportion to the team's miles of the trip (700, or 1,000 in the long game).
- A checkered finish mark at 4:00, a small start mark at 8:00,
  and a notch every 100 miles.
- The miles and "of 700" in the middle, as real text.
- A "TEAM N" nameplate in the open gap at the bottom of the dial.
- The progress bar row goes away, so a lane loses a row.

## Non-goals

- No change to rules, the server, or what the miles mean.
- No needle (idea F2), no per-team colors, no change to the player pills,
  the status chips, the turn marking, or the whole-lane Play button.
- The waiting room's team list is left alone.

## Anti-goals

- The gauge is still a named progress bar for assistive technology:
  "Team 2 miles", with its value, minimum, maximum and text ("385 of 700 miles").
- The words carry the meaning: "TEAM N", the miles and "of 700" are text,
  never only a color or a drawing.
- No image files: plain CSS and markup, and nothing that moves when a message changes.
- The card flights still land on the lane's miles
  (the `team-N-card` animation anchor stays on the dial).

## Approaches

1. **Arc gauge, 8:00 to 4:00, nameplate in the gap (chosen, "F1").**
2. The same with a red needle and an odometer (F2).
   Rejected: more car-like, but bigger, and "of 700" has to go.
3. A "TEAM N" sign hanging over the lane's top edge (E), a spine tab (C), or a watermark (A).
   Rejected by the user in favor of the gauge, which also saves the progress bar row.

## Design

1. **A `TeamGauge` component** (`src/table/TeamGauge.tsx`), props
   `{ team: TeamIndex; miles: number; trip: number; titleId: string }`
   (`titleId` is the nameplate's id, which labels the lane's section).
   It renders a box with the dial and, as a sibling of the dial, the nameplate:
   `<h2>` with the text "Team N" shown in capitals by CSS.
   The `<h2>` is not inside the dial, because a progress bar's children are presentational.
2. **The dial** is `role="progressbar"` with the attributes the bar has today
   (label `Team N miles`, `aria-valuemin`, `aria-valuemax`, `aria-valuenow`, `aria-valuetext`)
   and keeps `data-anim-anchor="team-N-card"`.
   Inside: the ring (a conic gradient with an inner disc in the lane's surface color,
   `--p` the percent of the trip, capped at 100),
   one notch per 100 miles below the trip (`ceil(trip / 100) - 1` of them,
   each `rotate(240deg + 240deg × 100k/trip)`),
   the start mark, the finish mark,
   and the centre text with the existing `.miles-number` and `.miles-of` classes.
3. **`TeamRow`** drops the `.miles` column, the `.bar`, the `.team-head` row and the number title.
   It renders `TeamGauge` first, then the body (players, then the status chips).
   The section's `aria-labelledby` points at the nameplate.
4. **Size.**
   The dial is 64px with a 7px ring; the nameplate text is 10px, and "of 700" is 10px.
   With one row of pills a lane is a few pixels taller than today;
   with wrapped pills it is about 10px shorter.
5. **A trip that grows** (700 to 1,000 after an Extension) rescales the gauge:
   the fill drops, and there are more notches.
6. **CSS:** remove the `.miles` and `.bar` rules and the `.team-head` rules added for the number;
   add the gauge rules.
   The Play label of a targeted lane stays centred over the dial, as it was over the miles.

## Calls I made (not yet agreed)

- 64px dial and 10px text: a middle path between the 60px mock (text too small)
  and the 68px one I suggested (taller lanes).
- Notches at every 100 miles, in both the 700 and the 1,000-mile games.
- The gauge rescales when the trip grows, rather than keeping its 700-mile scale.

## Left to the builder

- Updating the tests that read the number title, the `.team-head` row, the `.bar`
  (`TeamRow.test.tsx`, `GameScreen.test.tsx`, and the e2e specs that read `.team-name`)
  and the animation anchors (`team-N-card`).
- Checking the dial and its nameplate at 320px and 390px with four players and long names,
  and the lane's full-lane Play button over the dial.
- Checking the notches at 1,000 miles (nine of them) on a 64px ring.
