import { NoneOption, Option, SomeOption } from "@repo/depot/option";
import { FailedResult, SucceededResult, type Result } from "@repo/depot/result";
import {
    cardSchema, distanceCardSchema, hazardCardSchema, remedyCardSchema, safetyCardSchema,
    safetyFor, type Card, type HazardCard, type SafetyCard
} from "./card.mjs";
import { type PlayerCommand } from "./commands.mjs";
import {
    canAttack, playCoupFourre, playDistance, playRemedy, playSafety, type DrivingZone,
    type ZoneChange
} from "./drivingZone.mjs";
import { type Game, type Phase } from "./game.mjs";
import { type PlayerId, type TeamIndex } from "./ids.mjs";
import { type Miles } from "./miles.mjs";
import { type PlayerName } from "./playerName.mjs";
import { type Rejection } from "./rejection.mjs";
import { tripDistance } from "./variant.mjs";
// A type-only import, so the cycle with view.mts never exists at run time.
import type { PlayerView } from "./view.mjs";


/**
 * Everything that decides whether a player's command is allowed: the
 * player's hand, every zone, the trip distance and what the game is waiting
 * for.  Built from a full game (`contextFromGame()`) or from what one player
 * can see.
 */
export interface PlayContext {
    readonly me:           PlayerId;
    readonly myTeam:       TeamIndex;
    readonly hand:         ReadonlyArray<Card>;
    /** Indexed by TeamIndex. */
    readonly zones:        ReadonlyArray<DrivingZone>;
    /** The trip distance currently in force. */
    readonly tripDistance: Miles;
    /** Whether the discard pile is empty, so there is nothing to take. */
    readonly discardEmpty: boolean;
    readonly phase:
        | { readonly kind: "Turn"; readonly player: PlayerId; readonly playerName: PlayerName }
        | { readonly kind: "Drawing"; readonly player: PlayerId; readonly playerName: PlayerName }
        | {
            readonly kind:     "HazardIncoming";
            readonly attacker: PlayerId;
            readonly hazard:   HazardCard;
            readonly target:   TeamIndex;
        }
        | {
            readonly kind:        "ExtensionOffer";
            readonly decider:     PlayerId;
            readonly deciderName: PlayerName;
        }
        | { readonly kind: "Replenishing" }
        | { readonly kind: "Over" };
}


// `nameOf` gets the name of a player the phase names.
function contextPhase(
    phase: Phase | PlayerView["phase"],
    nameOf: (id: PlayerId) => PlayerName
): PlayContext["phase"] {
    switch (phase.kind) {
        case "Turn":
            return { ...phase, playerName: nameOf(phase.player) };
        case "Drawing":
            return { kind: phase.kind, player: phase.player, playerName: nameOf(phase.player) };
        case "HazardIncoming":
            return phase;
        case "ExtensionOffer":
            return { kind: phase.kind, decider: phase.decider, deciderName: nameOf(phase.decider) };
        case "Replenishing":
            return { kind: phase.kind };
        case "RaceOver":
        case "GameOver":
            return { kind: "Over" };
    }
}


/**
 * Builds a player's play context from a full game.
 * @param g - The game
 * @param me - The player issuing commands
 * @returns The context, or NotInGame when `me` is not playing in the game
 */
export function contextFromGame(g: Game, me: PlayerId): Result<PlayContext, Rejection> {
    const found = Option.fromNullable(g.players.find((p) => p.seat.id === me));
    if (found.isNone) {
        return new FailedResult({ reason: "NotInGame" });
    }
    const player = found.value;
    // The invariants guarantee that a phase names only players in the game.
    const nameOf = (id: PlayerId): PlayerName => g.players.find((p) => p.seat.id === id)!.seat.name;
    return new SucceededResult({
        me,
        myTeam:       player.team,
        hand:         player.hand,
        zones:        g.teams.map((t) => t.zone),
        tripDistance: tripDistance(g.extension),
        discardEmpty: g.discardPile.length === 0,
        phase:        contextPhase(g.phase, nameOf),
    });
}


/**
 * Builds the viewer's play context from their view, so a client can check
 * commands exactly as the engine does.
 * @param v - The view, as built by `viewFor()`
 * @returns The context; equal to `contextFromGame()` for the same player
 */
