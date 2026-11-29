import { isDeepStrictEqual } from "node:util";
import fc from "fast-check";
import { chooseCommand } from "./bot.mjs";
import {
    cardSchema, distanceCardSchema, hazardCardSchema, remedyCardSchema, safetyCardSchema, safetyFor
} from "./card.mjs";
import { type PlayerCommand, type SystemCommand } from "./commands.mjs";
import { shuffleCards, shuffleDeck } from "./deck.mjs";
import { classicDrawOptions, defaultDrawOptions, type DrawOptions } from "./drawOptions.mjs";
import { applyPlayerCommand, applySystemCommand } from "./engine.mjs";
import { type GameEvent } from "./events.mjs";
import { type Game, type GameConfig, type RaceResult } from "./game.mjs";
import { PlayerId, type TeamIndex } from "./ids.mjs";
import { checkInvariants } from "./invariants.mjs";
import { type Rejection } from "./rejection.mjs";
import { type GameLength } from "./scoring.mjs";
import {
    commandKey, playGame, seededRandom, simulationPolicySchema, type SimulationPolicy
} from "./simulation.mjs";
import {
    deepFreeze, oneOnOne, scoresTheLongWay, threeByTwo, threeSolo, twoByTwo
} from "./testHelpers.mjs";
import { candidateCommands, eventsFor, legalPlays, viewFor } from "./view.mjs";


interface Layout {
    readonly seats:  number;
    readonly config: () => GameConfig;
}


const layouts: ReadonlyArray<Layout> = [
    { seats: 2, config: oneOnOne },
    { seats: 3, config: threeSolo },
    { seats: 4, config: twoByTwo },
    { seats: 6, config: threeByTwo },
];
const extensionLayouts = layouts.filter((l) => l.seats !== 4);
const lengths: ReadonlyArray<GameLength> = ["Quick", "Short", "Full"];
const policies = simulationPolicySchema.options;

// Few whole games per layout keep the suite quick; the soak script
// (`npm run soak`) plays thousands more.  Random players waste cards, so their
// Full games are the longest.
const robotRuns = 100;
const randomRuns = (length: GameLength): number => length === "Full" ? 25 : 50;

// A fixed batch, so the Extension tests always exercise the same races.
const extensionSeeds = Array.from({ length: 20 }, (_, i) => i + 1);

// The games whose states the engine properties sample; fewer with the draw
// options on, whose random-policy games are the longest.
const reachableSeeds = Array.from({ length: 10 }, (_, i) => i + 1);
const reachableDrawSeeds = [1, 2, 3];

/** Only the replenish option on: no draw step, but reshuffles. */
const replenishOnly: DrawOptions = { replenish: true, drawFromDiscard: false };


// Throws, so fast-check sees the failure and shrinks it.
function check(condition: boolean, message: () => string): void {
    if (!condition) {
        throw new Error(message());
    }
}


/** One simulated game: its layout, length, seed, policy and draw options. */
interface Run {
    readonly layout:       Layout;
    readonly length:       GameLength;
    readonly seed:         number;
    readonly policy?:      SimulationPolicy;
    /** Default: classic. */
    readonly drawOptions?: DrawOptions;
}


function label(run: Run): string {
    const options = run.drawOptions ?? classicDrawOptions;
    const draws = options.replenish ?
        `, replenish${options.drawFromDiscard ? " and draw from discard" : ""}` :
        "";
    return `${run.policy ?? "Bot"} policy, ${run.layout.seats} seats, ${run.length}, ` +
        `seed ${run.seed}${draws}`;
}


/** Plays a game and unwraps the result. */
function played(
    run: Run,
    onStep?: (g: Game) => void,
    onApplied?: (command: string, events: ReadonlyArray<GameEvent>) => void
): Game {
    const result = playGame(
        {
            ...run.layout.config(),
            length:      run.length,
            drawOptions: run.drawOptions ?? classicDrawOptions,
        },
        seededRandom(run.seed),
        undefined,
        {
            label:  label(run),
            policy: run.policy ?? "Bot",
            ...(onStep ? { onStep } : {}),
            ...(onApplied ? { onApplied } : {}),
        }
    );
    return result.throwIfFailed().game;
}


/** Every state a game passes through, the dealt game first. */
function statesOf(run: Run): ReadonlyArray<Game> {
    const states: Array<Game> = [];
    played(run, (g) => states.push(g));
    return states;
}


function holdsCounter(g: Game): boolean {
    const phase = g.phase;
    return phase.kind === "HazardIncoming" &&
        g.players.some((p) => p.team === phase.target && p.hand.includes(safetyFor(phase.hazard)));
}


let reachableCache: ReadonlyArray<ReadonlyArray<Game>> | undefined;


/**
 * States captured from simulated games under both policies, in buckets by
 * what the game waits for, so sampling reaches the rarer phases.  Every state
 * is deep-frozen, so any engine mutation throws a TypeError.
 */
