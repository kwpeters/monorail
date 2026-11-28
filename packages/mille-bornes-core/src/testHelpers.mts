import { FailedResult, SucceededResult, type Result } from "@repo/depot/result";
import { Card, cardSchema, hazardCardSchema, remedyCardSchema } from "./card.mjs";
import { cardCounts, type DeckKind, type ShuffledDeck } from "./deck.mjs";
import { classicDrawOptions, type DrawOptions } from "./drawOptions.mjs";
import { newZone, zoneMiles, type DrivingZone } from "./drivingZone.mjs";
import { applyPlayerCommand } from "./engine.mjs";
import {
    seatOrder, type Game, type GameConfig, type Phase, type Seat, type SeatKind
} from "./game.mjs";
import { GameId, PlayerId, type TeamIndex } from "./ids.mjs";
import { checkInvariants, physicalCards } from "./invariants.mjs";
import { PlayerName } from "./playerName.mjs";
import { type Points } from "./points.mjs";
import { describeRejection } from "./rejection.mjs";
import { scoreRace, standardScoring, type RaceOutcome, type RaceScore } from "./scoring.mjs";
import { initialExtension, variantForSeatCount, type ExtensionState } from "./variant.mjs";
import { candidateCommands, viewFor } from "./view.mjs";


/**
 * Test support: builds a deck with specific cards at the top.  Never import
 * this from production code.
 * @param hands - Card lists placed first, in order (hand 0 at index 0, ...)
 * @param nextDraws - Cards placed immediately after the hands
 * @param kind - The kind of deck (default Standard)
 * @returns A valid deck: the requested cards in order, then the remaining cards
 * of the kind in standard order
 * @throws If the requested cards exceed the kind's counts
 */
export function deckFor(
    hands: ReadonlyArray<ReadonlyArray<Card>>,
    nextDraws: ReadonlyArray<Card> = [],
    kind: DeckKind = "Standard"
): ShuffledDeck {
    const requested = [...hands.flat(), ...nextDraws];
    const remaining = { ...cardCounts(kind) };
    for (const card of requested) {
        if (--remaining[card] < 0) {
            throw new Error(`deckFor: too many "${card}" cards requested for a ${kind} deck.`);
        }
    }
    const rest = cardSchema.options.flatMap((card) => Array.from({ length: remaining[card] }, () => card));
    return [...requested, ...rest] as unknown as ShuffledDeck;
}


/**
 * Test support: a small, stable 32-bit hash (FNV-1a) of a string, to pin a
 * long run as one short value.
 * @param s - The string to hash
 * @returns The hash, as 8 lowercase hex digits
 */
export function fnv1a32(s: string): string {
    let hash = 0x811C9DC5;
    for (let i = 0; i < s.length; i++) {
        hash = Math.imul(hash ^ s.charCodeAt(i), 0x01000193) >>> 0;
    }
    return hash.toString(16).padStart(8, "0");
}


/**
 * Test support: freezes a value and everything reachable from it, so any
 * attempt to mutate it throws a TypeError (modules are strict).
 * @param value - The value to freeze; primitives are returned as they are
 * @returns The same value, frozen
 */
export function deepFreeze<T>(value: T): T {
    if (typeof value === "object" && value !== null && !Object.isFrozen(value)) {
        Object.freeze(value);
        Object.values(value).forEach(deepFreeze);
    }
    return value;
}


/**
 * Test support: creates a seat whose id is derived from the name, so the same
 * name always gets the same id.  Ids are unique for names of up to 6 ASCII
 * characters.
 * @param name - The player's name
 * @param kind - Human (default) or Robot
 * @returns The seat
 */
export function seatFor(name: string, kind: SeatKind = "Human"): Seat {
    const hex = Array.from(name, (ch) => ch.codePointAt(0)!.toString(16))
    .join("")
    .padStart(12, "0")
    .slice(-12);
    return {
        id:   PlayerId.tryCreate(`00000000-0000-4000-8000-${hex}`).throwIfFailed(),
        name: PlayerName.tryCreate(name).throwIfFailed(),
        kind,
    };
}


function fullGameOf(teams: ReadonlyArray<ReadonlyArray<string>>): GameConfig {
    return {
        id:          GameId.tryCreate("00000000-0000-4000-8000-000000000000").throwIfFailed(),
        length:      "Full",
        teams:       teams.map((team) => team.map((name) => seatFor(name))),
        drawOptions: classicDrawOptions,
    };
}


/**
 * Test support: changes a config's draw options.
 * @param config - The config
 * @param o - The draw options to use
 * @returns The config with those options
 */
export function withDrawOptions(config: GameConfig, o: DrawOptions): GameConfig {
    return { ...config, drawOptions: o };
}


/**
 * Test support: a Full game for 4 humans in 2 teams of 2.
 * @returns Teams [Ann, Cy] and [Bob, Di]
 */
