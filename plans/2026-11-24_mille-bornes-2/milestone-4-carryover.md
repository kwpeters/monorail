# Carry-over from milestone 3 (web client) into milestone 4 (rehearsal and cleanup)

Milestone 3 is complete:
`apps/mille-bornes-web`, branch `mille-bornes-2`.
Everything below is for the rehearsal with real phones and for later polish.

## Before the party

- Play a full game with several real phones on the home network.
  The web app has only ever run in desktop Chromium with phone-sized windows, never on iOS Safari or a real Android phone.
  Things to watch:
  - the 320 px layout and the pinned hand with the Discard button;
  - card animations and the hazard card hold;
  - long-press card help and the "What's this?" button;
  - audio unlock on iOS (the unlock listeners stay for the whole session);
  - phones locking mid-game and reconnecting.
- Listen to the synthesized sounds and say which are not funny enough.
  The recipes live in `apps/mille-bornes-web/src/sound/soundPack.mts`; any one can be replaced by a recorded clip later.
- Start the server and open it from a phone: `npm run build`, then `npm start -w @repo/mille-bornes-game-server`, then scan the QR code on `http://localhost:3000/host`.
- Delete the three old projects (`packages/mille-bornes-shared`, `packages/mille-bornes-engine`, `apps/mille-bornes-server`) once nothing depends on them, and update the root README if it mentions them.

## Small follow-ups from the last review (all minor)

- Move the root error boundary to `main.tsx`, around `<App />` inside `StrictMode`.
  Today `App` reads `window.localStorage` in a `useState` initializer outside the boundary, so blocked site storage would still give a white page.
- In `api.call`, create the timer first and call `fn(trpc)` inside the `try`, so a synchronous throw becomes a failed `Result` instead of an unhandled rejection.
- Add `gap: var(--space-2)` to `.hand-actions`, so a mis-tap on Play (which cannot be undone) is less likely.
- Re-run the Discard uncover scroll when the playing batch changes (`started`), because the last-move line can re-wrap after a pick-up.
- The `ErrorBoundary` JSDoc says "Nothing is logged", but React 18 logs caught errors itself; it should also say that errors in event handlers and async code are not caught.
- One layout e2e check failed once in 23 repeats (Discard under the hand at y=488) and was never reproduced; its failure message now includes the hand position and scroll state, so a repeat will say what happened.

## Deferred earlier (unchanged)

- Keeping phones awake: the Screen Wake Lock API needs HTTPS; a muted hidden looping video (the NoSleep.js technique) is the fallback on plain HTTP.
- Card labels and the "Blocks it!" badge stay at about 10 px because bigger labels break mid-word in the 320 px cards; bigger labels need wider cards.
- No e2e covers the Extension offer or "Stop here" (unit tests with real engine states do).
- Score sheet rows show points only (counts such as "2 × 100" would be clearer); `EndGameDialog` duplicates the waiting-room cancel dialog; events say "Team N" instead of "your team".
- Server: the deferred minors listed in `milestone-3-carryover.md` still apply.

## Added after the first phone tests

- Sound in iOS Safari: the owner later reported it works now, and wants to come back to it.
  If it fails again, try starting the silent looping `<audio>` element in addition to `navigator.audioSession.type = "playback"`.