function reachable(): ReadonlyArray<ReadonlyArray<Game>> {
    if (!reachableCache) {
        const runs = (seeds: ReadonlyArray<number>, drawOptions: DrawOptions): Array<Game> => {
            return layouts.flatMap((layout) => policies.flatMap((policy) => {
                return seeds.flatMap((seed) => {
                    return statesOf({ layout, length: "Short", seed, policy, drawOptions });
                });
            }));
        };
        const all = [
            ...runs(reachableSeeds, classicDrawOptions),
            ...runs(reachableDrawSeeds, defaultDrawOptions),
        ].map(deepFreeze);
        const kind = (g: Game): Game["phase"]["kind"] => g.phase.kind;
        reachableCache = [
            // Turns and draw steps are most states; every 5th bounds the
            // number kept.
            all.filter((g) => kind(g) === "Turn").filter((_, i) => i % 5 === 0),
            all.filter((g) => kind(g) === "HazardIncoming" && !holdsCounter(g)),
            all.filter(holdsCounter),
            all.filter((g) => kind(g) === "ExtensionOffer"),
            all.filter((g) => kind(g) === "RaceOver" || kind(g) === "GameOver"),
            all.filter((g) => kind(g) === "Drawing").filter((_, i) => i % 5 === 0),
            all.filter((g) => kind(g) === "Replenishing"),
        ];
    }
    return reachableCache;
}


// Sampling weights for the buckets of `reachable()`, Turns the heaviest
// since most rules apply only there.
const bucketWeights = [4, 2, 2, 1, 1, 2, 1];


/** Samples reachable states across the phases they wait for. */
function reachableState(): fc.Arbitrary<Game> {
    return fc.oneof(...reachable().flatMap((bucket, i) => bucket.length === 0 ?
        [] :
        [{ weight: bucketWeights[i]!, arbitrary: fc.constantFrom(...bucket) }]));
}


const commandTypes = [
    "Drive", "Attack", "Remedy", "PlaySafety", "Discard", "CoupFourre", "CallExtension",
    "DeclineExtension", "Draw", "DrawFromDiscard",
] as const;


/** Every well-formed command shape: the right kind of card, a real team. */
function wellFormedCommand(teamCount: number): fc.Arbitrary<PlayerCommand> {
    const team = fc.integer({ min: 0, max: teamCount - 1 }).map((t) => t as TeamIndex);
    const command: fc.Arbitrary<PlayerCommand> = fc.oneof(
        fc.record({ type: fc.constant("Drive" as const), card: fc.constantFrom(...distanceCardSchema.options) }),
        fc.record({
            type:       fc.constant("Attack" as const),
            card:       fc.constantFrom(...hazardCardSchema.options),
            targetTeam: team,
        }),
        fc.record({ type: fc.constant("Remedy" as const), card: fc.constantFrom(...remedyCardSchema.options) }),
        fc.record({
            type: fc.constantFrom("PlaySafety" as const, "CoupFourre" as const),
            card: fc.constantFrom(...safetyCardSchema.options),
        }),
        fc.record({ type: fc.constant("Discard" as const), card: fc.constantFrom(...cardSchema.options) }),
        fc.constantFrom({ type: "CallExtension" as const }, { type: "DeclineExtension" as const }),
        fc.constantFrom({ type: "Draw" as const }, { type: "DrawFromDiscard" as const })
    );
    return command;
}


/** Commands with a real or junk type and hostile fields, or anything at all. */
const hostileCommand: fc.Arbitrary<unknown> = fc.oneof(
    fc.record({
        type: fc.oneof(
            fc.constantFrom(...commandTypes),
            fc.constantFrom("__proto__", "constructor", "toString", ""),
            fc.string()
        ),
        card: fc.oneof(
            fc.constantFrom(...cardSchema.options),
            fc.constantFrom("__proto__", "constructor"),
            fc.string(),
            fc.anything()
        ),
        targetTeam: fc.oneof(
            fc.integer({ min: -2, max: 5 }),
            fc.constantFrom(NaN, -0, 1.5, Infinity, "1"),
            fc.anything()
        ),
    }, { requiredKeys: [] }),
    fc.constantFrom(null, undefined, 0, "", [], {}),
    fc.anything()
);


const unknownPlayer = PlayerId.tryCreate("99999999-9999-4999-8999-999999999999").throwIfFailed();


/** A player id: someone in the game, a stranger, or not an id at all. */
function anyPlayer(g: Game): fc.Arbitrary<unknown> {
    return fc.oneof(
        fc.constantFrom(...g.players.map((p) => p.seat.id)),
        fc.constant(unknownPlayer),
        fc.uuid(),
        fc.anything()
    );
}


/**
 * The players the phase lets act, or everyone when the race is over or the
 * draw pile is being replenished (when no player may act).
 */