export function twoByTwo(): GameConfig {
    return fullGameOf([["Ann", "Cy"], ["Bob", "Di"]]);
}


/**
 * Test support: a Full game for 2 humans.
 * @returns Teams [Ann] and [Bob]
 */
export function oneOnOne(): GameConfig {
    return fullGameOf([["Ann"], ["Bob"]]);
}


/**
 * Test support: a Full game for 3 humans playing alone.
 * @returns Teams [Ann], [Bob] and [Cy]
 */
export function threeSolo(): GameConfig {
    return fullGameOf([["Ann"], ["Bob"], ["Cy"]]);
}


/**
 * Test support: a Full game for 6 humans in 3 teams of 2.
 * @returns Teams [Ann, Di], [Bob, Ed] and [Cy, Flo]
 */
export function threeByTwo(): GameConfig {
    return fullGameOf([["Ann", "Di"], ["Bob", "Ed"], ["Cy", "Flo"]]);
}


/** The parts of a game a test may specify; see `buildGame()`. */
export interface GameParts {
    readonly config:       GameConfig;
    /**
     * Hands in turn order (default: empty, except that a player on turn holds
     * one Roll, since the engine never gives a turn to an empty hand).
     */
    readonly hands?:       ReadonlyArray<ReadonlyArray<Card>>;
    /** Zones by team (default: `newZone()`). */
    readonly zones?:       ReadonlyArray<DrivingZone>;
    /** Default: empty. */
    readonly drawPile?:    ReadonlyArray<Card>;
    /** Default: empty (see `unplaced`). */
    readonly discardPile?: ReadonlyArray<Card>;
    /** Default: empty (see `unplaced`). */
    readonly outOfPlay?:   ReadonlyArray<Card>;
    /** Default: 0. */
    readonly reshuffles?:  number;
    /**
     * Where the cards no part places go (default `"DiscardPile"`).
     * `"OutOfPlay"` sends unplaced hazards and remedies out of play and every
     * other unplaced card to the discard pile.
     */
    readonly unplaced?:    "DiscardPile" | "OutOfPlay";
    /** Default: the first player's turn. */
    readonly phase?:       Phase;
    /** Default: 1. */
    readonly raceNumber?:  number;
    /** Default: the variant's initial state. */
    readonly extension?:   ExtensionState;
    /** Points by team (default: 0). */
    readonly points?:      ReadonlyArray<number>;
}


/**
 * Test support: builds a valid game from the parts given.  Every card of the
 * variant's deck that the parts do not place goes to the discard pile (or, with
 * `unplaced: "OutOfPlay"`, hazards and remedies go out of play).
 * @param parts - The parts to use; anything omitted gets its default
 * @returns The game
 * @throws If the parts need more of a card than the deck has, or the game
 * fails `checkInvariants()`
 */
export function buildGame(parts: GameParts): Game {
    const { config } = parts;
    const variant = variantForSeatCount(config.teams.flat().length);
    if (variant.failed) {
        throw new Error(`buildGame: ${describeRejection(variant.error)}`);
    }
    const order = seatOrder(config.teams);
    const phase = parts.phase ?? { kind: "Turn", player: order[0]!.seat.id };
    const defaultHand = (id: string): ReadonlyArray<Card> => {
        return phase.kind === "Turn" && phase.player === id ? [Card.roll] : [];
    };
    const players = order.map(({ seat, team }, i) => ({
        seat,
        team,
        hand: parts.hands ? parts.hands[i] ?? [] : defaultHand(seat.id),
    }));
    const placed: Game = {
        config,
        players,
        teams: config.teams.map((_, t) => ({
            zone:   parts.zones?.[t] ?? newZone(),
            points: (parts.points?.[t] ?? 0) as Points,
        })),
        drawPile:    parts.drawPile ?? [],
        discardPile: parts.discardPile ?? [],
        outOfPlay:   parts.outOfPlay ?? [],
        reshuffles:  parts.reshuffles ?? 0,
        raceNumber:  parts.raceNumber ?? 1,
        extension:   parts.extension ?? initialExtension(variant.value),
        phase,
    };
    const cards = physicalCards(placed);
    const unplaced = deckFor([cards], [], variant.value.deck).slice(cards.length);
    const clearable = (c: Card): boolean => {
        return hazardCardSchema.safeParse(c).success || remedyCardSchema.safeParse(c).success;
    };
    const toOutOfPlay = parts.unplaced === "OutOfPlay" ? unplaced.filter(clearable) : [];
    const game = {
        ...placed,
        discardPile: [...placed.discardPile, ...unplaced.filter((c) => !toOutOfPlay.includes(c))],
        outOfPlay:   [...placed.outOfPlay, ...toOutOfPlay],
    };
    const valid = checkInvariants(game);
    if (valid.failed) {
        throw new Error(`buildGame: ${valid.error}`);
    }
    return game;
}


