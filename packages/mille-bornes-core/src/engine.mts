import { NoneOption, Option, SomeOption } from "@repo/depot/option";
import { FailedResult, SucceededResult, type Result } from "@repo/depot/result";
import { cardSchema, safetyFor, type Card, type SafetyCard } from "./card.mjs";
import { type Applied, type PlayerCommand, type SystemCommand } from "./commands.mjs";
import { isDeadPosition } from "./deadPosition.mjs";
import { ShuffledDeck } from "./deck.mjs";
import { maxReshuffles } from "./drawOptions.mjs";
import { hasSafety, landHazard, newZone, zoneMiles, type ZoneChange } from "./drivingZone.mjs";
import { type GameEvent } from "./events.mjs";
import {
    seatOrder, validateGameConfig, type Game, type GameConfig, type PlayerState, type TeamState
} from "./game.mjs";
import { type PlayerId, type TeamIndex } from "./ids.mjs";
import { Points } from "./points.mjs";
import { describeRejection, type Rejection } from "./rejection.mjs";
import { checkPlay, contextFromGame } from "./rules.mjs";
import {
    resolveRace, scoreRace, standardScoring, type ExhaustedCause, type RaceOutcome
} from "./scoring.mjs";
import {
    initialExtension, tripDistance, variantForSeatCount, type ExtensionState
} from "./variant.mjs";


const handSize = 6;
const maxDeckSize = 106;


// Adds `card` to the hand of `g.players[index]`.
function withCard(g: Game, index: number, card: Card): ReadonlyArray<PlayerState> {
    return g.players.map((p, i) => i === index ? { ...p, hand: [...p.hand, card] } : p);
}


// Whether a draw from the empty draw pile must wait for the discards below
// the top to be reshuffled into it (phase Replenishing).
function mustReshuffle(g: Game): boolean {
    return g.config.drawOptions.replenish && g.drawPile.length === 0 &&
        g.discardPile.length >= 2 && g.reshuffles < maxReshuffles;
}


// Whether the draw pile has run out for good: it is empty and every reshuffle
// is used.
function deckRanOut(g: Game): boolean {
    return g.config.drawOptions.replenish && g.drawPile.length === 0 &&
        g.reshuffles >= maxReshuffles;
}


// The player draws the top card of the draw pile.  When it is empty, the game
// waits in phase Replenishing for a reshuffle (see `mustReshuffle()`), or no
// card is drawn.  `replacement` marks a Coup Fourre's replacement draw.
function drawCard(
    g: Game,
    index: number,
    events: ReadonlyArray<GameEvent>,
    replacement: boolean
): Applied {
    const player = g.players[index]!.seat.id;
    const [top, ...drawPile] = g.drawPile;
    const drawn = Option.fromNullable(top);
    if (drawn.isNone) {
        return mustReshuffle(g) ?
            { game: { ...g, phase: { kind: "Replenishing", player, replacement } }, events } :
            { game: g, events };
    }
    const card = drawn.value;
    return {
        game: {
            ...g,
            players: withCard(g, index, card),
            drawPile,
        },
        events: [...events, { type: "CardDrawn", player, card }],
    };
}


// The player takes the top card of the discard pile, unless it is empty.
function takeDiscard(g: Game, index: number): Applied {
    const player = g.players[index]!.seat.id;
    const top = Option.fromNullable(g.discardPile.at(-1));
    if (top.isNone) {
        return { game: g, events: [] };
    }
    const card = top.value;
    return {
        game: {
            ...g,
            players:     withCard(g, index, card),
            discardPile: g.discardPile.slice(0, -1),
        },
        events: [{ type: "DiscardTaken", player, card }],
    };
}


// A draw point is a draw step (phase Drawing) when drawing from the discard
// pile is allowed and there is a card on either pile to draw.
function hasDrawStep(g: Game): boolean {
    return g.config.drawOptions.drawFromDiscard &&
        (g.drawPile.length > 0 || g.discardPile.length > 0);
}


