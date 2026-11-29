# Game Options in the Waiting Room Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task.
> Steps use checkbox (`- [ ]`) syntax for tracking.
> Without those skills, follow "Process" under "Context for a fresh executor".

**Goal:** The organizer sets every game option (the length and the two draw rules) in the waiting room until the game starts,
"Start a new game" in the lobby takes no options,
and the lobby model holds the options in one `GameOptions` object.

**Architecture:** A new core module `gameOptions.mts` defines `GameOptions = { length, drawOptions }`.
`PendingGame`, `PendingView` and `PendingSummary` carry `options` instead of `length` and `drawOptions`,
and one pending command `SetOptions` replaces `SetLength`.
The running game's `GameConfig` keeps its flat fields: `readiness()` maps `options` onto them,
so the engine, saved running games and the classic replay pin do not change.

**Tech Stack:** TypeScript 6, Zod 4, depot `Option`/`Result`, Jasmine (core, server), tRPC 11, React 18.3 with Vitest and Testing Library (web), Playwright (web end-to-end).

**Spec:** `plans/2026-11-24_mille-bornes-2/design.md`, section "Game options in the waiting room"
(and "Draw options: replenish and draw from discard" for the draw rules themselves).
The owner's decisions are in the spec; the author's calls are listed there and can be vetoed.

## Progress

Update this table, and tick the step checkboxes,
in the same commit that completes each task (or in a docs commit right after it).
Status is `not started`, `in progress`, or `done (<short commit hashes>)`.

| Task                                              | Status         |
| ------------------------------------------------- | -------------- |
| 1. Core: `GameOptions` and `SetOptions`           | done (480964e) |
| 2. Server: hub, router, scripted client, README   | done (c63ba7d) |
| 3. Web: lobby form and the organizer's options    | done (68c134f) |
| 4. Web end-to-end: the helper and an options spec | done (dc26937) |
| 5. Docs and the full gate                         | done (7fdbc22) |
| Final review fixes                                | done (1a09087) |

**Resuming.**
Read the Progress table,
then run `git log --oneline` and look for the commit messages given in each task's last step;
a task whose commit exists is done even if the table lags.
Before starting the next task, confirm the tree is as green as the last done task leaves it
(the packages are consumed in order, so the full gate is red between Tasks 1 and 3 by design):

- after Task 1, core's test, lint, type-check and build pass;
- after Task 2, core's and the server's do too;
- from Task 3 on, the full gate (`npm run all && npm run type-check`) passes;
- from Task 4 on, `npm run e2e -w @repo/mille-bornes-web` passes too.

A task whose files are changed but not committed is in progress: finish it from its first unticked step.

## Context for a fresh executor

**The project.**
A multiplayer Mille Bornes card game for family parties.
Each player opens the game in a phone browser on the home network;
one Windows PC runs the server and shows a QR code to join.
Players gather in a **lobby**, one creates a game, and the others join it before it starts.

**The monorepo** (npm workspaces and Turborepo; the shell is PowerShell on Windows):

| Path                            | What it is                                                      |
| ------------------------------- | --------------------------------------------------------------- |
| `packages/mille-bornes-core`    | Pure engine, lobby model, schemas, views, robots; Jasmine       |
| `apps/mille-bornes-game-server` | Express, tRPC and SSE; `Hub` (lobby), `Table` (timers); Jasmine |
| `apps/mille-bornes-web`         | React and Vite; Vitest, Testing Library, Playwright e2e         |
| `packages/depot`                | Shared helpers: `Option`, `Result`, `pipe`                      |

Ignore the old projects `packages/mille-bornes-shared`, `packages/mille-bornes-engine` and `apps/mille-bornes-server`.

**Commands** (from the repo root):

- Gate: `npm run all && npm run type-check`.
  It must exit 0, with only the 2 known lint warnings in `mille-bornes-shared`.
