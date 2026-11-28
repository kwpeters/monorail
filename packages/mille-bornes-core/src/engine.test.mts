import { type Result } from "@repo/depot/result";
import {
    Card, safetyCardSchema, type DistanceCard, type HazardCard, type SafetyCard
} from "./card.mjs";
import { type Applied, type PlayerCommand, type SystemCommand } from "./commands.mjs";
import { createDeck, type DeckKind, type ShuffledDeck } from "./deck.mjs";
import { newZone, zoneMiles, type DrivingZone } from "./drivingZone.mjs";
import { applyPlayerCommand, applySystemCommand, createGame, dealRace } from "./engine.mjs";
import { type Game, type GameConfig, type RaceResult } from "./game.mjs";
import { type PlayerId, type TeamIndex } from "./ids.mjs";
import { checkInvariants } from "./invariants.mjs";
import { type Miles } from "./miles.mjs";
import { type Points } from "./points.mjs";
import { describeRejection, type Rejection } from "./rejection.mjs";
import { contextFromGame } from "./rules.mjs";
import {
    buildGame, deckFor, deepFreeze, oneOnOne, seatFor, threeByTwo, threeSolo, twoByTwo, unlandableHazard,
    withDrawOptions, type GameParts
} from "./testHelpers.mjs";
import { eventsFor, legalPlays, viewFor } from "./view.mjs";


const configs: ReadonlyArray<[number, () => GameConfig, DeckKind, number]> = [
    [2, oneOnOne, "Reduced", 88],
    [3, threeSolo, "Reduced", 82],
    [4, twoByTwo, "Standard", 81],
    [6, threeByTwo, "Standard", 69],
];


const ann = seatFor("Ann").id;
const bob = seatFor("Bob").id;
const cy = seatFor("Cy").id;
const di = seatFor("Di").id;
const team0 = 0 as TeamIndex;
const team1 = 1 as TeamIndex;


/** Unwraps an accepted command, checking the invariants after it. */
function checked(result: Result<Applied, Rejection>): Applied {
    const applied = result.throwIfFailed();
    const valid = checkInvariants(applied.game);
    expect(valid.succeeded).withContext(valid.error ?? "").toBeTrue();
    return applied;
}


/** Applies a command that must be accepted, checking the invariants after it. */
function play(g: Game, by: PlayerId, cmd: PlayerCommand): Applied {
    return checked(applyPlayerCommand(deepFreeze(g), by, cmd));
}


/** Applies a command that must be refused. */
function refuse(g: Game, by: PlayerId, cmd: PlayerCommand): Rejection {
    return applyPlayerCommand(deepFreeze(g), by, cmd).throwIfSucceeded();
}


const closeWindow: SystemCommand = { type: "CloseHazardWindow" };
const closeOffer: SystemCommand = { type: "CloseExtensionOffer" };
const callExtension: PlayerCommand = { type: "CallExtension" };
const declineExtension: PlayerCommand = { type: "DeclineExtension" };
const discardRoll: PlayerCommand = { type: "Discard", card: Card.roll };


/** Applies a system command (by default CloseHazardWindow) that must be accepted. */
function close(g: Game, cmd: SystemCommand = closeWindow): Applied {
    return checked(applySystemCommand(deepFreeze(g), deepFreeze(cmd)));
}


/** Applies a system command that must be refused. */
function refuseSystem(g: Game, cmd: SystemCommand): Rejection {
    return applySystemCommand(deepFreeze(g), deepFreeze(cmd)).throwIfSucceeded();
}


function six(card: Card): Array<Card> {
    return Array.from({ length: 6 }, () => card);
}


function rollingAt(...distance: Array<DistanceCard>): DrivingZone {
    return { ...newZone(), status: { kind: "Rolling" }, distance };
}


/** 700 miles, as an Extension caller must have. */
const annAt700 = rollingAt(Card.dist200, Card.dist200, Card.dist100, Card.dist100, Card.dist100);
/** 700 miles without 200s, so it fits beside another zone's. */
const bobAt700 = rollingAt(
    Card.dist75, Card.dist75, Card.dist75, Card.dist75, Card.dist100, Card.dist100, Card.dist100, Card.dist100
);


function resultOf(g: Game): RaceResult {
    if (g.phase.kind !== "RaceOver" && g.phase.kind !== "GameOver") {
        throw new Error(`The race is not over: the phase is ${g.phase.kind}.`);
    }
    return g.phase.result;
}


/** A 4-seat game on Ann's turn with Ann holding `hand` and two cards to draw. */
function gameWhereAnnHolds(hand: ReadonlyArray<Card>, parts: Partial<GameParts> = {}): Game {
    return buildGame({
        config:   twoByTwo(),
        hands:    [hand, six(Card.roll), six(Card.dist50), six(Card.gasoline)],
        drawPile: [Card.dist200, Card.spareTire],
        ...parts,
    });
}


/** A config whose draw pile replenishes, so cleared cards go out of play. */
const replenishing = {
    four: withDrawOptions(twoByTwo(), { replenish: true, drawFromDiscard: false }),
    two:  withDrawOptions(oneOnOne(), { replenish: true, drawFromDiscard: false }),
    six:  withDrawOptions(threeByTwo(), { replenish: true, drawFromDiscard: false }),
};


/** Allows drawing from the discard pile, so turns start with a draw step. */
const drawing = {
    four: withDrawOptions(twoByTwo(), { replenish: true, drawFromDiscard: true }),
    six:  withDrawOptions(threeByTwo(), { replenish: true, drawFromDiscard: true }),
};


function hundreds(n: number): Array<DistanceCard> {
    return Array.from({ length: n }, () => Card.dist100);
}


/**
 * A 6-seat game on Ann's turn whose draw pile is empty and whose discard pile
 * is `discardPile`.  The teams are at 975, 950 and 900 miles, so the zones
 * hold every 200, 100 and 75; team 2 also has every safety no hand holds,
 * and team 0 has called Extension.  `hands` gives the first hands in turn
 * order; the 50s and 25s left over fill the next hands, 6 each, and the
 * hazards and remedies left over are out of play.
 */
function emptyDrawPile(
    config: GameConfig,
    hands: ReadonlyArray<ReadonlyArray<Card>>,
    discardPile: ReadonlyArray<Card>,
    parts: Partial<GameParts> = {}
): Game {
    const placed = [...hands.flat(), ...discardPile];
    const left = (card: Card, total: number): Array<Card> => {
        return Array.from({ length: total - placed.filter((c) => c === card).length }, () => card);
    };
    const rest = [...left(Card.dist50, 9), ...left(Card.dist25, 9)];
    const restHands = Array.from(
        { length: Math.ceil(rest.length / 6) },
        (_, i) => rest.slice(6 * i, 6 * i + 6)
    );
    const safeties = safetyCardSchema.options
    .filter((card) => !placed.includes(card))
    .map((card) => ({ card, coupFourre: false }));
    const seventyFives = Array.from({ length: 9 }, (): DistanceCard => Card.dist75);
    const g = buildGame({
        config,
        hands: [...hands, ...restHands],
        zones: [
            rollingAt(Card.dist200, Card.dist200, ...hundreds(5), Card.dist75),
            rollingAt(Card.dist200, Card.dist200, ...hundreds(5), Card.dist50),
            { ...rollingAt(...hundreds(2), ...seventyFives, Card.dist25), safeties },
        ],
        discardPile,
        extension: { kind: "Called", caller: team0 },
        unplaced:  "OutOfPlay",
        ...parts,
    });
    // buildGame() puts every card no part places on the discard pile.
    if (g.discardPile.length !== discardPile.length) {
        const unplaced = g.discardPile.length - discardPile.length;
        throw new Error(`emptyDrawPile: ${unplaced} cards were not placed.`);
    }
    return g;
}


/**
 * A 4-seat game on Ann's turn in which every safety is played and every 200 is
 * on a zone.  Team 1 is at 975 miles with five 25s; team 0 has
 * `team0TwentyFives` 25s and is at 975 with five, else 950.  Ann holds
 * `annHand`, Bob a 100, Cy a 75 and Di a Gasoline; the hazards and remedies no
 * part places are out of play.  So once both teams are at 975 with every 25
 * played, nothing in circulation can be played.
 */
function nothingToPlay(
    config: GameConfig,
    team0TwentyFives: 4 | 5,
    annHand: ReadonlyArray<Card>,
    parts: Partial<GameParts> = {}
): Game {
    const twentyFives = (n: number): Array<DistanceCard> => {
        return Array.from({ length: n }, () => Card.dist25);
    };
    const zone = (safeties: ReadonlyArray<SafetyCard>, n: number): DrivingZone => ({
        ...rollingAt(...twentyFives(n), Card.dist200, Card.dist200, ...hundreds(4), Card.dist50),
        safeties: safeties.map((card) => ({ card, coupFourre: false })),
    });
    return buildGame({
        config,
        hands: [annHand, [Card.dist100], [Card.dist75], [Card.gasoline]],
        zones: [
            zone([Card.rightOfWay, Card.extraTank], team0TwentyFives),
            zone([Card.punctureProof, Card.drivingAce], 5),
        ],
        unplaced: "OutOfPlay",
        ...parts,
    });
}


const annHand = [
    Card.roll, Card.dist75, Card.dist100, Card.drivingAce, Card.accident, Card.dist25, Card.repairs,
];


/** A 4-seat game where Ann's team is at 900 miles and Ann holds a 100. */
function annAt900(parts: Partial<GameParts> = {}): Game {
    return gameWhereAnnHolds(annHand, {
        zones:  [rollingAt(...Array.from({ length: 9 }, () => Card.dist100)), newZone()],
        points: [1200, 900],
        ...parts,
    });
}


/** A 2-seat game where Ann is at 650 miles and holds a 100 and a 50. */
function annAt650(parts: Partial<GameParts> = {}): Game {
    return buildGame({
        config: oneOnOne(),
        hands:  [
            [Card.dist100, Card.dist50, Card.roll, Card.dist25, Card.dist75, Card.repairs, Card.stop],
            six(Card.roll),
        ],
        zones: [
            rollingAt(Card.dist200, Card.dist200, Card.dist100, Card.dist100, Card.dist50),
            newZone(),
        ],
        drawPile: [Card.spareTire],
        ...parts,
    });
}


/** Ann plays a 50 in `annAt650()`, reaching exactly 700 and opening the offer. */
function annReaches700(parts: Partial<GameParts> = {}): Game {
    return play(annAt650(parts), ann, { type: "Drive", card: Card.dist50 }).game;
}


/**
 * A 3-seat game where Ann (650 miles) has just played a 50 to reach 700 and
 * holds the Extension offer.  Bob is at 600 and holds two 200s; Cy holds Rolls.
 */
function threeSeatOffer(parts: Partial<GameParts> = {}): Game {
    const g = buildGame({
        config: threeSolo(),
        hands:  [
            [Card.dist50, Card.roll, Card.dist25, Card.dist75, Card.repairs, Card.stop, Card.gasoline],
            [Card.dist200, Card.dist200, Card.roll, Card.roll, Card.roll, Card.roll],
            six(Card.roll),
        ],
        zones: [
            rollingAt(Card.dist200, Card.dist200, Card.dist100, Card.dist75, Card.dist75),
            rollingAt(...Array.from({ length: 6 }, () => Card.dist100)),
            newZone(),
        ],
        ...parts,
    });
    return play(g, ann, { type: "Drive", card: Card.dist50 }).game;
}


/**
 * A 4-seat game on Ann's turn with both teams rolling.  Ann holds hazards;
 * Bob (Team 1) holds Puncture Proof and Right of Way; Di (Team 1) holds
 * Driving Ace.
 */
function attackGame(parts: Partial<GameParts> = {}): Game {
    const rolls = (n: number): Array<Card> => Array.from({ length: n }, () => Card.roll);
    return buildGame({
        config: twoByTwo(),
        hands:  [
            [
                Card.accident, Card.flatTire, Card.stop, Card.speedLimit, Card.outOfGas, Card.dist25,
                Card.roll,
            ],
            [Card.punctureProof, Card.rightOfWay, ...rolls(4)],
            six(Card.dist50),
            [Card.drivingAce, ...rolls(5)],
        ],
        zones:    [rollingAt(), rollingAt()],
        drawPile: [Card.dist200, Card.spareTire],
        ...parts,
    });
}