function actors(g: Game): ReadonlyArray<PlayerId> {
    const phase = g.phase;
    const ids = (pred: (p: Game["players"][number]) => boolean): Array<PlayerId> => {
        return g.players.filter(pred).map((p) => p.seat.id);
    };
    switch (phase.kind) {
        case "Turn":
        case "Drawing":
            return [phase.player];
        case "HazardIncoming":
            return ids((p) => p.team === phase.target);
        case "ExtensionOffer":
            return [phase.decider];
        case "Replenishing":
        case "RaceOver":
        case "GameOver":
            return ids(() => true);
    }
}


/**
 * Commands a player might plausibly try in the phase: every Coup Fourre in a
 * hazard window, the decision in an Extension offer, and otherwise every
 * command for the cards in hand, whether the rules allow it or not.
 */
function plausibleCommands(g: Game, by: PlayerId): ReadonlyArray<PlayerCommand> {
    switch (g.phase.kind) {
        case "HazardIncoming":
            return safetyCardSchema.options.map((card) => ({ type: "CoupFourre", card }));
        case "ExtensionOffer":
            return [{ type: "CallExtension" }, { type: "DeclineExtension" }];
        default: {
            const plays = candidateCommands(viewFor(g, by).throwIfFailed());
            return plays.length > 0 ? plays : [{ type: "CallExtension" }];
        }
    }
}


/**
 * A player and a well-formed command, weighted so the rules are reached: 70%
 * from a player the phase lets act (mostly with a plausible command), 30%
 * from anyone with any well-formed command, for the phase and turn gates.
 */
function wellFormedSample(g: Game): fc.Arbitrary<readonly [unknown, PlayerCommand]> {
    const actor = fc.constantFrom(...actors(g)).chain((by) => fc.tuple(
        fc.constant(by),
        fc.oneof(
            { weight: 4, arbitrary: fc.constantFrom(...plausibleCommands(g, by)) },
            { weight: 1, arbitrary: wellFormedCommand(g.teams.length) }
        )
    ));
    const anyone = fc.tuple(anyPlayer(g), wellFormedCommand(g.teams.length));
    return fc.oneof({ weight: 7, arbitrary: actor }, { weight: 3, arbitrary: anyone });
}


// Refusals that come before the rules: the phase, the turn, the draw step or
// the shape.
const gateReasons: ReadonlySet<Rejection["reason"]> = new Set<Rejection["reason"]>([
    "WrongPhase", "NotInGame", "WindowOpen", "ExtensionOfferOpen", "NotYourTurn", "MalformedCommand",
    "NoWindowOpen", "NoExtensionOffer", "NotOnTargetTeam", "NotTheCaller", "MustDrawFirst",
    "AlreadyDrew", "DiscardPileEmpty",
]);


const deckKinds = ["Standard", "Reduced"] as const;


/** Valid system commands, decks that are wrong in every way, and junk. */
const anySystemCommand: fc.Arbitrary<unknown> = fc.oneof(
    fc.constantFrom({ type: "CloseHazardWindow" }, { type: "CloseExtensionOffer" }),
    fc.tuple(fc.constantFrom(...deckKinds), fc.integer())
    .map(([kind, seed]) => ({ type: "StartNextRace", deck: shuffleDeck(kind, seededRandom(seed)) })),
    fc.tuple(fc.constantFrom(...deckKinds), fc.integer(), fc.nat({ max: 100 }))
    .map(([kind, seed, n]) => ({ type: "StartNextRace", deck: shuffleDeck(kind, seededRandom(seed)).slice(n) })),
    fc.record({ type: fc.constant("StartNextRace"), deck: fc.array(fc.constantFrom(...cardSchema.options)) }),
    fc.record({ type: fc.constant("StartNextRace"), deck: fc.anything() }, { requiredKeys: [] }),
    fc.record({
        type:  fc.constant("ReplenishDrawPile"),
        cards: fc.array(fc.constantFrom(...cardSchema.options)),
    }),
    fc.record(
        { type: fc.constant("ReplenishDrawPile"), cards: fc.anything() },
        { requiredKeys: [] }
    ),
    fc.record({
        type: fc.oneof(
            fc.constantFrom(
                "CloseHazardWindow", "CloseExtensionOffer", "StartNextRace", "ReplenishDrawPile",
                "__proto__"
            ),
            fc.string()
        ),
        deck:  fc.anything(),
        cards: fc.anything(),
    }, { requiredKeys: [] }),
    fc.anything()
);


/**
 * ReplenishDrawPile commands for a game: the discards below the top, shuffled
 * (valid in Replenishing), and wrong piles: one card short, with the top
 * discard, and with an extra card.
 */
function replenishCommands(g: Game): fc.Arbitrary<SystemCommand> {
    const below = g.discardPile.slice(0, -1);
    return fc.integer()
    .map((seed) => shuffleCards(below, seededRandom(seed)))
    .chain((cards) => fc.constantFrom(
        cards,
        cards.slice(1),
        [...cards, ...g.discardPile.slice(-1)],
        [...cards, cardSchema.options[0]!]
    ))
    .map((cards) => ({ type: "ReplenishDrawPile", cards }));
}