// After a turn's automatic draw: when it took the last card and left a dead
// position (see `isDeadPosition()`), the race ends at once as Exhausted, so
// nobody has to make a pointless discard.  A draw that waits for a reshuffle
// goes on.
function endIfDead(drawn: Applied): Applied {
    return drawn.game.phase.kind !== "Replenishing" && isDeadPosition(drawn.game) ?
        finishRace(drawn.game, exhausted(drawn.game, "NoPlays"), drawn.events) :
        drawn;
}


/**
 * Starts a player's turn.  With a draw step (see `hasDrawStep()`) the game
 * waits in phase Drawing for the player to choose a pile.  Otherwise the
 * player draws (see `drawCard()`), and the race may end (see `endIfDead()`).
 * @param g - The game
 * @param index - The index in `g.players` of the player whose turn starts
 * @param events - The events so far; the new ones are appended
 * @returns The game on the player's turn (or waiting for a reshuffle), or the
 * finished race, and the events
 */
function startTurn(g: Game, index: number, events: ReadonlyArray<GameEvent>): Applied {
    const player = g.players[index]!.seat.id;
    const started: GameEvent = { type: "TurnStarted", player };
    if (hasDrawStep(g)) {
        return {
            game:   { ...g, phase: { kind: "Drawing", player, replacement: false } },
            events: [...events, started],
        };
    }
    const turn: Game = { ...g, phase: { kind: "Turn", player } };
    return endIfDead(drawCard(turn, index, [...events, started], false));
}


// Removes one copy of `card` from the hand of `g.players[index]`.
function withoutCard(g: Game, index: number, card: Card): ReadonlyArray<PlayerState> {
    return g.players.map((p, i) => {
        if (i !== index) {
            return p;
        }
        const hand = [...p.hand];
        hand.splice(hand.indexOf(card), 1);
        return { ...p, hand };
    });
}


/**
 * Finds the next player in turn order who holds cards.
 * @param g - The game
 * @param from - The index in `g.players` to start looking from (inclusive);
 * the search wraps around and checks every player once
 * @returns The player's index, or none when nobody holds cards
 */
function nextPlayerWithCards(g: Game, from: number): Option<number> {
    const n = g.players.length;
    return Option.fromNullable(
        Array.from({ length: n }, (_, k) => (from + k) % n)
        .find((i) => g.players[i]!.hand.length > 0)
    );
}


function extensionCaller(e: ExtensionState): Option<TeamIndex> {
    return e.kind === "Called" ? new SomeOption(e.caller) : NoneOption.get();
}


function exhausted(g: Game, cause: ExhaustedCause): RaceOutcome {
    const miles = g.teams.map((t) => zoneMiles(t.zone));
    const best = Math.max(...miles);
    const leaders = miles.flatMap((m, t) => m === best ? [t as TeamIndex] : []);
    return {
        kind:            "Exhausted",
        winner:          leaders.length === 1 ? leaders[0]! : "Tie",
        extensionCaller: extensionCaller(g.extension).toNullable(null),
        cause,
    };
}


/**
 * Ends the race: scores it, adds each team's race total to its points, and
 * decides whether the game is over.  The zones are left as they are so the
 * score sheet can show them.
 * @param g - The game
 * @param outcome - How the race ended
 * @param events - The events so far; RaceEnded (and GameEnded) are appended
 * @returns The game in phase RaceOver or GameOver and the events
 */
function finishRace(
    g: Game,
    outcome: RaceOutcome,
    events: ReadonlyArray<GameEvent>
): Applied {
    const zones = g.teams.map((t) => t.zone);
    const scores = scoreRace(standardScoring, zones, outcome, g.teams.map((t) => t.points));
    const totals = scores.map((s) => s.combinedTotal);
    const teams = g.teams.map((t, i) => ({ ...t, points: totals[i]! }));
    const result = { outcome, scores };
    const ended: Array<GameEvent> = [...events, { type: "RaceEnded", result }];
    const resolution = resolveRace(g.config.length, totals, outcome);
    if (resolution.kind === "GameOver") {
        return {
            game:   { ...g, teams, phase: { kind: "GameOver", winner: resolution.winner, result } },
            events: [...ended, { type: "GameEnded", winner: resolution.winner }],
        };
    }
    return { game: { ...g, teams, phase: { kind: "RaceOver", result } }, events: ended };
}