/** Ann attacks Team 1 with a hazard in `attackGame()`, opening the window. */
function annAttacks(hazard: HazardCard, parts: Partial<GameParts> = {}): Game {
    return play(attackGame(parts), ann, { type: "Attack", card: hazard, targetTeam: team1 }).game;
}


/** A 4-seat game on Ann's turn with an empty draw pile. */
function exhaustedGame(
    hands: ReadonlyArray<ReadonlyArray<Card>>,
    zones: ReadonlyArray<DrivingZone> = [newZone(), newZone()]
): Game {
    return buildGame({ config: twoByTwo(), hands, zones, drawPile: [] });
}


/** A 2-seat game where Ann has completed the trip and declined Extension: RaceOver. */
function annWinsRace(parts: Partial<GameParts> = {}): Game {
    return play(annReaches700(parts), ann, declineExtension).game;
}


const startRace = (deck: ShuffledDeck): SystemCommand => ({ type: "StartNextRace", deck });


/** A 4-seat game where Ann has completed the 1,000 miles: RaceOver. */
function annWinsFourSeatRace(): Game {
    return play(annAt900(), ann, { type: "Drive", card: Card.dist100 }).game;
}


/**
 * A 6-seat game (3 teams of 2) where Ann reaches 700 and declines Extension
 * while the other teams are in `others`: RaceOver.
 */
function threeTeamWin(others: [DrivingZone, DrivingZone]): Game {
    const g = buildGame({
        config: threeByTwo(),
        hands:  [
            [Card.dist50, Card.roll, Card.dist25, Card.dist75, Card.repairs, Card.stop, Card.gasoline],
            six(Card.roll), six(Card.dist50), six(Card.dist75), six(Card.spareTire),
            six(Card.endOfSpeedLimit),
        ],
        zones:    [rollingAt(Card.dist200, Card.dist200, Card.dist100, Card.dist100, Card.dist50), ...others],
        drawPile: [Card.gasoline],
    });
    const offered = play(g, ann, { type: "Drive", card: Card.dist50 }).game;
    return play(offered, ann, declineExtension).game;
}


