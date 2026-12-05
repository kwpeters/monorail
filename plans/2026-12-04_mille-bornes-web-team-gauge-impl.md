# Mille Bornes web: a car-style gauge for each team, implementation plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task.
> Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Each team lane shows one car-style gauge (240 degrees, 8:00 to 4:00) with a "TEAM N" nameplate, in place of the miles column, the progress bar and the number-only title.

**Architecture:** A new `TeamGauge` component renders the dial (a `role="progressbar"` with the miles as text and CSS-drawn ring, notches and checkered finish) and, beside it, the nameplate `<h2>`.
Two small pure helpers compute the fill percent and the notch angles.
`TeamRow` uses the gauge instead of the old pieces; the rest of the lane is unchanged.

**Tech Stack:** React 18, Vitest + Testing Library (`npm run test -w @repo/mille-bornes-web`), Playwright (`npm run e2e -w @repo/mille-bornes-web`, which builds first), plain CSS in `apps/mille-bornes-web/src/styles.css`.

**Spec:** `plans/2026-12-04_mille-bornes-web-team-gauge.md` (mockups: `.superpowers/brainstorm/94-1796427600/content/team-gauge-v4b.html`, idea F1; the folder is git-ignored but is on disk)

## Global Constraints

- Follow `AGENTS.md`:
  two blank lines after imports and between test blocks,
  a blank line after the opening and before the closing of a `describe()`,
  JSDoc with `@param` and `@returns` on exported functions, comments wrapped at 80 columns,
  tests named `baseName.test.mts` / `.test.tsx`.