/**
 * Starts the turn of the next player who holds cards, or ends the race as
 * Exhausted: with cause NoPlays when nobody holds cards or the race is dead
 * (see `isDeadPosition()`: the draw pile is empty and nobody can do anything
 * but discard), else with cause DeckRanOut when the draw pile is empty and
 * every reshuffle is used.  When there is no draw step, `startTurn()` runs
 * the dead check again after its draw.
 * @param g - The game
 * @param from - The index in `g.players` to start looking from (inclusive)
 * @param events - The events so far; the new ones are appended
 * @returns The game and the events
 */
function nextTurn(g: Game, from: number, events: ReadonlyArray<GameEvent>): Applied {
    const next = nextPlayerWithCards(g, from);
    if (next.isNone || isDeadPosition(g)) {
        return finishRace(g, exhausted(g, "NoPlays"), events);
    }
    return deckRanOut(g) ?
        finishRace(g, exhausted(g, "DeckRanOut"), events) :
        startTurn(g, next.value, events);
}


type CardPlay = Extract<PlayerCommand, { type: "Drive" | "Remedy" | "PlaySafety" | "Discard" }>;


function playedEvent(by: PlayerId, team: TeamIndex, cmd: CardPlay): GameEvent {
    switch (cmd.type) {
        case "Drive":
            return { type: "DistancePlayed", player: by, card: cmd.card, team };
        case "Remedy":
            return { type: "RemedyPlayed", player: by, card: cmd.card, team };
        case "PlaySafety":
            return { type: "SafetyPlayed", player: by, card: cmd.card, team };
        case "Discard":
            return { type: "CardDiscarded", player: by, card: cmd.card };
    }
}


// Sends cleared cards (hazards and remedies) out of play when the draw pile
// replenishes, else to the discard pile.  A Discard never comes through here.
function clearCards(g: Game, cards: ReadonlyArray<Card>): Game {
    return g.config.drawOptions.replenish ?
        { ...g, outOfPlay: [...g.outOfPlay, ...cards] } :
        { ...g, discardPile: [...g.discardPile, ...cards] };
}


// `change` is none for a Discard, which sends the card to the discard pile.
function playCard(g: Game, index: number, cmd: CardPlay, change: Option<ZoneChange>): Applied {
    const { seat, team } = g.players[index]!;
    const played: Game = {
        ...g,
        players: withoutCard(g, index, cmd.card),
        teams:   g.teams.map((t, i) => change.isSome && i === team ? { ...t, zone: change.value.zone } : t),
    };
    const game: Game = change.isSome ?
        clearCards(played, change.value.discarded) :
        { ...played, discardPile: [...g.discardPile, cmd.card] };
    const events = [playedEvent(seat.id, team, cmd)];

    if (cmd.type === "PlaySafety") {
        return nextTurn(game, index, events);
    }
    if (cmd.type === "Drive" && zoneMiles(game.teams[team]!.zone) === tripDistance(g.extension)) {
        // While Extension is Available the trip is 700 and the team may extend.
        if (g.extension.kind === "Available") {
            return {
                game:   { ...game, phase: { kind: "ExtensionOffer", decider: seat.id, team } },
                events: [...events, { type: "ExtensionOffered", player: seat.id, team }],
            };
        }
        return completeTrip(game, team, events);
    }
    return nextTurn(game, index + 1, events);
}


// Ends the race with `team`'s trip completed.
function completeTrip(g: Game, team: TeamIndex, events: ReadonlyArray<GameEvent>): Applied {
    return finishRace(g, {
        kind:            "TripCompleted",
        team,
        delayedAction:   !g.config.drawOptions.replenish && g.drawPile.length === 0,
        extensionCaller: extensionCaller(g.extension).toNullable(null),
    }, events);
}


/**
 * Resolves the open Extension offer.  Calling makes the trip 1,000 miles and
 * play continues with the player after the decider; declining (or the offer
 * timing out) completes the decider's team's trip at 700.
 * @param g - The game
 * @param call - Whether Extension is called
 * @returns The game and its events, or NoExtensionOffer when no offer is open
 */