describe("engine", () => {

    describe("createGame()", () => {

        it("createGame deals 6 cards each in turn order and auto-draws for the first player", () => {
            const { game, events } = createGame(twoByTwo(), createDeck()).throwIfFailed();
            expect(game.players.map((p): string => p.seat.name)).toEqual(["Ann", "Bob", "Cy", "Di"]);
            expect(game.players.map((p) => p.hand.length)).toEqual([7, 6, 6, 6]);
            expect(game.drawPile.length).toBe(106 - 24 - 1);
            expect(game.extension).toEqual({ kind: "NotApplicable" });
            expect(game.phase).toEqual({ kind: "Turn", player: game.players[0]!.seat.id });
            expect(events.map((e) => e.type)).toEqual(["RaceDealt", "TurnStarted", "CardDrawn"]);
        });


        it("leaves the expected draw pile and Extension state for each seat count", () => {
            for (const [seats, config, deck, drawPile] of configs) {
                const { game } = createGame(config(), createDeck(deck)).throwIfFailed();
                expect(game.drawPile.length).withContext(`${seats} seats`).toBe(drawPile);
                expect(game.extension).withContext(`${seats} seats`)
                .toEqual({ kind: seats === 4 ? "NotApplicable" : "Available" });
                expect(game.raceNumber).toBe(1);
                expect(game.discardPile).toEqual([]);
                expect(checkInvariants(game).succeeded).withContext(`${seats} seats`).toBeTrue();
            }
        });


        it("fails when the deck does not match the variant", () => {
            const wrongDeck = describeRejection({ reason: "WrongDeck" });
            expect(createGame(oneOnOne(), createDeck("Standard")).throwIfSucceeded()).toBe(wrongDeck);
            expect(createGame(twoByTwo(), createDeck("Reduced")).throwIfSucceeded()).toBe(wrongDeck);
        });


        it("deals hands from the front of the deck, then draws the next card", () => {
            const hands = [
                [Card.roll, Card.roll, Card.dist25, Card.dist50, Card.dist75, Card.dist100],
                [Card.stop, Card.stop, Card.accident, Card.repairs, Card.gasoline, Card.spareTire],
            ];
            const { game, events } = createGame(oneOnOne(), deckFor(hands, [Card.dist200], "Reduced")).throwIfFailed();
            expect(game.players[0]!.hand).toEqual([...hands[0]!, Card.dist200]);
            expect(game.players[1]!.hand).toEqual(hands[1]!);
            expect(events[2]).toEqual({ type: "CardDrawn", player: game.players[0]!.seat.id, card: Card.dist200 });
        });


        it("emits the race number and the first player's turn", () => {
            const { game, events } = createGame(twoByTwo(), createDeck()).throwIfFailed();
            const ann = game.players[0]!.seat.id;
            expect(events.slice(0, 2)).toEqual([{ type: "RaceDealt", race: 1 }, { type: "TurnStarted", player: ann }]);
        });


        it("rejects invalid configs", () => {
            const config = twoByTwo();
            const robots = { ...config, teams: config.teams.map((team) => team.map((s) => ({ ...s, kind: "Robot" as const }))) };
            expect(createGame(robots, createDeck()).throwIfSucceeded()).toContain("human");
        });

    });


    describe("dealRace()", () => {

        it("deals a new race onto existing teams, keeping points", () => {
            const config = twoByTwo();
            const before = buildGame({
                config,
                zones:  [{ ...newZone(), distance: [Card.dist100] }, newZone()],
                points: [1200, 900],
            });
            const { game } = dealRace(config, before.players, before.teams, createDeck(), 2).throwIfFailed();
            expect(game.teams.map((t) => t.points)).toEqual([1200 as Points, 900 as Points]);
            expect(game.teams.map((t) => t.zone)).toEqual([newZone(), newZone()]);
            expect(game.discardPile).toEqual([]);
            expect(game.raceNumber).toBe(2);
            expect(checkInvariants(game).succeeded).toBeTrue();
        });


        it("resets Extension for the new race", () => {
            const config = oneOnOne();
            const before = buildGame({
                config,
                zones:     [annAt700, newZone()],
                extension: { kind: "Called", caller: 0 as TeamIndex },
            });
            const { game } = dealRace(config, before.players, before.teams, createDeck("Reduced"), 2).throwIfFailed();
            expect(game.extension).toEqual({ kind: "Available" });
        });


        it("advances the first player one seat per race", () => {
            const config = twoByTwo();
            const { game: first } = createGame(config, createDeck()).throwIfFailed();
            for (const [race, seat] of [[1, 0], [2, 1], [4, 3], [5, 0]] as const) {
                const { game, events } = dealRace(config, first.players, first.teams, createDeck(), race)
                .throwIfFailed();
                const firstPlayer = game.players[seat]!;
                expect(game.phase).withContext(`race ${race}`).toEqual({ kind: "Turn", player: firstPlayer.seat.id });
                expect(game.players.map((p) => p.hand.length))
                .toEqual(game.players.map((_, i) => i === seat ? 7 : 6));
                expect(events).toEqual([
                    { type: "RaceDealt", race },
                    { type: "TurnStarted", player: firstPlayer.seat.id },
                    { type: "CardDrawn", player: firstPlayer.seat.id, card: createDeck()[24]! },
                ]);
            }
        });


        it("deals hand i to players[i] in every race", () => {
            const config = oneOnOne();
            const hands = [
                [Card.dist25, Card.dist25, Card.dist25, Card.dist25, Card.dist25, Card.dist25],
                [Card.dist50, Card.dist50, Card.dist50, Card.dist50, Card.dist50, Card.dist50],
            ];
            const { game: first } = createGame(config, createDeck("Reduced")).throwIfFailed();
            const deck = deckFor(hands, [Card.roll], "Reduced");
            const { game } = dealRace(config, first.players, first.teams, deck, 2).throwIfFailed();
            expect(game.players[0]!.hand).toEqual(hands[0]!);
            expect(game.players[1]!.hand).toEqual([...hands[1]!, Card.roll]);
        });


        it("refuses a race number that is not a whole number of at least 1, never throwing", () => {
            const config = oneOnOne();
            const { game: first } = createGame(config, createDeck("Reduced")).throwIfFailed();
            for (const race of [0, -1, 1.5, NaN, Infinity]) {
                expect(() => dealRace(config, first.players, first.teams, createDeck("Reduced"), race))
                .withContext(`${race}`)
                .not.toThrow();
                expect(dealRace(config, first.players, first.teams, createDeck("Reduced"), race).error)
                .withContext(`${race}`)
                .toEqual({ reason: "MalformedCommand" });
            }
        });


        it("rejects a deck that does not match the variant", () => {
            const config = oneOnOne();
            const { game: first } = createGame(config, createDeck("Reduced")).throwIfFailed();
            expect(dealRace(config, first.players, first.teams, createDeck("Standard"), 2).throwIfSucceeded())
            .toEqual({ reason: "WrongDeck" });
        });

    });


    describe("applyPlayerCommand()", () => {

        it("Drive moves the card to the zone and passes the turn", () => {
            const g = gameWhereAnnHolds(annHand);
            const afterRoll = play(g, ann, { type: "Remedy", card: Card.roll });
            expect(afterRoll.events.map((e) => e.type)).toEqual(["RemedyPlayed", "TurnStarted", "CardDrawn"]);
            expect(afterRoll.game.phase).toEqual({ kind: "Turn", player: bob });
        });


        it("plays a Remedy onto the zone, discarding it", () => {
            const { game, events } = play(gameWhereAnnHolds(annHand), ann, { type: "Remedy", card: Card.roll });
            expect(game.teams[0]!.zone.status).toEqual({ kind: "Rolling" });
            expect(game.discardPile.at(-1)).toBe(Card.roll);
            expect(game.players[0]!.hand).toEqual(annHand.filter((c) => c !== Card.roll));
            expect(game.players[1]!.hand).toEqual([...six(Card.roll), Card.dist200]);
            expect(game.drawPile).toEqual([Card.spareTire]);
            expect(events).toEqual([
                { type: "RemedyPlayed", player: ann, card: Card.roll, team: team0 },
                { type: "TurnStarted", player: bob },
                { type: "CardDrawn", player: bob, card: Card.dist200 },
            ]);
        });


        it("plays a Drive onto the zone and passes the turn", () => {
            const g = gameWhereAnnHolds(annHand, { zones: [rollingAt(), newZone()] });
            const { game, events } = play(g, ann, { type: "Drive", card: Card.dist75 });
            expect(game.teams[0]!.zone.distance).toEqual([Card.dist75]);
            expect(game.players[0]!.hand).toEqual(annHand.filter((c) => c !== Card.dist75));
            expect(game.phase).toEqual({ kind: "Turn", player: bob });
            expect(events.map((e) => e.type)).toEqual(["DistancePlayed", "TurnStarted", "CardDrawn"]);
        });


        it("removes only one copy of a card held twice", () => {
            const hand = [Card.dist25, Card.dist25, Card.roll, Card.roll, Card.roll, Card.roll, Card.roll];
            const g = gameWhereAnnHolds(hand, { zones: [rollingAt(), newZone()] });
            const { game } = play(g, ann, { type: "Drive", card: Card.dist25 });
            expect(game.players[0]!.hand).toEqual(hand.slice(1));
        });


        it("refuses a player whose turn it is not", () => {
            expect(refuse(gameWhereAnnHolds(annHand), bob, { type: "Discard", card: Card.roll }))
            .toEqual({ reason: "NotYourTurn", current: seatFor("Ann").name });
        });


        it("refuses a card the player does not hold", () => {
            expect(refuse(gameWhereAnnHolds(annHand), ann, { type: "Discard", card: Card.stop }))
            .toEqual({ reason: "CardNotInHand", card: Card.stop });
        });


        it("cannot represent a Drive of a Roll", () => {
            // @ts-expect-error A Roll is not a distance card.
            const cmd: PlayerCommand = { type: "Drive", card: Card.roll };
            expect(cmd.type).toBe("Drive");
        });


        it("Discard puts the card on top of the discard pile and passes the turn", () => {
            const { game, events } = play(gameWhereAnnHolds(annHand), ann, { type: "Discard", card: Card.accident });
            expect(game.discardPile.at(-1)).toBe(Card.accident);
            expect(game.players[0]!.hand.length).toBe(6);
            expect(game.phase).toEqual({ kind: "Turn", player: bob });
            expect(events.map((e) => e.type)).toEqual(["CardDiscarded", "TurnStarted", "CardDrawn"]);
        });


        it("PlaySafety keeps the turn with the same player", () => {
            const cmd = { type: "PlaySafety", card: Card.drivingAce } as const;
            const { game, events } = play(gameWhereAnnHolds(annHand), ann, cmd);
            expect(events.map((e) => e.type)).toEqual(["SafetyPlayed", "TurnStarted", "CardDrawn"]);
            expect(game.phase).toEqual({ kind: "Turn", player: ann });
            expect(game.players[0]!.hand.length).toBe(7);
            expect(game.teams[0]!.zone.safeties).toEqual([{ card: Card.drivingAce, coupFourre: false }]);
        });


        it("surfaces zone rejections unchanged", () => {
            const g = gameWhereAnnHolds([...annHand.slice(1), Card.dist200], {
                zones:    [rollingAt(Card.dist200, Card.dist200), newZone()],
                drawPile: [Card.spareTire],
            });
            expect(refuse(g, ann, { type: "Drive", card: Card.dist200 })).toEqual({ reason: "TooManyTwoHundreds" });
        });


        it("keeps the invariants through a round of play", () => {
            let g = gameWhereAnnHolds(annHand);
            g = play(g, ann, { type: "Remedy", card: Card.roll }).game;
            g = play(g, bob, { type: "Remedy", card: Card.roll }).game;
            g = play(g, cy, { type: "Discard", card: Card.dist50 }).game;
            g = play(g, seatFor("Di").id, { type: "Discard", card: Card.gasoline }).game;
            expect(g.drawPile).toEqual([]);
            g = play(g, ann, { type: "Drive", card: Card.dist100 }).game;
            expect(g.phase).toEqual({ kind: "Turn", player: bob });
        });


        it("ends a Full game's race when a team completes 1,000 miles", () => {
            const before = annAt900();
            const { game, events } = play(before, ann, { type: "Drive", card: Card.dist100 });
            expect(game.phase.kind).toBe("RaceOver");
            const result = resultOf(game);
            expect(result.outcome)
            .toEqual({ kind: "TripCompleted", team: team0, delayedAction: false, extensionCaller: null });
            expect(result.scores.length).toBe(2);
            expect(result.scores.map((s) => s.broughtForward)).toEqual(before.teams.map((t) => t.points));
            expect(game.teams.map((t) => t.points)).toEqual(result.scores.map((s) => s.combinedTotal));
            expect(game.teams.map((t) => t.points)).toEqual([3400 as Points, 900 as Points]);
            expect(game.teams[0]!.zone.distance.length).toBe(10);
            expect(events.map((e) => e.type)).toEqual(["DistancePlayed", "RaceEnded"]);
            expect(events.at(-1)).toEqual({ type: "RaceEnded", result });
        });


        it("scores Delayed Action when the trip is completed with an empty draw pile", () => {
            const { game } = play(annAt900({ drawPile: [] }), ann, { type: "Drive", card: Card.dist100 });
            expect(resultOf(game).outcome)
            .toEqual({ kind: "TripCompleted", team: team0, delayedAction: true, extensionCaller: null });
            expect(game.teams[0]!.points).toBe(3700 as Points);
        });


        it("ends a Quick game when a team completes the trip", () => {
            const { game, events } = play(annAt900({ config: { ...twoByTwo(), length: "Quick" } }), ann, {
                type: "Drive",
                card: Card.dist100,
            });
            expect(game.phase).toEqual({ kind: "GameOver", winner: team0, result: resultOf(game) });
            expect(events.map((e) => e.type)).toEqual(["DistancePlayed", "RaceEnded", "GameEnded"]);
            expect(events.at(-1)).toEqual({ type: "GameEnded", winner: team0 });
        });


        it("refuses a 2-seat Drive that would overshoot 700", () => {
            expect(refuse(annAt650(), ann, { type: "Drive", card: Card.dist100 }))
            .toEqual({ reason: "WouldOvershoot", remaining: 50, trip: 700 } as Rejection);
        });


        it("offers Extension to a 2-seat player who reaches exactly 700", () => {
            const { game, events } = play(annAt650(), ann, { type: "Drive", card: Card.dist50 });
            expect(game.phase).toEqual({ kind: "ExtensionOffer", decider: ann, team: team0 });
            expect(game.extension).toEqual({ kind: "Available" });
            expect(events).toEqual([
                { type: "DistancePlayed", player: ann, card: Card.dist50, team: team0 },
                { type: "ExtensionOffered", player: ann, team: team0 },
            ]);
        });


        it("refuses other commands during an Extension offer", () => {
            const offered = play(annAt650(), ann, { type: "Drive", card: Card.dist50 }).game;
            const annName = seatFor("Ann").name;
            expect(refuse(offered, ann, { type: "Discard", card: Card.roll }))
            .toEqual({ reason: "ExtensionOfferOpen", decider: annName });
            expect(refuse(offered, bob, { type: "Remedy", card: Card.roll }))
            .toEqual({ reason: "ExtensionOfferOpen", decider: annName });
            expect(refuse(offered, bob, { type: "CallExtension" }))
            .toEqual({ reason: "NotTheCaller", decider: annName });
        });


        it("refuses an Extension decision during a turn", () => {
            expect(refuse(annAt650(), ann, { type: "CallExtension" })).toEqual({ reason: "NoExtensionOffer" });
            expect(refuse(annAt650(), ann, { type: "DeclineExtension" })).toEqual({ reason: "NoExtensionOffer" });
        });


        it("refuses malformed commands before anything else, without changing the game", () => {
            const g = deepFreeze(gameWhereAnnHolds(annHand));
            const snapshot = structuredClone(g);
            const malformed: ReadonlyArray<[string, unknown]> = [
                ["a Drive of a Roll", { type: "Drive", card: Card.roll }],
                ["a Remedy of a distance card", { type: "Remedy", card: Card.dist100 }],
                ["a PlaySafety of a remedy", { type: "PlaySafety", card: Card.roll }],
                ["a CoupFourre of a hazard", { type: "CoupFourre", card: Card.accident }],
                ["an Attack with a remedy", { type: "Attack", card: Card.roll, targetTeam: 1 }],
                ["an Attack on a team out of range", { type: "Attack", card: Card.accident, targetTeam: 2 }],
                ["an Attack on a negative team", { type: "Attack", card: Card.accident, targetTeam: -1 }],
                ["an Attack on a fractional team", { type: "Attack", card: Card.accident, targetTeam: 0.5 }],
                ["an Attack on a team given as text", { type: "Attack", card: Card.accident, targetTeam: "1" }],
                ["an Attack with no team", { type: "Attack", card: Card.accident }],
                ["a Discard of an unknown card", { type: "Discard", card: "Joker" }],
                ["a Discard with no card", { type: "Discard" }],
                ["an unknown command type", { type: "Cheat" }],
                ["a command with no type", {}],
                ["null", null],
                ["a string", "Drive"],
            ];
            for (const [name, cmd] of malformed) {
                for (const by of [ann, bob]) {
                    expect(refuse(g, by, cmd as PlayerCommand)).withContext(name)
                    .toEqual({ reason: "MalformedCommand" });
                }
            }
            expect(g).toEqual(snapshot);
        });


        it("ends the race with the Extension caller when a team completes 1,000 miles", () => {
            for (const caller of [team0, team1]) {
                const g = buildGame({
                    config: oneOnOne(),
                    hands:  [[Card.dist100], six(Card.roll)],
                    zones:  [
                        rollingAt(...Array.from({ length: 9 }, () => Card.dist100)),
                        rollingAt(Card.dist200, Card.dist200, Card.dist75, Card.dist75, Card.dist75, Card.dist75),
                    ],
                    drawPile:  [Card.spareTire],
                    extension: { kind: "Called", caller },
                });
                const { game } = play(g, ann, { type: "Drive", card: Card.dist100 });
                expect(resultOf(game).outcome).withContext(`caller ${caller}`)
                .toEqual({ kind: "TripCompleted", team: team0, delayedAction: false, extensionCaller: caller });
            }
        });


        it("opens no offer when a team reaches 700 after Extension is called", () => {
            const g = annAt650({
                zones:     [rollingAt(Card.dist200, Card.dist200, Card.dist100, Card.dist100, Card.dist50), bobAt700],
                extension: { kind: "Called", caller: team1 },
            });
            const { game, events } = play(g, ann, { type: "Drive", card: Card.dist50 });
            expect(game.phase).toEqual({ kind: "Turn", player: bob });
            expect(events.map((e) => e.type)).toEqual(["DistancePlayed", "TurnStarted", "CardDrawn"]);
        });


        describe("when the draw pile is exhausted", () => {

            it("starts the next turn without a draw", () => {
                const g = exhaustedGame([[Card.roll, Card.stop], [Card.roll], [Card.roll], [Card.roll]]);
                const { game, events } = play(g, ann, { type: "Discard", card: Card.stop });
                expect(events).toEqual([
                    { type: "CardDiscarded", player: ann, card: Card.stop },
                    { type: "TurnStarted", player: bob },
                ]);
                expect(game.players[1]!.hand).toEqual([Card.roll]);
            });


            it("skips players with empty hands", () => {
                const g = exhaustedGame([[Card.roll, Card.stop], [], [Card.roll], []]);
                expect(play(g, ann, { type: "Discard", card: Card.stop }).game.phase)
                .toEqual({ kind: "Turn", player: cy });
            });


            it("comes back to the same player when nobody else holds cards", () => {
                const g = exhaustedGame([[Card.roll, Card.stop], [], [], []]);
                expect(play(g, ann, { type: "Discard", card: Card.stop }).game.phase)
                .toEqual({ kind: "Turn", player: ann });
            });


            it("passes on after a Safety that empties the player's hand", () => {
                const g = exhaustedGame([[Card.drivingAce], [], [Card.roll], []]);
                const { game, events } = play(g, ann, { type: "PlaySafety", card: Card.drivingAce });
                expect(events.map((e) => e.type)).toEqual(["SafetyPlayed", "TurnStarted"]);
                expect(game.phase).toEqual({ kind: "Turn", player: cy });
            });


            it("ends the race as Exhausted when the last card is played", () => {
                const g = exhaustedGame(
                    [[Card.dist25], [], [], []],
                    [rollingAt(Card.dist100), rollingAt(Card.dist200)]
                );
                const { game, events } = play(g, ann, { type: "Drive", card: Card.dist25 });
                expect(resultOf(game).outcome).toEqual({
                    kind:            "Exhausted",
                    winner:          team1,
                    extensionCaller: null,
                    cause:           "NoPlays",
                });
                expect(game.phase.kind).toBe("RaceOver");
                expect(events.map((e) => e.type)).toEqual(["DistancePlayed", "RaceEnded"]);
            });


            it("ends the race as a Tie when the teams have equal miles", () => {
                const g = exhaustedGame(
                    [[Card.dist25], [], [], []],
                    [rollingAt(Card.dist100, Card.dist75), rollingAt(Card.dist200)]
                );
                const { game } = play(g, ann, { type: "Drive", card: Card.dist25 });
                expect(resultOf(game).outcome).toEqual({
                    kind:            "Exhausted",
                    winner:          "Tie",
                    extensionCaller: null,
                    cause:           "NoPlays",
                });
            });


            it("ends the race as Exhausted when the last card is a Safety", () => {
                const g = exhaustedGame([[Card.drivingAce], [], [], []], [rollingAt(Card.dist100), newZone()]);
                const { game, events } = play(g, ann, { type: "PlaySafety", card: Card.drivingAce });
                expect(events.map((e) => e.type)).toEqual(["SafetyPlayed", "RaceEnded"]);
                expect(resultOf(game).outcome).toEqual({
                    kind:            "Exhausted",
                    winner:          team0,
                    extensionCaller: null,
                    cause:           "NoPlays",
                });
            });


            it("records the Extension caller when the race ends Exhausted", () => {
                const g = buildGame({
                    config:    oneOnOne(),
                    hands:     [[Card.dist25], []],
                    zones:     [annAt700, bobAt700],
                    extension: { kind: "Called", caller: team1 },
                });
                const { game } = play(g, ann, { type: "Drive", card: Card.dist25 });
                expect(resultOf(game).outcome).toEqual({
                    kind:            "Exhausted",
                    winner:          team0,
                    extensionCaller: team1,
                    cause:           "NoPlays",
                });
            });

        });


        describe("when the draw pile replenishes", () => {

            /** Ann plays `cmd` in a replenishing game; cleared cards must reach only `outOfPlay`. */
            function annPlays(
                hand: ReadonlyArray<Card>,
                zone: DrivingZone,
                cmd: PlayerCommand,
                cleared: ReadonlyArray<Card>
            ): void {
                const g = gameWhereAnnHolds(hand, {
                    config:   replenishing.four,
                    zones:    [zone, newZone()],
                    unplaced: "OutOfPlay",
                });
                const { game } = play(g, ann, cmd);
                expect(game.discardPile).withContext(cmd.type).toEqual(g.discardPile);
                expect(game.outOfPlay).withContext(cmd.type).toEqual([...g.outOfPlay, ...cleared]);
            }


            const accidentZone: DrivingZone = { ...newZone(), status: { kind: "Hazard", hazard: Card.accident } };


            it("sends a Roll out of play", () => {
                annPlays([Card.roll], newZone(), { type: "Remedy", card: Card.roll }, [Card.roll]);
            });


            it("sends a remedy and the hazard it cures out of play", () => {
                annPlays(
                    [Card.repairs], accidentZone, { type: "Remedy", card: Card.repairs },
                    [Card.repairs, Card.accident]
                );
            });


            it("sends End of Speed Limit and the Speed Limit out of play", () => {
                annPlays(
                    [Card.endOfSpeedLimit], { ...rollingAt(), speedLimit: true },
                    { type: "Remedy", card: Card.endOfSpeedLimit }, [Card.endOfSpeedLimit, Card.speedLimit]
                );
            });


            it("sends the hazard a safety cancels out of play, keeping the safety", () => {
                annPlays(
                    [Card.drivingAce], accidentZone, { type: "PlaySafety", card: Card.drivingAce },
                    [Card.accident]
                );
            });


            it("sends a Speed Limit that Right of Way clears out of play", () => {
                annPlays(
                    [Card.rightOfWay], { ...rollingAt(), speedLimit: true },
                    { type: "PlaySafety", card: Card.rightOfWay }, [Card.speedLimit]
                );
            });


            it("sends nothing out of play for a Drive or a safety that clears nothing", () => {
                annPlays([Card.dist25], rollingAt(), { type: "Drive", card: Card.dist25 }, []);
                annPlays([Card.drivingAce], rollingAt(), { type: "PlaySafety", card: Card.drivingAce }, []);
            });


            it("sends the hazard a Coup Fourré counters out of play", () => {
                const g = annAttacks(Card.flatTire, {
                    config:   replenishing.four,
                    unplaced: "OutOfPlay",
                });
                const { game } = play(g, bob, { type: "CoupFourre", card: Card.punctureProof });
                expect(game.discardPile).toEqual(g.discardPile);
                expect(game.outOfPlay).toEqual([...g.outOfPlay, Card.flatTire]);
            });


            it("sends a Coup Fourré's cleared Stop and Speed Limit out of play too", () => {
                const g = annAttacks(Card.stop, {
                    config:   replenishing.four,
                    zones:    [rollingAt(), { ...rollingAt(), speedLimit: true }],
                    unplaced: "OutOfPlay",
                });
                const { game } = play(g, bob, { type: "CoupFourre", card: Card.rightOfWay });
                expect(game.discardPile).toEqual(g.discardPile);
                expect(game.outOfPlay).toEqual([...g.outOfPlay, Card.stop, Card.speedLimit]);
            });


            it("sends a Discard to the discard pile, even of a hazard", () => {
                const g = gameWhereAnnHolds(annHand, { config: replenishing.four, unplaced: "OutOfPlay" });
                for (const card of [Card.accident, Card.dist25]) {
                    const { game } = play(g, ann, { type: "Discard", card });
                    expect(game.discardPile).withContext(card).toEqual([...g.discardPile, card]);
                    expect(game.outOfPlay).withContext(card).toEqual(g.outOfPlay);
                }
            });


            it("sends a hazard that cannot land out of play", () => {
                for (const why of ["TargetNotMoving", "TargetProtected", "TargetAlreadySpeedLimited"] as const) {
                    const stuck = { ...unlandableHazard(why), config: replenishing.two };
                    const hazard = why === "TargetAlreadySpeedLimited" ? Card.speedLimit : Card.stop;
                    const { game } = close(stuck);
                    expect(game.discardPile).withContext(why).toEqual(stuck.discardPile);
                    expect(game.outOfPlay).withContext(why).toEqual([hazard]);
                }
            });


            it("does not give Delayed Action when the last card was drawn", () => {
                const g = annWinsRace({ config: replenishing.two, drawPile: [] });
                const outcome = resultOf(g).outcome;
                expect(outcome.kind === "TripCompleted" && outcome.delayedAction).toBeFalse();
            });


            it("starts every race with nothing out of play and no reshuffles", () => {
                const g = annWinsRace({ config: replenishing.two });
                const cleared = { ...g, outOfPlay: [Card.roll], reshuffles: 1 };
                // Not a legal snapshot, but the next deal must reset it all the
                // same.
                const next = applySystemCommand(cleared, startRace(createDeck("Reduced"))).throwIfFailed().game;
                expect(next.outOfPlay).toEqual([]);
                expect(next.reshuffles).toBe(0);
            });


            it("ends the race with cause NoPlays at the turn start that finds nothing playable", () => {
                // Ann drives the last 25 to 975; the draw pile still holds a
                // card.
                const g = nothingToPlay(replenishing.four, 4, [Card.dist25, Card.dist75], {
                    drawPile: [Card.dist50],
                });
                const { game, events } = play(g, ann, { type: "Drive", card: Card.dist25 });
                expect(events.map((e) => e.type)).toEqual(["DistancePlayed", "RaceEnded"]);
                expect(resultOf(game).outcome).toEqual({
                    kind:            "Exhausted",
                    winner:          "Tie",
                    extensionCaller: null,
                    cause:           "NoPlays",
                });
                expect(game.players.map((p) => p.hand.length)).toEqual([1, 1, 1, 1]);
            });


            it("goes on after a draw of the last card while a discard can still be played", () => {
                // Bob draws the last card (a 50); nobody holds a playable
                // card, but the 25 and the seven unplaced 50s on the discard
                // pile can still take team 0 home.
                const g = nothingToPlay(replenishing.four, 4, [Card.dist75, Card.gasoline], {
                    drawPile:    [Card.dist50],
                    discardPile: [Card.dist25],
                });
                const { game, events } = play(g, ann, { type: "Discard", card: Card.dist75 });
                expect(events.map((e) => e.type))
                .toEqual(["CardDiscarded", "TurnStarted", "CardDrawn"]);
                expect(game.drawPile).toEqual([]);
                expect(game.phase).toEqual({ kind: "Turn", player: bob });
            });

        });


        it("gives Delayed Action in classic mode when the last card was drawn", () => {
            const outcome = resultOf(annWinsRace({ drawPile: [] })).outcome;
            expect(outcome.kind === "TripCompleted" && outcome.delayedAction).toBeTrue();
        });


        describe("draw step", () => {

            const draw: PlayerCommand = { type: "Draw" };
            const drawFromDiscard: PlayerCommand = { type: "DrawFromDiscard" };


            /** Ann discards a 25 in a game with draw steps. */
            function annDiscards(parts: Partial<GameParts> = {}): Applied {
                const g = gameWhereAnnHolds(annHand, { config: drawing.four, ...parts });
                return play(g, ann, { type: "Discard", card: Card.dist25 });
            }


            it("starts a turn with a draw step and no draw when drawing from the discard pile is allowed", () => {
                const { game, events } = annDiscards();
                expect(events).toEqual([
                    { type: "CardDiscarded", player: ann, card: Card.dist25 },
                    { type: "TurnStarted", player: bob },
                ]);
                expect(game.players[1]!.hand.length).toBe(6);
                expect(game.phase).toEqual({ kind: "Drawing", player: bob, replacement: false });
            });


            it("starts a race with a draw step", () => {
                const { game, events } = createGame(drawing.four, createDeck()).throwIfFailed();
                expect(events.map((e) => e.type)).toEqual(["RaceDealt", "TurnStarted"]);
                expect(game.players[0]!.hand.length).toBe(6);
                expect(game.phase).toEqual({ kind: "Drawing", player: ann, replacement: false });
            });


            it("refuses every other command in a draw step", () => {
                const { game } = annDiscards();
                const others: ReadonlyArray<PlayerCommand> = [
                    { type: "Drive", card: Card.dist25 },
                    { type: "Remedy", card: Card.roll },
                    { type: "PlaySafety", card: Card.drivingAce },
                    { type: "Attack", card: Card.accident, targetTeam: team0 },
                    { type: "Discard", card: Card.roll },
                ];
                for (const cmd of others) {
                    expect(refuse(game, bob, cmd)).withContext(cmd.type)
                    .toEqual({ reason: "MustDrawFirst" });
                }
                for (const by of [ann, cy, di]) {
                    for (const cmd of [draw, drawFromDiscard, discardRoll]) {
                        expect(refuse(game, by, cmd)).withContext(`${by} ${cmd.type}`)
                        .toEqual({ reason: "NotYourTurn", current: seatFor("Bob").name });
                    }
                }
            });


            it("draws the top of the draw pile on Draw and hides it from the other players", () => {
                const { game, events } = play(annDiscards().game, bob, draw);
                expect(events).toEqual([{ type: "CardDrawn", player: bob, card: Card.dist200 }]);
                expect(game.players[1]!.hand).toEqual([...six(Card.roll), Card.dist200]);
                expect(game.drawPile).toEqual([Card.spareTire]);
                expect(game.phase).toEqual({ kind: "Turn", player: bob });
                expect(eventsFor(ann, events))
                .toEqual([{ type: "CardDrawn", player: bob, card: null }]);
            });


            it("takes the top discard on DrawFromDiscard and shows it to every player", () => {
                const before = annDiscards().game;
                const { game, events } = play(before, bob, drawFromDiscard);
                expect(events).toEqual([{ type: "DiscardTaken", player: bob, card: Card.dist25 }]);
                expect(game.players[1]!.hand).toEqual([...six(Card.roll), Card.dist25]);
                expect(game.discardPile).toEqual(before.discardPile.slice(0, -1));
                expect(game.drawPile).toEqual(before.drawPile);
                expect(game.phase).toEqual({ kind: "Turn", player: bob });
                expect(eventsFor(ann, events)).toEqual(events);
            });


            it("refuses DrawFromDiscard on an empty discard pile", () => {
                const { game } = createGame(drawing.four, createDeck()).throwIfFailed();
                expect(game.discardPile).toEqual([]);
                expect(refuse(game, ann, drawFromDiscard)).toEqual({ reason: "DiscardPileEmpty" });
                expect(play(game, ann, draw).game.phase).toEqual({ kind: "Turn", player: ann });
            });


            it("refuses a draw after the draw", () => {
                const { game } = play(annDiscards().game, bob, draw);
                for (const cmd of [draw, drawFromDiscard]) {
                    expect(refuse(game, bob, cmd)).withContext(cmd.type)
                    .toEqual({ reason: "AlreadyDrew" });
                }
            });


            it("asks for two draws after a Coup Fourre", () => {
                const g = annAttacks(Card.flatTire, { config: drawing.four });
                const answered = play(g, bob, { type: "CoupFourre", card: Card.punctureProof });
                expect(answered.events.map((e) => e.type)).toEqual(["CoupFourrePlayed"]);
                expect(answered.game.phase)
                .toEqual({ kind: "Drawing", player: bob, replacement: true });
                expect(answered.game.players[1]!.hand.length).toBe(5);

                const top = answered.game.discardPile.at(-1)!;
                const { game, events } = play(answered.game, bob, drawFromDiscard);
                expect(events).toEqual([
                    { type: "DiscardTaken", player: bob, card: top },
                    { type: "TurnStarted", player: bob },
                ]);
                expect(game.players[1]!.hand.length).toBe(6);
                expect(game.phase).toEqual({ kind: "Drawing", player: bob, replacement: false });
            });


            it("skips the draw step when both piles are empty", () => {
                // Only the pile lengths matter here, so the cards are not
                // conserved and the invariants are not checked.
                const turn = gameWhereAnnHolds(annHand, {
                    config: drawing.four,
                    zones:  [rollingAt(), newZone()],
                });
                const driven = applyPlayerCommand(
                    { ...turn, drawPile: [], discardPile: [] },
                    ann,
                    { type: "Drive", card: Card.dist25 }
                ).throwIfFailed();
                expect(driven.events.map((e) => e.type)).toEqual(["DistancePlayed", "TurnStarted"]);
                expect(driven.game.phase).toEqual({ kind: "Turn", player: bob });

                const window = annAttacks(Card.flatTire, { config: drawing.four });
                const answered = applyPlayerCommand(
                    { ...window, drawPile: [], discardPile: [] },
                    bob,
                    { type: "CoupFourre", card: Card.punctureProof }
                ).throwIfFailed();
                expect(answered.events.map((e) => e.type))
                .toEqual(["CoupFourrePlayed", "TurnStarted"]);
                expect(answered.game.phase).toEqual({ kind: "Turn", player: bob });
            });


            it("keeps the automatic draw when only the replenish option is on", () => {
                const { game, events } = annDiscards({ config: replenishing.four });
                expect(events.map((e) => e.type))
                .toEqual(["CardDiscarded", "TurnStarted", "CardDrawn"]);
                expect(game.phase).toEqual({ kind: "Turn", player: bob });
                expect(refuse(game, bob, draw)).toEqual({ reason: "AlreadyDrew" });
            });

        });


        describe("attacks and Coup Fourré", () => {

            it("opens the hazard window without changing any zone", () => {
                const before = attackGame();
                const { game, events } = play(before, ann, {
                    type:       "Attack",
                    card:       Card.accident,
                    targetTeam: team1,
                });
                expect(game.phase).toEqual({
                    kind:     "HazardIncoming",
                    attacker: ann,
                    hazard:   Card.accident,
                    target:   team1,
                });
                expect(game.players[0]!.hand.length).toBe(6);
                expect(game.teams).toEqual(before.teams);
                expect(events).toEqual([
                    { type: "HazardPlayed", player: ann, card: Card.accident, targetTeam: team1 },
                ]);
            });


            describe("when the hazard's safety is already played", () => {

                const noSafeties = [six(Card.roll), six(Card.dist50)];


                it("lands the hazard at once when another team has the safety", () => {
                    // Ann (Team 0) attacks Cy (Team 2); Team 1 has Driving Ace.
                    const aceDown = [{ card: Card.drivingAce, coupFourre: false }];
                    const g = buildGame({
                        config:   threeSolo(),
                        hands:    [[Card.accident, Card.dist25, Card.roll], six(Card.roll), six(Card.dist50)],
                        zones:    [rollingAt(), { ...rollingAt(), safeties: aceDown }, rollingAt()],
                        drawPile: [Card.dist200, Card.spareTire],
                    });
                    const team2 = 2 as TeamIndex;
                    const { game, events } = play(g, ann, { type: "Attack", card: Card.accident, targetTeam: team2 });
                    expect(events.slice(0, 2)).toEqual([
                        { type: "HazardPlayed", player: ann, card: Card.accident, targetTeam: team2 },
                        { type: "HazardLanded", card: Card.accident, targetTeam: team2 },
                    ]);
                    expect(events.filter((e) => e.type === "HazardPlayed" || e.type === "HazardLanded").length)
                    .toBe(2);
                    expect(game.teams[2]!.zone.status).toEqual({ kind: "Hazard", hazard: Card.accident });
                    expect(game.phase).toEqual({ kind: "Turn", player: bob });
                });


                it("lands the hazard at once when the attacker's own team has the safety", () => {
                    const aceDown = [{ card: Card.drivingAce, coupFourre: false }];
                    const g = attackGame({
                        hands: [
                            [Card.accident, Card.dist25, Card.roll],
                            six(Card.roll), six(Card.dist50), six(Card.roll),
                        ],
                        zones: [{ ...rollingAt(), safeties: aceDown }, rollingAt()],
                    });
                    const { game, events } = play(g, ann, { type: "Attack", card: Card.accident, targetTeam: team1 });
                    expect(events.slice(0, 2).map((e) => e.type)).toEqual(["HazardPlayed", "HazardLanded"]);
                    expect(game.teams[1]!.zone.status).toEqual({ kind: "Hazard", hazard: Card.accident });
                    expect(game.phase).toEqual({ kind: "Turn", player: bob });
                });


                it("lands each kind of hazard at once", () => {
                    const pairs: ReadonlyArray<[HazardCard, SafetyCard]> = [
                        [Card.accident, Card.drivingAce],
                        [Card.flatTire, Card.punctureProof],
                        [Card.outOfGas, Card.extraTank],
                        [Card.stop, Card.rightOfWay],
                        [Card.speedLimit, Card.rightOfWay],
                    ];
                    for (const [hazard, safety] of pairs) {
                        const g = attackGame({
                            hands: [[hazard, Card.dist25, Card.roll], ...noSafeties, six(Card.roll)],
                            zones: [
                                { ...rollingAt(), safeties: [{ card: safety, coupFourre: false }] },
                                rollingAt(),
                            ],
                        });
                        const { game, events } = play(g, ann, { type: "Attack", card: hazard, targetTeam: team1 });
                        expect(events.slice(0, 2).map((e) => e.type)).withContext(hazard)
                        .toEqual(["HazardPlayed", "HazardLanded"]);
                        expect(game.phase).withContext(hazard).toEqual({ kind: "Turn", player: bob });
                    }
                });


                it("still opens the window when the safety is not played anywhere", () => {
                    const g = attackGame({ zones: [rollingAt(), rollingAt()] });
                    const { game, events } = play(g, ann, { type: "Attack", card: Card.accident, targetTeam: team1 });
                    expect(game.phase.kind).toBe("HazardIncoming");
                    expect(events.map((e) => e.type)).toEqual(["HazardPlayed"]);
                });

            });


            it("refuses every other player command while the window is open", () => {
                const g = annAttacks(Card.accident);
                for (const by of [ann, bob, cy, di]) {
                    expect(refuse(g, by, { type: "Drive", card: Card.dist25 })).withContext(by)
                    .toEqual({ reason: "WindowOpen" });
                }
            });


            it("refuses an attack on the attacker's own team", () => {
                expect(refuse(attackGame(), ann, { type: "Attack", card: Card.accident, targetTeam: team0 }))
                .toEqual({ reason: "CannotAttackOwnTeam" });
            });


            it("refuses an attack on a protected team", () => {
                const safeties = [{ card: Card.extraTank, coupFourre: false }];
                const g = attackGame({ zones: [rollingAt(), { ...rollingAt(), safeties }] });
                expect(refuse(g, ann, { type: "Attack", card: Card.outOfGas, targetTeam: team1 }))
                .toEqual({ reason: "TargetProtected", safety: Card.extraTank });
            });


            it("lets the victim answer with a Coup Fourré and take the turn", () => {
                const g = annAttacks(Card.flatTire);
                const { game, events } = play(g, bob, { type: "CoupFourre", card: Card.punctureProof });
                expect(game.teams[1]!.zone.status).toEqual({ kind: "Rolling" });
                expect(game.teams[1]!.zone.safeties).toEqual([{ card: Card.punctureProof, coupFourre: true }]);
                expect(game.discardPile.at(-1)).toBe(Card.flatTire);
                expect(game.players[1]!.hand.length).toBe(7);
                expect(game.phase).toEqual({ kind: "Turn", player: bob });
                expect(events).toEqual([
                    {
                        type:   "CoupFourrePlayed",
                        player: bob,
                        card:   Card.punctureProof,
                        team:   team1,
                        hazard: Card.flatTire,
                    },
                    { type: "CardDrawn", player: bob, card: Card.dist200 },
                    { type: "TurnStarted", player: bob },
                    { type: "CardDrawn", player: bob, card: Card.spareTire },
                ]);
                expect(play(game, bob, { type: "Discard", card: Card.roll }).game.phase)
                .toEqual({ kind: "Turn", player: cy });
            });


            it("lets the victim's teammate answer, skipping the players between", () => {
                const g = annAttacks(Card.accident);
                const { game } = play(g, di, { type: "CoupFourre", card: Card.drivingAce });
                expect(game.teams[1]!.zone.safeties).toEqual([{ card: Card.drivingAce, coupFourre: true }]);
                expect(game.players[3]!.hand.length).toBe(7);
                expect(game.phase).toEqual({ kind: "Turn", player: di });
                expect(play(game, di, { type: "Discard", card: Card.roll }).game.phase)
                .toEqual({ kind: "Turn", player: ann });
            });


            it("refuses a Coup Fourré from the other team", () => {
                const g = annAttacks(Card.accident);
                for (const by of [ann, cy]) {
                    expect(refuse(g, by, { type: "CoupFourre", card: Card.drivingAce })).withContext(by)
                    .toEqual({ reason: "NotOnTargetTeam" });
                }
            });


            it("refuses a Coup Fourré with a card not in hand", () => {
                expect(refuse(annAttacks(Card.accident), bob, { type: "CoupFourre", card: Card.drivingAce }))
                .toEqual({ reason: "CardNotInHand", card: Card.drivingAce });
            });


            it("refuses a Coup Fourré with the wrong safety", () => {
                expect(refuse(annAttacks(Card.flatTire), bob, { type: "CoupFourre", card: Card.rightOfWay }))
                .toEqual({ reason: "WrongSafetyForHazard", hazard: Card.flatTire, card: Card.rightOfWay });
            });


            it("lets Right of Way answer a Stop and a Speed Limit", () => {
                for (const hazard of [Card.stop, Card.speedLimit]) {
                    const { game } = play(annAttacks(hazard), bob, { type: "CoupFourre", card: Card.rightOfWay });
                    expect(game.teams[1]!.zone).withContext(hazard)
                    .toEqual({ ...rollingAt(), safeties: [{ card: Card.rightOfWay, coupFourre: true }] });
                    expect(game.discardPile.at(-1)).withContext(hazard).toBe(hazard);
                }
            });


            it("discards a Speed Limit showing when Right of Way answers a Stop", () => {
                const g = annAttacks(Card.stop, { zones: [rollingAt(), { ...rollingAt(), speedLimit: true }] });
                const { game } = play(g, bob, { type: "CoupFourre", card: Card.rightOfWay });
                expect(game.teams[1]!.zone.speedLimit).toBeFalse();
                expect(game.discardPile.slice(-2)).toEqual([Card.stop, Card.speedLimit]);
            });


            it("discards a Stop showing when Right of Way answers a Speed Limit", () => {
                const stopped: DrivingZone = { ...newZone(), status: { kind: "Hazard", hazard: Card.stop } };
                const g = annAttacks(Card.speedLimit, { zones: [rollingAt(), stopped] });
                const { game } = play(g, bob, { type: "CoupFourre", card: Card.rightOfWay });
                expect(game.teams[1]!.zone.status).toEqual({ kind: "Rolling" });
                expect(game.teams[1]!.zone.speedLimit).toBeFalse();
                expect(game.discardPile.slice(-2)).toEqual([Card.speedLimit, Card.stop]);
            });


            it("refuses a second Coup Fourré after the first", () => {
                const answered = play(annAttacks(Card.accident), di, { type: "CoupFourre", card: Card.drivingAce });
                expect(refuse(answered.game, bob, { type: "CoupFourre", card: Card.punctureProof }))
                .toEqual({ reason: "NoWindowOpen" });
            });


            it("does not draw for a Coup Fourré when the draw pile is empty", () => {
                const g = annAttacks(Card.flatTire, { drawPile: [] });
                const { game, events } = play(g, bob, { type: "CoupFourre", card: Card.punctureProof });
                expect(events.map((e) => e.type)).toEqual(["CoupFourrePlayed", "TurnStarted"]);
                expect(game.players[1]!.hand.length).toBe(5);
                expect(game.phase).toEqual({ kind: "Turn", player: bob });
            });


            it("passes the turn on when a Coup Fourré empties the player's hand", () => {
                const g = exhaustedGame(
                    [[Card.flatTire], [Card.punctureProof], [Card.dist50], []],
                    [rollingAt(), rollingAt()]
                );
                const opened = play(g, ann, { type: "Attack", card: Card.flatTire, targetTeam: team1 });
                const { game, events } = play(opened.game, bob, { type: "CoupFourre", card: Card.punctureProof });
                expect(events.map((e) => e.type)).toEqual(["CoupFourrePlayed", "TurnStarted"]);
                expect(game.phase).toEqual({ kind: "Turn", player: cy });
            });

        });


        describe("the Extension offer", () => {

            it("declining Extension at 700 completes the trip and ends the race", () => {
                const offered = annReaches700();
                const { game } = checked(applyPlayerCommand(deepFreeze(offered), ann, { type: "DeclineExtension" }));
                expect(game.phase).toEqual(jasmine.objectContaining({ kind: "RaceOver" }));
                const result = (game.phase as { result: RaceResult }).result;
                expect(result.outcome).toEqual({ kind: "TripCompleted", team: team0, delayedAction: false, extensionCaller: null });
                expect(result.scores[0]!.tripCompleted).toBe(400 as Points);
                expect(result.scores.every((s) => s.extension === 0)).toBeTrue();
            });


            it("CloseExtensionOffer (the timeout) gives the same result as DeclineExtension", () => {
                const offered = annReaches700();
                const closed = close(offered, closeOffer);
                expect(closed).toEqual(play(offered, ann, declineExtension));
                expect(closed.events.map((e) => e.type)).toEqual(["ExtensionDeclined", "RaceEnded"]);
                expect(closed.events[0]).toEqual({ type: "ExtensionDeclined", player: ann, team: team0 });
            });


            it("scores Delayed Action when Extension is declined with an empty draw pile", () => {
                const { game } = play(annReaches700({ drawPile: [] }), ann, declineExtension);
                expect(resultOf(game).outcome)
                .toEqual({ kind: "TripCompleted", team: team0, delayedAction: true, extensionCaller: null });
            });


            it("CallExtension makes the trip 1,000 miles for every team and passes the turn", () => {
                const { game, events } = play(annReaches700(), ann, callExtension);
                expect(game.extension).toEqual({ kind: "Called", caller: team0 });
                expect(game.phase).toEqual({ kind: "Turn", player: bob });
                expect(events).toEqual([
                    { type: "ExtensionCalled", player: ann, team: team0 },
                    { type: "TurnStarted", player: bob },
                    { type: "CardDrawn", player: bob, card: Card.spareTire },
                ]);
                const annsTurn = play(game, bob, discardRoll).game;
                const { game: at800 } = play(annsTurn, ann, { type: "Drive", card: Card.dist100 });
                expect(zoneMiles(at800.teams[0]!.zone)).toBe(800 as Miles);
                expect(contextFromGame(at800, bob).throwIfFailed().tripDistance).toBe(1000 as Miles);
            });


            it("pays the caller 200 when the caller reaches 1,000 first", () => {
                const hands = [
                    [Card.dist50, Card.dist100, Card.dist100, Card.dist100, Card.roll, Card.roll, Card.roll],
                    six(Card.roll),
                ];
                let g = play(annReaches700({ hands, drawPile: [] }), ann, callExtension).game;
                for (let i = 0; i < 3; i++) {
                    g = play(g, bob, discardRoll).game;
                    g = play(g, ann, { type: "Drive", card: Card.dist100 }).game;
                }
                const result = resultOf(g);
                expect(result.outcome)
                .toEqual({ kind: "TripCompleted", team: team0, delayedAction: true, extensionCaller: team0 });
                expect(result.scores.map((s) => s.tripCompleted)).toEqual([400 as Points, 0 as Points]);
                expect(result.scores.map((s) => s.extension)).toEqual([200 as Points, 0 as Points]);
            });


            it("pays every other team 200 when another team reaches 1,000 first", () => {
                let g = play(threeSeatOffer(), ann, callExtension).game;
                g = play(g, bob, { type: "Drive", card: Card.dist200 }).game;
                g = play(g, cy, discardRoll).game;
                g = play(g, ann, { type: "Discard", card: Card.stop }).game;
                const { game } = play(g, bob, { type: "Drive", card: Card.dist200 });
                const result = resultOf(game);
                expect(result.outcome)
                .toEqual({ kind: "TripCompleted", team: team1, delayedAction: true, extensionCaller: team0 });
                expect(result.scores.map((s) => s.tripCompleted)).toEqual([0, 400, 0] as Array<Points>);
                expect(result.scores.map((s) => s.extension)).toEqual([0, 200, 200] as Array<Points>);
            });


            it("opens the offer on the last card, then ends the race either way", () => {
                const lastCard = (): Game => threeSeatOffer({ hands: [[Card.dist50], [], []], drawPile: [] });
                const called = play(lastCard(), ann, callExtension);
                expect(called.events.map((e) => e.type)).toEqual(["ExtensionCalled", "RaceEnded"]);
                const result = resultOf(called.game);
                expect(result.outcome).toEqual({
                    kind:            "Exhausted",
                    winner:          team0,
                    extensionCaller: team0,
                    cause:           "NoPlays",
                });
                expect(result.scores.map((s) => s.extension)).toEqual([0, 200, 200] as Array<Points>);

                const declined = play(lastCard(), ann, declineExtension);
                expect(resultOf(declined.game).outcome)
                .toEqual({ kind: "TripCompleted", team: team0, delayedAction: true, extensionCaller: null });
            });


            it("opens no offer when a second team reaches 700 after the call", () => {
                const g = annReaches700({
                    hands: [annAt650().players[0]!.hand, [Card.dist50, ...Array.from({ length: 5 }, () => Card.roll)]],
                    zones: [
                        rollingAt(Card.dist200, Card.dist200, Card.dist100, Card.dist100, Card.dist50),
                        rollingAt(Card.dist200, Card.dist200, Card.dist100, Card.dist100, Card.dist50),
                    ],
                });
                const bobsTurn = play(g, ann, callExtension).game;
                const { game, events } = play(bobsTurn, bob, { type: "Drive", card: Card.dist50 });
                expect(zoneMiles(game.teams[1]!.zone)).toBe(700 as Miles);
                expect(game.phase).toEqual({ kind: "Turn", player: ann });
                expect(events.map((e) => e.type)).toEqual(["DistancePlayed", "TurnStarted"]);
            });


            it("refuses Extension decisions once the offer is resolved", () => {
                const offered = annReaches700();
                const called = play(offered, ann, callExtension).game;
                const declined = play(offered, ann, declineExtension).game;
                expect(refuseSystem(called, closeOffer)).toEqual({ reason: "NoExtensionOffer" });
                expect(refuseSystem(declined, closeOffer)).toEqual({ reason: "NoExtensionOffer" });
                expect(refuse(called, ann, callExtension)).toEqual({ reason: "NoExtensionOffer" });
                expect(refuse(declined, ann, callExtension)).toEqual({ reason: "WrongPhase" });
            });


            it("refuses a decision from anyone but the decider", () => {
                expect(refuse(annReaches700(), bob, declineExtension))
                .toEqual({ reason: "NotTheCaller", decider: seatFor("Ann").name });
            });


            it("refuses CloseHazardWindow during the offer", () => {
                expect(refuseSystem(annReaches700(), closeWindow)).toEqual({ reason: "NoWindowOpen" });
            });


            it("refuses every Extension command when there is no offer", () => {
                for (const g of [annAt650(), gameWhereAnnHolds(annHand)]) {
                    const seats = g.players.length;
                    expect(refuse(g, ann, callExtension)).withContext(`${seats} seats`)
                    .toEqual({ reason: "NoExtensionOffer" });
                    expect(refuse(g, ann, declineExtension)).withContext(`${seats} seats`)
                    .toEqual({ reason: "NoExtensionOffer" });
                    expect(refuseSystem(g, closeOffer)).withContext(`${seats} seats`)
                    .toEqual({ reason: "NoExtensionOffer" });
                }
            });

        });

    });


    describe("applySystemCommand()", () => {

        it("CloseHazardWindow lands the hazard and starts the next player's turn", () => {
            const { game, events } = close(annAttacks(Card.accident));
            expect(game.teams[1]!.zone.status).toEqual({ kind: "Hazard", hazard: Card.accident });
            expect(game.phase).toEqual({ kind: "Turn", player: bob });
            expect(events).toEqual([
                { type: "HazardLanded", card: Card.accident, targetTeam: team1 },
                { type: "TurnStarted", player: bob },
                { type: "CardDrawn", player: bob, card: Card.dist200 },
            ]);
        });


        it("CloseHazardWindow is refused after a Coup Fourré", () => {
            const answered = play(annAttacks(Card.accident), di, { type: "CoupFourre", card: Card.drivingAce });
            expect(applySystemCommand(deepFreeze(answered.game), closeWindow).throwIfSucceeded())
            .toEqual({ reason: "NoWindowOpen" });
        });


        it("CloseHazardWindow is refused during a turn", () => {
            expect(applySystemCommand(deepFreeze(attackGame()), closeWindow).throwIfSucceeded())
            .toEqual({ reason: "NoWindowOpen" });
        });


        it("ends the race Exhausted when the attack was the last card", () => {
            const g = exhaustedGame([[Card.accident], [], [], []], [newZone(), rollingAt(Card.dist100)]);
            const opened = play(g, ann, { type: "Attack", card: Card.accident, targetTeam: team1 });
            expect(opened.game.phase.kind).toBe("HazardIncoming");
            const { game, events } = close(opened.game);
            expect(events.map((e) => e.type)).toEqual(["HazardLanded", "RaceEnded"]);
            expect(resultOf(game).outcome).toEqual({
                kind:            "Exhausted",
                winner:          team1,
                extensionCaller: null,
                cause:           "NoPlays",
            });
        });


        it("CloseHazardWindow discards a hazard that cannot land and still moves the game on", () => {
            for (const why of ["TargetNotMoving", "TargetProtected", "TargetAlreadySpeedLimited"] as const) {
                const stuck = unlandableHazard(why);
                expect(checkInvariants(stuck).succeeded).withContext(why).toBeFalse();
                const hazard = why === "TargetAlreadySpeedLimited" ? Card.speedLimit : Card.stop;
                // close() checks the invariants of the result.
                const { game, events } = close(stuck);
                expect(game.teams).withContext(why).toEqual(stuck.teams);
                expect(game.discardPile).withContext(why).toEqual([...stuck.discardPile, hazard]);
                expect(game.phase).withContext(why).toEqual({ kind: "Turn", player: bob });
                expect(events).withContext(why).toEqual([{ type: "TurnStarted", player: bob }]);
            }
        });


        describe("StartNextRace", () => {

            it("deals race 2 from the front of the deck onto the same teams, keeping points", () => {
                const over = annWinsRace({ points: [100, 200] });
                const totals = resultOf(over).scores.map((s) => s.combinedTotal);
                expect(totals[0]).toBeGreaterThan(400);
                const hands = [
                    [Card.dist25, Card.dist25, Card.dist25, Card.dist50, Card.dist50, Card.dist50],
                    [Card.stop, Card.stop, Card.accident, Card.repairs, Card.gasoline, Card.spareTire],
                ];
                const deck = deckFor(hands, [Card.dist200, Card.roll], "Reduced");
                const { game, events } = close(over, startRace(deck));
                expect(game.raceNumber).toBe(2);
                expect(game.teams.map((t) => t.points)).toEqual(totals);
                expect(game.teams.map((t) => t.zone)).toEqual([newZone(), newZone()]);
                expect(game.discardPile).toEqual([]);
                expect(game.extension).toEqual({ kind: "Available" });
                // Race 2 starts with the second player, Bob, who draws the card after the hands.
                expect(game.phase).toEqual({ kind: "Turn", player: bob });
                expect(game.players[0]!.hand).toEqual(hands[0]!);
                expect(game.players[1]!.hand).toEqual([...hands[1]!, Card.dist200]);
                expect(game.drawPile).toEqual(deck.slice(13));
                expect(events).toEqual([
                    { type: "RaceDealt", race: 2 },
                    { type: "TurnStarted", player: bob },
                    { type: "CardDrawn", player: bob, card: Card.dist200 },
                ]);
            });


            it("does not advance on its own: RaceOver persists until StartNextRace", () => {
                const over = annWinsRace();
                expect(over.phase.kind).toBe("RaceOver");
                for (const by of [ann, bob]) {
                    const commands: ReadonlyArray<PlayerCommand> = [
                        { type: "Drive", card: Card.dist25 },
                        { type: "Attack", card: Card.accident, targetTeam: team1 },
                        { type: "Remedy", card: Card.roll },
                        { type: "PlaySafety", card: Card.drivingAce },
                        discardRoll,
                        { type: "CoupFourre", card: Card.drivingAce },
                        callExtension,
                        declineExtension,
                    ];
                    for (const cmd of commands) {
                        expect(refuse(over, by, cmd)).withContext(`${by} ${cmd.type}`)
                        .toEqual({ reason: "WrongPhase" });
                    }
                }
                expect(over.phase.kind).toBe("RaceOver");
            });


            it("carries each team's total into the next race's broughtForward", () => {
                const race1 = annWinsRace();
                const totals = resultOf(race1).scores.map((s) => s.combinedTotal);
                // Bob reaches exactly 700 with 5 drives; Ann discards in between.
                const bobsHand = [
                    Card.roll, Card.dist200, Card.dist200, Card.dist100, Card.dist100, Card.dist100,
                ];
                let g = close(race1, startRace(deckFor([six(Card.dist25), bobsHand], [], "Reduced"))).game;
                const bobsPlays: ReadonlyArray<PlayerCommand> = [
                    { type: "Remedy", card: Card.roll },
                    { type: "Drive", card: Card.dist200 },
                    { type: "Drive", card: Card.dist200 },
                    { type: "Drive", card: Card.dist100 },
                    { type: "Drive", card: Card.dist100 },
                    { type: "Drive", card: Card.dist100 },
                ];
                bobsPlays.forEach((cmd, i) => {
                    g = play(g, bob, cmd).game;
                    if (i < bobsPlays.length - 1) {
                        g = play(g, ann, { type: "Discard", card: g.players[0]!.hand[0]! }).game;
                    }
                });
                expect(g.phase.kind).toBe("ExtensionOffer");
                g = play(g, bob, declineExtension).game;
                const result = resultOf(g);
                expect(result.outcome)
                .toEqual({ kind: "TripCompleted", team: team1, delayedAction: false, extensionCaller: null });
                expect(result.scores.map((s) => s.broughtForward)).toEqual(totals);
                expect(g.teams.map((t) => t.points))
                .toEqual(result.scores.map((s) => s.combinedTotal));
            });


            it("makes Extension Available again after a race that ended with it Called", () => {
                const hands = [
                    [Card.dist50, Card.dist100, Card.dist100, Card.dist100, Card.roll, Card.roll, Card.roll],
                    six(Card.roll),
                ];
                let twoSeat = play(annReaches700({ hands, drawPile: [] }), ann, callExtension).game;
                for (let i = 0; i < 3; i++) {
                    twoSeat = play(twoSeat, bob, discardRoll).game;
                    twoSeat = play(twoSeat, ann, { type: "Drive", card: Card.dist100 }).game;
                }
                let threeSeat = play(threeSeatOffer(), ann, callExtension).game;
                threeSeat = play(threeSeat, bob, { type: "Drive", card: Card.dist200 }).game;
                threeSeat = play(threeSeat, cy, discardRoll).game;
                threeSeat = play(threeSeat, ann, { type: "Discard", card: Card.stop }).game;
                threeSeat = play(threeSeat, bob, { type: "Drive", card: Card.dist200 }).game;
                for (const over of [twoSeat, threeSeat]) {
                    const seats = over.players.length;
                    expect(over.phase.kind).withContext(`${seats} seats`).toBe("RaceOver");
                    expect(over.extension.kind).withContext(`${seats} seats`).toBe("Called");
                    const { game } = close(over, startRace(createDeck("Reduced")));
                    expect(game.extension).withContext(`${seats} seats`).toEqual({ kind: "Available" });
                    expect(contextFromGame(game, ann).throwIfFailed().tripDistance)
                    .withContext(`${seats} seats`).toBe(700 as Miles);
                }
            });


            it("leaves Extension NotApplicable in a 4-seat game", () => {
                const { game } = close(annWinsFourSeatRace(), startRace(createDeck()));
                expect(game.extension).toEqual({ kind: "NotApplicable" });
                expect(contextFromGame(game, bob).throwIfFailed().tripDistance).toBe(1000 as Miles);
                expect(game.teams.map((t) => t.points)).not.toEqual([0, 0] as Array<Points>);
            });


            it("rotates the first player one seat per race: 4 seats play first in turn 0, 1, 2, 3, 0", () => {
                const over = annWinsFourSeatRace();
                const names = [ann, bob, cy, di];
                const first = createGame(twoByTwo(), createDeck()).throwIfFailed().game;
                expect(first.phase).toEqual({ kind: "Turn", player: ann });
                for (let race = 1; race <= 4; race++) {
                    const deck = createDeck();
                    const { game, events } = close({ ...over, raceNumber: race }, startRace(deck));
                    const firstSeat = race % 4;
                    expect(game.raceNumber).withContext(`race ${race + 1}`).toBe(race + 1);
                    expect(game.phase).withContext(`race ${race + 1}`)
                    .toEqual({ kind: "Turn", player: names[firstSeat]! });
                    expect(game.players.map((p) => p.hand)).withContext(`race ${race + 1}`)
                    .toEqual(game.players.map((_, i) => [
                        ...deck.slice(6 * i, 6 * i + 6),
                        ...(i === firstSeat ? [deck[24]!] : []),
                    ]));
                    expect(game.drawPile).withContext(`race ${race + 1}`).toEqual(deck.slice(25));
                    expect(game.discardPile).toEqual([]);
                    expect(events.map((e) => e.type)).toEqual(["RaceDealt", "TurnStarted", "CardDrawn"]);
                }
            });


            it("is refused outside RaceOver: Turn, HazardIncoming, ExtensionOffer and GameOver", () => {
                const shortOver = annWinsRace({ config: { ...oneOnOne(), length: "Short" }, points: [1500, 0] });
                expect(shortOver.phase.kind).toBe("GameOver");
                const cases: ReadonlyArray<[string, Game, DeckKind]> = [
                    ["Turn", gameWhereAnnHolds(annHand), "Standard"],
                    ["HazardIncoming", annAttacks(Card.accident), "Standard"],
                    ["ExtensionOffer", annReaches700(), "Reduced"],
                    ["GameOver", shortOver, "Reduced"],
                ];
                for (const [name, g, kind] of cases) {
                    const snapshot = structuredClone(g);
                    expect(refuseSystem(g, startRace(createDeck(kind)))).withContext(name)
                    .toEqual({ reason: "WrongPhase" });
                    expect(g).withContext(name).toEqual(snapshot);
                }
            });


            it("refuses a deck of the wrong kind for the variant with WrongDeck", () => {
                const twoSeat = annWinsRace();
                const fourSeat = annWinsFourSeatRace();
                expect(refuseSystem(twoSeat, startRace(createDeck("Standard"))))
                .toEqual({ reason: "WrongDeck" });
                expect(refuseSystem(fourSeat, startRace(createDeck("Reduced"))))
                .toEqual({ reason: "WrongDeck" });
                expect(twoSeat.phase.kind).toBe("RaceOver");
            });


            it("refuses a card list that is not a whole deck with WrongDeck", () => {
                const over = annWinsRace();
                const short = createDeck("Reduced").slice(1) as unknown as ShuffledDeck;
                const extra = [...createDeck("Standard"), Card.roll].slice(1) as unknown as ShuffledDeck;
                for (const deck of [short, extra, [] as unknown as ShuffledDeck]) {
                    expect(refuseSystem(over, startRace(deck))).withContext(String(deck.length))
                    .toEqual({ reason: "WrongDeck" });
                }
            });


            it("refuses a missing, non-array or unknown-card deck with MalformedCommand, never throwing", () => {
                const over = annWinsRace();
                const snapshot = structuredClone(over);
                const unknownCard = [...createDeck("Reduced").slice(1), "Nope"];
                const badDecks: ReadonlyArray<[string, unknown]> = [
                    ["a missing deck", undefined],
                    ["null", null],
                    ["a string", "Roll"],
                    ["an object with a length", { length: 101 }],
                    ["a deck with an unknown card", unknownCard],
                    ["two whole decks", [...createDeck("Reduced"), ...createDeck("Reduced")]],
                ];
                for (const [name, deck] of badDecks) {
                    const cmd = { type: "StartNextRace", deck } as unknown as SystemCommand;
                    expect(refuseSystem(over, cmd)).withContext(name).toEqual({ reason: "MalformedCommand" });
                }
                const noDeck = { type: "StartNextRace" } as unknown as SystemCommand;
                expect(refuseSystem(over, noDeck)).toEqual({ reason: "MalformedCommand" });
                // The shape is checked before the phase.
                expect(refuseSystem(annReaches700(), noDeck)).toEqual({ reason: "MalformedCommand" });
                expect(over).toEqual(snapshot);
            });


            it("refuses a deck longer than a whole deck before visiting its cards", () => {
                const over = annWinsRace();
                for (const length of [4_294_967_295, 1e7]) {
                    const cmd = { type: "StartNextRace", deck: new Array(length) } as unknown as SystemCommand;
                    const start = Date.now();
                    expect(applySystemCommand(over, cmd).error).withContext(`${length}`)
                    .toEqual({ reason: "MalformedCommand" });
                    expect(Date.now() - start).withContext(`${length}`).toBeLessThan(1000);
                }
            });


            it("ends a Short game through the engine when a team reaches 2,000", () => {
                const config = { ...oneOnOne(), length: "Short" as const };
                const { game } = play(annReaches700({ config, points: [1500, 0] }), ann, declineExtension);
                expect(game.phase).toEqual(jasmine.objectContaining({ kind: "GameOver", winner: team0 }));
                expect(game.teams[0]!.points).toBeGreaterThanOrEqual(2000);
            });


            it("keeps a Short game going when the totals are [2000, 2000], then plays another race", () => {
                const config = { ...oneOnOne(), length: "Short" as const };
                const raceScores = resultOf(annWinsRace({ config })).scores.map((s) => s.totalForRace);
                const points = raceScores.map((s) => 2000 - s);
                const over = annWinsRace({ config, points });
                expect(over.phase.kind).toBe("RaceOver");
                expect(over.teams.map((t) => t.points)).toEqual([2000, 2000] as Array<Points>);
                const { game } = close(over, startRace(createDeck("Reduced")));
                expect(game.raceNumber).toBe(2);
                expect(game.phase.kind).toBe("Turn");
                expect(game.teams.map((t) => t.points)).toEqual([2000, 2000] as Array<Points>);
            });


            it("ends a Quick race tied on miles as RaceOver, not GameOver", () => {
                const config = { ...twoByTwo(), length: "Quick" as const };
                const g = buildGame({
                    config,
                    hands:    [[Card.dist25], [], [], []],
                    zones:    [rollingAt(Card.dist100, Card.dist75), rollingAt(Card.dist200)],
                    drawPile: [],
                });
                const { game } = play(g, ann, { type: "Drive", card: Card.dist25 });
                expect(resultOf(game).outcome).toEqual({
                    kind:            "Exhausted",
                    winner:          "Tie",
                    extensionCaller: null,
                    cause:           "NoPlays",
                });
                expect(game.phase.kind).toBe("RaceOver");
                expect(close(game, startRace(createDeck())).game.raceNumber).toBe(2);
            });


            it("scores the shutout row (500) in a 3-team game only when both opponents have 0 miles", () => {
                const shutout = threeTeamWin([newZone(), newZone()]);
                expect(resultOf(shutout).scores.map((s) => s.shutout)).toEqual([500, 0, 0] as Array<Points>);
                const notShutout = threeTeamWin([newZone(), rollingAt(Card.dist25)]);
                expect(resultOf(notShutout).scores.map((s) => s.shutout)).toEqual([0, 0, 0] as Array<Points>);
            });

        });


        it("refuses malformed commands without throwing or changing the game", () => {
            const g = deepFreeze(annReaches700());
            const snapshot = structuredClone(g);
            const malformed: ReadonlyArray<[string, unknown]> = [
                ["null", null],
                ["a string", "CloseExtensionOffer"],
                ["a number", 7],
                ["a command with no type", {}],
                ["an unknown command type", { type: "Nope" }],
                ["a non-string type", { type: 7 }],
                ["the prototype key constructor", { type: "constructor" }],
                ["the prototype key __proto__", { type: "__proto__" }],
                ["the prototype key toString", { type: "toString" }],
            ];
            for (const [name, cmd] of malformed) {
                expect(refuseSystem(g, cmd as SystemCommand)).withContext(name)
                .toEqual({ reason: "MalformedCommand" });
            }
            expect(g).toEqual(snapshot);
        });

    });


    describe("reshuffle and the cap", () => {

        const draw: PlayerCommand = { type: "Draw" };
        const annSix = [Card.stop, Card.stop, Card.accident, Card.roll, Card.roll, Card.gasoline];
        const fiveDiscards = [Card.dist50, Card.stop, Card.dist25, Card.repairs, Card.gasoline];
        const below = fiveDiscards.slice(0, -1);
        const replenish = (cards: ReadonlyArray<Card>): SystemCommand => {
            return { type: "ReplenishDrawPile", cards };
        };


        /** Ann's draw step with an empty draw pile and `discardPile`. */
        function annDrawStep(discardPile: ReadonlyArray<Card> = fiveDiscards): Game {
            return emptyDrawPile(drawing.six, [annSix], discardPile, {
                phase: { kind: "Drawing", player: ann, replacement: false },
            });
        }


        /** Ann attacks team 1 with a Flat Tire and Bob answers with Puncture Proof. */
        function bobCoupFourre(config: GameConfig, reshuffles: number): Applied {
            const g = emptyDrawPile(
                config,
                [[Card.flatTire, ...annSix], [Card.punctureProof, Card.dist25]],
                fiveDiscards,
                { reshuffles }
            );
            const attack = { type: "Attack", card: Card.flatTire, targetTeam: team1 } as const;
            const window = play(g, ann, attack).game;
            return play(window, bob, { type: "CoupFourre", card: Card.punctureProof });
        }


        it("enters Replenishing when Draw finds the draw pile empty", () => {
            const { game, events } = play(annDrawStep(), ann, draw);
            expect(events).toEqual([]);
            expect(game.phase).toEqual({ kind: "Replenishing", player: ann, replacement: false });
            expect(game.discardPile).toEqual(fiveDiscards);
            for (const [by, cmd] of [[ann, draw], [ann, discardRoll], [bob, draw]] as const) {
                expect(refuse(game, by, cmd)).withContext(`${by} ${cmd.type}`)
                .toEqual({ reason: "WrongPhase" });
            }
        });


        it("replenishes from every discard but the top, which stays, then draws", () => {
            const waiting = play(annDrawStep(), ann, draw).game;
            const shuffled = [Card.repairs, Card.dist25, Card.stop, Card.dist50];
            const { game, events } = close(waiting, replenish(shuffled));
            expect(events).toEqual([
                { type: "DrawPileReplenished", count: 4 },
                { type: "CardDrawn", player: ann, card: Card.repairs },
            ]);
            expect(game.discardPile).toEqual([Card.gasoline]);
            expect(game.drawPile).toEqual([Card.dist25, Card.stop, Card.dist50]);
            expect(game.reshuffles).toBe(1);
            expect(game.phase).toEqual({ kind: "Turn", player: ann });
            expect(game.players[0]!.hand).toEqual([...annSix, Card.repairs]);
        });


        it("refuses cards that are not the discards below the top", () => {
            const waiting = play(annDrawStep(), ann, draw).game;
            const wrong: ReadonlyArray<ReadonlyArray<Card>> = [
                below.slice(1),
                [...below, Card.dist25],
                fiveDiscards,
                [Card.dist25, ...below.slice(1)],
            ];
            for (const cards of wrong) {
                expect(refuseSystem(waiting, replenish(cards))).withContext(JSON.stringify(cards))
                .toEqual({ reason: "WrongDrawPile" });
            }
            expect(refuseSystem(annDrawStep(), replenish(below))).toEqual({ reason: "WrongPhase" });
            const malformed = { type: "ReplenishDrawPile", cards: "x" } as unknown as SystemCommand;
            expect(refuseSystem(waiting, malformed)).toEqual({ reason: "MalformedCommand" });
        });


        it("does not reshuffle when the player takes the top discard from an empty draw pile", () => {
            const { game, events } = play(annDrawStep(), ann, { type: "DrawFromDiscard" });
            expect(events).toEqual([{ type: "DiscardTaken", player: ann, card: Card.gasoline }]);
            expect(game.reshuffles).toBe(0);
            expect(game.drawPile).toEqual([]);
            expect(game.phase).toEqual({ kind: "Turn", player: ann });
        });


        it("draws nothing when only the top discard is left", () => {
            const { game, events } = play(annDrawStep([Card.gasoline]), ann, draw);
            expect(events).toEqual([]);
            expect(game.phase).toEqual({ kind: "Turn", player: ann });
            expect(game.players[0]!.hand.length).toBe(6);
            expect(game.reshuffles).toBe(0);
        });


        it("reshuffles before the automatic draw when only the replenish option is on", () => {
            const g = emptyDrawPile(replenishing.six, [annSix], fiveDiscards);
            const discarded = play(g, ann, { type: "Discard", card: Card.stop });
            expect(discarded.events).toEqual([
                { type: "CardDiscarded", player: ann, card: Card.stop },
                { type: "TurnStarted", player: bob },
            ]);
            expect(discarded.game.phase)
            .toEqual({ kind: "Replenishing", player: bob, replacement: false });

            const cards = discarded.game.discardPile.slice(0, -1);
            const { game, events } = close(discarded.game, replenish(cards));
            expect(events).toEqual([
                { type: "DrawPileReplenished", count: 5 },
                { type: "CardDrawn", player: bob, card: cards[0]! },
            ]);
            expect(game.discardPile).toEqual([Card.stop]);
            expect(game.phase).toEqual({ kind: "Turn", player: bob });
        });


        it("waits for a reshuffle before a Coup Fourre's automatic replacement draw", () => {
            const answered = bobCoupFourre(replenishing.six, 0);
            expect(answered.events.map((e) => e.type)).toEqual(["CoupFourrePlayed"]);
            expect(answered.game.phase)
            .toEqual({ kind: "Replenishing", player: bob, replacement: true });

            const { game, events } = close(answered.game, replenish(below));
            expect(events.map((e) => e.type))
            .toEqual(["DrawPileReplenished", "CardDrawn", "TurnStarted", "CardDrawn"]);
            expect(game.phase).toEqual({ kind: "Turn", player: bob });
        });


        it("ends the race when a turn would start with the draw pile empty and both reshuffles used", () => {
            const g = emptyDrawPile(drawing.six, [annSix], fiveDiscards, { reshuffles: 2 });
            const { game, events } = play(g, ann, { type: "Discard", card: Card.stop });
            expect(events.map((e) => e.type)).toEqual(["CardDiscarded", "RaceEnded"]);
            expect(resultOf(game).outcome).toEqual({
                kind:            "Exhausted",
                winner:          team0,
                extensionCaller: team0,
                cause:           "DeckRanOut",
            });
            expect(game.players.map((p) => p.hand))
            .toEqual([annSix.slice(1), ...g.players.slice(1).map((p) => p.hand)]);
        });


        it("ends the race instead of a Coup Fourre's replacement draw when the draw pile is empty and both reshuffles are used", () => {
            const { game, events } = bobCoupFourre(drawing.six, 2);
            expect(events.map((e) => e.type)).toEqual(["CoupFourrePlayed", "RaceEnded"]);
            expect(resultOf(game).outcome).toEqual({
                kind:            "Exhausted",
                winner:          team0,
                extensionCaller: team0,
                cause:           "DeckRanOut",
            });
        });


        it("prefers NoPlays when the race is also dead", () => {
            // Both teams are at 975 with every 25 played, so no distance card
            // fits; every safety is played and every hazard is out of play.
            const g = nothingToPlay(
                drawing.four, 5, [Card.gasoline, Card.dist50], { reshuffles: 2 }
            );
            const { game, events } = play(g, ann, { type: "Discard", card: Card.gasoline });
            expect(game.drawPile).toEqual([]);
            expect(game.players[1]!.hand).toEqual([Card.dist100]);
            expect(events.map((e) => e.type)).toEqual(["CardDiscarded", "RaceEnded"]);
            expect(resultOf(game).outcome).toEqual({
                kind:            "Exhausted",
                winner:          "Tie",
                extensionCaller: null,
                cause:           "NoPlays",
            });
        });


        it("at the cap with no hand able to play but a card on the discard pile able to, the cause is DeckRanOut, not NoPlays", () => {
            // Team 0 is at 950: no hand holds a 25 or a 50, but the unplaced
            // 25 and 50s on the discard pile can still take it home.
            const g = nothingToPlay(
                drawing.four, 4, [Card.gasoline, Card.dist75], { reshuffles: 2 }
            );
            expect(g.discardPile).toContain(Card.dist25);
            expect(g.discardPile).toContain(Card.dist50);
            for (const { seat } of g.players) {
                const turn: Game = { ...g, phase: { kind: "Turn", player: seat.id } };
                const plays = legalPlays(viewFor(turn, seat.id).throwIfFailed());
                expect(plays.every((c) => c.type === "Discard")).withContext(seat.name).toBeTrue();
            }
            const { game, events } = play(g, ann, { type: "Discard", card: Card.gasoline });
            expect(game.drawPile).toEqual([]);
            expect(events.map((e) => e.type)).toEqual(["CardDiscarded", "RaceEnded"]);
            const outcome = resultOf(game).outcome;
            expect(outcome.kind === "Exhausted" && outcome.cause).toBe("DeckRanOut");
        });


        it("resumes the extra turn after a replacement draw that needed a reshuffle", () => {
            const answered = bobCoupFourre(drawing.six, 0);
            expect(answered.game.phase).toEqual({ kind: "Drawing", player: bob, replacement: true });
            const waiting = play(answered.game, bob, draw);
            expect(waiting.events).toEqual([]);
            expect(waiting.game.phase)
            .toEqual({ kind: "Replenishing", player: bob, replacement: true });

            const { game, events } = close(waiting.game, replenish(below));
            expect(events).toEqual([
                { type: "DrawPileReplenished", count: 4 },
                { type: "CardDrawn", player: bob, card: below[0]! },
                { type: "TurnStarted", player: bob },
            ]);
            expect(game.phase).toEqual({ kind: "Drawing", player: bob, replacement: false });
        });

    });

});