/** Why a hazard in flight cannot land; see `unlandableHazard()`. */
export type Unlandable = "TargetNotMoving" | "TargetProtected" | "TargetAlreadySpeedLimited";


/**
 * Test support: a 2-seat game in which Ann's hazard in flight can never land
 * on Bob's zone, as a hostile snapshot might hold.  Both players hold a Roll.
 * The cards are exactly the deck, so the only broken invariant is the one
 * that a hazard in flight can land.
 * @param why - Bob needs a Roll (against a Stop), has Right of Way (against a
 * Stop), or is already speed limited (against a Speed Limit)
 * @returns The game, which fails `checkInvariants()`
 */
export function unlandableHazard(why: Unlandable): Game {
    const config = oneOnOne();
    const hazard = why === "TargetAlreadySpeedLimited" ? Card.speedLimit : Card.stop;
    const landable = buildGame({
        config,
        hands: [[Card.roll], [Card.roll]],
        zones: [newZone(), { ...newZone(), status: { kind: "Rolling" } }],
        phase: { kind: "HazardIncoming", attacker: config.teams[0]![0]!.id, hazard, target: 1 as TeamIndex },
    });
    const target = landable.teams[1]!.zone;
    // The card now showing on the zone (if any) comes off the discard pile.
    const [zone, moved] = ((): [DrivingZone, Card | null] => {
        switch (why) {
            case "TargetNotMoving":
                return [{ ...target, status: { kind: "NeedsRoll" } }, null];
            case "TargetProtected":
                return [{ ...target, safeties: [{ card: Card.rightOfWay, coupFourre: false }] }, Card.rightOfWay];
            case "TargetAlreadySpeedLimited":
                return [{ ...target, speedLimit: true }, Card.speedLimit];
        }
    })();
    const discardPile = [...landable.discardPile];
    if (moved) {
        discardPile.splice(discardPile.indexOf(moved), 1);
    }
    return {
        ...landable,
        teams: landable.teams.map((t, i) => i === 1 ? { ...t, zone } : t),
        discardPile,
    };
}


/**
 * Test support: plays out a finished race the long way, to prove that ending
 * it early changed nothing.  The race's hands are discarded one card at a
 * time in seat order, with no draws.  Before every discard, the real engine
 * is asked whether any player could play anything but a Discard if it were
 * their turn (so a position that was wrongly called dead is caught); the
 * discard itself is applied by hand.
 * The race is then scored again: the outcome is worked out afresh from the
 * zones the tail leaves (the team with the most miles, else a tie, and the
 * Extension caller), not copied from the finished race, and run through
 * `scoreRace()`.  So the tail's legality, the outcome and the scoring are
 * all checked here; that `scoreRace()` is right is for scoring.test.mts.
 * @param finished - A game in phase RaceOver or GameOver whose race ended as
 * Exhausted
 * @returns The scores the long way gives, or a message naming the first state
 * of the tail in which a play other than a Discard was legal
 */
export function scoresTheLongWay(finished: Game): Result<ReadonlyArray<RaceScore>, string> {
    const { phase } = finished;
    if (phase.kind !== "RaceOver" && phase.kind !== "GameOver") {
        throw new Error(`scoresTheLongWay: the race is not over: the phase is ${phase.kind}.`);
    }
    const { scores } = phase.result;
    const hands = finished.players.map((p) => [...p.hand]);
    for (let turn = 0; hands.some((h) => h.length > 0); turn++) {
        const playable = finished.players.flatMap((p, q) => {
            const game: Game = {
                ...finished,
                players: finished.players.map((pl, i) => ({ ...pl, hand: hands[i]! })),
                phase:   { kind: "Turn", player: p.seat.id },
            };
            const view = viewFor(game, p.seat.id).throwIfFailed();
            return candidateCommands(view)
            .filter((c) => c.type !== "Discard" && applyPlayerCommand(game, p.seat.id, c).succeeded)
            .map((c) => `${p.seat.name} (seat ${q}) could play ${JSON.stringify(c)}`);
        });
        if (playable.length > 0) {
            return new FailedResult(`After ${turn} discards: ${playable[0]}`);
        }
        const holder = hands.findIndex((h) => h.length > 0);
        hands[holder]!.shift();
    }
    const miles = finished.teams.map((t) => zoneMiles(t.zone));
    const leaders = miles.flatMap((m, t) => m === Math.max(...miles) ? [t as TeamIndex] : []);
    const outcome: RaceOutcome = {
        kind:            "Exhausted",
        winner:          leaders.length === 1 ? leaders[0]! : "Tie",
        extensionCaller: finished.extension.kind === "Called" ? finished.extension.caller : null,
        cause:           "NoPlays",
    };
    return new SucceededResult(
        scoreRace(
            standardScoring,
            finished.teams.map((t) => t.zone),
            outcome,
            scores.map((s) => s.broughtForward)
        )
    );
}