/** Every card with every command type, and attacks on every team. */
function everyCommand(teamCount: number): ReadonlyArray<PlayerCommand> {
    const teams = Array.from({ length: teamCount }, (_, t) => t as TeamIndex);
    return [
        ...cardSchema.options.flatMap((card) => [
            ...["Drive", "Remedy", "PlaySafety", "CoupFourre", "Discard"].map((type) => ({ type, card })),
            ...teams.map((targetTeam) => ({ type: "Attack", card, targetTeam })),
        ] as unknown as Array<PlayerCommand>),
        { type: "CallExtension" },
        { type: "DeclineExtension" },
        { type: "Draw" },
        { type: "DrawFromDiscard" },
    ];
}


/** The result of every race in the Extension batch, under both policies. */
function extensionBatchResults(): ReadonlyArray<{ run: Run; result: RaceResult }> {
    const results: Array<{ run: Run; result: RaceResult }> = [];
    for (const layout of extensionLayouts) {
        for (const policy of policies) {
            for (const seed of extensionSeeds) {
                const run: Run = { layout, length: "Short", seed, policy };
                played(run, (g) => {
                    if (g.phase.kind === "RaceOver" || g.phase.kind === "GameOver") {
                        results.push({ run, result: g.phase.result });
                    }
                });
            }
        }
    }
    return results;
}


function coupFourreCount(g: Game): number {
    return g.teams.flatMap((t) => t.zone.safeties).filter((s) => s.coupFourre).length;
}


// The batch played with the draw options on, as the classic coverage tests
// play theirs.  Its random-policy games reshuffle often and take about 0.2 s
// each, most of the batch's time.
const drawBatchSeeds = Array.from({ length: 40 }, (_, i) => i + 1);

// Under replenish a race seldom ends NoPlays, since the reshuffle cap usually
// ends it first: the batch above has none.  These robot games, found by
// scanning seeds 1 to 200 of every layout, end some races NoPlays.  Two use
// the default options (both on), two only replenish.  A test below requires
// every one to still end a race NoPlays, so drift names the run.
const noPlaysRuns: ReadonlyArray<Run> = ([
    [56, "Full", defaultDrawOptions],
    [134, "Full", defaultDrawOptions],
    [21, "Short", replenishOnly],
    [137, "Full", replenishOnly],
] as const).map(([seed, length, drawOptions]) => {
    return { layout: layouts[1]!, seed, length, drawOptions };
});


/** A race that ended with cause NoPlays: the finished game and its run. */
interface NoPlaysEnd {
    readonly run:  Run;
    readonly game: Game;
}


/** What the games played with the draw options on showed; see `drawBatch()`. */
interface DrawBatch {
    /** Labels of the games of the seed batch that reshuffled. */
    readonly reshuffled:     ReadonlyArray<string>;
    /** Labels of the games of the seed batch with a race ended by the cap. */
    readonly deckRanOut:     ReadonlyArray<string>;
    /** Every race end with cause NoPlays, the pinned games' included. */
    readonly noPlays:        ReadonlyArray<NoPlaysEnd>;
    /** Every race result, and whether the draw pile was empty at the end. */
    readonly results:        ReadonlyArray<{ result: RaceResult; drawPileEmpty: boolean }>;
    /** The draw steps left without a draw, described. */
    readonly drawStepFaults: ReadonlyArray<string>;
    /** The draw steps seen, and the draws from the discard pile by policy. */
    readonly counts:         ReadonlyMap<"Drawing" | SimulationPolicy, number>;
}


let drawBatchCache: DrawBatch | undefined;


const drawEvents: ReadonlySet<GameEvent["type"]> = new Set<GameEvent["type"]>([
    "CardDrawn", "DiscardTaken", "DrawPileReplenished", "RaceEnded",
]);


// Whether a draw step (`from`) was followed by a draw (`events`, with those of
// the reshuffle it waited for), or by the turn with nothing drawn because the
// draw pile was empty.
function drewFrom(from: Game, events: ReadonlyArray<GameEvent>, after: Game): boolean {
    const phase = from.phase;
    if (phase.kind !== "Drawing") {
        return false;
    }
    const index = from.players.findIndex((p) => p.seat.id === phase.player);
    const nothingDrawn = from.drawPile.length === 0 &&
        after.phase.kind === "Turn" && after.phase.player === phase.player &&
        after.players[index]!.hand.length === from.players[index]!.hand.length;
    return events.some((e) => drawEvents.has(e.type)) || nothingDrawn;
}


/**
 * Plays the seed batch (every layout under both policies, Short, both draw
 * options on) and the pinned NoPlays games once, and keeps what the tests
 * below check.
 */
