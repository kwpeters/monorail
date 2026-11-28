import {
    distanceCardSchema, hazardCardSchema, remedyCardSchema, safetyCardSchema, type Card
} from "./card.mjs";
import { canAttack, playDistance, playRemedy, playSafety } from "./drivingZone.mjs";
import { type Game } from "./game.mjs";
import { tripDistance } from "./variant.mjs";
import { legalPlays, viewFor } from "./view.mjs";


// Classic mode: the draw pile is empty and no player holds a play other than
// a Discard.  Every player who holds cards is asked as if it were their turn.
function nobodyCanPlay(g: Game): boolean {
    return g.drawPile.length === 0 && !g.players.some((p) => {
        const view = viewFor(g, p.seat.id);
        return view.succeeded &&
            legalPlays({ ...view.value, phase: { kind: "Turn", player: p.seat.id } })
            .some((c) => c.type !== "Discard");
    });
}


// With the replenish option on: no distinct card in the hands, the draw pile
// or the discard pile could be played by any team.  A card's legality depends
// only on the zones and the trip, not on who holds it.
function noCardInCirculationFits(g: Game): boolean {
    const inCirculation = new Set<Card>([
        ...g.players.flatMap((p) => p.hand), ...g.drawPile, ...g.discardPile,
    ]);
    const circulates = (card: Card): boolean => inCirculation.has(card);
    const zones = g.teams.map((t) => t.zone);
    const trip = tripDistance(g.extension);
    const playable =
        distanceCardSchema.options.filter(circulates)
        .some((card) => zones.some((z) => playDistance(z, card, trip).succeeded)) ||
        remedyCardSchema.options.filter(circulates)
        .some((card) => zones.some((z) => playRemedy(z, card).succeeded)) ||
        safetyCardSchema.options.filter(circulates)
        .some((card) => zones.some((z) => playSafety(z, card).succeeded)) ||
        // There are always at least 2 teams, so any team a hazard can hit has
        // an opponent to play it.
        hazardCardSchema.options.filter(circulates)
        .some((card) => zones.some((z) => canAttack(z, card).succeeded));
    return !playable;
}


/**
 * Determines whether a race is dead: no play can ever change it again, so the
 * rest of the race would only be discards, which do not change the score.
 *
 * In classic mode the race is dead when the draw pile is empty and no player
 * has any play other than a Discard.  With an empty draw pile only plays
 * change the game, and a discard changes nothing the rules look at, so a play
 * that is illegal for everyone now can never become legal.  Every player who
 * holds cards is asked as if it were their turn, whoever's turn it is.
 *
 * With the replenish option on the draw pile refills, so the race is dead when
 * no distinct card in circulation (the hands, the draw pile and the discard
 * pile; not the out-of-play pile) can be played by any team: driven, played as
 * a remedy or a safety on that team's zone, or, for a hazard, played on
 * another team's.  Zones only change by plays, and draws, discards and
 * reshuffles only move cards within circulation, so a card nobody can play
 * now can never become playable.
 *
 * The check is meant for the moment a turn would start, so the game's phase is
 * not used.
 * @param g - The game
 * @returns True when the race is dead
 */
export function isDeadPosition(g: Game): boolean {
    return g.config.drawOptions.replenish ? noCardInCirculationFits(g) : nobodyCanPlay(g);
}
