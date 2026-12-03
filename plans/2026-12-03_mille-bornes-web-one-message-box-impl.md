# Mille Bornes web: one message box at the top, implementation plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task.
> Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** The top bar (the instruction) and the last-move line become one box at the top: the instruction on its first row, the last move on a second row in the same tone.

**Architecture:** `LastMove` gains a `tone` prop and the bar's tone class, so it can take the bar's color.
`GameScreen` moves it out of the table body into the top slot, under a new `.top-message` wrapper that keeps the hazard banner covering only the bar.
CSS joins the two into one rounded box.

**Tech Stack:** React 18, Vitest + Testing Library (`npm run test -w @repo/mille-bornes-web`), Playwright (`npm run e2e -w @repo/mille-bornes-web`, which builds first), plain CSS in `apps/mille-bornes-web/src/styles.css`.

**Spec:** `plans/2026-12-03_mille-bornes-web-one-message-box.md`

## Global Constraints

- Follow `AGENTS.md`:
  two blank lines after imports and between test blocks,
  a blank line after the opening and before the closing of a `describe()`,
  JSDoc on exported functions, comments wrapped at 80 columns.
- The instruction stays alone in its own `<p class="top-bar" aria-live="polite">`.
  Unit tests (`[aria-live='polite'].top-bar`) and the e2e harness (`.top-bar` text) read it.
- The last move stays a `<p class="last-move" role="status">`: two live regions, as now.
- Both rows keep their reserved heights:
  the bar three lines (four at 320px beside the menu button),
  the last move two lines.
- White text on every tone, at least 4.5:1 contrast.
- No change to `topBarMessage()`, `pickLastMove()`, `describeEvent()`, the hazard banner's content or the menu button.
- Nothing may move when a message changes, a card is picked up, or a hazard window opens.

## Review Focus

- **The hazard banner must still cover exactly the bar, not the last-move row.**
  Pinned in Task 2 by the e2e `spill` check measured against `.top-message`.
- **A long name wrapping to two lines in the last-move row must not change the box's height at 320px.**
  Pinned in Task 2 by adding `.top-slot` to the e2e stability measurements.
- **Race over and game over show no last-move row** (no stale "Good luck!" under their summary).
  Pinned in Task 2 by a `GameScreen` test.
- **The menu button sits over the bar's first row, not over the last-move row, and stays a 44 x 44 target.**
  Pinned by the existing e2e menu tests, which must stay green.
- **Contrast of the second row on the green, blue and red tones.**
  Pinned in Task 2 by computing the ratios and writing the lowest into the CSS comment (must be at least 4.5).

---

### Task 1: The last move takes the bar's tone

**Files:**
- Modify: `apps/mille-bornes-web/src/table/TopBar.tsx` (export `toneClass`)
- Modify: `apps/mille-bornes-web/src/table/LastMove.tsx`
- Modify: `apps/mille-bornes-web/src/table/LastMove.test.tsx`
- Modify: `apps/mille-bornes-web/src/screens/GameScreen.tsx` (the `<LastMove>` call, around line 295)

**Interfaces:**
- Consumes: `TopBarTone` from `../text/phaseHint.mjs`; `message.tone` in `GameScreen` (the `TopBarMessage` it already computes for `<TopBar>`).
- Produces: `toneClass(tone: TopBarTone): string` exported from `TopBar.tsx` (returns `"tone-green"`, `"tone-red"` or `"tone-blue"`, as now);
  `LastMoveProps` gains `tone: TopBarTone`, and the `<p>` gets `` `last-move ${toneClass(tone)}` ``.

- [ ] **Step 1: Write the failing tests** in `LastMove.test.tsx`.
  Every existing `render(<LastMove … />)` gains `tone="Waiting"`.
  Add `it("takes the tone class of the top bar", …)`:
  for each of `["MyTurn", "tone-green"]`, `["Alert", "tone-red"]`, `["Waiting", "tone-blue"]`, `["Info", "tone-blue"]`,
  render and expect `screen.getByRole("status")` to have class `last-move` and the given tone class.

- [ ] **Step 2: Run them and see them fail.**
  Run: `npm run test -w @repo/mille-bornes-web -- LastMove`
  Expected: type errors or FAIL (no tone class).

- [ ] **Step 3: Implement.**
  Export `toneClass` from `TopBar.tsx` with a JSDoc (`@param tone`, `@returns`).
  In `LastMove.tsx` import it and the `TopBarTone` type, add `tone` to `LastMoveProps` with a doc line,
  and build the class name as above.
  In `GameScreen.tsx` pass `tone={message.tone}` to `<LastMove>`.

- [ ] **Step 4: Run the tests and see them pass.**
  Run: `npm run test -w @repo/mille-bornes-web && npm run type-check -w @repo/mille-bornes-web`
  Expected: PASS.

- [ ] **Step 5: Commit.**

```bash
git add apps/mille-bornes-web/src
git commit -m "feat(web): the last move line takes the top bar's tone"
```

---

### Task 2: One box: the last move moves under the bar

**Files:**
- Modify: `apps/mille-bornes-web/src/screens/GameScreen.tsx` (the `<LastMove>` in `tableBody`, around line 295; the top slot, around line 353)
- Modify: `apps/mille-bornes-web/src/screens/GameScreen.test.tsx` (the last-move tests, around line 336; add the two below)
- Modify: `apps/mille-bornes-web/src/styles.css` (`.top-bar`, `.last-move`, `.top-slot`; add `.top-message`)
- Modify: `apps/mille-bornes-web/e2e/stability.spec.ts` (selectors at line 112; `menuCheck` at line 138)