function drawBatch(): DrawBatch {
    if (drawBatchCache) {
        return drawBatchCache;
    }
    const batchRuns: Array<Run> = layouts.flatMap((layout) => policies.flatMap((policy) => {
        return drawBatchSeeds.map((seed): Run => {
            return { layout, length: "Short", seed, policy, drawOptions: defaultDrawOptions };
        });
    }));
    const reshuffled: Array<string> = [];
    const deckRanOut: Array<string> = [];
    const noPlays: Array<NoPlaysEnd> = [];
    const results: Array<{ result: RaceResult; drawPileEmpty: boolean }> = [];
    const drawStepFaults: Array<string> = [];
    const counts = new Map<"Drawing" | SimulationPolicy, number>();
    const count = (key: "Drawing" | SimulationPolicy, n: number): void => {
        counts.set(key, (counts.get(key) ?? 0) + n);
    };
    for (const run of [...batchRuns, ...noPlaysRuns]) {
        const inBatch = batchRuns.includes(run);
        let prev: Game | undefined;
        let events: ReadonlyArray<GameEvent> = [];
        // A draw step whose draw waits for the reshuffle that follows.
        let owed: Game | undefined;
        played(run, (g) => {
            const from = owed ?? prev;
            if (from?.phase.kind === "Drawing") {
                if (!owed && g.phase.kind === "Replenishing" && events.length === 0) {
                    owed = from;
                }
                else {
                    owed = undefined;
                    if (!drewFrom(from, events, g)) {
                        drawStepFaults.push(
                            `${label(run)}, race ${g.raceNumber}: ${JSON.stringify(events)}`
                        );
                    }
                }
            }
            count("Drawing", g.phase.kind === "Drawing" ? 1 : 0);
            if (g.phase.kind === "RaceOver" || g.phase.kind === "GameOver") {
                const result = g.phase.result;
                results.push({ result, drawPileEmpty: g.drawPile.length === 0 });
                const cause = result.outcome.kind === "Exhausted" ? result.outcome.cause : "none";
                if (cause === "NoPlays") {
                    noPlays.push({ run, game: g });
                }
                if (cause === "DeckRanOut" && inBatch) {
                    deckRanOut.push(label(run));
                }
            }
            prev = g;
        }, (command, applied) => {
            events = applied;
            if (command === "ReplenishDrawPile" && inBatch) {
                reshuffled.push(label(run));
            }
            count(run.policy ?? "Bot", applied.filter((e) => e.type === "DiscardTaken").length);
        });
    }
    drawBatchCache = {
        reshuffled, deckRanOut, noPlays, results, drawStepFaults, counts,
    };
    return drawBatchCache;
}


// The game with `player` on turn, so legality can be asked of a finished race.
function withTurn(g: Game, player: PlayerId): Game {
    return { ...g, phase: { kind: "Turn", player } };
}