function decideExtension(g: Game, call: boolean): Result<Applied, Rejection> {
    const phase = g.phase;
    if (phase.kind !== "ExtensionOffer") {
        return new FailedResult({ reason: "NoExtensionOffer" });
    }
    const { decider: player, team } = phase;
    if (!call) {
        return new SucceededResult(completeTrip(g, team, [{ type: "ExtensionDeclined", player, team }]));
    }
    const decider = g.players.findIndex((p) => p.seat.id === player);
    const game: Game = { ...g, extension: { kind: "Called", caller: team } };
    return new SucceededResult(nextTurn(game, decider + 1, [{ type: "ExtensionCalled", player, team }]));
}


type AttackCommand = Extract<PlayerCommand, { type: "Attack" }>;


// Opens the hazard window: the hazard stays in flight (in the phase) until the
// window closes.
function attack(g: Game, index: number, cmd: AttackCommand): Applied {
    const attacker = g.players[index]!.seat.id;
    return {
        game: {
            ...g,
            players: withoutCard(g, index, cmd.card),
            phase:   {
                kind:   "HazardIncoming",
                attacker,
                hazard: cmd.card,
                target: cmd.targetTeam,
            },
        },
        events: [{ type: "HazardPlayed", player: attacker, card: cmd.card, targetTeam: cmd.targetTeam }],
    };
}


// A deck has one copy of each safety, so once it is on any team's drive pile
// no one can hold it: no Coup Fourre is possible and the hazard lands at once
// (HazardPlayed and HazardLanded in one Applied, no HazardIncoming state).
function playAttack(g: Game, index: number, cmd: AttackCommand): Applied {
    const opened = attack(g, index, cmd);
    const safety = safetyFor(cmd.card);
    if (!g.teams.some((t) => hasSafety(t.zone, safety))) {
        return opened;
    }
    const closed = closeHazardWindow(opened.game);
    // closeHazardWindow() cannot fail: attack() has just opened the window.
    return closed.failed ?
        opened :
        { game: closed.value.game, events: [...opened.events, ...closed.value.events] };
}


// `change` is `playCoupFourre()`'s change to the zone, which never held the
// hazard in flight; both the hazard and `change.discarded` are cleared.
function coupFourre(
    g: Game,
    index: number,
    card: SafetyCard,
    change: ZoneChange
): Result<Applied, Rejection> {
    // checkPlay() has already checked this; it narrows the phase.
    if (g.phase.kind !== "HazardIncoming") {
        return new FailedResult({ reason: "NoWindowOpen" });
    }
    const { seat, team } = g.players[index]!;
    const hazard = g.phase.hazard;
    const game: Game = {
        ...clearCards(g, [hazard, ...change.discarded]),
        players: withoutCard(g, index, card),
        teams:   g.teams.map((t, i) => i === team ? { ...t, zone: change.zone } : t),
        phase:   { kind: "Turn", player: seat.id },
    };
    const played: GameEvent = { type: "CoupFourrePlayed", player: seat.id, card, team, hazard };
    // With the deck run out there is no replacement draw: nextTurn() ends the
    // race.
    if (deckRanOut(game)) {
        return new SucceededResult(nextTurn(game, index, [played]));
    }
    if (hasDrawStep(game)) {
        return new SucceededResult({
            game:   { ...game, phase: { kind: "Drawing", player: seat.id, replacement: true } },
            events: [played],
        });
    }
    // The replacement draw; the extra turn (with its own draw) follows, like
    // any safety, unless the player has no cards left.
    return new SucceededResult(afterDraw(drawCard(game, index, [played], true), index, true));
}


// Goes on after a draw: a draw that waits for a reshuffle waits; a Coup
// Fourre's replacement draw starts the extra turn, which has its own draw;
// any other draw goes on to the player's turn.
function afterDraw(drawn: Applied, index: number, replacement: boolean): Applied {
    if (drawn.game.phase.kind === "Replenishing") {
        return drawn;
    }
    if (replacement) {
        return nextTurn(drawn.game, index, drawn.events);
    }
    const player = drawn.game.players[index]!.seat.id;
    return { game: { ...drawn.game, phase: { kind: "Turn", player } }, events: drawn.events };
}


