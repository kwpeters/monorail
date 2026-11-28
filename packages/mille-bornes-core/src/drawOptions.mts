import { FailedResult, SucceededResult, type Result } from "@repo/depot/result";
import { z } from "zod";
import { type Rejection } from "./rejection.mjs";


/**
 * The optional draw rules of a game.  `replenish` reshuffles the discard pile
 * into the draw pile when the draw pile runs out; `drawFromDiscard` lets a
 * player draw the top discard instead of the top of the draw pile, and needs
 * `replenish`.
 */
export interface DrawOptions {
    readonly replenish:       boolean;
    readonly drawFromDiscard: boolean;
}


/** Schema for draw options.  Checks the shape only; see `validateDrawOptions()`. */
export const drawOptionsSchema: z.ZodType<DrawOptions> = z.strictObject({
    replenish:       z.boolean(),
    drawFromDiscard: z.boolean(),
});


/** Schema for the name of one draw option. */
export const drawOptionNameSchema = z.enum(["replenish", "drawFromDiscard"]);
export type DrawOptionName = z.infer<typeof drawOptionNameSchema>;


/** The classic rules: neither option is on. */
export const classicDrawOptions: DrawOptions = { replenish: false, drawFromDiscard: false };


/** What a new game offers by default: both options on. */
export const defaultDrawOptions: DrawOptions = { replenish: true, drawFromDiscard: true };


/** How many times the discard pile may be reshuffled into the draw pile in a race. */
export const maxReshuffles = 2;


/**
 * Checks that the options go together: drawing from the discard pile needs
 * the discard pile to replenish the draw pile.
 * @param o - The options
 * @returns The options, or why they cannot be played
 */
export function validateDrawOptions(o: DrawOptions): Result<DrawOptions, Rejection> {
    return o.drawFromDiscard && !o.replenish ?
        new FailedResult({ reason: "DrawFromDiscardNeedsReplenish" }) :
        new SucceededResult(o);
}


/**
 * Changes one option, keeping the pair valid: turning `drawFromDiscard` on
 * turns `replenish` on, and turning `replenish` off turns `drawFromDiscard`
 * off.
 * @param o - The options
 * @param name - The option to change
 * @param on - Whether the option is on
 * @returns The new options
 */
export function setDrawOption(o: DrawOptions, name: DrawOptionName, on: boolean): DrawOptions {
    switch (name) {
        case "replenish":
            return { replenish: on, drawFromDiscard: on && o.drawFromDiscard };
        case "drawFromDiscard":
            return { replenish: on || o.replenish, drawFromDiscard: on };
    }
}