**Interfaces:**
- Consumes: `LastMove` with `tone` (Task 1).
- Produces: markup
  `.top-slot` ⟶ `.top-message` (holds `<TopBar>` and `<HazardBanner>`), then `<LastMove>` (only in the phases that show the table body), then the menu.
  CSS: `.top-message { position: relative }` (the banner's containing block).

- [ ] **Step 1: Write the failing tests** in `GameScreen.test.tsx`, in the last-move `describe`:
  - `"is the second row of the box under the top bar, not between the teams and the piles"`:
    `show(playingScreen(viewForSeats(2)))`;
    `line()` (the status region) has `closest(".top-slot")` equal to `bar().closest(".top-slot")`;
    `bar().closest(".top-message")` exists and is not an ancestor of `line()`;
    `lane(0).nextElementSibling` is not `line()` (it is no longer between the lanes and the piles).
  - `"is not shown for race over or game over"`:
    `show(playingScreen(withPhase(viewForSeats(2), { kind: "RaceOver", result })))`
    (build `result` as the test at line 151 does) and expect `screen.queryByRole("status")` to be absent.
  Also in `stability.spec.ts`:
  add `["top-slot", ".top-slot"]` to the watched `selectors`;
  change `menuCheck`'s `slot` to `document.querySelector(".top-message")`
  and its doc/assertion text ("the banner stays over the message box") to say the bar.

- [ ] **Step 2: Run the unit tests and see them fail.**
  Run: `npm run test -w @repo/mille-bornes-web -- GameScreen`
  Expected: FAIL (no `.top-message`; the last move is still in the table body).

- [ ] **Step 3: Implement the markup** in `GameScreen.tsx`.
  Remove `<LastMove>` from `tableBody`.
  In the returned top slot, wrap `<TopBar>` and `<HazardBanner>` in `<div className="top-message">`,
  and render, after that wrapper and before the menu,
  `{body === tableBody ? <LastMove events=… view=… tone={message.tone} /> : null}`
  with the same `events` and `view` expressions it has now.
  (`tableBody` and `body` are in scope; keep the comment that says why `LastMove` is shown only with the table.)

- [ ] **Step 4: Implement the CSS** in `styles.css`.
  - `.top-message { position: relative; }`
    (and fix the `.top-slot` comment: the slot holds the box; the banner is laid over `.top-message`).
  - `.hazard-banner` keeps `position: absolute; min-block-size: 100%`; its containing block is now `.top-message`.
  - `.top-bar`: `border-radius: 0.5rem 0.5rem 0 0`.
  - `.last-move` becomes the second row:
    `border: 0; border-radius: 0 0 0.5rem 0.5rem; padding: var(--space-1) var(--space-3);`
    `color: #ffffff; font-size: 0.9rem; font-weight: 400; text-align: center;`
    and a darker band, `background-image: linear-gradient(rgb(0 0 0 / 22%), rgb(0 0 0 / 22%))`;
    it keeps `overflow-wrap: anywhere` and an equivalent two-line `min-block-size`
    (`calc(2 * 1.4 * 0.9rem + 2 * var(--space-1))`).
    Remove the yellow `border` and `background`.
  - `.last-move.tone-green`, `.tone-red`, `.tone-blue` set `background-color` to the same three colors as `.top-bar.tone-*`
    (write the three selectors once with the bar's, as `.top-bar.tone-green, .last-move.tone-green { … }`).
  - Under `.has-menu`, the menu button is over the bar only (it is `top: var(--menu-inset)` in `.top-slot`): check it does not reach the second row at 320px.
  Contrast: compute white on each tone's color with the overlay
  (each channel of the tone color × 0.78), for green, blue and red,
  with a one-off Node line, and write the lowest ratio in the comment on `.last-move`
  in the same style as the other contrast comments in this file; it must be at least 4.5.

- [ ] **Step 5: Run the unit tests and see them pass.**
  Run: `npm run test -w @repo/mille-bornes-web`
  Expected: PASS.
  Then `npm run lint -w @repo/mille-bornes-web` and `npm run type-check -w @repo/mille-bornes-web` pass.

- [ ] **Step 6: Look at it.**
  With a throwaway Playwright script in the scratchpad (not committed),
  open a game with robots at 320 x 568 and 390 x 844,
  take screenshots on your turn (green), while waiting (blue) and in a hazard window (red banner),
  and read them: one rounded box, the second row visibly darker, nothing under the menu button, no yellow left.
  Fix what looks wrong before the next step.

- [ ] **Step 7: Run the end-to-end suite.**
  Run: `npm run e2e -w @repo/mille-bornes-web`
  Expected: all pass, including `stability.spec.ts` (the new `top-slot` measurement and the banner `spill`) and `menu.spec.ts`.
  If one cannot run here, say so; do not call the change verified.

- [ ] **Step 8: Update the docs.**
  In `plans/2026-12-03_mille-bornes-web-one-message-box.md` change `Status: design, awaiting approval.` to `Status: done.`
  The README does not name the last-move line, so it needs nothing.

- [ ] **Step 9: Run everything and commit.**
  Run (repository root): `npm run all && npm run type-check`
  Expected: exit 0.

```bash
git add apps/mille-bornes-web plans
git commit -m "feat(web): one message box: the last move is the top bar's second row"
```
