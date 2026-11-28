import { type DrawOptions } from "@repo/mille-bornes-core/drawOptions";


/**
 * Says in one sentence which draw rules a game has.
 * @param o - The game's draw options
 * @returns The sentence
 */
export function describeDrawOptions(o: DrawOptions): string {
    if (o.drawFromDiscard) {
        return "The discards refill the draw pile, and you may draw the top discard.";
    }
    return o.replenish ?
        "The discards refill the draw pile." :
        "Classic rules: no reshuffle, and no drawing from the discard pile.";
}