export function contextFromView(v: PlayerView): PlayContext {
    return {
        me:           v.me.id,
        myTeam:       v.me.team,
        hand:         v.me.hand,
        zones:        v.teams.map((t) => t.zone),
        tripDistance: v.trip.distance,
        discardEmpty: v.discardTop === null,
        // viewFor() names only seated players in the phase.
        phase:        contextPhase(v.phase, (id) => v.seats.find((s) => s.id === id)!.name),
    };
}


function isExtensionDecision(cmd: PlayerCommand): boolean {
    return cmd.type === "CallExtension" || cmd.type === "DeclineExtension";
}


function isDraw(cmd: PlayerCommand): boolean {
    return cmd.type === "Draw" || cmd.type === "DrawFromDiscard";
}


/**
 * Checks that an untrusted command has a known type, the right kind of card
 * and, for an attack, a real team.  Extra properties are ignored.  This check
 * runs first so malformed input never reaches zone code.
 * @param ctx - The play context, which says how many teams there are
 * @param cmd - The command, whatever its static type claims
 * @returns True when the command is well formed
 */
export function isWellFormed(ctx: PlayContext, cmd: unknown): boolean {
    if (typeof cmd !== "object" || cmd === null || !("type" in cmd)) {
        return false;
    }
    const card = "card" in cmd ? cmd.card : undefined;
    switch (cmd.type) {
        case "Drive":
            return distanceCardSchema.safeParse(card).success;
        case "Remedy":
            return remedyCardSchema.safeParse(card).success;
        case "PlaySafety":
        case "CoupFourre":
            return safetyCardSchema.safeParse(card).success;
        case "Attack": {
            const target = "targetTeam" in cmd ? cmd.targetTeam : undefined;
            return hazardCardSchema.safeParse(card).success && typeof target === "number" &&
                Number.isInteger(target) && target >= 0 && target < ctx.zones.length;
        }
        case "Discard":
            return cardSchema.safeParse(card).success;
        case "CallExtension":
        case "DeclineExtension":
        case "Draw":
        case "DrawFromDiscard":
            return true;
        default:
            return false;
    }
}


// A Result is immutable, so these are shared rather than built on every check.
const passed: Result<void, Rejection> = new SucceededResult(undefined);
const noChange: Result<Option<ZoneChange>, Rejection> = new SucceededResult(NoneOption.get());


function refuse(rejection: Rejection): FailedResult<Rejection> {
    return new FailedResult(rejection);
}


// A zone change that was worked out, as the Option checkPlay() returns.
function changed(change: Result<ZoneChange, Rejection>): Result<Option<ZoneChange>, Rejection> {
    return change.succeeded ? new SucceededResult(new SomeOption(change.value)) : change;
}


function checkPhaseAndTurn(ctx: PlayContext, cmd: PlayerCommand): Result<void, Rejection> {
    const phase = ctx.phase;
    switch (phase.kind) {
        case "Turn":
            if (isExtensionDecision(cmd)) {
                return refuse({ reason: "NoExtensionOffer" });
            }
            if (cmd.type === "CoupFourre") {
                return refuse({ reason: "NoWindowOpen" });
            }
            if (phase.player !== ctx.me) {
                return refuse({ reason: "NotYourTurn", current: phase.playerName });
            }
            return isDraw(cmd) ? refuse({ reason: "AlreadyDrew" }) : passed;
        case "Drawing":
            if (phase.player !== ctx.me) {
                return refuse({ reason: "NotYourTurn", current: phase.playerName });
            }
            if (!isDraw(cmd)) {
                return refuse({ reason: "MustDrawFirst" });
            }
            return cmd.type === "DrawFromDiscard" && ctx.discardEmpty ?
                refuse({ reason: "DiscardPileEmpty" }) :
                passed;
        case "HazardIncoming":
            // Any member of the target team may answer, whoever's turn it was.
            if (cmd.type !== "CoupFourre") {
                return refuse({ reason: "WindowOpen" });
            }
            return ctx.myTeam === phase.target ? passed : refuse({ reason: "NotOnTargetTeam" });
        case "ExtensionOffer":
            if (!isExtensionDecision(cmd)) {
                return refuse({ reason: "ExtensionOfferOpen", decider: phase.deciderName });
            }
            return phase.decider === ctx.me ?
                passed :
                refuse({ reason: "NotTheCaller", decider: phase.deciderName });
        // Only the server's ReplenishDrawPile moves the game on.
        case "Replenishing":
        case "Over":
            return refuse({ reason: "WrongPhase" });
    }
}