describe("simulation", () => {

    describe("seededRandom()", () => {

        it("produces the same sequence on every call", () => {
            const sequence = (): Array<number> => {
                const rand = seededRandom(7);
                return Array.from({ length: 20 }, () => rand());
            };
            const first = sequence();
            expect(sequence()).toEqual(first);
            expect(first.every((x) => x >= 0 && x < 1)).toBeTrue();
            expect(new Set(first).size).toBe(first.length);
        });

    });


    describe("playGame()", () => {

        for (const layout of layouts) {
            for (const length of lengths) {
                it(`plays ${layout.seats}-seat ${length} robot games to GameOver, invariants holding`, () => {
                    fc.assert(fc.property(fc.nat(), (seed) => {
                        const run: Run = { layout, length, seed };
                        check(played(run).phase.kind === "GameOver", () => `${label(run)}: not over`);
                    }), { numRuns: robotRuns });
                });


                it(`plays ${layout.seats}-seat ${length} random-policy games to GameOver, deep-frozen`, () => {
                    fc.assert(fc.property(fc.nat(), (seed) => {
                        const run: Run = { layout, length, seed, policy: "Random" };
                        check(played(run, deepFreeze).phase.kind === "GameOver", () => `${label(run)}: not over`);
                    }), { numRuns: randomRuns(length) });
                });
            }
        }


        it("fails, naming the label, race, phase and last command, when the game outlasts maxSteps", () => {
            const result = playGame(oneOnOne(), seededRandom(1), 3, { label: "seed 1" });
            expect(result.failed).toBeTrue();
            expect(result.failed && result.error)
            .toMatch(/^seed 1: no GameOver within 3 steps \(race 1, \w+, last command \w+\)$/);
        });


        it("calls onStep with every state, the dealt game first and GameOver last", () => {
            const states: Array<Game> = [];
            const result = playGame(
                { ...oneOnOne(), length: "Quick" },
                seededRandom(1),
                undefined,
                { onStep: (g) => states.push(g) }
            ).throwIfFailed();
            expect(states.length).toBe(result.steps + 1);
            expect(states[0]!.raceNumber).toBe(1);
            expect(states.at(-1)).toBe(result.game);
            expect(result.racesPlayed).toBe(result.game.raceNumber);
        });


        it("emits HazardLanded for every CloseHazardWindow applied", () => {
            const closes: Array<ReadonlyArray<GameEvent>> = [];
            for (const layout of layouts) {
                for (const policy of policies) {
                    playGame(
                        { ...layout.config(), length: "Short" },
                        seededRandom(3),
                        undefined,
                        {
                            policy,
                            onApplied: (command, events) => {
                                if (command === "CloseHazardWindow") {
                                    closes.push(events);
                                }
                            },
                        }
                    ).throwIfFailed();
                }
            }
            expect(closes.length).toBeGreaterThan(0);
            expect(closes.every((events) => events.some((e) => e.type === "HazardLanded"))).toBeTrue();
        });


        it("plays whole games on deep-frozen states without a TypeError", () => {
            for (const layout of layouts) {
                for (const seed of [1, 2]) {
                    expect(() => played({ layout, length: "Short", seed }, deepFreeze)).not.toThrow();
                }
            }
        });


        it("reaches an Extension offer and a called Extension in 2-, 3- and 6-seat games", () => {
            for (const layout of extensionLayouts) {
                const states = extensionSeeds.flatMap((seed) => statesOf({ layout, length: "Short", seed }));
                expect(states.some((g) => g.phase.kind === "ExtensionOffer"))
                .withContext(`${layout.seats} seats offered`)
                .toBeTrue();
                expect(states.some((g) => g.extension.kind === "Called"))
                .withContext(`${layout.seats} seats called`)
                .toBeTrue();
            }
        });


        it("pays Extension to the caller only when it completes the trip, else to everyone else", () => {
            let callerCompleted = 0;
            let callerFailed = 0;
            for (const { run, result } of extensionBatchResults()) {
                const caller = result.outcome.extensionCaller;
                if (caller === null) {
                    expect(result.scores.every((s) => s.extension === 0)).toBeTrue();
                    continue;
                }
                const completed = result.outcome.kind === "TripCompleted" && result.outcome.team === caller;
                if (completed) {
                    callerCompleted++;
                }
                else {
                    callerFailed++;
                }
                const expected = result.scores.map((_, t) => (completed ? t === caller : t !== caller) ? 200 : 0);
                expect(result.scores.map((s): number => s.extension))
                .withContext(`${label(run)}: ${JSON.stringify(result.outcome)}`)
                .toEqual(expected);
            }
            expect(callerCompleted).withContext("races the caller completed").toBeGreaterThan(0);
            expect(callerFailed).withContext("races the caller did not complete").toBeGreaterThan(0);
        });


        it("random players reach a non-caller completing 1,000 and a Coup Fourre on an empty draw pile", () => {
            let nonCallerCompleted = 0;
            for (const { result } of extensionBatchResults()) {
                const o = result.outcome;
                if (o.kind === "TripCompleted" && o.extensionCaller !== null && o.team !== o.extensionCaller) {
                    nonCallerCompleted++;
                }
            }
            // A Coup Fourre adds a CF safety to a zone; count those made with
            // the draw pile already empty.
            const emptyPileCoupFourres = layouts.flatMap((layout) => extensionSeeds.flatMap((seed) => {
                const states = statesOf({ layout, length: "Short", seed, policy: "Random" });
                return states.slice(1).filter((g, i) => states[i]!.drawPile.length === 0 &&
                    coupFourreCount(g) > coupFourreCount(states[i]!));
            })).length;
            expect(nonCallerCompleted).toBeGreaterThan(0);
            expect(emptyPileCoupFourres).toBeGreaterThan(0);
        });


        it("scores a race that ended early exactly as playing the discards out would", () => {
            const seeds = Array.from({ length: 40 }, (_, i) => i + 1);
            for (const policy of policies) {
                let early = 0;
                for (const layout of layouts) {
                    for (const seed of seeds) {
                        const run: Run = { layout, length: "Short", seed, policy };
                        for (const g of statesOf(run)) {
                            const phase = g.phase;
                            // Races won by completing the trip may leave live cards.
                            if ((phase.kind !== "RaceOver" && phase.kind !== "GameOver") ||
                                phase.result.outcome.kind !== "Exhausted" ||
                                g.players.every((p) => p.hand.length === 0)) {
                                continue;
                            }
                            early++;
                            expect(scoresTheLongWay(g).throwIfFailed())
                            .withContext(label(run))
                            .toEqual(phase.result.scores);
                        }
                    }
                }
                expect(early).withContext(`${policy} early endings`).toBeGreaterThan(0);
            }
        });


        it("plays whole games with the draw options on and keeps every invariant", () => {
            // playGame() checks the invariants on every state.
            for (const layout of layouts) {
                for (const policy of policies) {
                    const options = fc.constantFrom(defaultDrawOptions, replenishOnly);
                    fc.assert(fc.property(fc.nat(), options, (seed, drawOptions) => {
                        const run: Run = { layout, length: "Short", seed, policy, drawOptions };
                        const over = played(run, policy === "Random" ? deepFreeze : undefined);
                        check(over.phase.kind === "GameOver", () => `${label(run)}: not over`);
                    }), { numRuns: policy === "Bot" ? 10 : 3 });
                }
            }
        });


        it("reaches a reshuffle, a DeckRanOut end and a NoPlays end with the draw options on", () => {
            const { reshuffled, deckRanOut, noPlays } = drawBatch();
            const found: ReadonlyArray<readonly [string, ReadonlyArray<string>]> = [
                ["a reshuffle", reshuffled],
                ["a DeckRanOut end", deckRanOut],
                ["a NoPlays end", noPlays.map((e) => label(e.run))],
            ];
            for (const [kind, labels] of found) {
                expect(labels.length)
                .withContext(`no game reached ${kind}; seeds 1 to 40 of every layout, both ` +
                    `policies, and ${noPlaysRuns.map(label).join("; ")}`)
                .toBeGreaterThan(0);
            }
        });


        it("ends at least one race NoPlays in every pinned game", () => {
            const { noPlays } = drawBatch();
            for (const run of noPlaysRuns) {
                expect(noPlays.filter((e) => e.run === run).length)
                .withContext(`${label(run)} no longer ends a race NoPlays`)
                .toBeGreaterThan(0);
            }
        });


        it("never awards Delayed Action with the replenish option on", () => {
            const { results } = drawBatch();
            const trips = results.filter(({ result }) => result.outcome.kind === "TripCompleted");
            for (const { result } of results) {
                const o = result.outcome;
                expect(o.kind === "TripCompleted" && o.delayedAction).toBeFalse();
                expect(result.scores.every((s) => s.delayedAction === 0)).toBeTrue();
            }
            // The trips that classic rules would award Delayed Action.
            expect(trips.filter((t) => t.drawPileEmpty).length).toBeGreaterThan(0);
        });


        it("ends a race for NoPlays only when no player holds a play other than a Discard", () => {
            const { noPlays } = drawBatch();
            expect(noPlays.length).toBeGreaterThan(0);
            for (const { run, game } of noPlays) {
                for (const { seat } of game.players) {
                    const v = viewFor(withTurn(game, seat.id), seat.id).throwIfFailed();
                    const plays = legalPlays(v).filter((c) => c.type !== "Discard");
                    expect(plays.map(commandKey))
                    .withContext(`${label(run)}, ${seat.name}`)
                    .toEqual([]);
                }
            }
        });


        it("ends a race for NoPlays only when no card in circulation can be played by any team", () => {
            // Every distinct card in a hand or on a pile, put in the hand of a
            // seat of each team on turn, with every command shape that plays
            // it: none is accepted.
            const playing: ReadonlySet<PlayerCommand["type"]> = new Set<PlayerCommand["type"]>([
                "Drive", "Remedy", "PlaySafety", "Attack",
            ]);
            const { noPlays } = drawBatch();
            let tried = 0;
            expect(noPlays.length).toBeGreaterThan(0);
            for (const { run, game } of noPlays) {
                const circulating = new Set([
                    ...game.players.flatMap((p) => p.hand), ...game.drawPile, ...game.discardPile,
                ]);
                const commands = everyCommand(game.teams.length).flatMap((cmd) => {
                    return "card" in cmd && playing.has(cmd.type) && circulating.has(cmd.card) ?
                        [{ cmd, card: cmd.card }] :
                        [];
                });
                for (const team of game.teams.keys()) {
                    const index = game.players.findIndex((p) => p.team === team);
                    const { seat } = game.players[index]!;
                    for (const { cmd, card } of commands) {
                        const holding: Game = {
                            ...withTurn(game, seat.id),
                            players: game.players.map((p, i) => {
                                return i === index ? { ...p, hand: [...p.hand, card] } : p;
                            }),
                        };
                        tried++;
                        expect(applyPlayerCommand(holding, seat.id, cmd).succeeded)
                        .withContext(`${label(run)}, team ${team}: ${commandKey(cmd)}`)
                        .toBeFalse();
                    }
                }
            }
            expect(tried).toBeGreaterThan(0);
        });


        it("never leaves a draw step without a draw", () => {
            const { drawStepFaults, counts } = drawBatch();
            expect(counts.get("Drawing")).toBeGreaterThan(0);
            expect(drawStepFaults).toEqual([]);
            // Both policies take from the discard pile too.
            for (const policy of policies) {
                expect(counts.get(policy)).withContext(policy).toBeGreaterThan(0);
            }
        });

    });


    describe("engine", () => {

        it("samples draw steps and reshuffles among the reachable states", () => {
            const [, , , , , drawing, replenishing] = reachable();
            expect(drawing!.length).withContext("Drawing").toBeGreaterThan(0);
            expect(replenishing!.length).withContext("Replenishing").toBeGreaterThan(0);
        });


        it("never throws on well-formed commands from anyone, and a rejection changes nothing", () => {
            const sample = reachableState().chain((g) => fc.tuple(fc.constant(g), wellFormedSample(g)));
            let accepted = 0;
            let ruleRejected = 0;
            let drawsAccepted = 0;
            const reasons = new Set<Rejection["reason"]>();
            fc.assert(fc.property(sample, ([g, [by, cmd]]) => {
                const before = structuredClone(g);
                const result = applyPlayerCommand(g, by as PlayerId, deepFreeze(cmd));
                if (result.failed) {
                    check(isDeepStrictEqual(g, before), () => "a rejected command changed the game");
                    ruleRejected += gateReasons.has(result.error.reason) ? 0 : 1;
                    reasons.add(result.error.reason);
                }
                else {
                    accepted++;
                    drawsAccepted += g.phase.kind === "Drawing" ? 1 : 0;
                    const valid = checkInvariants(result.value.game);
                    check(valid.succeeded, () => `${JSON.stringify(cmd)}: ${valid.failed && valid.error}`);
                }
            }), { numRuns: 2000 });
            // So the property cannot quietly stop reaching the rules: runs
            // observed about 390 accepted (some 40 of them draws) and 520
            // refused by a rule.
            expect(accepted).withContext("accepted").toBeGreaterThanOrEqual(250);
            expect(ruleRejected).withContext("refused by a rule").toBeGreaterThanOrEqual(400);
            expect(drawsAccepted).withContext("draws accepted").toBeGreaterThan(0);
            for (const reason of ["MustDrawFirst", "AlreadyDrew"] as const) {
                expect(reasons.has(reason)).withContext(reason).toBeTrue();
            }
        });


        it("never throws on malformed or hostile player commands", () => {
            const sample = reachableState().chain((g) => fc.tuple(fc.constant(g), anyPlayer(g), hostileCommand));
            fc.assert(fc.property(sample, ([g, by, cmd]) => {
                const before = structuredClone(g);
                const result = applyPlayerCommand(g, by as PlayerId, deepFreeze(cmd) as PlayerCommand);
                if (result.failed) {
                    check(isDeepStrictEqual(g, before), () => "a rejected command changed the game");
                }
                else {
                    check(checkInvariants(result.value.game).succeeded, () => "an invariant broke");
                }
            }), { numRuns: 2000 });
        });


        it("never throws on valid or invalid system commands", () => {
            const sample = reachableState().chain((g) => fc.tuple(
                fc.constant(g),
                fc.oneof(anySystemCommand, replenishCommands(g))
            ));
            let replenished = 0;
            let wrongPile = 0;
            fc.assert(fc.property(sample, ([g, cmd]) => {
                const before = structuredClone(g);
                const result = applySystemCommand(g, deepFreeze(cmd) as SystemCommand);
                if (result.failed) {
                    check(isDeepStrictEqual(g, before), () => "a rejected command changed the game");
                    wrongPile += result.error.reason === "WrongDrawPile" ? 1 : 0;
                }
                else {
                    check(checkInvariants(result.value.game).succeeded, () => "an invariant broke");
                    replenished += g.phase.kind === "Replenishing" ? 1 : 0;
                }
            }), { numRuns: 2000 });
            expect(replenished).withContext("reshuffles accepted").toBeGreaterThan(0);
            expect(wrongPile).withContext("WrongDrawPile").toBeGreaterThan(0);
        });


        it("accepts every command in legalPlays() and rejects every other candidate", () => {
            fc.assert(fc.property(reachableState(), (g) => {
                for (const { seat } of g.players) {
                    const v = viewFor(g, seat.id).throwIfFailed();
                    const legal = legalPlays(v);
                    const legalKeys = new Set(legal.map(commandKey));
                    for (const cmd of legal) {
                        const result = applyPlayerCommand(g, seat.id, cmd);
                        check(result.succeeded, () => `refused ${commandKey(cmd)}`);
                        const { game, events } = result.throwIfFailed();
                        const valid = checkInvariants(game);
                        check(valid.succeeded, () => `${commandKey(cmd)}: ${valid.failed && valid.error}`);
                        for (const { seat: viewer } of game.players) {
                            check(viewFor(game, viewer.id).succeeded, () => `no view after ${commandKey(cmd)}`);
                            check(eventsFor(viewer.id, events).length === events.length, () => "events lost");
                        }
                    }
                    const others = [...candidateCommands(v), ...everyCommand(g.teams.length)]
                    .filter((cmd) => !legalKeys.has(commandKey(cmd)));
                    for (const cmd of others) {
                        check(applyPlayerCommand(g, seat.id, cmd).failed, () => `accepted ${commandKey(cmd)}`);
                    }
                }
            }), { numRuns: 200 });
        });


        it("accepts every command chooseCommand() returns, whatever rand returns", () => {
            fc.assert(fc.property(reachableState(), fc.double(), (g, x) => {
                for (const { seat } of g.players) {
                    const cmd = chooseCommand(viewFor(g, seat.id).throwIfFailed(), () => x);
                    const phase = g.phase;
                    const onTurn = (phase.kind === "Turn" || phase.kind === "Drawing") &&
                        phase.player === seat.id;
                    check(cmd.isSome || !onTurn, () => "the robot on turn made no play");
                    if (cmd.isSome) {
                        const played = cmd.value;
                        check(applyPlayerCommand(g, seat.id, played).succeeded, () => `refused ${commandKey(played)}`);
                    }
                }
            }), { numRuns: 500 });
        });

    });

});