// Ends a draw step with a draw from the chosen pile.
function drawFrom(g: Game, index: number, discard: boolean): Applied {
    const replacement = g.phase.kind === "Drawing" && g.phase.replacement;
    const drawn = discard ? takeDiscard(g, index) : drawCard(g, index, [], replacement);
    return afterDraw(drawn, index, replacement);
}


/**
 * Applies a player's command: checks it with `checkCommand()`, plays the
 * card, and moves the game on (the next turn, an Extension offer, or the end
 * of the race).  An Attack opens the hazard window (`HazardIncoming`) and
 * changes no zone; a Coup Fourre answers it and starts the player's turn.
 * When the hazard's safety is already on any team's drive pile, no one can
 * hold it, so no window opens: the hazard lands at once and the events are
 * HazardPlayed then HazardLanded.
 * CallExtension and DeclineExtension resolve an Extension offer.  Draw and
 * DrawFromDiscard end a draw step with the top card of the draw pile (event
 * CardDrawn) or of the discard pile (event DiscardTaken).  A draw from an
 * empty draw pile may wait in phase Replenishing (see `applySystemCommand()`).
 * @param g - The game
 * @param by - The player issuing the command
 * @param cmd - The command
 * @returns The new game and its events, or the reason the command is refused
 */
export function applyPlayerCommand(
    g: Game,
    by: PlayerId,
    cmd: PlayerCommand
): Result<Applied, Rejection> {
    return contextFromGame(g, by)
    .bind((ctx) => checkPlay(ctx, cmd))
    .bind((change): Result<Applied, Rejection> => {
        const index = g.players.findIndex((p) => p.seat.id === by);
        switch (cmd.type) {
            case "Drive":
            case "Remedy":
            case "PlaySafety":
            case "Discard":
                return new SucceededResult(playCard(g, index, cmd, change));
            case "Attack":
                return new SucceededResult(playAttack(g, index, cmd));
            case "CoupFourre":
                return coupFourre(g, index, cmd.card, change.throwIfNone());
            case "CallExtension":
            case "DeclineExtension":
                return decideExtension(g, cmd.type === "CallExtension");
            case "Draw":
            case "DrawFromDiscard":
                return new SucceededResult(drawFrom(g, index, cmd.type === "DrawFromDiscard"));
        }
    });
}


// Lands the hazard in flight, then play passes to the player after the
// attacker.  Called when the window's timer fires, or at once by playAttack()
// when no window is needed.  The timer must always move the game on, so a
// hazard that cannot land (only in a hostile snapshot: nothing changes a zone
// while the window is open) is cleared instead.
function closeHazardWindow(g: Game): Result<Applied, Rejection> {
    const phase = g.phase;
    if (phase.kind !== "HazardIncoming") {
        return new FailedResult({ reason: "NoWindowOpen" });
    }
    const attacker = g.players.findIndex((p) => p.seat.id === phase.attacker);
    const landing = landHazard(g.teams[phase.target]!.zone, phase.hazard);
    if (landing.failed) {
        return new SucceededResult(nextTurn(clearCards(g, [phase.hazard]), attacker + 1, []));
    }
    const game: Game = {
        ...g,
        teams: g.teams.map((t, i) => i === phase.target ? { ...t, zone: landing.value.zone } : t),
    };
    const landed: GameEvent = { type: "HazardLanded", card: phase.hazard, targetTeam: phase.target };
    // nextTurn() replaces the phase, so the hazard is not counted twice.
    return new SucceededResult(nextTurn(game, attacker + 1, [landed]));
}


// Keyed by every SystemCommand type, so the compiler fails here when a type is
// added to the union without being listed.
/* eslint-disable @typescript-eslint/naming-convention */
const systemTypes: Readonly<Record<SystemCommand["type"], true>> = {
    CloseHazardWindow:   true,
    CloseExtensionOffer: true,
    StartNextRace:       true,
    ReplenishDrawPile:   true,
};
/* eslint-enable @typescript-eslint/naming-convention */


// The static type is not trusted, so a bad command is refused, never thrown on.
// Own-property lookup keeps "constructor", "toString" and "__proto__" out.
function isSystemCommand(cmd: unknown): boolean {
    return typeof cmd === "object" && cmd !== null && "type" in cmd &&
        typeof cmd.type === "string" && Object.hasOwn(systemTypes, cmd.type);
}