- The gauge is `role="progressbar"` with `aria-label` `"Team N miles"`, `aria-valuemin` 0, `aria-valuemax` the trip, `aria-valuenow` the miles, `aria-valuetext` `"<miles> of <trip> miles"` (trip with `toLocaleString("en-US")`, as today).
- The nameplate is an `<h2>` outside the dial (a progress bar's children are presentational); the lane's `<section>` is labelled by it.
- Real text only: "TEAM N" (text "Team N" shown in capitals by CSS), the miles and "of 700". Never only a drawing or a color.
- The dial carries `data-anim-anchor="team-N-card"` (card flights land on it); the existing `.miles-number`, `.miles-of` and `.team-name` class names stay.
- Dial 64px (4rem), ring 7px, texts at 10px (0.625rem) for "of 700" and the nameplate, in `rem`.
- Every mark on the dial (notch, start, finish) is placed at the top of the dial and rotated about the dial's centre with `transform-origin`: no trigonometry in CSS.
- No image files. No change to the server, `packages/`, the pills, the status chips, the turn marking or the whole-lane Play button.

## Review Focus

- **A 1,000-mile game** (four or more players): nine notches, "of 1,000", four-digit miles inside the ring.
  Pinned in Task 1 by notch and text tests, and in Task 2 by looking at four seats.
- **Zero miles and miles past the trip** (the gauge must not overflow or go negative).
  Pinned in Task 1 by `gaugePercent` tests.
- **Assistive technology:** the gauge is named "Team N miles" with its value, and the heading is not inside it.
  Pinned in Tasks 1 and 2.
- **Four players with long names at 320px:** no sideways scroll, pills wrap, the dial keeps its size.
  Pinned in Task 2 by the existing 320px layout e2e test and by looking.
- **A targeted lane:** the "Play on Team N" label sits over the dial and nothing spills.
  Pinned in Task 2 by looking at a picked-up card, and by the existing `checkTargets` e2e probe.

---

### Task 1: The gauge component

**Files:**
- Create: `apps/mille-bornes-web/src/table/gaugeMath.mts`
- Create: `apps/mille-bornes-web/src/table/gaugeMath.test.mts`
- Create: `apps/mille-bornes-web/src/table/TeamGauge.tsx`
- Create: `apps/mille-bornes-web/src/table/TeamGauge.test.tsx`

**Interfaces:**
- Consumes: `TeamIndex` from `@repo/mille-bornes-core/ids`; `teamLabel(team: TeamIndex): string` from `../text/teamName.mjs` ("Team 1" for index 0).
- Produces:
  - `gaugePercent(miles: number, trip: number): number` — the share of the trip, 0 to 100, rounded to 2 decimals, capped at 100.
  - `gaugeNotches(trip: number): ReadonlyArray<number>` — the angles in degrees (0 up to 360, clockwise from the top, rounded to 1 decimal) of one notch per 100 miles below the trip: `ceil(trip / 100) - 1` notches, notch `k` (1-based) at `(240 + 240 × 100k / trip) mod 360`.
  - `TeamGaugeProps { team: TeamIndex; miles: number; trip: number; titleId: string }`.
  - `TeamGauge(props: TeamGaugeProps): ReactElement` renders
    `.gauge-box` containing
    `.gauge` (`role="progressbar"`, the aria attributes above, `data-anim-anchor={`team-${team}-card`}`, inline custom property `--p` = `gaugePercent(...)`) holding
    `.gauge-arc`, one `<i className="gauge-tick">` per notch (inline `--a` = `"<angle>deg"`), `<i className="gauge-start">`, `<i className="gauge-finish">`,
    and `.gauge-read` with `<span className="miles-number">{miles}</span>` and `<span className="miles-of">{`of ${tripText}`}</span>`;
    then, as a sibling of `.gauge`, `<h2 id={titleId} className="team-name">{teamLabel(team)}</h2>`.

- [ ] **Step 1: Write the failing tests.**
  `gaugeMath.test.mts`:
  - `gaugePercent`: `(0, 700)` is 0; `(385, 700)` is 55; `(125, 700)` is 17.86; `(800, 700)` is 100; `(0, 1000)` is 0.
  - `gaugeNotches(700)` equals `[274.3, 308.6, 342.9, 17.1, 51.4, 85.7]`.
  - `gaugeNotches(1000)` equals `[264, 288, 312, 336, 0, 24, 48, 72, 96]`.
  - `gaugeNotches(100)` and `gaugeNotches(50)` equal `[]`.
  `TeamGauge.test.tsx` (use `team()` from `../testing/viewFixtures.mjs` for the index):
  - `"is a progress bar named for the team"`: `getByRole("progressbar", { name: "Team 3 miles" })` has min 0, max 700, now 125 and `aria-valuetext` `"125 of 700 miles"`; with trip 1000 and miles 385 the text is `"385 of 1,000 miles"` and max 1000.
  - `"shows the miles and the trip as text"`: `.miles-number` is `"125"`, `.miles-of` is `"of 700"`; with trip 1000, `.miles-of` is `"of 1,000"`.
  - `"has the team's name as a heading outside the dial"`: `getByRole("heading", { level: 2, name: "Team 3" })` has the given `titleId` and `dial.contains(heading)` is false.
  - `"anchors the dial for the card flights"`: the dial has `data-anim-anchor` `"team-2-card"` for team index 2.
  - `"fills in proportion to the trip"`: `dial.style.getPropertyValue("--p")` is `"55"` for 385 of 700, and `"100"` for 800 of 700.
  - `"has a notch for every 100 miles below the trip"`: 6 elements `.gauge-tick` for 700 and 9 for 1000, each with `--a` equal to `"<angle>deg"` from `gaugeNotches`.

- [ ] **Step 2: Run them and see them fail.**
  Run: `npm run test -w @repo/mille-bornes-web -- gaugeMath TeamGauge`
  Expected: FAIL (modules missing).

- [ ] **Step 3: Implement** `gaugeMath.mts` and `TeamGauge.tsx` to the signatures above.
  Inline custom properties in React need a cast to `CSSProperties`.
  Add a JSDoc to every export.

- [ ] **Step 4: Run the tests and see them pass.**
  Run: `npm run test -w @repo/mille-bornes-web && npm run lint -w @repo/mille-bornes-web && npm run type-check -w @repo/mille-bornes-web`
  Expected: PASS.

- [ ] **Step 5: Commit.**

```bash
git add apps/mille-bornes-web/src
git commit -m "feat(web): a team gauge component with its fill and notches"
```

---

### Task 2: The lane uses the gauge

**Files:**
- Modify: `apps/mille-bornes-web/src/table/TeamRow.tsx` (the `.miles` block, the `.team-head` row and the `.bar`)
- Modify: `apps/mille-bornes-web/src/table/TeamRow.test.tsx` (the `the team name and miles` block, line 37; the `anchors` test, line 278)
- Modify: `apps/mille-bornes-web/src/styles.css` (`.miles`, `.miles-number`, `.miles-of`, `.team-head`, `.team-name`, `.bar`; add the gauge rules)
- Modify: `plans/2026-12-04_mille-bornes-web-team-gauge.md` (status)

**Interfaces:**
- Consumes: `TeamGauge`, `TeamGaugeProps` from `./TeamGauge.js` (Task 1).
- Produces: a lane that is `TeamGauge` then `.team-body` (the players list, then the status chips, then the Play button when targeted).

- [ ] **Step 1: Write the failing tests** in `TeamRow.test.tsx`.
  Replace the tests `"names the team by its number only; …"`, `"shows just the number, …"` and `"has the players on the same row as the number"` with:
  - `"names the team on a nameplate beside the dial"`: the level-2 heading has text `/^Team 1$/` and is not inside the progress bar; `getByRole("region", { name: "Team 2" })` exists for team index 1.
  - `"has no row for the number and no separate progress bar row"`: `container.querySelector(".team-head")` and `container.querySelector(".bar")` are null; there is exactly one progress bar; the first element child of `.team-body` is the players list.
  Keep `"does not mark the viewer's own pill"` and the miles, trip and progress bar tests as they are.
  In `"anchors the lane's card slot …"`, query `.gauge` instead of `.miles`.

- [ ] **Step 2: Run them and see them fail.**
  Run: `npm run test -w @repo/mille-bornes-web -- TeamRow`
  Expected: FAIL (the lane still has `.miles`, `.team-head` and `.bar`).

- [ ] **Step 3: Implement `TeamRow`.**
  Render `<TeamGauge team={team.index} miles={miles} trip={trip} titleId={titleId} />` where the `.miles` column was;
  inside `.team-body` drop the `.team-head` wrapper and the number `<h2>` (the players `<ul>` is now its first child) and drop the `.bar`.
  Remove the now unused imports and `tripText` if nothing else uses them.
  Update the JSDoc of `TeamRow`.

- [ ] **Step 4: Write the CSS** in `styles.css`.
  Delete `.miles`, `.team-head`, `.team-head .players`, `.bar` and `.bar > i`; keep `.team-body`.
  Add these rules, with the mockup's values:
  - `.gauge-box`: `position: relative; flex-shrink: 0; inline-size: 4rem; block-size: 4rem;`
  - `.gauge`: `position: absolute; inset: 0;`
  - `.gauge-arc`: `position: absolute; inset: 0; border-radius: 50%;` with
    `background: conic-gradient(from 240deg, #1e7a34 0 calc(var(--p) * 2.4deg), #dee2e6 0 240deg, transparent 0);`
    and a ring mask `radial-gradient(farthest-side, transparent calc(100% - 7px), #000 calc(100% - 6.5px))` (`-webkit-mask` and `mask`).
  - `.gauge-tick`: `position: absolute; left: 50%; top: 0; inline-size: 2px; block-size: 7px; margin-inline-start: -1px; background: #ffffff; transform-origin: 50% 2rem; transform: rotate(var(--a));`
  - `.gauge-start`: `position: absolute; left: 50%; top: -1px; inline-size: 2px; block-size: 9px; margin-inline-start: -1px; background: #212529; transform-origin: 50% calc(2rem + 1px); transform: rotate(240deg);`
  - `.gauge-finish`: the same position with `inline-size: 9px; block-size: 9px; margin-inline-start: -4.5px; transform: rotate(120deg);` and a checkered fill `repeating-conic-gradient(#212529 0 25%, #ffffff 0 50%) 0 0 / 4.5px 4.5px` with `outline: 1px solid #212529`.
  - `.gauge-read`: `position: absolute; inset: 0; display: flex; flex-direction: column; align-items: center; justify-content: center; padding-block-end: 9px; line-height: 1;`
  - `.miles-number`: `font-size: 1.05rem; font-weight: 700;` and `.miles-of`: `font-size: 0.625rem; color: var(--color-text-soft);`
  - `.team-name` (the nameplate): `position: absolute; left: 50%; bottom: 1px; transform: translateX(-50%); margin: 0; padding: 0 5px; border-radius: 3px; background: #212529; color: #ffffff; font-size: 0.625rem; font-weight: 800; letter-spacing: 0.14em; line-height: 1.1; text-transform: uppercase; white-space: nowrap;`
  Add a comment above the gauge rules: the dial sweeps 240 degrees from 8:00 over the top to 4:00, `--p` is the percent of the trip, and the marks are rotated about the dial's centre.
  If the CSS linter rejects `mask` or `conic-gradient`, use the same disable-comment convention as the `env()` rules in this file and say so in the commit message.
  Tidy the numbers if a look at the result (Step 6) calls for it.

- [ ] **Step 5: Run the unit tests, lint and type-check.**
  Run: `npm run test -w @repo/mille-bornes-web && npm run lint -w @repo/mille-bornes-web && npm run type-check -w @repo/mille-bornes-web`
  Expected: PASS.

- [ ] **Step 6: Look at it.**
  With a throwaway Playwright spec in `apps/mille-bornes-web/e2e` (delete it afterwards; take screenshots into the session scratchpad),
  at 320 x 568 and 390 x 844 show: a four-seat game with long names (a 1,000-mile trip: nine notches, "of 1,000"),
  a two-seat game, and a lane with a card picked up (the Play label over the dial).
  Read the screenshots: the arc runs 8:00 to 4:00 with the gap at the bottom, the nameplate reads "TEAM N" in the gap, nothing spills sideways, the lane is not taller than it needs to be.
  Fix what looks wrong before the next step.

- [ ] **Step 7: Run the end-to-end suite.**
  Run: `npm run e2e -w @repo/mille-bornes-web`
  Expected: all pass (`reconnect.spec.ts` reads `.team-name` text, `layout.spec.ts` checks no sideways scroll and the targets).
  The 320px hazard test is known to flake in the waiting room (it also fails on the original commit); rerun it before blaming this change.
  If the suite cannot run here, say so and do not call the change verified.

- [ ] **Step 8: Update the docs.**
  Change `Status: design, awaiting approval.` to `Status: done.` in `plans/2026-12-04_mille-bornes-web-team-gauge.md`.
  The README does not describe the lanes, so it needs nothing unless Step 6 shows otherwise.

- [ ] **Step 9: Run everything and commit.**
  Run (repository root): `npm run all && npm run type-check`
  Expected: exit 0.

```bash
git add apps/mille-bornes-web plans
git commit -m "feat(web): a car-style gauge labels each team and shows its miles"
```
