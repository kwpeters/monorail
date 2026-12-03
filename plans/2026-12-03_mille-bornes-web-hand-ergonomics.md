# Mille Bornes web: a roomier hand

Status: design, awaiting approval.

## Intent

The hand at the bottom of the game screen is crowded on a phone,
and its Play button is a poor tap target.
The Play and "What's this?" buttons share a 44px column beside the cards.
That column takes room from the cards (seven cards wrap to two rows on most phones)
and leaves Play a narrow 44×44 square.

## Goals

- The hand is only cards, using the full width, and is no taller than today.
- Every play is "pick a card, then tap where it lands".
  This is already true for attacks and discards.
  It becomes true for no-target plays (distance, remedy, safety, Coup Fourré),
  which land on the viewer's own lane.
- The tap target is the whole lane, not a 4rem button,
  so a right-handed thumb need not reach the left edge.
  This holds for every lane a card can land on:
  an opponent's (attacks) and the viewer's own (everything else).

## Non-goals

- No change to game rules, the play commands, or the server.
- No change to long-press help on a card.
- No reordering of the table (lanes stay at the top, the hand at the bottom).

## Anti-goals

- Keyboard and screen-reader users must not lose the card help or the way to play.
- A scroll that starts on a lane must not play a card.
- Picking a card must not move anything on the table.

## Approaches

1. **Tap your own lane, drop the visible ❓ (chosen).**
   The hand is just cards.
2. A full-width action row under the cards, with a big Play and a small ❓.
   Rejected: a taller hand, and a second way to play.
3. Tap your own lane but keep a visible ❓.
   Rejected: a thin help button still takes room, and the long press covers mouse and touch.

## Design

1. **Own lane as a target.**
   In `GameScreen`, a card whose targets are `Immediate` makes the viewer's own team's
   `onPlayHere` the command's sender.
   `laneTarget` today handles only `Choose`.
   `Hand` loses its `onPlay` prop and the Play button.
2. **Whole lane tappable, for any team.**
   `TeamRow` renders one button for every team, so this covers attacks on opponents
   and plays on the viewer's own lane alike.
   The lane's button becomes the lane's full box
   (`position: absolute; inset: 0`, transparent),
   with the current "Play on …" label inside it as the visible cue at the left.
   It stays one `<button>` with the same accessible name.
   The dashed frame on `.team-row.targeted` stays.
   A click fires only on a tap, so scrolling over a lane plays nothing.
   Nothing else in a lane is interactive, so nothing is covered.
3. **Help button.**
   The ❓ stays in the DOM for the picked-up card but is visually hidden
   and shown when it takes focus (the `visually-hidden` class plus a focus rule).
   Long-press stays the way in for touch and mouse.
4. **Hand layout.**
   Remove `.hand-actions` and its reserved height,
   and the two-column grid in `.hand`.
   Cards use the full width.
   Check the `max-width: 20rem` container rule that exists for the column.

5. **Lane first when scrolling (decided with the user during the build).**
   Picking a card scrolls its targets out from under the hand, as before,
   but the topmost lane target is kept fully on screen:
   on a 320 x 568 phone with three teams, Discard may stay under the hand
   (the player scrolls to it) rather than push the own lane out of view.
   `scrollToUncover` takes the lane as `keep` and can scroll back up to it.

## Calls I made (not yet agreed)

- The ❓ is hidden until focused, as above.
- The "Play on …" label stays where it is, over the lane's miles.
- Discard keeps its label beside the pile.
  The whole pile is the button too (done on the user's request after the build):
  the "Discard" label is inside the button, outside the pile's box.

## Left to the builder

- Finding the viewer's team index for the `Immediate` case.
- Updating `Hand.test`, `TeamRow.test` and the e2e tests that click Play in the hand.
- Re-checking the hand at 320px and 390px, and the focus ring of the hidden-until-focus button.