- Animations were reworked (stable layout, longer eased flights, the table shows a card's result when its card lands).
  Measured only in desktop Chromium, also with 4x CPU throttling.
  Judge it on a real phone, especially the cost of one synchronous render per landing (`flushSync` in `useAnimator`).
- The Coup Fourre window is now 8 seconds, and a hazard whose safety is already played lands at once.
- The hand is docked in two rows with the buttons in a right column; with large system text or zoom it needs more rows than before.
- The hazard banner overlays the top bar, and the pinned hazard card covers the hit team's miles during the window.
- Known small gaps:
  a status chip wrapping in a lane still shifts the table by about 21 px;
  a drawn card can flicker back into hiding if a hazard window ends before its flight lands;
  the first batch of a game or a race is shown live.

## Draw options (plan 5): rehearsal

The draw options (reshuffling the discard pile, and drawing the top discard) have run only in desktop Chromium and in simulation.
Before the party:

- Play one game in each mode on real phones:
  classic, replenish only, and replenish with draw from the discard pile.
- Check that the two pile buttons of the draw step are easy to hit at 320 px.
- Listen for whether a robot's two delays feel slow
  (it draws after half the usual delay, then plays after the usual one).
- Check that a reshuffle is noticeable
  (the cards fly from the discard pile to the draw pile).

Measured in the final gate:

- `npm run soak -w @repo/mille-bornes-core -- 2000` and `... -- 2000 draw-options`:
  0 failed games in both.
- The dead check under draw options, over 1,690,677 states:
  mean 5.4 µs, max 7767.8 µs (the target mean is under 100 µs, the expected max under 1 ms).
  A second run of 300 games gave mean 5.3 µs and max 6187.4 µs.
  The max is a rare outlier of a few milliseconds that was traced:
  it does not depend on the state
  (timing the slowest states again gives 4 to 18 µs,
  and the indices of the slow calls change on every pass),
  so it is a garbage-collection or scheduler pause;
  the mean is far under the target.

## Game options in the waiting room (plan 6): rehearsal and follow-ups

The organizer sets the length and the draw rules in the waiting room.
Things to check on a phone, and small follow-ups:

- **Length button wraps at 320 px:**
  the organizer's selected "✓ Quick" length button wraps onto two lines at 320 px.
  The CSS is older than plan 6 (`.length-picker .button` in `apps/mille-bornes-web/src/styles.css`);
  `white-space: nowrap` would fix it.
- **Focus drops while a change is in flight:**
  the controls are disabled while a change is sent,
  so the focused control loses keyboard focus to the page.
  The length buttons already did this, and the new checkboxes do too.
  A follow-up could use `aria-disabled` instead of `disabled`, or restore the focus.
- **A cue for a changed option (very low priority):**
  the owner's idea of a highlight that fades away when an option changes.
  Joiners' screens update silently, as the length always did.

## Draw options: known gaps and decisions for the owner

- **Hazard spec flake and coverage:**
  the stability spec for the hazard window fails about 3% of the time (1 in 32 runs):
  it needs a robot to hit Ann's team, and some games never do.
  Its failure message now says how many games and banners it saw.
  The spec plays classic games;
  no spec covers a hazard window with draw options on
  (the banner scroll to the top after the player's own play,
  the scroll of the draw step,
  or the replacement draw step after a Coup Fourre).
  Games with a draw step take 35 to 60 s, which is why.
- **Banner overflow at 320 px (older than draw options):**
  a long transient refusal message can overflow the hazard banner at 320 px.
  Proposal: clamp `.hazard-alert` to 4 lines with an ellipsis.
- **Reshuffle count blip:**
  for under a second after a reshuffle,
  the draw pile count is off:
  the draw flight leaves the pile about 135 ms before the reshuffled cards land,
  so the pile never shows the new count while a card is in the air.
  Left as it is (ledger M13-2).
- **The reshuffle cap (`maxReshuffles`):**
  it is 2, so the deck runs out for the third time and the race ends with the team farthest ahead winning.
  In simulated races of robots, cap 2 ends a race this way rarely:
  0 to 3% of races with 2 to 4 seats, 10 to 15% with 6 seats.
  The owner can change it in `packages/mille-bornes-core/src/drawOptions.mts`.
  The web text says "third time" (`describeRaceResult()` in `src/text/describeEvent.mts`),
  and a unit test pins `maxReshuffles` to 2 so a change shows up there.
- **Snapshot store on Windows:**
  `snapshotStore.mts` retried a locked rename after 10 ms and 30 ms,
  and its tests flaked on Windows with an `EPERM`.
  It now retries after 10, 30, 100 and 300 ms (`renameRetryDelaysMs`), five attempts in all.
- **Robot discard exposure:**
  with draw from the discard pile on,
  a robot does not discard a card the next opposing player could use at once.
  An exposed card ranks 4150 (constant `exposedRank` in `bot.mts`):
  after every unexposed card up to a 100, before a 200 or a safety.
  Owner judgment: whether a 100 should be kept rather than discarded when it is not exposed.