/**
 * Deals the next race.  The shape is checked first (a deck that is not an
 * array of at most 106 valid cards is MalformedCommand), then the phase
 * (WrongPhase unless RaceOver), then the deck: a list of valid cards that is
 * not a whole Standard or Reduced deck is WrongDeck, as is a deck of the
 * wrong kind for the variant.
 */
function startNextRace(g: Game, deck: unknown): Result<Applied, Rejection> {
    if (!isCardList(deck)) {
        return new FailedResult({ reason: "MalformedCommand" });
    }
    if (g.phase.kind !== "RaceOver") {
        return new FailedResult({ reason: "WrongPhase" });
    }
    // tryCreate() copies the cards, so the game never shares the caller's array.
    return ShuffledDeck.tryCreate(deck)
    .mapError((): Rejection => ({ reason: "WrongDeck" }))
    .bind((valid) => dealRace(g.config, g.players, g.teams, valid, g.raceNumber + 1));
}


// Whether an untrusted value is an array of at most 106 valid cards.  The
// length is checked first, so a huge or sparse array is never walked.
function isCardList(cards: unknown): cards is ReadonlyArray<Card> {
    return Array.isArray(cards) && cards.length <= maxDeckSize &&
        cards.every((c) => cardSchema.safeParse(c).success);
}


// Whether two lists hold the same cards, in any order.
function sameCards(a: ReadonlyArray<Card>, b: ReadonlyArray<Card>): boolean {
    const count = (cards: ReadonlyArray<Card>, card: Card): number => {
        return cards.filter((c) => c === card).length;
    };
    return a.length === b.length && cardSchema.options.every((card) => count(a, card) === count(b, card));
}


/**
 * Replenishes the empty draw pile with the discards below the top, in the
 * order given (the server shuffled them), then makes the draw that waited for
 * it, which goes on as that draw would have.  The shape is checked first (an
 * array of at most 106 valid cards, else MalformedCommand), then the phase
 * (WrongPhase unless Replenishing), then the cards: anything but exactly the
 * discards below the top, in any order, is WrongDrawPile.  The top discard
 * stays on the discard pile.
 */
function replenishDrawPile(g: Game, cards: unknown): Result<Applied, Rejection> {
    if (!isCardList(cards)) {
        return new FailedResult({ reason: "MalformedCommand" });
    }
    const phase = g.phase;
    if (phase.kind !== "Replenishing") {
        return new FailedResult({ reason: "WrongPhase" });
    }
    if (!sameCards(cards, g.discardPile.slice(0, -1))) {
        return new FailedResult({ reason: "WrongDrawPile" });
    }
    const { player, replacement } = phase;
    const index = g.players.findIndex((p) => p.seat.id === player);
    const refilled: Game = {
        ...g,
        // A copy, so the game never shares the caller's array.
        drawPile:    [...cards],
        discardPile: g.discardPile.slice(-1),
        reshuffles:  g.reshuffles + 1,
        phase:       { kind: "Turn", player },
    };
    const replenished: GameEvent = { type: "DrawPileReplenished", count: cards.length };
    const drawn = afterDraw(drawCard(refilled, index, [replenished], replacement), index, replacement);
    // Without a draw step, a turn's draw was the automatic one of startTurn().
    return new SucceededResult(
        replacement || g.config.drawOptions.drawFromDiscard ? drawn : endIfDead(drawn)
    );
}


/**
 * Applies a command issued by the server.  CloseHazardWindow (the timeout)
 * lands the hazard in flight, or discards it if it cannot land, and always
 * moves play on.  CloseExtensionOffer (the timeout) declines Extension.
 * StartNextRace deals the next race from the given deck (see `dealRace()`):
 * only in phase RaceOver, so the scoreboard stays up until the server asks
 * for the next race.  ReplenishDrawPile answers phase Replenishing with the
 * discards below the top, shuffled, and makes the draw that waited for them.
 * @param g - The game
 * @param cmd - The command
 * @returns The new game and its events, or the reason the command is refused:
 * MalformedCommand for anything that is not a system command (or a
 * StartNextRace or ReplenishDrawPile whose cards are not an array of at most
 * 106 valid cards), NoWindowOpen for a CloseHazardWindow with no hazard in
 * flight, NoExtensionOffer for a CloseExtensionOffer with no offer open,
 * WrongPhase for a StartNextRace outside RaceOver or a ReplenishDrawPile
 * outside Replenishing, WrongDeck for a StartNextRace whose deck is not a
 * whole deck of the variant's kind, WrongDrawPile for a ReplenishDrawPile
 * whose cards are not the discards below the top
 */
