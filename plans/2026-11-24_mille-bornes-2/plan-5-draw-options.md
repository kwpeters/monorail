# Draw Options (Replenish and Draw From Discard) Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task.
> Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Add two per-game options, "Discard pile replenishes draw pile" (`replenish`) and "Allow draw from discard pile" (`drawFromDiscard`),
chosen when a game is created and on by default,
with classic mode (both off) behaving exactly as today.

**Architecture:** The options live in `GameConfig.drawOptions` and `PendingGame.drawOptions`.
The pure engine gains an out-of-play pile, a `Drawing` phase with `Draw` and `DrawFromDiscard` commands,
and a `Replenishing` phase that the server's `Table` answers with a `ReplenishDrawPile` system command carrying the shuffled discards,
just as `RaceOver` is answered with `StartNextRace`.
Every new rule is keyed on `config.drawOptions`, and the classic code paths stay as they are.

**Tech Stack:** TypeScript 6, Zod 4, depot `Option`/`Result`, Jasmine and `fast-check` (core, server), tRPC 11, React 18.3 with Vitest and Testing Library (web), Playwright (web end-to-end).

**Spec:** `plans/2026-11-24_mille-bornes-2/design.md`, section "Draw options: replenish and draw from discard", and `rules.md`, "Draw options".
The owner's decisions are in the spec; the author's calls are listed there and can be vetoed.

## Progress

All tasks are done.
Status is `done (<short commit hashes>)`;
the hashes are the task's own commit and its main fix commits.

| Task                                                          | Status                                                      |
| ------------------------------------------------------------- | ----------------------------------------------------------- |
| Task 1: Pin classic replays                                   | done (7877571)                                              |
| Task 2: Draw options in the config and the lobby model        | done (44e9319, d57b249)                                     |
| Task 3: Out-of-play pile, reshuffle count, and Delayed Action | done (51a2901, 99f93d2)                                     |
| Task 4: Draw step and discard-top draws                       | done (80b6917, c084410, d5c7292)                            |
| Task 5: Reshuffle and the cap                                 | done (f27e6d1, d83147f)                                     |
| Task 6: Generalized early end                                 | done (11fabce, fdf16e7)                                     |
| Task 7: Robot draw choice, driver, simulation, and soak       | done (df00424)                                              |
| Task 8: Options at game creation, and old snapshots           | done (14f92e7)                                              |
| Task 9: Table timers for the draw step and the reshuffle      | done (e6ee75e)                                              |
| Task 10: Scripted client, server end-to-end, and README       | done (c7c3d9a)                                              |
| Task 11: Create form, waiting room, and lobby list            | done (0916b8b)                                              |
| Task 12: Drawing on the table                                 | done (509f113, 28764b9)                                     |
| Task 13: New events on the table                              | done (6d6f8ac)                                              |
| Task 14: Web end-to-end                                       | done (ae2b1fd, 29abdf2, 6617de1)                            |
| Task 14a: Robot discards avoid feeding the next player        | done (0ebb726)                                              |
| Task 15: Full gate, benchmark, and notes                      | done (d6a13df, 0861264, 07fb245, 05c7240)                   |
| Final review fixes                                            | done (e2aadc5, b0a0d9f, 20b191b, 027e930, 459ebad, ceb1495) |

Status backfilled from the git history on 2026-11-29; steps are ticked to match.

**Resuming.**
Run `git log --oneline` and look for the commit messages given in each task's last step;
a task whose commit exists is done.

**Deviations from the plan.**

- Task 14a was added to the plan after Task 7 (`3d99f43`) and executed after Task 14.
- Task 15's gate, soak and end-to-end steps leave no commit of their own:
  the benchmark numbers are in the carry-over notes (`027e930`),
  and the README and notes are in `05c7240`.

## Global Constraints

- Follow `AGENTS.md` and `.editorconfig`:
  two blank lines after imports and between members, JSDoc with `@param`/`@returns` on exported items,
  comments wrapped at 80 columns, lines under 100 columns,
  Zod enums for new string unions, `T`-prefixed type parameters,
  tests named `baseName.test.mts(x)` with the `describe` layout of `AGENTS.md`.
- `Option` and `Result` in code; `null` only in wire and snapshot shapes (`Game`, `GameEvent`, `PlayerView`, `PendingView`, `Screen`).
  Never `if (opt)` on an `Option`.
- **Classic mode is unchanged.**
  With `drawOptions` both off, the seeded replays pinned in Task 1 must stay identical after every task.
- Defaults: `defaultDrawOptions` (both on) is used only by the web create form and by the router when a client sends no options.
  Core and hub functions take the options explicitly, and every existing test helper pins `classicDrawOptions`,
  so existing seeded fixtures do not move.
- Old snapshots (games and pending games without the new fields) decode in classic mode, with an empty out-of-play pile, 0 reshuffles, and an `Exhausted` cause of `NoPlays`.
- New core modules need an entry in `packages/mille-bornes-core/package.json` `exports`, like the existing ones.
- Run one test file with `npm test -w <package> -- src/<path>/<name>.test.mts`.
  Core and server are consumed through `dist`: run `npm run build -w <package>` after changing them.
- Each task runs the tests, lint and type-check of the packages it changes.
  The server and the web type-check against core's sources,
  so from Task 2 they may fail type-check until their own tasks adapt them
  (the `createPending` signature, the new phases and events in exhaustive switches).
  The repo-wide gate runs in Task 15.
- Final gate: `npm run all && npm run type-check` exits 0 with only the 2 known `mille-bornes-shared` lint warnings,
  and `npm run e2e -w @repo/mille-bornes-web` passes.
- Commit messages are plain, with no trailer lines of any kind and no model names.
  Never push.

## Review Focus

1. **A false early end.**
   The generalized dead check must never end a race in which some card in circulation is still playable by some team.
   It is pinned by Task 6's positive and negative fixtures and by Task 7's independent `legalPlays` check on every `NoPlays` end.
2. **A stuck game in a draw step.**
   `Draw` is legal in every `Drawing` phase, the draw step is skipped when both piles are empty,
   and `Replenishing` is always answered by a timer.
   Pinned by Task 4, Task 5, Task 7 (simulation) and Task 9 (Table and restore).
