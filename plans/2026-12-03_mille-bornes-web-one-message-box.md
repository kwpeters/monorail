# Mille Bornes web: one message box at the top

Status: done.

## Intent

The table has two message regions:
the **top bar**
(`TopBar`, `.top-bar`; green on your turn, blue while waiting, red for an alert)
that tells the player what to do,
and the **last move** line
(`LastMove`, `.last-move`; yellow, above the piles)
that says what was just played.
Two boxes with two colors for one thing to read is more than the table needs.
Combine them into one box at the top.

## Goals

- One box at the top: the instruction on its first row, the last move on a second row.
- The box takes the top bar's tone color (green, blue or red);
  the second row is a darker band of the same color, so it reads as part of the box.
- The yellow box and its gap above the piles go away.
- Nothing moves when a message changes:
  both rows keep their reserved heights.

## Non-goals

- The two messages are not merged into one sentence
  ("Di discarded Roll. Your turn: …" was considered and rejected).
- No change to what either message says, to `pickLastMove()`, or to `topBarMessage()`.
- No change to the hazard banner, the menu button or the card flights.

## Anti-goals

- A screen reader must not hear the two messages as one jumble:
  they stay two live regions, as now.
- Text stays at least AA contrast on every tone.
- The top bar's text must stay in its own element,
  because tests and the end-to-end harness read `.top-bar` for the instruction.

## Approaches

1. **One box, two rows (chosen).**
   Instruction in bold on top, last move smaller below, one color family.
2. One sentence, such as "Di discarded Roll. Your turn: play or discard a card".
   Rejected: the most space saved, but wordy at 320px,
   duplicates what the hazard banner already says,
   and the instruction gets buried.
3. Keep two boxes, only restyle them.
   Rejected: it does not simplify anything.

## Design

1. **Markup.**
   In `GameScreen`, the top slot becomes
   `.top-slot` ⟶ `.top-message` (`TopBar` and `HazardBanner`), then `LastMove`.
   `.top-message` is `position: relative`, so the hazard banner still covers only the bar.
   `LastMove` moves out of the table body into the top slot,
   and is shown only while the table body is (not for race over or game over).
2. **Tone.**
   `TopBar` exports its `toneClass()`.
   `LastMove` gets a `tone` prop (the same `TopBarTone` as the bar)
   and puts `toneClass(tone)` on its paragraph.
3. **Look.**
   `.top-bar` has square bottom corners and `.last-move` square top corners,
   so the two meet as one rounded box.
   `.last-move` takes the tone's background with a dark overlay
   (`linear-gradient(rgb(0 0 0 / 22%), rgb(0 0 0 / 22%))`),
   white text, normal weight, no border, and a tighter block padding.
   It keeps its 2-line reserved height and its 💬 icon.
4. **Space.**
   Expected saving is about 20px: the gap above and below the old line (one gap is gone),
   its border and some padding.
   More would need a one-line reserve, which risks a layout shift for a long name.

## Calls I made (not yet agreed)

- The second row keeps the 💬 and "Good luck!" at the start of a race.
- The second row is not bold, so the instruction stays the loudest thing.
- During a hazard window the last move still shows under the banner.
  For the other teams it repeats what the top bar says ("Bob played Flat Tire on Team 2.").
  That duplication is left alone.

## Left to the builder

- Updating `LastMove.test.tsx` (the new `tone` prop) and any `GameScreen.test.tsx`
  test that finds the last-move line.
- Checking the end-to-end stability tests that measure `.top-slot` and the table's rows,
  and the hazard banner's height at 320px (it must still cover exactly the bar).
- Checking the box at 320px and 390px, with the menu button on the first row.