export function applySystemCommand(g: Game, cmd: SystemCommand): Result<Applied, Rejection> {
    if (!isSystemCommand(cmd)) {
        return new FailedResult({ reason: "MalformedCommand" });
    }
    switch (cmd.type) {
        case "CloseHazardWindow":
            return closeHazardWindow(g);
        case "CloseExtensionOffer":
            return decideExtension(g, false);
        case "StartNextRace":
            return startNextRace(g, cmd.deck);
        case "ReplenishDrawPile":
            return replenishDrawPile(g, cmd.cards);
    }
}


/**
 * Deals a race: resets every zone, the discard pile and Extension, deals 6
 * cards to each player (`players[i]` gets `deck[6i]` to `deck[6i + 5]`), and
 * starts the first player's turn with a draw, or a draw step.  Race n's first
 * player is `players[(n - 1) % players.length]`.  Team points are kept.
 * @internal Exported for `engine.test.mts`; use `createGame()` and
 * `applySystemCommand()` instead.
 * @param config - The game's config (assumed valid)
 * @param players - The players in turn order; their hands are replaced
 * @param teams - The teams; their zones are reset and points kept
 * @param deck - The deck to deal from
 * @param raceNumber - The number of the race being dealt (1 for the first)
 * @returns The dealt game and its events, or WrongDeck if the deck's kind is
 * not the variant's (or UnsupportedPlayerCount, or MalformedCommand for a race
 * number that is not a whole number of at least 1)
 */
export function dealRace(
    config: GameConfig,
    players: ReadonlyArray<PlayerState>,
    teams: ReadonlyArray<TeamState>,
    deck: ShuffledDeck,
    raceNumber: number
): Result<Applied, Rejection> {
    const variant = variantForSeatCount(players.length);
    if (variant.failed) {
        return variant;
    }
    if (ShuffledDeck.kind(deck) !== variant.value.deck) {
        return new FailedResult({ reason: "WrongDeck" });
    }
    if (!Number.isInteger(raceNumber) || raceNumber < 1) {
        return new FailedResult({ reason: "MalformedCommand" });
    }
    const first = (raceNumber - 1) % players.length;
    const dealtCount = players.length * handSize;
    const dealt: Game = {
        config,
        players: players.map((p, i) => ({
            ...p,
            hand: deck.slice(i * handSize, (i + 1) * handSize),
        })),
        teams:       teams.map((t) => ({ zone: newZone(), points: t.points })),
        drawPile:    deck.slice(dealtCount),
        discardPile: [],
        outOfPlay:   [],
        reshuffles:  0,
        raceNumber,
        extension:   initialExtension(variant.value),
        phase:       { kind: "Turn", player: players[first]!.seat.id },
    };
    // A full deck always outlasts the deal (at most 37 of 101 cards).
    return new SucceededResult(startTurn(dealt, first, [{ type: "RaceDealt", race: raceNumber }]));
}


/**
 * Creates a game and deals race 1, with seat 0 to play first.
 * @param config - The game's config
 * @param deck - The deck for race 1; its kind must be the variant's
 * @returns The new game and its events, or a plain-English reason the game
 * cannot start
 */
export function createGame(config: GameConfig, deck: ShuffledDeck): Result<Applied, string> {
    return validateGameConfig(config).bind((c) => {
        const players = seatOrder(c.teams).map(({ seat, team }) => ({ seat, team, hand: [] }));
        const teams = c.teams.map(() => ({ zone: newZone(), points: Points.zero }));
        return dealRace(c, players, teams, deck, 1).mapError(describeRejection);
    });
}