function checkHand(ctx: PlayContext, cmd: PlayerCommand): Result<void, Rejection> {
    return "card" in cmd && !ctx.hand.includes(cmd.card) ?
        refuse({ reason: "CardNotInHand", card: cmd.card }) :
        passed;
}


function checkAttack(
    ctx: PlayContext,
    hazard: HazardCard,
    target: TeamIndex
): Result<Option<ZoneChange>, Rejection> {
    if (target === ctx.myTeam) {
        return refuse({ reason: "CannotAttackOwnTeam" });
    }
    const attack = canAttack(ctx.zones[target]!, hazard);
    return attack.failed ? attack : noChange;
}


function checkCoupFourre(ctx: PlayContext, card: SafetyCard): Result<Option<ZoneChange>, Rejection> {
    if (ctx.phase.kind !== "HazardIncoming") {
        return new FailedResult({ reason: "NoWindowOpen" });
    }
    const hazard = ctx.phase.hazard;
    return safetyFor(hazard) === card ?
        new SucceededResult(new SomeOption(playCoupFourre(ctx.zones[ctx.myTeam]!, card))) :
        new FailedResult({ reason: "WrongSafetyForHazard", hazard, card });
}


function checkZone(ctx: PlayContext, cmd: PlayerCommand): Result<Option<ZoneChange>, Rejection> {
    const zone = ctx.zones[ctx.myTeam]!;
    switch (cmd.type) {
        case "Drive":
            return changed(playDistance(zone, cmd.card, ctx.tripDistance));
        case "Remedy":
            return changed(playRemedy(zone, cmd.card));
        case "PlaySafety":
            return changed(playSafety(zone, cmd.card));
        case "Discard":
        case "CallExtension":
        case "DeclineExtension":
        case "Draw":
        case "DrawFromDiscard":
            return noChange;
        case "Attack":
            return checkAttack(ctx, cmd.card, cmd.targetTeam);
        case "CoupFourre":
            return checkCoupFourre(ctx, cmd.card);
    }
}


/**
 * Checks a command like `checkCommand()` and also works out the change it
 * makes to the player's own zone.  Shared by the engine, which applies the
 * change.  For a Coup Fourre the change is `playCoupFourre()`'s: the hazard in
 * flight is not part of it.
 * @param ctx - The player's context
 * @param cmd - The command
 * @returns The change to the player's zone, none for a command that changes
 * no zone now (Attack, Discard, CallExtension, DeclineExtension, Draw,
 * DrawFromDiscard), or the rejection
 */
export function checkPlay(
    ctx: PlayContext,
    cmd: PlayerCommand
): Result<Option<ZoneChange>, Rejection> {
    if (!isWellFormed(ctx, cmd)) {
        return refuse({ reason: "MalformedCommand" });
    }
    const phase = checkPhaseAndTurn(ctx, cmd);
    if (phase.failed) {
        return phase;
    }
    const hand = checkHand(ctx, cmd);
    return hand.failed ? hand : checkZone(ctx, cmd);
}


/**
 * Determines whether a player may issue a command.  Checks, in order: that
 * the command is well formed (it may come from an untrusted client), the
 * phase, the turn, that the card is in the player's hand, and the zone rules.
 * Any card in hand may be discarded.  An Attack is refused on the player's own
 * team, then by `canAttack()` on the target's zone.  While a hazard is
 * incoming only a Coup Fourre is allowed, from any member of the target team
 * (whoever's turn it was); it is checked for the team, then the hand, then
 * that the safety counters the hazard.  In a draw step only the player may
 * act, and only with Draw, or with DrawFromDiscard when the discard pile is
 * not empty; once the player's turn is under way, both draws are refused.
 * While the draw pile is replenished, every command is refused.
 * @param ctx - The player's context
 * @param cmd - The command
 * @returns A successful void result, or the reason the command is refused
 */
export function checkCommand(ctx: PlayContext, cmd: PlayerCommand): Result<void, Rejection> {
    return checkPlay(ctx, cmd).mapSuccess(() => undefined);
}