- Per package (`<pkg>` is `@repo/mille-bornes-core`, `@repo/mille-bornes-game-server` or `@repo/mille-bornes-web`):
  `npm test -w <pkg>`, `npm run lint -w <pkg>`, `npm run type-check -w <pkg>`, `npm run build -w <pkg>`.
- One test file: `npm test -w @repo/mille-bornes-core -- src/gameOptions.test.mts`
  (the same form for the server; for the web run it from inside `apps/mille-bornes-web`:
  `npx vitest run src/screens/WaitingScreen.test.tsx`,
  because `npm test -w @repo/mille-bornes-web -- <file>` fails from the repo root).
- Web end-to-end: `npm run e2e -w @repo/mille-bornes-web` (builds first; one spec: append `-- gameOptions.spec.ts`).
  If Chromium is missing, run `npx playwright install chromium` once.
- Core and the server are consumed through `dist` at run time, while type-checks read their sources.
  **Run `npm run build -w <pkg>` after changing core or the server**,
  or the server and web tests run the old code
  (a new `SetOptions` then compiles but is refused at run time as malformed).

**Conventions** (from `AGENTS.md` and the owner's standing rules):

- `Option` and `Result` from depot in code; `null` only in wire and snapshot shapes. Never `if (opt)` on an `Option`.
- Zod schemas at the boundaries; Zod enums for string unions; `T`-prefixed type parameters.
- Two blank lines after imports and between members; JSDoc with `@param`/`@returns` on exports;
  comments wrapped at 80 columns; lines under 100 columns.
- Tests are `baseName.test.mts(x)`, one `describe` per module or class,
  one blank line inside each `describe`'s braces and two blank lines between blocks.
- Markdown: semantic line breaks (one sentence per line) and aligned tables.
- Commit messages are plain: **no trailer lines of any kind** (no `Co-Authored-By`, no model names).
  **Never push.**

**Process** (as used for `plan-5-draw-options.md`):
for each task, write the failing tests, run them and see them fail, implement, and run them green;
then lint, type-check and build the changed packages, and commit with the task's message.
Each task's diff gets an independent review before the next task starts,
and the whole branch gets a final review.
`packages/mille-bornes-core/src/classicReplay.test.mts` must pass after every task:
it replays seeded classic games and compares a hash of every state and event,
so any change to classic engine behavior or to the shape of a running game fails it.

**Glossary:**

- **Lobby:** the screen listing games that have not started, with "Start a new game".
- **Pending game:** a game that has not started (`PendingGame` in `pendingGame.mts`).
- **Organizer:** the player who created a pending game; only they may change it or start it.
- **Waiting room:** a pending game's screen; the organizer's is headed "Your game", a joiner's "Waiting room".
- **Running game:** a started game (`Game`, with its `GameConfig`); its options never change.
- **`DrawOptions`:** `{ replenish, drawFromDiscard }`; `drawFromDiscard` needs `replenish` (the link).
- **`GameOptions`:** `{ length, drawOptions }`, every option of a pending game (new in Task 1).

**Read first:**
`design.md` ("Game options in the waiting room", then "Draw options: replenish and draw from discard"),
`plan-5-draw-options.md` (house style, and Tasks 2, 8 and 11 for how the draw options were wired),
then `packages/mille-bornes-core/src/pendingGame.mts`, `pendingView.mts`, `drawOptions.mts`, `schemas.mts`,
`apps/mille-bornes-game-server/src/hub.mts` (`createGame`, `setLength`, `inGame`, `change`) and `router.mts`,
and `apps/mille-bornes-web/src/screens/LobbyScreen.tsx` and `WaitingScreen.tsx`.

**Verifying without a phone:**
the Playwright specs run Chromium with touch,
at 390 x 844 (`phone`) or 320 x 568 (`smallPhone`) from `apps/mille-bornes-web/e2e/support/phones.ts`;
each test starts its own server, and `openPhone()` opens one phone.

## Global Constraints

- **Classic mode and running games are unchanged.**
  `GameConfig`, `Game`, `PlayerView` and the engine keep `length` and `drawOptions` as they are,
  and `classicReplay.test.mts` passes after every task without edits.
- `readiness()` returns exactly `{ id, length, teams, drawOptions }`:
  the running game's config schema is strict, so any extra key would make saved running games fail to load.
- The link rule for the lobby lives in `validateGameOptions()`, which calls `validateDrawOptions()`.
  `gameOptionsSchema` checks the shape only, as `drawOptionsSchema` does.
- Core functions take the options explicitly (`createPending(id, organizer, options)`);
  only `Hub.createGame()` uses `defaultGameOptions`.
  Tests that relied on `classicDrawOptions` use `classicGameOptions`, so seeded fixtures do not move.
- Old pending snapshots (with `length`, with or without `drawOptions`) decode; new ones write `options`.
- A refused change changes nothing: no state, no screen, no save.
- Final gate: `npm run all && npm run type-check` exits 0 with only the 2 known `mille-bornes-shared` lint warnings,
  and `npm run e2e -w @repo/mille-bornes-web` passes.
- Plain commit messages, no trailers, never push.

## Review Focus

1. **An old pending snapshot that no longer loads**
   would silently drop a waiting game after the upgrade.
   Pinned by Task 1 (both old shapes) and Task 2 (through the snapshot store).
2. **An extra key in the running config** (for example `options` spread into `GameConfig`)
   saves fine and then fails to load after a restart.
   Pinned by Task 1's exact `readiness()` and `beginGame()` round-trip tests.
3. **The invalid link through any path**:
   the core command, the hub, the router and snapshot decoding all refuse `drawFromDiscard` without `replenish`,
   with the plain rejection text, and nothing changes.
   Pinned by Tasks 1 and 2.
4. **A change racing Start.**
   Each hub operation runs synchronously up to its save (`inGame()` then `change()` or `startGame()`),
   so operations apply in the order they reach the hub.
   A change that arrives after Start gets "The game has already started.",
   and the game keeps the options it started with.
   The organizer's phone cannot send both at once: the waiting room shares one in-flight guard.
   Pinned by Task 2.
5. **A non-organizer changing options** gets the `NotOrganizer` text, even with an invalid link.
   Pinned by Tasks 1 and 2.
6. **End-to-end timing.**
   The checkboxes show the server's state, so a tapped box flips only when the next screen arrives.
   Playwright's `uncheck()` fails on such a box; the helper taps and then waits.
   Pinned by Task 4.
7. **A stale whole-object change** (accepted, not tested):
   a second tap made after the first reply but before the new screen can undo the first change.
   The hub publishes before it replies, so the window is narrow; see the design note.

Options are public: every viewer's `PendingView` and `PendingSummary` carry the same `options`,
and the lobby's "Classic" chip reads `options.drawOptions` (Tasks 1 and 3).

---

### Task 1: Core: `GameOptions` and `SetOptions`

**Files:**
- Create: `packages/mille-bornes-core/src/gameOptions.mts`, `gameOptions.test.mts`
- Modify: `pendingGame.mts`, `pendingView.mts`, `schemas.mts`, `package.json` (an `exports` entry `./gameOptions` like `./drawOptions`),
  and the tests `pendingGame.test.mts`, `pendingView.test.mts`, `schemas.test.mts`

**Interfaces:**
- Produces:
  ```ts
  // gameOptions.mts
  interface GameOptions { readonly length: GameLength; readonly drawOptions: DrawOptions }
  const gameOptionsSchema: z.ZodType<GameOptions>;  // strictObject({ length: gameLengthSchema,
                                                    //   drawOptions: drawOptionsSchema }); shape only
  const defaultGameOptions: GameOptions;            // { length: "Quick", drawOptions: defaultDrawOptions }
  const classicGameOptions: GameOptions;            // { length: "Quick", drawOptions: classicDrawOptions }
  function validateGameOptions(o: GameOptions): Result<GameOptions, Rejection>;
  //   fails with validateDrawOptions()'s DrawFromDiscardNeedsReplenish

  // pendingGame.mts
  interface PendingGame { id; organizer; readonly options: GameOptions; seats }  // replaces length, drawOptions
  // PendingCommand: | { type: "SetOptions"; options: GameOptions }               // replaces SetLength
  function createPending(id: GameId, organizer: Seat, options: GameOptions): PendingGame;

  // pendingView.mts: PendingView and PendingSummary get `readonly options: GameOptions`
  //   in place of `length` and `drawOptions`.
  // schemas.mts: pendingCommandSchema's SetLength entry becomes
  //   z.strictObject({ type: z.literal("SetOptions"), options: gameOptionsSchema })
  ```
  - `applyPendingCommand` for `SetOptions`: `isWellFormed` checks `gameOptionsSchema.safeParse(c.options).success`;
    then a non-organizer gets `NotOrganizer` (checked before the link);
    then `validateGameOptions()`; then store a fresh copy of the options (as `copySeat()` does for seats).
  - `readiness()` builds `{ id: p.id, length: p.options.length, teams, drawOptions: p.options.drawOptions }`.
  - `pendingGameSchema` keeps one strict object (`id`, `organizer`, `options: gameOptionsSchema`, `seats`)
    behind `z.preprocess(upgradeOldPending, ...)`.
    The private `upgradeOldPending(json: unknown): unknown` turns a plain object that has `length` and no `options`
    into a new object with `options: { length, drawOptions: <its drawOptions, or classicDrawOptions> }` and without `length` and `drawOptions`;
    anything else passes through unchanged, and the input is never mutated.
    (One strict schema, not a union, so field-level error messages and the cheap size checks stay as they are.)
  - `checkSeats()` validates with `validateGameOptions(p.options)`.

- [x] **Step 1: Write the failing tests.**
  - `gameOptions.test.mts`:
    `"accepts every length with each of the three valid draw option pairs"`;
    `"refuses drawing from the discard pile without replenishing"` (error `{ reason: "DrawFromDiscardNeedsReplenish" }`);
    `"defaults to Quick with both draw options on"` and `"has a classic set with both draw options off"`;
    `gameOptionsSchema` `"refuses an unknown length, a missing drawOptions and an extra key"`
    and `"checks the shape only"` (the invalid link parses).
  - `pendingGame.test.mts` (every `createPending(..., classicDrawOptions)` becomes `classicGameOptions`):
    `"stores a copy of the given options"`;
    in `describe("SetOptions")`:
    `"sets the options for the organizer"`;
    `"refuses a player who is not the organizer, even with an invalid link"` (`NotOrganizer`, game unchanged);
    `"refuses drawing from the discard pile without replenishing"`;
    `"refuses malformed options"` (`options: null`, length `"Huge"`, an extra key, and the retired `{ type: "SetLength", length: "Full" }`, all `MalformedCommand`);
    `"gives the same game when the same options are set twice"`.
    `readiness`: `"maps the options onto the flat config and nothing else"`:
    `toEqual({ id, length: "Short", teams, drawOptions: { replenish: true, drawFromDiscard: false } })`.
    `beginGame`: `"starts a game whose config survives a snapshot round-trip"`:
    `decodeGame(encodeGame(game))` succeeds and its `config` equals the object above.
  - `pendingView.test.mts`:
    `"shows the same options to the organizer, a joiner and a stranger"` (each view's `options` equals `p.options`, and `"length" in view` is false);
    `"summarizes the options for the lobby list"`.
  - `schemas.test.mts`:
    `pendingCommandSchema` `"accepts SetOptions and refuses SetLength"`;
    `decodePendingGame`:
    `"round-trips a pending game and writes options, not length"`;
    `"decodes a pending game saved with length and drawOptions into options"` (`{ length: "Short", drawOptions: { replenish: true, drawFromDiscard: false } }`);
    `"decodes a pending game saved with length and no drawOptions with the classic draw options"`;
    `"refuses the invalid link in the old and the new shape"` (message contains `"needs the discard pile to replenish"`);
    `"refuses a pending game with both options and length"`;
    `"does not change the JSON it decodes"` (a deep copy taken before equals the input after).
- [x] **Step 2: Run `npm test -w @repo/mille-bornes-core`; expect the new tests to FAIL** (missing module and fields).
- [x] **Step 3: Implement** as in the Interfaces block, and update the JSDoc of `createPending` and `PendingCommand` (no more "the Quick length", "set the length").
- [x] **Step 4: Verify.**
  `npm test -w @repo/mille-bornes-core` passes, `classicReplay.test.mts` included;
  `npm run lint -w @repo/mille-bornes-core` and `npm run type-check -w @repo/mille-bornes-core` are clean;
  `npm run build -w @repo/mille-bornes-core` succeeds.
  The server and the web may fail type-check until Tasks 2 and 3.
- [x] **Step 5: Commit** `feat(core): game options in one object, set by one pending command`.

**Done when:** the core suite passes with the tests above;
no core source mentions `SetLength`;
`PendingGame`, `PendingView` and `PendingSummary` have `options` and no `length` or `drawOptions`.

### Task 2: Server: hub, router, scripted client, README

**Files:**
- Modify: `apps/mille-bornes-game-server/src/hub.mts`, `router.mts`, `scriptedPlayer.mts`, `README.md`
- Test: `hub.test.mts`, `router.test.mts`, `endToEnd.test.mts`, `snapshotStore.test.mts`, `app.test.mts`, `runningGames.test.mts`

**Interfaces:**
- Consumes: Task 1's `GameOptions`, `gameOptionsSchema`, `defaultGameOptions`, `classicGameOptions`, `createPending`.
- Produces:
  ```ts
  // Hub
  createGame(player: PlayerId): Promise<Result<void, string>>;
  //   createPending(GameId.create(), seat, defaultGameOptions); the validateDrawOptions check goes
  setOptions(player: PlayerId, options: GameOptions): Promise<Result<void, string>>;
  //   replaces setLength(): inGame(player, (g) => this.change(player, g, { type: "SetOptions", options }))
  // router
  //   lobby.createGame: authed.mutation(...) with no .input()
  //   pending.setOptions: authed.input(z.object({ options: gameOptionsSchema })), replaces pending.setLength
  // ScriptedPlayer
  createGame(options?: GameOptions): Promise<Result<void, string>>;
  //   lobby.createGame.mutate(), then, if options were given and the game was created,
  //   pending.setOptions.mutate({ options }); returns the first failure
  ```
  - In `hub.test.mts`, add `async function createClassic(h: Harness, player: PlayerId): Promise<void>`
    (`createGame(player)` then `setOptions(player, classicGameOptions)`, both `throwIfFailed()`),
    and use it for every `h.hub.createGame(x, classicDrawOptions)`, `startedGame()` included,
    except in the tests about `createGame()` itself.
    Without it, the games those tests start would silently use the draw step.
  - `app.test.mts` `newPendingGame()` calls `createGame(id)`;
    `runningGames.test.mts` and `snapshotStore.test.mts` pass `classicGameOptions` to `createPending`.

- [x] **Step 1: Write the failing tests.**
  - Hub, `describe("createGame()")`: `"opens the game with the default options"`;
    the old `"refuses drawing from the discard pile without replenishing"` and `"keeps the options in the waiting room and in the started game's config"` move to `setOptions()`.
  - Hub, `describe("setOptions()")`, replacing `setLength()`:
    - `"shows the options live in every Waiting screen and in the lobby list"`:
      Ann organizes, Bob joins, Cy watches the lobby;
      after Ann sets `{ length: "Full", drawOptions: { replenish: true, drawFromDiscard: false } }`,
      `waiting(await nextScreen(bobWatch)).options` and Cy's next lobby screen's `games[0].options` equal it.
    - `"refuses a player who is not the organizer and changes nothing"`: `errorOf` is `notOrganizer`; screens and `records(h)` are as before.
    - `"refuses drawing from the discard pile without replenishing and changes nothing"`:
      the text is `describeRejection({ reason: "DrawFromDiscardNeedsReplenish" })`; screens and `records(h)` are as before.
    - `"keeps the options in the started game's config"`: `config.length` is `"Short"`, `config.drawOptions` is replenish only.
    - `"refuses a change once the game has started"`: the text is `"The game has already started."` and the running config is unchanged.
  - Router:
    the authorization list replaces `pending.setLength` with `["pending.setOptions", (c) => c.pending.setOptions({ options: defaultGameOptions })]`;
    `"refuses malformed options as a bad request"` (length `"Huge"`, an extra key);
    `"opens a game with the default options when createGame is called"`;
    `"refuses drawing from the discard pile without replenishing with a plain message"`
    (the failed wire result carries `describeRejection(...)`);
    `"shows each game's options in the lobby list"` (three games, options set after creation).
  - Snapshot store: `"loads a pending game saved before game options with its length and the classic draw options"`
    (the saved `pending` has `length: "Short"` and no `options` or `drawOptions`; it loads with `options` `{ length: "Short", drawOptions: classicDrawOptions }`),
    next to the existing running-game half of that test.
  - End-to-end: `optionSets` becomes `Array<{ label: string; options?: GameOptions }>` with `classicGameOptions`;
    `seat(humans, robots, options?: GameOptions)` passes them to `createGame`,
    and before the start every human's latest Waiting screen has `pending.options` equal to `options ?? defaultGameOptions`.
- [x] **Step 2: Build core, run `npm test -w @repo/mille-bornes-game-server`; expect the new tests to FAIL.**
- [x] **Step 3: Implement**, and update `README.md`:
  the `lobby.createGame` row's input becomes `none`;
  a `pending.setOptions` row (`{ options }`, "The organizer sets the length and draw rules.") replaces `pending.setLength`;
  the paragraph under the table says that a new game starts with Quick and both draw options on,
  that `pending.setOptions` takes `{ length, drawOptions }` until the game starts,
  and drops "The options are fixed for the game."
- [x] **Step 4: Verify.**
  The server suite passes; lint and type-check of the server are clean;
  `npm run build -w @repo/mille-bornes-game-server` succeeds.
- [x] **Step 5: Commit** `feat(game-server): set the game options in the waiting room`.

**Done when:** the server suite passes with the tests above, including both whole-game runs;
no server source mentions `setLength` or `SetLength`;
`lobby.createGame` has no input.

### Task 3: Web: lobby form and the organizer's options

**Files:**
- Modify: `apps/mille-bornes-web/src/screens/LobbyScreen.tsx`, `WaitingScreen.tsx`, `LobbyScreen.test.tsx`, `WaitingScreen.test.tsx`
- Modify: `src/testing/fakeApi.mts`, `src/testing/pendingFixtures.mts`, `src/App.test.tsx` (its `PendingSummary` literal), `src/styles.css` (only if the moved fieldset needs it)

**Interfaces:**
- Consumes: Tasks 1 and 2 (`PendingView.options`, `pending.setOptions`, `lobby.createGame` with no input).
- Produces:
  ```tsx
  // WaitingScreen.tsx (moved from LobbyScreen.tsx, private, texts unchanged)
  interface DrawRulesProps {
      options:  DrawOptions;
      disabled: boolean;                        // the waiting room's busy flag
      onChange: (options: DrawOptions) => void;
  }
  function DrawRules(props: DrawRulesProps): ReactElement;
  //   replenish box disabled when disabled || options.drawFromDiscard; the other when disabled
  // fakeApi: createGame: Mock<() => Promise<unknown>>;
  //          setOptions: Mock<(input: { options: GameOptions }) => Promise<unknown>>  (pending.setOptions;
  //          replaces setLength)
  ```
  - `LobbyScreen`: remove `DrawRules`, its state and imports; the button calls `t.lobby.createGame.mutate()`;
    the "Classic" chip and the length chip read `game.options`.
  - `OrganizerRoom`: after the heading, a `<section>` labelled by an `<h3>` "Game options",
    holding the existing "Game length" buttons and `DrawRules`,
    both showing `pending.options` (no local copy) and disabled while `busy`.
    A new length sends `{ options: { ...pending.options, length } }` (only when it differs, as today);
    `DrawRules` sends `{ options: { ...pending.options, drawOptions } }`;
    both go through the existing `run()`, so its in-flight guard and error line apply.
    The length line stays under the section.
    The organizer's room does NOT repeat the draw rules as text (the owner's answer 1):
    only the joiner's room shows `describeDrawOptions()`.
  - `JoinerRoom`: the same two lines from `pending.options`; no controls.
  - `pendingFixtures.mts` keeps its `length?` and `drawOptions?` inputs
    and passes `{ length: length ?? "Quick", drawOptions: drawOptions ?? classicDrawOptions }` to `createPending`
    (the `SetLength` step goes).

- [x] **Step 1: Write the failing tests.**
  - `LobbyScreen.test.tsx`:
    `"has no game options on the create form"` (no group "Draw rules", no checkbox);
    `"starts a new game with no input"` (`expect(procs.createGame).toHaveBeenCalledExactlyOnceWith()`);
    delete the three tests that set draw options on the form;
    `"marks a classic game in the lobby list"` builds its rows with `options`.
  - `WaitingScreen.test.tsx`, organizer:
    - `"groups the length and the draw rules under Game options"` (`getByRole("region", { name: "Game options" })` holds the groups "Game length" and "Draw rules").
    - `"sends the whole options with a new length"`: from `{ length: "Full", drawOptions: defaultDrawOptions }`, tapping Short sends `{ options: { length: "Short", drawOptions: defaultDrawOptions } }`.
    - `"turns replenishing on with drawing from the discard pile"`: from classic, tapping "Allow draw from discard pile" sends both on with length Quick.
    - `"turns drawing from the discard pile off and keeps replenishing"`.
    - `"keeps replenishing checked and disabled while drawing from the discard pile is on"` (hint "Needed to draw from the discard pile.").
    - `"turns replenishing off when drawing from the discard pile is off"`: from replenish only, both off are sent.
    - `"shows the server's options until a new screen arrives"`: with `setOptions` answering `failWire("Nope")`, the tapped box keeps its state and the alert says "Nope".
    - `"sends one change for two quick taps and disables the options meanwhile"` (`neverSettles()`; one call; every checkbox and length button disabled).
  - `WaitingScreen.test.tsx`, organizer: `"does not repeat the draw rules as text under the checkboxes"`
    (`queryByText(describeDrawOptions(...))` is null in the organizer's room; the checkboxes carry the rules).
    Update the existing organizer test that expects the `describeDrawOptions()` text.
  - `WaitingScreen.test.tsx`, joiner:
    `"shows the joiner the options as text, without controls"` (no checkbox, no group "Game length"; the length line and the `describeDrawOptions()` text).
  - The existing `setLength` tests become the length cases above.
- [x] **Step 2: Build core and the server, run `npm test -w @repo/mille-bornes-web`; expect the new tests to FAIL.**
- [x] **Step 3: Implement.** Check the organizer's room at 320 px wide in the dev server or Task 4's spec.
- [x] **Step 4: Verify.** The web suite, lint and type-check pass.
- [x] **Step 5: Commit** `feat(web): set every game option in the waiting room`.

**Done when:** the web suite passes with the tests above;
the lobby has no checkboxes and sends no input;
the organizer's waiting room shows "Game options" with the length buttons and the two linked checkboxes;
a joiner sees text only.

### Task 4: Web end-to-end: the helper and an options spec

**Files:**
- Modify: `apps/mille-bornes-web/e2e/support/game.ts`
- Create: `apps/mille-bornes-web/e2e/gameOptions.spec.ts`

`reconnect.spec.ts`, `wholeGame.spec.ts` and `stability.spec.ts` already call `createGame(page, { classic: true })`,
and every other spec calls `createGame(page)`; none needs a change.

**Interfaces:**
- Produces: `createGame(page: Page, options?: { classic?: boolean }): Promise<void>` (signature unchanged).
  It taps "Start a new game" and waits for the heading "Your game".
  With `classic`, it taps "Allow draw from discard pile", waits until that box is not checked,
  waits until "Discard pile replenishes draw pile" is enabled, taps it, and waits until it is not checked
  (the organizer's room shows no draw-rule text: the owner's answer 1).
  It never calls `check()` or `uncheck()`: they throw when the box does not flip at once,
  and these boxes flip only when the server's next screen arrives.
  The JSDoc says that the options are set in the waiting room.

- [x] **Step 1: Write the failing spec** `gameOptions.spec.ts`, `test.describe("game options")`:
  - `"sets the options in the waiting room and shows them to a joiner"`:
    Ann on a `smallPhone`, Bob on a `phone`;
    Ann's lobby has no checkbox;
    Ann creates, Bob joins;
    Ann taps "Allow draw from discard pile";
    Bob's waiting room shows "The discards refill the draw pile." and has no checkbox;
    Ann taps Short and Bob's room shows the Short line;
    Ann's page has no horizontal overflow (`scrollWidth <= clientWidth`).
- [x] **Step 2: Run `npm run e2e -w @repo/mille-bornes-web -- gameOptions.spec.ts reconnect.spec.ts`;
  expect FAIL** (the helper still looks for the boxes in the lobby).
- [x] **Step 3: Implement the helper.**
- [x] **Step 4: Run `npm run e2e -w @repo/mille-bornes-web`; expect every spec to PASS.**
- [x] **Step 5: Commit** `test(web): end-to-end game options in the waiting room`.

**Done when:** every e2e spec passes, the classic runs included.

### Task 5: Docs and the full gate

**Files:**
- Modify: `apps/mille-bornes-web/README.md` (lines 27-28),
  `plans/2026-11-24_mille-bornes-2/plan-6-game-options.md` (the Progress table)

`design.md` and `rules.md` were updated with this plan; check that they still match what was built.

- [x] **Step 1: README.**
  The organizer chooses the **Draw rules** (and the length) in the waiting room until the game starts;
  both draw options are on for a new game; drop "fixed once the game is created".
- [x] **Step 2: Gate.** `npm run all && npm run type-check` exits 0 with only the 2 known `mille-bornes-shared` lint warnings.
- [x] **Step 3: End-to-end.** `npm run e2e -w @repo/mille-bornes-web` passes.
- [x] **Step 4: Search.** `git grep -n "SetLength\|setLength\|fixed at creation\|create form"` over `apps/mille-bornes-game-server`, `apps/mille-bornes-web` and `packages/mille-bornes-core` finds nothing stale.
- [x] **Step 5: Commit** `docs: game options in the waiting room in the web README`.

**Done when:** the gate and the e2e run pass, and the Progress table shows every task done.

---

## Owner's answers to the open questions

1. **The prose line for the draw rules:** joiners only.
   The organizer's room shows the checkboxes and no repeated text.
2. **A cue when the organizer changes an option:** a visible highlight that fades away would be nice,
   but it is very low priority and is not part of this plan.
   Joiners' screens update silently, as the length does today.
