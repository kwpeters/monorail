import { Option } from "@repo/depot/option";
import { getRandom } from "@repo/depot/random";
import {
    Card, distanceCardSchema, distanceMiles, hazardCardSchema, remedyCardSchema, remedyFor,
    safetyCardSchema, safetyFor, type HazardCard
} from "./card.mjs";
import { type PlayerCommand } from "./commands.mjs";
import {
    canAttack, hasSafety, playDistance, playRemedy, playSafety, zoneMiles
} from "./drivingZone.mjs";
import { legalPlays, type PlayerView } from "./view.mjs";


type Command<TType extends PlayerCommand["type"]> = Extract<PlayerCommand, { type: TType }>;


// Picks one item at random; callers pass a non-empty list.  A faulty `rand`
// may return NaN, a negative number or 1 or more, so the index is clamped:
// NaN and negatives pick the first item, 1 and more the last.
function pick<TItem>(items: ReadonlyArray<TItem>, rand: () => number): Option<TItem> {
    const r = rand();
    return Option.fromNullable(
        items[r >= 0 ? Math.min(items.length - 1, Math.floor(r * items.length)) : 0]
    );
}


// The first item, if any.
function first<TItem>(items: ReadonlyArray<TItem>): Option<TItem> {
    return Option.fromNullable(items[0]);
}


// The miles the viewer's team leads every other team by (negative when it
// trails any team).
function leadOverEveryone(view: PlayerView): number {
    const miles = (team: PlayerView["teams"][number]): number => zoneMiles(team.zone);
    const mine = miles(view.teams[view.me.team]!);
    return Math.min(
        Infinity,
        ...view.teams.filter((t) => t.index !== view.me.team).map((t) => mine - miles(t))
    );
}


/** The lead, in miles, that makes a robot call Extension. */
const extensionLead = 100;


// A card's place in the discard order: the lower the number, the sooner it is
// discarded.  See `chooseCommand()`.
function discardRank(card: Card, view: PlayerView, legal: ReadonlyArray<PlayerCommand>): number {
    const myZone = view.teams[view.me.team]!.zone;
    // Lookups, not safeParse(): a failed parse builds a costly ZodError.
    const distance = Option.fromNullable(distanceCardSchema.options.find((c) => c === card));
    // Distance cards by miles, remedies between the 100 and the 200.
    const keepValue = distance.match(distanceMiles, () => 125);

    const cured = hazardCardSchema.options.filter((h) => remedyFor(h) === card);
    if (cured.length > 0 && cured.every((h) => hasSafety(myZone, safetyFor(h)))) {
        return 0;
    }
    if (hazardCardSchema.options.some((c) => c === card) &&
        !legal.some((c) => c.type === "Attack" && c.card === card)) {
        return 1000 + keepValue;
    }
    if (distance.isSome) {
        const remaining = view.trip.distance - zoneMiles(myZone);
        const thirdTwoHundred = distance.value === Card.dist200 &&
            myZone.distance.filter((c) => c === Card.dist200).length >= 2;
        // Extension may still raise the trip, so only a fixed trip is certain.
        const overshoots = view.trip.extension.kind !== "Available" &&
            distanceMiles(distance.value) > remaining;
        if (thirdTwoHundred || overshoots) {
            return 2000;
        }
    }
    if (safetyCardSchema.options.some((c) => c === card)) {
        return 5000;
    }
    const copies = view.me.hand.filter((c) => c === card).length;
    return (copies > 1 ? 3000 : 4000) + keepValue;
}


// The rank of an exposed discard (see `isExposed()`): after every unexposed
// card the robot would sooner discard, up to a 100, and ahead of a 200 or a
// safety, which it keeps.  A card whose own rank is higher keeps it.
const exposedRank = 4150;
// Scales the exposure-adjusted rank so the card's own rank breaks its ties.
const rankScale = 10_000;