3. **The reshuffle.**
   It is lazy (only on `Draw` from an empty pile, never on `DrawFromDiscard`), leaves the top discard in place, and counts toward the cap.
   The cap ends the race when a turn would start, or a Coup Fourre's replacement draw is due, with the draw pile empty and both reshuffles used.
   The engine refuses any cards that are not exactly the discards below the top.
   Pinned by Task 5.
4. **Hidden information.**
   `DiscardTaken` is public (its card was face up), and `CardDrawn` stays hidden from everyone but the drawer, including the draw right after a reshuffle.
   No view carries the out-of-play pile or the draw pile order.
   Pinned by Task 4 (`eventsFor`) and Task 10 (the end-to-end leak check).
5. **Card conservation** with the new pile:
   `physicalCards()` counts `outOfPlay`, which is empty in classic mode and holds only hazards and remedies otherwise.
   Pinned by Task 3, and checked on every simulated state in Task 7.
6. **Snapshot compatibility.**
   A game or pending game saved before this change loads in classic mode,
   and a game saved in `Drawing` or `Replenishing` restarts correctly.
   Pinned by Task 2, Task 3 and Task 9.
7. **Two draw steps after a Coup Fourre**, including a replacement draw that needs a reshuffle.
   Pinned by Task 4 and Task 5.
8. **Clients that assume an automatic draw:**
   the scripted client, the server end-to-end test, the web e2e helpers, and any code that filters events on `"CardDrawn"`
   (`shownTable.drawnBy`, `pickLastMove`, `soundPack`, the end-to-end `batches()`).
   Pinned by Task 10, Task 13 and Task 14.

## Expected fixture churn

- None in classic values: helpers pin classic mode, so the web seeds (for example `ScoreSheet.test.tsx` seeds 4, 4687, 3 and 53) and the server seeds keep their games.
- Shape only: tests that `toEqual` a whole `Game` gain `outOfPlay: []` and `reshuffles: 0` and a config with `drawOptions`;
  `Exhausted` outcomes gain `cause: "NoPlays"`;
  schema round-trips and `PendingView`/`PendingSummary` literals gain `drawOptions`.
- `CardDrawn` is unchanged, so its about 50 assertions do not move.

---

## Stage 1: Core

### Task 1: Pin classic replays

**Files:**
- Create: `packages/mille-bornes-core/src/classicReplay.test.mts`
- Modify: `packages/mille-bornes-core/src/testHelpers.mts`

**Interfaces:**
- Produces: `function fnv1a32(s: string): string` in `testHelpers.mts` (8 lowercase hex digits).

- [x] **Step 1: Write the test on the unchanged code.**
  `describe("classic replay")`, test `"replays seeded classic games exactly as before"`.
  For each layout (`oneOnOne`, `threeSolo`, `twoByTwo`, `threeByTwo`), each policy (`Bot`, `Random`) and seeds 1 to 5, play `playGame(config, seededRandom(seed), undefined, { policy, onStep, onApplied })` with length `Short`.
  Fold every state and every applied command and its events into one running hash per run
  (`fnv1a32(previousHash + JSON.stringify(value, dropNew))`, so no long string is kept),
  where `dropNew` is a replacer that drops the keys `outOfPlay`, `reshuffles`, `drawOptions` and `cause`.
  Expect the final hash, and the step count, to equal a table keyed by the run's label.
- [x] **Step 2: Record.**
  Run it with an empty table; it fails and prints the actual table; paste that table into the test, and run it again to see it pass.
- [x] **Step 3: Commit** (`test(core): pin seeded classic replays`).

### Task 2: Draw options in the config and the lobby model

**Files:**
- Create: `packages/mille-bornes-core/src/drawOptions.mts`, `drawOptions.test.mts`
- Modify: `game.mts`, `pendingGame.mts`, `pendingView.mts`, `rejection.mts`, `schemas.mts`, `testHelpers.mts`, `package.json` (exports), and the tests of those modules

**Interfaces:**
- Produces:
  ```ts
  interface DrawOptions { readonly replenish: boolean; readonly drawFromDiscard: boolean }
  const drawOptionsSchema: z.ZodType<DrawOptions>;          // strict object of two booleans; no link check
  const drawOptionNameSchema = z.enum(["replenish", "drawFromDiscard"]);
  type DrawOptionName = z.infer<typeof drawOptionNameSchema>;
  const classicDrawOptions: DrawOptions;                     // both false
  const defaultDrawOptions: DrawOptions;                     // both true
  const maxReshuffles = 2;
  function validateDrawOptions(o: DrawOptions): Result<DrawOptions, Rejection>;
  function setDrawOption(o: DrawOptions, name: DrawOptionName, on: boolean): DrawOptions;
  // Rejection gains { reason: "DrawFromDiscardNeedsReplenish" }:
  //   "Drawing from the discard pile needs the discard pile to replenish the draw pile."
  // GameConfig, PendingGame, PendingView and PendingSummary gain `readonly drawOptions: DrawOptions`.
  function createPending(id: GameId, organizer: Seat, drawOptions: DrawOptions): PendingGame;
  ```
  `validateGameConfig()` also validates the options.
  `readiness()` copies them into the config.
  In `schemas.mts` both the game config and the pending game use `drawOptionsSchema.default(classicDrawOptions)`,
  and decoding refuses the invalid link (the game through `validateGameConfig()`, the pending game through its seat check).
  `fullGameOf()` and the other config helpers in `testHelpers.mts` set `classicDrawOptions`;
  add `withDrawOptions(config: GameConfig, o: DrawOptions): GameConfig`.

- [x] **Step 1: Write failing tests.**
  - `validateDrawOptions`: the three valid combinations succeed; `drawFromDiscard` without `replenish` fails with `DrawFromDiscardNeedsReplenish`.
  - `setDrawOption`: turning `drawFromDiscard` on turns `replenish` on; turning `replenish` off turns `drawFromDiscard` off; the other two changes touch one key only.
  - `validateGameConfig` refuses a config with the invalid link, and the message is the rejection's text.
  - `createPending` stores the options; `readiness` copies them; `pendingViewFor` and `pendingSummary` show them to every viewer.
  - `decodeGame` and `decodePendingGame`: JSON without `drawOptions` decodes with `classicDrawOptions`; JSON with the invalid link is refused.
