import { type Result } from "@repo/depot/result";
import { z } from "zod";
import {
    classicDrawOptions, defaultDrawOptions, drawOptionsSchema, validateDrawOptions, type DrawOptions
} from "./drawOptions.mjs";
import { gameLengthSchema } from "./game.mjs";
import { type Rejection } from "./rejection.mjs";
import { type GameLength } from "./scoring.mjs";


/**
 * Every option of a game that has not started: how long the game is and the
 * draw rules.  The organizer sets them in the waiting room.
 */
export interface GameOptions {
    readonly length:      GameLength;
    readonly drawOptions: DrawOptions;
}


/** Schema for game options.  Checks the shape only; see `validateGameOptions()`. */
export const gameOptionsSchema: z.ZodType<GameOptions> = z.strictObject({
    length:      gameLengthSchema,
    drawOptions: drawOptionsSchema,
});


/** What a new game offers by default: the Quick length, both draw options on. */
export const defaultGameOptions: GameOptions = { length: "Quick", drawOptions: defaultDrawOptions };


/** The classic rules: the Quick length, neither draw option on. */
export const classicGameOptions: GameOptions = { length: "Quick", drawOptions: classicDrawOptions };


/**
 * Checks that the options go together (see `validateDrawOptions()`).
 * @param o - The options
 * @returns The options, or why they cannot be played
 */
export function validateGameOptions(o: GameOptions): Result<GameOptions, Rejection> {
    return validateDrawOptions(o.drawOptions).mapSuccess(() => o);
}