// The seat that takes the turn after the robot discards: the next one in turn
// order that will hold cards (the robot's own seat comes last).  It is public:
// every seat's hand size is in the view.
function seatAfterDiscard(view: PlayerView): Option<PlayerView["seats"][number]> {
    const at = view.seats.findIndex((s) => s.isMe);
    const order = view.seats.map((_, k) => view.seats[(at + 1 + k) % view.seats.length]!);
    return Option.fromNullable(order.find((s) => (s.isMe ? s.handSize - 1 : s.handSize) > 0));
}


// Whether discarding `card` hands the next player something to use at once.
// With drawFromDiscard on, the next player takes the discarded card as the top
// discard and may play it in the same turn.  Only a player of another team
// matters; a teammate taking the card is no loss.  A safety is never
// discarded (it is played first), so it needs no check.
function isExposed(card: Card, view: PlayerView): boolean {
    const next = seatAfterDiscard(view);
    if (!view.drawOptions.drawFromDiscard || next.isNone || next.value.team === view.me.team) {
        return false;
    }
    const theirZone = view.teams[next.value.team]!.zone;
    // Lookups, not safeParse(), as in discardRank().
    const remedy = Option.fromNullable(remedyCardSchema.options.find((c) => c === card));
    const hazard = Option.fromNullable(hazardCardSchema.options.find((c) => c === card));
    const distance = Option.fromNullable(distanceCardSchema.options.find((c) => c === card));
    return remedy.match((r) => playRemedy(theirZone, r).succeeded, () => false) ||
        hazard.match(
            (h) => canAttack(view.teams[view.me.team]!.zone, h).succeeded,
            () => false
        ) ||
        distance.match(
            (d) => playDistance(theirZone, d, view.trip.distance).succeeded &&
                zoneMiles(theirZone) + distanceMiles(d) === view.trip.distance,
            () => false
        );
}


// Whether the top discard is a card the robot's team can play now: a remedy
// its zone accepts (a Roll included) or a safety it has not played.
function wantsDiscardTop(view: PlayerView): boolean {
    const myZone = view.teams[view.me.team]!.zone;
    return Option.fromNullable(view.discardTop).match(
        (top) => {
            // Lookups, not safeParse(), as in discardRank().
            const remedy = Option.fromNullable(remedyCardSchema.options.find((c) => c === top));
            const safety = Option.fromNullable(safetyCardSchema.options.find((c) => c === top));
            return remedy.match((r) => playRemedy(myZone, r).succeeded, () => false) ||
                safety.match((s) => playSafety(myZone, s).succeeded, () => false);
        },
        () => false
    );
}


/**
 * Decides what a robot does with what it sees.  A robot is a pure function of
 * its `PlayerView`: it sees exactly what a human player sees and cannot
 * cheat.  The result is always one of `legalPlays(view)`, so the engine
 * accepts it.
 *
 * In a draw step it takes the top discard instead of drawing from the draw
 * pile when its team has an active hazard (a blocking hazard showing, or a
 * speed limit) that the card remedies; also when the team needs a Roll (no
 * Right of Way) and the card is a Roll, and when the card is a safety the team
 * has not played.  Otherwise, and always when the discard pile is empty, it
 * draws from the draw pile.
 *
 * Otherwise, in order of preference:
 * 1. A Coup Fourre, when a hazard is incoming at its team and it holds the
 *    counter.
 * 2. In an Extension offer for it: call Extension when its team leads every
 *    other team by at least 100 miles, else decline.
 * 3. On its turn: drive the largest distance card that can be played; else a
 *    remedy for a hazard showing (a Roll for a Stop), or the safety that
 *    cancels it; else Roll when the car needs one; else play any safety;
 *    else attack the team with the most miles that some hazard in hand can
 *    hit; else discard.
 *
 * The discard is the card least useful to keep, in this order: a remedy for
 * hazards its safeties already prevent; a hazard no legal Attack plays now;
 * a distance card that can never be played again; a duplicate; any other
 * card, the lowest-value first (distance cards by miles, with remedies ranked
 * between the 100 and the 200); and a safety only when nothing else is left.
 *
 * With drawFromDiscard on, the card discarded becomes the top discard, which
 * the next player (always on another team in a normal layout; seats without
 * cards are skipped) may take and play in the same turn.  So a card that
 * player's team could use at once is exposed: a remedy (a Roll included) its
 * zone accepts, a hazard that could hit the robot's own team, or a distance
 * card that completes its trip.  An exposed card is discarded after every
 * unexposed card in the order above, up to a 100 (so ahead of a 200 or a
 * safety, which the robot keeps).  Ties go to the order above, then to `rand`.
 * Classic and replenish-only games, and a discard whose next player is a
 * teammate, ignore exposure.  A Coup Fourre needs no rule: it is no discard.
 * @param view - What the robot sees
 * @param rand - Returns a number in [0, 1); breaks ties between equally good
 * plays (default `getRandom`); a fixed `rand` makes the choice deterministic.
 * A value outside [0, 1), or NaN, still gives a legal play
 * @returns The command, or none when the robot has no decision to make (not
 * its turn, no Coup Fourre it can play, no Extension offer for it)
 */