- [x] **Step 2: Run, expect FAIL. Step 3: Implement. Step 4: Run the core suite (Task 1's replay included), expect PASS; commit** (`feat(core): draw options in the game config and the lobby`).

### Task 3: Out-of-play pile, reshuffle count, and Delayed Action

**Files:**
- Modify: `game.mts`, `engine.mts`, `invariants.mts`, `schemas.mts`, `testHelpers.mts`, and tests (`engine.test.mts`, `invariants.test.mts`, `schemas.test.mts`, `scoring.test.mts` where it builds outcomes)

**Interfaces:**
- Produces:
  ```ts
  // Game gains:
  readonly outOfPlay:  ReadonlyArray<Card>;   // cleared cards when config.drawOptions.replenish; [] in classic
  readonly reshuffles: number;                // reshuffles in this race, 0..maxReshuffles
  // GameParts (testHelpers) gains discardPile?, outOfPlay?, reshuffles? and
  //   unplaced?: "DiscardPile" | "OutOfPlay"  (default "DiscardPile"; "OutOfPlay" sends unplaced
  //   hazards and remedies out of play and every other unplaced card to the discard pile)
  ```
  In `engine.mts`, one private helper sends cleared cards (`ZoneChange.discarded`, the hazard countered by a Coup Fourre, and the unlandable hazard in `closeHazardWindow()`)
  to `outOfPlay` when `replenish` is on, else to `discardPile` as today.
  A Discard always goes to `discardPile`.
  `dealRace()` resets `outOfPlay` to `[]` and `reshuffles` to 0.
  `completeTrip()` sets `delayedAction` to `!replenish && drawPile.length === 0`.
  `physicalCards()` counts `outOfPlay`.
  A new invariant check: in classic mode `outOfPlay` is empty and `reshuffles` is 0;
  with `replenish` on, `outOfPlay` holds only hazards and remedies,
  and `reshuffles` is a whole number from 0 to `maxReshuffles`.
  The schema uses `.default([])` and `.default(0)`.

- [x] **Step 1: Write failing tests.**
  - With `replenish` on: a Roll, a remedy (with its hazard), End of Speed Limit (with the Speed Limit), a safety that cancels a hazard, and Right of Way clearing a speed limit all leave `discardPile` unchanged and add the cleared cards to `outOfPlay`.
    A Coup Fourre puts the countered hazard out of play, and a Discard goes to `discardPile`.
  - In classic mode, the same plays still feed `discardPile` (the existing tests stay as they are).
  - `completeTrip` with an empty draw pile: `delayedAction` is true in classic mode, false with `replenish` on.
  - Invariants: a card missing from every pile including `outOfPlay` breaks conservation;
    a classic game with a non-empty `outOfPlay` is refused;
    a distance card out of play is refused;
    `reshuffles` of 3 or 1.5 is refused.
  - `decodeGame` of JSON without `outOfPlay` and `reshuffles` gives `[]` and 0.
- [x] **Step 2: Run, expect FAIL. Step 3: Implement. Step 4: Run, expect PASS (Task 1 included); commit** (`feat(core): out-of-play pile and no Delayed Action with replenish`).

### Task 4: Draw step and discard-top draws

**Files:**
- Modify: `commands.mts`, `events.mts`, `game.mts`, `rejection.mts`, `rules.mts`, `view.mts`, `engine.mts`, `schemas.mts`, `invariants.mts`, and tests (`engine.test.mts`, `rules.test.mts`, `view.test.mts`, `invariants.test.mts`, `schemas.test.mts`)

**Interfaces:**
- Produces:
  ```ts
  // PlayerCommand gains:  | { readonly type: "Draw" } | { readonly type: "DrawFromDiscard" }
  // GameEvent gains:      | { readonly type: "DiscardTaken"; readonly player: PlayerId; readonly card: Card }
  // Phase and ViewPhase gain:
  //   | { readonly kind: "Drawing"; readonly player: PlayerId; readonly replacement: boolean }
  // PlayContext gains `readonly discardEmpty: boolean` and the phase
  //   | { readonly kind: "Drawing"; readonly player: PlayerId; readonly playerName: PlayerName }
  // Rejection gains:
  //   { reason: "MustDrawFirst" }    "Draw a card first: tap the draw pile or the discard pile."
  //   { reason: "AlreadyDrew" }      "You have already drawn a card this turn."
  //   { reason: "DiscardPileEmpty" } "The discard pile is empty. Draw from the draw pile."
  ```
  A turn start and a Coup Fourre's replacement draw become one private draw point.
  - In classic mode, or with only `replenish` on, it behaves as today (the automatic draw; Task 5 adds the reshuffle).
  - With `drawFromDiscard` on, it enters `Drawing { player, replacement }`;
    `TurnStarted` comes first at a turn start, `CoupFourrePlayed` before a replacement draw.
    When both piles are empty there is no draw step: the turn goes on, or the extra turn starts, as today.
  - `Draw` takes the top of the draw pile (event `CardDrawn`), and `DrawFromDiscard` takes the last card of `discardPile` (event `DiscardTaken`).
    Then a turn draw goes to `Turn`, and a replacement draw calls `nextTurn(g, index)`, which starts the extra turn with its own draw step.
  - `checkPhaseAndTurn` in `Drawing`: `Draw` and `DrawFromDiscard` for the player on turn;
    another player gets `NotYourTurn`; the player's other commands get `MustDrawFirst`;
    `DrawFromDiscard` with `discardEmpty` gets `DiscardPileEmpty`.
    In `Turn`, both draw commands get `AlreadyDrew`.
  - `candidateCommands` lists `Draw` then `DrawFromDiscard` for the player in a `Drawing` phase.
  - Invariant: `Drawing` needs `drawFromDiscard` on, and a hand of at most 6 cards
    (at least 1 unless `replacement`, which follows a Coup Fourre and may be 0).

- [x] **Step 1: Write failing tests** (engine, `describe("draw step")`; rules; view):
  - `"starts a turn with a draw step and no draw when drawing from the discard pile is allowed"`: events end `TurnStarted`; the hand still has 6 cards; the phase is `Drawing` with `replacement` false.
  - `"refuses every other command in a draw step"`: Drive, Remedy, PlaySafety, Attack and Discard by the player get `MustDrawFirst`; any command by another player gets `NotYourTurn`.
  - `"draws the top of the draw pile on Draw and hides it from the other players"`: 7 cards and `Turn`; `eventsFor(other)` has `card: null`.
  - `"takes the top discard on DrawFromDiscard and shows it to every player"`: the card leaves `discardPile`; `eventsFor(other)` keeps the card.
  - `"refuses DrawFromDiscard on an empty discard pile"` and `"refuses a draw after the draw"` (`AlreadyDrew`).
  - `"asks for two draws after a Coup Fourre"`: `CoupFourrePlayed`, then `Drawing` with `replacement` true; after `DrawFromDiscard` the events are `DiscardTaken`, `TurnStarted`, and the phase is `Drawing` with `replacement` false for the same player.
  - `"skips the draw step when both piles are empty"`.
  - `"keeps the automatic draw when only the replenish option is on"`.
  - `legalPlays` in the player's draw step is exactly `[Draw, DrawFromDiscard]`, or `[Draw]` with an empty discard pile, and empty for every other player.
  - Schemas: `decodeGame(encodeGame(g))` round-trips a game in `Drawing`;
    `playerCommandSchema` accepts both new commands and refuses `{ type: "Draw", card: "roll" }`.
- [x] **Step 2: Run, expect FAIL. Step 3: Implement. Step 4: Run, expect PASS (Task 1 included); commit** (`feat(core): draw step with a choice of pile`).

### Task 5: Reshuffle and the cap

**Files:**
- Modify: `deck.mts`, `commands.mts`, `events.mts`, `game.mts`, `scoring.mts`, `rejection.mts`, `rules.mts`, `view.mts`, `engine.mts`, `invariants.mts`, `schemas.mts`, and tests (`deck.test.mts`, `engine.test.mts`, `invariants.test.mts`, `schemas.test.mts`)

**Interfaces:**
- Produces:
  ```ts
  function shuffleCards(cards: ReadonlyArray<Card>, rand?: () => number): ReadonlyArray<Card>;
  //   Fisher-Yates with today's clamping; shuffleDeck() calls it with the same rand() sequence
  // SystemCommand gains: | { readonly type: "ReplenishDrawPile"; readonly cards: ReadonlyArray<Card> }
  // GameEvent gains:     | { readonly type: "DrawPileReplenished"; readonly count: number }
  // Phase gains:         | { readonly kind: "Replenishing"; readonly player: PlayerId; readonly replacement: boolean }
  // ViewPhase gains:     | { readonly kind: "Replenishing"; readonly player: PlayerId }
  // PlayContext phase gains { kind: "Replenishing" }: every player command gets WrongPhase
  type ExhaustedCause = "NoPlays" | "DeckRanOut";            // scoring.mts
  const exhaustedCauseSchema = z.enum(exhaustedCauses);      // game.mts; exhaustedCauses `satisfies`
                                                             //   ExhaustedCause, like gameLengths
  // RaceOutcome "Exhausted" gains `readonly cause: ExhaustedCause` (schema default "NoPlays")
  // Rejection gains { reason: "WrongDrawPile" }: "Those cards are not the discard pile."
  ```
  The cap, with `replenish` on:
  an empty draw pile with `reshuffles === maxReshuffles` ends the race at once
  with an `Exhausted` outcome whose cause is `DeckRanOut`.
  It is checked in `nextTurn()`, right after the `isDeadPosition()` check
  (which wins when both hold, with cause `NoPlays`),
  and before a Coup Fourre's replacement draw.
  So the events are those of any other exhausted ending (the last play, then `RaceEnded`, with no `TurnStarted`),
  and the hands keep their cards.

  The draw from the draw pile, whether automatic or by `Draw`, with `replenish` on:
  - With cards in the draw pile, take the top.
  - With an empty draw pile and at least 2 cards on the discard pile, enter `Replenishing { player, replacement }`.
  - Otherwise draw nothing and go on.
  - `ReplenishDrawPile` checks, in order:
    the shape (an array of at most 106 valid cards, else `MalformedCommand`), the phase (`Replenishing`, else `WrongPhase`),
    and that the cards are exactly the multiset `discardPile.slice(0, -1)` (else `WrongDrawPile`).
    Then the draw pile is the cards, the discard pile is the old top alone, and `reshuffles` goes up by 1.
    The events are `DrawPileReplenished { count }`, then the draw as above.
  - Every other end of an exhausted race has the cause `NoPlays`.
  - Invariant for `Replenishing`: `replenish` is on, the draw pile is empty, the discard pile holds at least 2 cards, and `reshuffles < maxReshuffles`.

- [x] **Step 1: Write failing tests.**
  - `shuffleDeck` gives the same deck as before for seeds 1 to 3 (the Task 1 replays also cover it); `shuffleCards` returns a permutation and never mutates its input.
  - `"enters Replenishing when Draw finds the draw pile empty"` (5 discards; `drawFromDiscard` on).
  - `"replenishes from every discard but the top, which stays, then draws"`:
    the events are `DrawPileReplenished { count: 4 }` and `CardDrawn`;
    the discard pile is the old top; the draw pile has 3 cards; `reshuffles` is 1; the phase is `Turn`.
  - `"refuses cards that are not the discards below the top"`: one card missing, one extra, and the top included all get `WrongDrawPile`; outside `Replenishing`, `WrongPhase`; `cards: "x"`, `MalformedCommand`.
  - `"does not reshuffle when the player takes the top discard from an empty draw pile"`: `reshuffles` stays 0.
  - `"draws nothing when only the top discard is left"`: the phase is `Turn`, the hand has 6 cards, and `reshuffles` is 0.
  - `"reshuffles before the automatic draw when only the replenish option is on"`.
  - `"ends the race when a turn would start with the draw pile empty and both reshuffles used"`:
    with `reshuffles: 2`, an empty draw pile and discards present, a Discard emits `CardDiscarded` and `RaceEnded` (no `TurnStarted`);
    the outcome is `Exhausted` with cause `DeckRanOut` and the farthest team as winner, and every hand keeps its cards.
  - `"ends the race instead of a Coup Fourre's replacement draw when the draw pile is empty and both reshuffles are used"`:
    the events are `CoupFourrePlayed` and `RaceEnded`.
  - `"prefers NoPlays when the race is also dead"`.
  - `"resumes the extra turn after a replacement draw that needed a reshuffle"`:
    `Replenishing` with `replacement: true`, then `ReplenishDrawPile`, gives `DrawPileReplenished`, `CardDrawn`, `TurnStarted`, and `Drawing` for the same player.
  - Old JSON whose `Exhausted` outcome has no `cause` decodes with `NoPlays`.
- [x] **Step 2: Run, expect FAIL. Step 3: Implement. Step 4: Run, expect PASS (Task 1 included); commit** (`feat(core): lazy reshuffle of the discard pile, capped at 2 per race`).

### Task 6: Generalized early end

**Files:**
- Modify: `deadPosition.mts`, `deadPosition.test.mts`, `engine.mts`, `engine.test.mts`

**Interfaces:**
- Produces: `isDeadPosition(g: Game): boolean` keeps its signature and becomes mode-aware.
  - In classic mode it is exactly today's check.
  - With `replenish` on, it is true when, for every distinct card in the hands, the draw pile and the discard pile, and for every team, none of these succeeds:
    `playDistance` (with the trip in force), `playRemedy` or `playSafety` on that team's zone,
    or, for a hazard, `canAttack` on any other team's zone.
    The out-of-play pile is not looked at.
  - `nextTurn()` calls it as today; the call after a draw in `startTurn()` stays classic-only, because a draw changes nothing that is in circulation.

- [x] **Step 1: Write failing tests** (`twoByTwo()` with `replenish` on, `unplaced: "OutOfPlay"`):
  - `"is true when every team is at 975 and all ten 25s are played"`:
    team 0 drives 5×25, 2×200, 4×100 and 50, with Right of Way and Extra Tank;
    team 1 drives 5×25, 2×200, 4×100 and 50, with Puncture Proof and Driving Ace; both are rolling.
  - `"is false when the tenth 25 is still on the discard pile"`: team 1 drives 4×25, 2×200, 4×100 and 75, and one 25 is on the discard pile.
  - `"is false while a safety is in circulation"` and `"is false when a hazard can hit a team"` (a Stop on the discard pile, team 1 has no Right of Way).
  - `"does not count the out-of-play pile"`: the dead position with every hazard out of play stays true.
  - `"keeps the classic check in classic mode"`: the dead position with a non-empty draw pile is false (all existing tests stay unchanged).
  - Engine: `"ends the race with cause NoPlays at the turn start that finds nothing playable"` (replenish on).
- [x] **Step 2: Run, expect FAIL. Step 3: Implement. Step 4: Run, expect PASS (Task 1 included); commit** (`feat(core): early end when no card in circulation can ever be played`).

### Task 7: Robot draw choice, driver, simulation, and soak

**Files:**
- Modify: `bot.mts`, `bot.test.mts`, `driver.mts`, `driver.test.mts`, `simulation.mts`, `simulation.test.mts`, `soak.mts`

**Interfaces:**
- Produces:
  - `chooseCommand(view, rand)` in the robot's draw step returns `DrawFromDiscard` when `discardTop` is a remedy and `playRemedy(myZone, top)` succeeds,
    or is a safety and `playSafety(myZone, top)` succeeds;
    otherwise it returns `Draw`.
    The JSDoc states the owner's rule and the two agreed extensions.
  - `deciders(g)`: `Drawing` gives the player; `Replenishing` gives none.
  - In `playGame`, `Replenishing` is answered with `ReplenishDrawPile` with `shuffleCards(g.discardPile.slice(0, -1), rand)`, and the command name for `onApplied` is `"ReplenishDrawPile"`.
    The `Random` policy picks uniformly among the legal plays, so it picks either pile.
  - `soak.mts` takes an optional second argument `draw-options`: it plays with `defaultDrawOptions`, times `isDeadPosition` at every `Turn` or `Drawing` state with `performance.now()`, and prints `dead check: mean <µs>, max <µs> over <n> states`.

- [x] **Step 1: Write failing tests.**
  - Bot (`describe("in a draw step")`):
    - takes Spare Tire on a Flat Tire;
    - takes End of Speed Limit when speed limited;
    - takes a Roll on a Stop;
    - takes a Roll on `NeedsRoll`;
    - takes a safety its team has not played;
    - draws from the draw pile for a Roll while rolling, for a remedy whose safety the team has, for a playable distance card, and for an empty discard pile.
  - Driver: the deciders in `Drawing` and in `Replenishing`.
  - Simulation:
    - `"plays whole games with the draw options on and keeps every invariant"` (fast-check seeds, every layout, both policies).
    - `"reaches a reshuffle, a DeckRanOut end and a NoPlays end with the draw options on"` (seeds 1 to 40, both policies, as the existing coverage tests do; the assertion names the seeds if one kind is missing).
    - `"never awards Delayed Action with the replenish option on"`.
    - `"ends a race for NoPlays only when no player holds a play other than a Discard"`:
      an independent check with `legalPlays` on every player's view, as the classic check does.
    - `"never leaves a draw step without a draw"`: every `Drawing` state is followed by `CardDrawn`, `DiscardTaken`, `DrawPileReplenished`, `RaceEnded`, or a `Turn` with nothing drawn when the draw pile was empty.
- [x] **Step 2: Run, expect FAIL. Step 3: Implement. Step 4: Run the core suite, expect PASS; `npm run soak -w @repo/mille-bornes-core -- 2000` and `-- 500 draw-options` report 0 failed; build core; commit** (`feat(core): robots choose a pile, and simulations cover the draw options`).

## Stage 2: Server

### Task 8: Options at game creation, and old snapshots

**Files:**
- Modify: `apps/mille-bornes-game-server/src/hub.mts`, `router.mts`, and tests (`hub.test.mts`, `router.test.mts`, `snapshotStore.test.mts`, `app.test.mts` and `runningGames.test.mts` where they create games)

**Interfaces:**
- Produces:
  ```ts
  // Hub
  createGame(player: PlayerId, drawOptions: DrawOptions): Promise<Result<void, string>>;
  //   refuses the invalid link with describeRejection(DrawFromDiscardNeedsReplenish)
  // router: lobby.createGame takes input z.object({ drawOptions: drawOptionsSchema }).optional();
  //   no input means defaultDrawOptions.  The lobby list (PendingSummary) and the
  //   waiting room (PendingView) carry the options through screens.mts unchanged.
  ```
  The hub test harness and the other tests that create games pass `classicDrawOptions`, unless the test is about the options.

- [x] **Step 1: Write failing tests.**
  - Hub: `"refuses drawing from the discard pile without replenishing"` (plain message, nothing saved); `"keeps the options in the waiting room and in the started game's config"`.
  - Router: `"opens a game with both options on when no options are sent"`; `"shows each game's draw options in the lobby list"`.
  - Snapshot store: `"loads a pending game and a running game saved without draw options in classic mode"` (write the files with the new keys removed).
- [x] **Step 2: Run, expect FAIL. Step 3: Implement. Step 4: Run, expect PASS; commit** (`feat(game-server): choose the draw options when creating a game`).

### Task 9: Table timers for the draw step and the reshuffle

**Files:**
- Modify: `apps/mille-bornes-game-server/src/table.mts`, `table.test.mts`

**Interfaces:**
- Produces:
  - `TimerKind` gains `"Replenish"`, and `VisibleTimer.kind` excludes both `"Robot"` and `"Replenish"`.
  - `schedule()`:
    `Drawing` calls `robotTurn(g)` with the draw delay, half the usual range (no timer for a human: there is no turn timer);
    `Replenishing` schedules `after("Replenish", 0, ...)` with `ReplenishDrawPile` with `shuffleCards(g.discardPile.slice(0, -1), this._opts.rand)`.

- [x] **Step 1: Write failing tests** (fake clock):
  - `"lets a robot draw in a draw step after half its usual delay range"`.
  - `"schedules nothing for a human in a draw step"`.
  - `"replenishes the draw pile right away and shows no countdown"`: `timer()` is none; after 0 ms the update's events start with `DrawPileReplenished`.
  - `"replenishes again after a restore in Replenishing"`.
  - `"fires the stuck guard when ReplenishDrawPile is refused"` (with the `applySystem` hook).
- [x] **Step 2: Run, expect FAIL. Step 3: Implement. Step 4: Run, expect PASS; commit** (`feat(game-server): timers for the draw step and the reshuffle`).

### Task 10: Scripted client, server end-to-end, and README

**Files:**
- Modify: `apps/mille-bornes-game-server/src/scriptedPlayer.mts`, `endToEnd.test.mts`, `README.md`

**Interfaces:**
- Produces: `ScriptedPlayer.createGame(drawOptions?: DrawOptions): Promise<Result<void, string>>`.
  It sends `{ drawOptions }` when given, else no input.
  `autoPlay` needs no change: `chooseCommand` already answers a draw step.

- [x] **Step 1: Write failing tests.**
  - The existing whole-game run now uses the default options; also run the same game with `classicDrawOptions`.
  - The leak check:
    another player's `CardDrawn` has `card: null` (as now);
    every player sees a `DiscardTaken` with its card, equal to the `discardTop` of that player's previous view;
    and in the default-options run at least one `Drawing` phase was seen.
- [x] **Step 2: Run, expect FAIL. Step 3: Implement**; update the README's `lobby.createGame` row (input `{ drawOptions }`, optional, default both on) and its timings section (`Replenish` is immediate and not a visible countdown).
- [x] **Step 4: Run, expect PASS; build the server; commit** (`test(game-server): scripted games with and without the draw options`).

## Stage 3: Web

### Task 11: Create form, waiting room, and lobby list

**Files:**
- Create: `apps/mille-bornes-web/src/text/drawRules.mts`, `drawRules.test.mts`
- Modify: `src/screens/LobbyScreen.tsx`, `WaitingScreen.tsx`, their tests, `src/testing/pendingFixtures.mts`, `src/testing/fakeApi.mts` (the `createGame` input), `src/styles.css`
- Modify: `src/testing/finishedGames.mts`: its config pins `classicDrawOptions`, so the seeded score sheets keep their games

**Interfaces:**
- Produces:
  ```ts
  function describeDrawOptions(o: DrawOptions): string;
  // both on:       "The discards refill the draw pile, and you may draw the top discard."
  // replenish:     "The discards refill the draw pile."
  // both off:      "Classic rules: no reshuffle, and no drawing from the discard pile."
  ```
  The create form, above "Start a new game", has a fieldset "Draw rules" with two checkboxes, both checked at first (`defaultDrawOptions`), changed with core's `setDrawOption()`:
  - "Discard pile replenishes draw pile", with the hint "When the draw pile runs out, the discards are shuffled into a new one (at most twice a race)."
  - "Allow draw from discard pile", with the hint "Start your turn by taking the top discard instead, if you like."

  While the second is checked, the first is checked and disabled, with the hint "Needed to draw from the discard pile."
  The button sends `lobby.createGame.mutate({ drawOptions })`.
  Both waiting rooms show `describeDrawOptions(pending.drawOptions)` under the game length.
  A lobby row for a game with both options off has the chip "Classic".

- [x] **Step 1: Write failing tests.**
  - `"starts a new game with both draw options on by default"`.
  - `"keeps replenishing on and disabled while drawing from the discard pile is on"`.
  - `"lets replenishing be turned off once drawing from the discard pile is off"`.
  - `"starts a classic game with both options off"`.
  - `"shows the draw rules to the organizer and to joiners"`.
  - `"marks a classic game in the lobby list"`.
  - The three `describeDrawOptions` texts.
- [x] **Step 2: Run, expect FAIL. Step 3: Implement. Step 4: Run, expect PASS; commit** (`feat(web): choose the draw options when creating a game`).

### Task 12: Drawing on the table

**Files:**
- Modify: `src/table/Piles.tsx`, `Piles.test.tsx`, `src/screens/GameScreen.tsx`, `GameScreen.test.tsx`, `src/text/phaseHint.mts`, `phaseHint.test.mts`, `src/table/playerOnTurn.mts`, `playerOnTurn.test.mts`, `src/styles.css`, `src/testing/viewFixtures.mts`

**Interfaces:**
- Produces:
  ```ts
  interface PilesProps {
      drawPileCount: number;
      discardTop:    Option<Card>;
      onDiscard:     Option<() => void>;
      onDraw:        Option<() => void>;   // some only in the viewer's draw step
      onTakeDiscard: Option<() => void>;   // some only in the viewer's draw step with a discard top
      drawStep:      boolean;              // dims an empty discard pile in the viewer's draw step
  }
  ```
  - In the viewer's draw step, the draw pile is a highlighted `<button>` (still class `pile draw`) named "Draw a card, 37 left" (the count kept),
    and the discard pile is a `<button>` named "Take <card label> from the discard pile";
    an empty discard pile is dimmed and is not a button.
    Both keep their `data-anim-anchor`.
  - `GameScreen` sends `{ type: "Draw" }` and `{ type: "DrawFromDiscard" }` through `send()`, and renders the table body in `Drawing` and `Replenishing`.
  - `topBarMessage`:
    - `Drawing` for the viewer: "Your turn: draw a card" (`MyTurn`),
      or for a replacement draw "Coup Fourre! Draw a card to replace it" (`MyTurn`);
    - `Drawing` for someone else: "Waiting for <name> to draw" (`Waiting`);
    - `Replenishing`: "Shuffling the discards into a new draw pile" (`Info`).
  - `playerOnTurn` gives the player in `Drawing` and `Replenishing`.

- [x] **Step 1: Write failing tests.**
  - Piles:
    - `"makes the draw pile a button in the viewer's draw step"`;
    - `"makes the discard pile a button that names its top card"`;
    - `"shows an empty discard pile dimmed, not as a button, in a draw step"`;
    - `"has no pile buttons outside the draw step"`.
  - GameScreen:
    - `"sends Draw when the draw pile is tapped"`;
    - `"sends DrawFromDiscard when the discard pile is tapped"`;
    - `"dims every card in the draw step and explains why on a tap"` (the `MustDrawFirst` text);
    - `"asks for two draws after a Coup Fourre"` (the replacement text, then "Your turn: draw a card").
  - phaseHint: the four texts above.
  - playerOnTurn: the two new phases.
- [x] **Step 2: Run, expect FAIL. Step 3: Implement. Step 4: Run, expect PASS; commit** (`feat(web): tap a pile to draw`).

### Task 13: New events on the table

**Files:**
- Modify: `src/animation/steps.mts`, `shownTable.mts`, `src/sound/soundPack.mts`, `src/text/describeEvent.mts`, and their tests, plus `src/table/pickLastMove.test.mts`

**Interfaces:**
- Produces:
  - `stepsFor`:
    `DiscardTaken` flies the card face up from `{ kind: "DiscardPile" }` to the taker's seat anchor;
    `DrawPileReplenished` flies a face-down card from `{ kind: "DiscardPile" }` to `{ kind: "DrawPile" }`.
  - `reveal`:
    a flight from the discard pile shows `after.discardTop`;
    a flight to the draw pile shows `after.drawPileCount`.
  - `drawnBy` also counts the viewer's own `DiscardTaken`, so the card stays hidden in the hand until it lands.
  - `soundPack`:
    `DiscardTaken` by the viewer plays `"draw"`;
    `DrawPileReplenished` plays `"draw"` for everyone (the owner may ask for a shuffle sound later).
  - `describeEvent`:
    `DiscardTaken` gives "You took Roll from the discard pile." or "Ann took Roll from the discard pile.";
    `DrawPileReplenished` gives "The discards were shuffled into a new draw pile of 37 cards."
  - `describeRaceResult` with cause `DeckRanOut` gives:
    - "The deck ran out for the third time, and your team was farthest ahead!"
    - "The deck ran out for the third time, and Team 2 was farthest ahead."
    - "The deck ran out for the third time, and it is a tie."

    The `NoPlays` texts are unchanged.
  - `pickLastMove` keeps `TurnStarted` and `CardDrawn` as its only bookkeeping, so both new events can be the last move.

- [x] **Step 1: Write failing tests** for each bullet: two `stepsFor` cases, two `reveal` cases, the hidden-until-landing case, two sounds, two `describeEvent` texts, three `describeRaceResult` texts, and `"shows a taken discard as the last move"`.
- [x] **Step 2: Run, expect FAIL. Step 3: Implement. Step 4: Run, expect PASS; commit** (`feat(web): animate and describe discard draws and reshuffles`).

### Task 14: Web end-to-end

**Files:**
- Create: `apps/mille-bornes-web/e2e/drawStep.spec.ts`
- Modify: `e2e/support/game.ts`, `e2e/wholeGame.spec.ts`, `e2e/reconnect.spec.ts`

**Interfaces:**
- Produces:
  - `createGame(page: Page, options?: { classic?: boolean }): Promise<void>`, which unchecks both options when `classic` is set.
  - `playToGameOver` handles the draw step:
    when the top bar starts with "Your turn: draw" or "Coup Fourre! Draw", it taps the button named `/^Draw a card/`,
    then waits for the top bar to change, just as `takeTurn` does.
    This branch comes **before** the `isMyTurn` branch:
    "Your turn: draw a card" also starts with "Your turn", and the on-turn marker shows in `Drawing` too,
    so `takeTurn` would otherwise force-tap a dimmed card until the timeout.
  - `untilMyTurn` also draws: when the top bar says "Your turn: draw a card", it taps the draw pile,
    and it returns once the top bar says "Your turn: play or discard a card",
    so the layout, menu, stability and dialogs specs keep working with the default options.
  - `reconnect.spec.ts` creates its game with `{ classic: true }`:
    it expects a 7-card hand and equal draw-pile labels on two phones, which hold only with the automatic draw.

- [x] **Step 1: Write failing specs.**
  - `drawStep.spec.ts`, `"asks for a draw at the start of a turn and draws on a tap"`:
    one phone and a robot, default options;
    on the phone's turn the top bar says "Your turn: draw a card", every hand card is dimmed, and the `/^Draw a card/` button is visible;
    after the tap the hand has 7 cards and the top bar says "Your turn: play or discard a card".
  - `wholeGame.spec.ts` keeps its default-options game and adds `"plays a classic game to the end"` with `{ classic: true }`, asserting the top bar never says "draw a card".
- [x] **Step 2: Run `npm run e2e -w @repo/mille-bornes-web`, expect FAIL. Step 3: Implement. Step 4: Run, expect PASS; commit** (`test(web): end-to-end draw step and classic game`).

### Task 14a: Robot discards avoid feeding the next player

Added after the owner's question about the robot's discard choice.
It runs after Task 14 and before the final gate.

**Files:**
- Modify: `packages/mille-bornes-core/src/bot.mts`, `bot.test.mts`, and any simulation or replay test whose seeded draw-option games move

**Interfaces:**
- Produces: no new exports.
  `discardRank()` (private) gains an exposure penalty, and `chooseCommand()`'s JSDoc states the rule.
  The view must tell the robot whether `drawFromDiscard` is on and who plays next;
  if `PlayerView` lacks either, add the smallest public field it needs
  (the config's draw options are public, and the next seat follows from `view.seats` and the turn order).

The rule, public information only, and only when `drawFromDiscard` is on:
the next player always takes the card just discarded as the top discard and may play it in the same turn,
and the next player is an opponent in every layout.
So a discard candidate is *exposed* when the next player's team could use it right away:
- a remedy that `playRemedy()` accepts on the next team's zone (a hazard showing, a speed limit, or a Roll when it needs one);
- a safety the next team has not played;
- a hazard that `canAttack()` accepts on the robot's own team's zone (the next player could play it on us);
- a distance card that `playDistance()` accepts on the next team's zone and completes its trip exactly.

An exposed candidate is ranked after every unexposed candidate whose own rank is below 4000
(the owner's order: a remedy made useless by its safeties, an unplayable hazard, a dead distance card, a duplicate, a low card).
It stays ahead of cards the robot should keep (a safety, a high distance card), so the robot never throws away something valuable only to dodge a risk.
Ties are broken by the existing order, then by `rand`.
Classic and replenish-only games are unchanged.

- [x] **Step 1: Write failing tests** (`describe("discard exposure")`, draw options on):
  - `"does not discard a remedy that the next team needs"` (the robot holds Driving Ace and Repairs plus a low distance card; the next team is blocked by an Accident: it discards the distance card, not Repairs).
  - `"discards the useless remedy when the next team does not need it"` (the same hand, the next team rolling: Repairs goes first as before).
  - `"does not discard a hazard that could hit the robot's own team"` and `"discards an unplayable hazard that cannot hit anyone"`.
  - `"does not discard a Roll when the next team needs one"` and `"does not discard the distance card that completes the next team's trip"`.
  - `"keeps a safety and a high distance card even when another card is exposed"` (nothing valuable is thrown away to dodge the risk).
  - `"ignores exposure in classic and replenish-only games"` (the same positions give today's discard).
  - Simulation: the whole-game properties still hold with the new rule (invariants, every game finishes).
- [x] **Step 2: Run, expect FAIL. Step 3: Implement. Step 4: Run the core suite (Task 1's replay included), lint, type-check; build core; commit** (`feat(core): robots do not discard what the next player needs`).

## Stage 4: Verification and docs

### Task 15: Full gate, benchmark, and notes

**Files:**
- Modify: `apps/mille-bornes-web/README.md` (drawing from a pile, the create-form options),
  `plans/2026-11-24_mille-bornes-2/milestone-4-carryover.md` (rehearsal items below)

- [x] **Step 1: Gate.**
  Run `npm run all && npm run type-check`; expect exit 0 with only the 2 known `mille-bornes-shared` lint warnings.
- [x] **Step 2: Soak and benchmark.**
  Run `npm run soak -w @repo/mille-bornes-core -- 2000` and `npm run soak -w @repo/mille-bornes-core -- 2000 draw-options`.
  Expect 0 failed games.
  For the dead check, expect a mean well under 1 ms (the target is under 0.1 ms) and a max under 1 ms;
  record both numbers in the report and in the carry-over notes.
- [x] **Step 3: End-to-end.**
  Run `npm run e2e -w @repo/mille-bornes-web`; expect every spec to pass.
- [x] **Step 4: Notes.**
  - The web README: drawing from a pile, and the create-form options.
  - The carry-over notes, for the rehearsal:
    play one game in each mode on real phones;
    check that the two pile buttons are easy to hit at 320 px;
    listen for whether a robot's two delays feel slow;
    check that the reshuffle is noticeable.
- [x] **Step 5: Commit** (`docs: draw options in the web README and rehearsal notes`).

---

## Owner's answers to the open questions

1. **The cap in a draw step:** as planned.
   The race ends at any draw point once the draw pile is empty after the second reshuffle.
2. **The draw-and-discard-back loop:** accepted without another rule.
3. **Nothing to reshuffle:** as planned.
   The draw takes nothing and uses no reshuffle, and the race plays out like classic.
4. **Robot draw delay:** shorter.
   A robot draws after half the usual delay range
   (`robotDelayMinMs / 2` to `robotDelayMaxMs / 2`, rounded down),
   and plays after the usual delay.
5. **Changing the options after creation:** not in this plan.
   The options are fixed when the game is created.
   Reversed on 2026-11-29:
   see `plan-6-game-options.md` and `design.md`, "Game options in the waiting room".
