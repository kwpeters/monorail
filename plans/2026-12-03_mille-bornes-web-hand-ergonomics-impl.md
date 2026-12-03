# Mille Bornes web: a roomier hand, implementation plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task.
> Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** The hand is only cards at full width; every play is "pick a card, then tap a lane", and the whole lane is the tap target.

**Architecture:** `GameScreen` already builds a per-team `onPlayHere` from the picked card's `Targets`.
It gains the `Immediate` case (the viewer's own team).
`TeamRow`'s lane button grows to cover the whole lane,
with the "Play on …" label inside it as the cue.
`Hand` loses its Play button and action column;
the ❓ button stays but is visually hidden until focused.

**Tech Stack:** React 18, Vitest + Testing Library (`npm run test -w @repo/mille-bornes-web`), Playwright (`npm run e2e -w @repo/mille-bornes-web`), plain CSS in `apps/mille-bornes-web/src/styles.css`.

**Spec:** `plans/2026-12-03_mille-bornes-web-hand-ergonomics.md`

## Global Constraints

- Follow `AGENTS.md`:
  two blank lines after imports and between test blocks,
  a blank line after the opening and before the closing of a `describe()`,
  JSDoc on exported functions, comments wrapped at 80 columns.
- Every button is at least `--target-size` (24px fine pointer, 44px coarse), as `button { min-height }` already says.
- The "Play on Team N" accessible name of a lane button does not change
  (the e2e harness matches `/^Play on Team \d$/u`).
- The "What's this?" button keeps its name, its ❓ with `aria-hidden`, and its focus return when the help closes.
- No change to `packages/`, the server, or any play command.
- Picking a card must not move anything on the table (no layout shift in the hand or the lanes).

## Review Focus

- **Own lane scrolled out of reach at 320 × 568 with three teams.**
  Picking any card now scrolls the own lane (and Discard) clear of the hand.
  Expect the lane to stay tappable, at least in part.
  Pinned by Task 4's e2e probe.
- **A drag that starts on a lane.**
  Scrolling the table must not play the card.
  A click fires only on a tap, so Task 2 pins that `pointerdown` and `pointermove` alone send nothing.
- **A Coup Fourré in a hazard window.**
  The viewer's own lane is the target while the hazard banner is up.
  Pinned in Task 1 by the existing hazard-window test, now clicking the lane.
- **Double tap on the lane.**
  Still one play (the `inFlight` guard).
  Pinned in Task 1 by the existing double-tap test, now on the lane.
- **Keyboard and screen reader.**
  The lane button is in the tab order and is named; the help button is still reachable by Tab.
  Pinned in Task 1 (keyboard) and Task 3 (help button).

---

### Task 1: Own lane is a target; the hand loses Play

**Files:**
- Modify: `apps/mille-bornes-web/src/screens/GameScreen.tsx` (around `laneTarget`, lines 243–258, and the `<Hand onPlay>` prop, line 298)
- Modify: `apps/mille-bornes-web/src/table/Hand.tsx` (remove `onPlay` and the Play button)
- Modify: `apps/mille-bornes-web/src/screens/GameScreen.test.tsx`
- Modify: `apps/mille-bornes-web/src/table/Hand.test.tsx`

**Interfaces:**
- Consumes: `Targets` from `playController.mts` (`Immediate` has `command: PlayerCommand`);
  `view.me.team: TeamIndex`;
  `TeamRow`'s `onPlayHere: Option<() => void>` (unchanged).
- Produces: `HandProps` without `onPlay`.
  `laneTarget(team: TeamIndex): Option<() => void>` in `GameScreen` now returns the sender of the `Immediate` command for `view.me.team`, and still the attack's sender for a `Choose` team.

- [ ] **Step 1: Update the tests to the new behavior (they fail first).**
  In `GameScreen.test.tsx`, every `screen.getByRole("button", { name: "Play" })` that plays a card becomes `within(lane(0)).getByRole("button", { name: "Play on Team 1" })`
  (Ann is on Team 1, `lane(0)`; the sites are at lines 431, 507, 578, 884, 894, 933, 1068, 1088, 1166).
  Each `queryByRole("button", { name: "Play" })` that expects no Play (lines 759, 910, 1013) becomes a check on the relevant lane:
  `expect(within(lane(0)).queryByRole("button")).not.toBeInTheDocument()`.
  Add three tests in `describe("playing a card")`:
  - `"offers a card with no target on the viewer's own lane only"`:
    pick `50 miles`; `within(lane(0))` has `Play on Team 1`; `within(lane(1)).queryByRole("button")` is absent; `screen.queryByRole("button", { name: "Play" })` is absent.
  - `"offers no Play on any lane for a card with no play"`:
    pick `Roll` (dimmed); no `Play on …` button anywhere; `Discard` is there.
  - `"plays a Coup Fourré from the own lane in the hazard window"`: the existing test at line 1166, now clicking `Play on Team 1`, still expecting `{ type: "CoupFourre", card: "Puncture Proof" }`.
  In `Hand.test.tsx`:
  delete `onPlay` from `showHand`'s props, delete `describe("the Play button")`,
  and in `describe("the buttons column")` delete both tests
  (Task 3 replaces that block; for now delete the whole block so the file compiles).
  Remove the `onPlay` references in `"explains the picked-up card without playing or tapping it"`
  (keep its `onTap` assertion) and `"is there only while a card is picked up, with or without Play"`
  (rename it `"is there only while a card is picked up"` and drop its Play assertion).

- [ ] **Step 2: Run the tests and see them fail.**
  Run: `npm run test -w @repo/mille-bornes-web -- GameScreen Hand`
  Expected: type errors or FAIL on the missing `Play on Team 1` buttons.

- [ ] **Step 3: Implement.**
  In `GameScreen.tsx`, delete `play` (lines 243–245) and the `onPlay={play}` prop.
  Change `laneTarget` so that, for `picked`:
  `Choose` keeps its team lookup;
  `Immediate` returns `sender(t.command)` when `team === view.me.team`, else none;
  `None` returns none.
  In `Hand.tsx`, remove `onPlay` from `HandProps` and the destructuring, and the Play `<button>` (keep the ❓ button where it is for now, inside `.hand-actions`).
  Update the JSDoc of `Hand` to drop "can show a Play button".

- [ ] **Step 4: Run the tests and see them pass.**
  Run: `npm run test -w @repo/mille-bornes-web -- GameScreen Hand`
  Expected: PASS.
  Then `npm run type-check -w @repo/mille-bornes-web` passes (the old `.lane-target` CSS still works for the lane button).

- [ ] **Step 5: Commit.**

```bash
git add apps/mille-bornes-web/src
git commit -m "feat(web): play a card with no target by tapping your own lane"
```

---

### Task 2: The whole lane is the button

**Files:**
- Modify: `apps/mille-bornes-web/src/table/TeamRow.tsx` (the button at lines 149–157)
- Modify: `apps/mille-bornes-web/src/styles.css` (`.lane-target`, lines 1072–1086; add `.lane-target-label`)
- Modify: `apps/mille-bornes-web/src/table/TeamRow.test.tsx` (the `as a target` block, line 211)

**Interfaces:**
- Consumes: `onPlayHere: Option<() => void>` (unchanged).
- Produces: markup `<button class="lane-target"><span class="lane-target-label">Play on Team N</span></button>`, still inside `.team-body`.
  CSS: `.lane-target` fills `.team-row` (`position: absolute; inset: 0`) with no fill or border.
  `.lane-target-label` is the old look: primary pill, 4rem wide, at the inline start, centered vertically.

- [ ] **Step 1: Write the failing tests** in `as a target`:
  - `"has one button, named Play on <team>, whose label is its only text"`:
    `screen.getByRole("button", { name: "Play on Team 2" })` has class `lane-target`
    and `textContent` `"Play on Team 2"`, and contains a `.lane-target-label`.
  - `"sends nothing for a press that has not been released"`:
    `fireEvent.pointerDown` and `fireEvent.pointerMove` on the button do not call `onPlayHere`;
    `fireEvent.click` does, once.

- [ ] **Step 2: Run them and see them fail.**
  Run: `npm run test -w @repo/mille-bornes-web -- TeamRow`
  Expected: FAIL (no `.lane-target-label`).

- [ ] **Step 3: Implement.**
  `TeamRow.tsx`: wrap the label text in `<span className="lane-target-label">`; the button's classes become just `lane-target`.
  `styles.css`, replacing the `.lane-target` rule and its comment's lane sentence:
  `.lane-target` is `position: absolute; inset: 0; display: flex; align-items: center; padding: 0 var(--space-2); border: 0; border-radius: inherit; background: transparent; cursor: pointer; touch-action: manipulation`,
  `.lane-target:active` gets `background: rgb(28 46 128 / 12%)`,
  `.lane-target:focus-visible` gets `outline: 3px solid var(--color-text); outline-offset: -3px`.
  `.lane-target-label` is `inline-size: 4rem; padding: var(--space-1); border: 2px solid var(--color-accent); border-radius: 0.5rem; background: var(--color-accent); color: var(--color-on-accent); font-size: 0.75rem; font-weight: 600; text-align: center`.
  (`.team-row` is already `position: relative`; `.team-body` is not positioned, so `inset: 0` reaches the row.)
  The row's own lane contents stay visible: the button has no fill.

- [ ] **Step 4: Run the tests and see them pass.**
  Run: `npm run test -w @repo/mille-bornes-web`
  Expected: PASS, including every `GameScreen` test from Task 1.

- [ ] **Step 5: Commit.**

```bash
git add apps/mille-bornes-web/src
git commit -m "feat(web): the whole lane is the tap target for a picked-up card"
```

---

### Task 3: A hand of only cards; the help button hidden until focused

**Files:**
- Modify: `apps/mille-bornes-web/src/table/Hand.tsx` (the `hand-actions` wrapper and the ❓ button)
- Modify: `apps/mille-bornes-web/src/styles.css` (`.hand`, `@container (max-width: 20rem) .hand`, `.hand-label`, `.hand-actions`)
- Modify: `apps/mille-bornes-web/src/table/Hand.test.tsx`

**Interfaces:**
- Consumes: `HandProps` from Task 1.
- Produces: no `.hand-actions` element.
  When a card is picked up, the ❓ button is a direct child of `.hand` after `.cards`, with class `button hand-help` and the same ❓ and "What's this?" children.
  It is clipped away like `.visually-hidden` until `:focus`, then shown at the top-end corner of the hand, out of the flow.

- [ ] **Step 1: Write the failing tests** in `Hand.test.tsx`, replacing the removed `buttons column` block:
  - `"has no buttons column, empty or otherwise"`:
    `container.querySelector(".hand-actions")` is null with nothing picked and with a card picked.
  - `"puts What's this? after the cards, not in a column"`:
    with a card picked, `container.querySelector(".cards")!.nextElementSibling` is the button named `What's this?`, with class `hand-help`.
  - `"can be reached with Tab and shows when it has focus"`:
    `userEvent.tab()` past the card buttons reaches `What's this?` (it has focus);
    the button has class `hand-help` throughout
    (jsdom has no layout, so its visibility is checked in Task 4's e2e).
  Keep `"shows a question mark, hidden from assistive tech, and is named What's this?"` and `"gets the focus back when the help closes with Escape or Close"` unchanged.

- [ ] **Step 2: Run them and see them fail.**
  Run: `npm run test -w @repo/mille-bornes-web -- Hand`
  Expected: FAIL (`.hand-actions` still there).

- [ ] **Step 3: Implement.**
  `Hand.tsx`: remove the `<div className="hand-actions">` wrapper and its comment; render the ❓ button as `{picked.isSome ? <button className="button hand-help" …/> : null}` right after the `<ul>`.
  Update the JSDoc: the hand has no buttons column; the help button is hidden until focused.
  `styles.css`:
  - `.hand` loses `display: grid`, `grid-template-columns`, `column-gap` and `align-items`; it stays sticky with the same padding, radius, background and shadow.
  - `.hand-label` loses `grid-column`.
  - Delete the `@container (max-width: 20rem) .hand` rule and its comment: it existed so four cards fit beside the column, and without the column it no longer buys a card (five cards need 296px).
  - Delete `.hand-actions` and `.hand-actions .button`.
  - Add `.hand-help` with the `.visually-hidden` clipping (`position: absolute; overflow: hidden; width: 1px; height: 1px; margin: -1px; clip-path: inset(50%)`), and `.hand-help:focus` that undoes it:
    `inset-block-start: var(--space-1); inset-inline-end: var(--space-1); width: auto; height: auto; margin: 0; clip-path: none; z-index: 2`.
    The `.hand` is `position: sticky`, so it is the containing block.
  Add the one-line comment `/* shortcut: overlaps the first row of cards while focused, shown only to keyboard users */` on `.hand-help:focus`.

- [ ] **Step 4: Run the tests and see them pass.**
  Run: `npm run test -w @repo/mille-bornes-web`
  Expected: PASS.
  Then `npm run lint -w @repo/mille-bornes-web` and `npm run type-check -w @repo/mille-bornes-web` pass.

- [ ] **Step 5: Commit.**

```bash
git add apps/mille-bornes-web/src
git commit -m "feat(web): the hand is only cards; the help button shows on focus"
```

---

### Task 4: End-to-end harness, README, full check

**Files:**
- Modify: `apps/mille-bornes-web/e2e/support/game.ts` (`takeTurn`, lines 202–231)
- Modify: `apps/mille-bornes-web/e2e/layout.spec.ts` (`checkTargets`, lines 108–170; the hazard-window comment at lines 100–102 and 133–139)
- Modify: `apps/mille-bornes-web/README.md` (lines 56–59)

**Interfaces:**
- Consumes: the lane button from Task 2 (`.lane-target`, name `/^Play on Team \d$/u`), the `.hand-help` button from Task 3.
- Produces: nothing for later tasks.

- [ ] **Step 1: Update `takeTurn`.**
  Remove `play` and its docs ("then its Play or lane button"):
  the target is `lanes.first()` when `!discardOnly && await lanes.count() > 0`, else Discard.
  Tap the lane at its centre of the part above the hand (Playwright's `tap()` default is the element's centre, which can be under the sticky hand on a short screen): pass `position` computed from the lane's box and the hand's top, i.e. the middle of `[max(box.y, 0), min(box.y + box.height, handTop)]`.

- [ ] **Step 2: Update `checkTargets`.**
  A lane button is hit-tested at the centre of its visible slice (between the screen top and the hand's top), not at its centre;
  a `.lane-target` whose slice is under 24px high is a problem;
  the old "centre on screen" filter goes.
  The "hazard window has no Discard, Play is in the hand" comments become "the counter is played on the own lane".
  If the 320 × 568, three-team run shows the own lane out of reach after a pick,
  stop and report it to the user instead of loosening the probe.

- [ ] **Step 3: Add the help-button check** to `layout.spec.ts`
  (a new `test("the What's this? button is hidden until it has the focus", …)` at 390 × 844, `phone`):
  start a game with robots, wait for the player's turn, tap a card;
  `.hand-help` has a bounding box of at most 1 × 1;
  `await help.focus()`; its box is at least 24 × 24 and lies inside `.hand`.

- [ ] **Step 4: Update the README** (lines 56–59): the sentence becomes:
  `A long press on a card explains it,` / `and so does the ❓ button (named **What's this?**),` / `which shows only when a keyboard focuses it.`
  (semantic line breaks).
  Add one sentence near line 44: a card is played by tapping the lane it lands on, your own for most cards;
  the whole lane is the target.

- [ ] **Step 5: Run everything.**
  Run (PowerShell, repository root): `npm run all && npm run type-check`
  Expected: all pass.
  Run: `npm run e2e -w @repo/mille-bornes-web` (needs Playwright's Chromium; see the README).
  Expected: all pass, including `layout.spec.ts`.
  If e2e cannot run here, say so in the report; do not call the change verified.

- [ ] **Step 6: Commit.**

```bash
git add apps/mille-bornes-web
git commit -m "test(web): end-to-end plays by lane; docs for the roomier hand"
```