export function chooseCommand(
    view: PlayerView,
    rand: () => number = getRandom
): Option<PlayerCommand> {
    const legal = legalPlays(view);
    const ofType = <TType extends PlayerCommand["type"]>(type: TType): Array<Command<TType>> => {
        return legal.filter((c): c is Command<TType> => c.type === type);
    };

    const draw = first(ofType("Draw"));
    if (draw.isSome) {
        const fromDiscard = first(ofType("DrawFromDiscard"));
        return fromDiscard.isSome && wantsDiscardTop(view) ? fromDiscard : draw;
    }

    const coupFourre = first(ofType("CoupFourre"));
    if (coupFourre.isSome) {
        return coupFourre;
    }

    if (ofType("CallExtension").length > 0) {
        const decision = leadOverEveryone(view) >= extensionLead ?
            "CallExtension" :
            "DeclineExtension";
        return Option.fromNullable(legal.find((c) => c.type === decision));
    }

    const driving = first(
        ofType("Drive").sort((a, b) => distanceMiles(b.card) - distanceMiles(a.card))
    );
    if (driving.isSome) {
        return driving;
    }

    const myZone = view.teams[view.me.team]!.zone;
    const showing: Array<HazardCard> = [
        ...(myZone.status.kind === "Hazard" ? [myZone.status.hazard] : []),
        ...(myZone.speedLimit ? [Card.speedLimit] : []),
    ];
    const cures = [
        ...ofType("Remedy").filter((c) => showing.some((h) => remedyFor(h) === c.card)),
        ...ofType("PlaySafety").filter((c) => showing.some((h) => safetyFor(h) === c.card)),
    ];
    const roll = legal.filter((c) => c.type === "Remedy" && c.card === Card.roll);
    const safeties = ofType("PlaySafety");
    for (const choices of [cures, roll, safeties]) {
        const choice = first(choices);
        if (choice.isSome) {
            return choice;
        }
    }

    const attacks = ofType("Attack");
    if (attacks.length > 0) {
        const milesOf = (a: Command<"Attack">): number => zoneMiles(view.teams[a.targetTeam]!.zone);
        const mostMiles = Math.max(...attacks.map(milesOf));
        return pick(attacks.filter((a) => milesOf(a) === mostMiles), rand);
    }

    const discards = ofType("Discard");
    const ranks = discards.map((d) => {
        const own = discardRank(d.card, view, legal);
        return (isExposed(d.card, view) ? Math.max(own, exposedRank) : own) * rankScale + own;
    });
    const least = Math.min(...ranks);
    return pick(discards.filter((_, i) => ranks[i] === least), rand);
}
