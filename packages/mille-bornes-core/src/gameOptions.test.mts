import { classicDrawOptions, defaultDrawOptions, type DrawOptions } from "./drawOptions.mjs";
import { gameLengthSchema } from "./game.mjs";
import {
    classicGameOptions, defaultGameOptions, gameOptionsSchema, validateGameOptions
} from "./gameOptions.mjs";


const validPairs: ReadonlyArray<DrawOptions> = [
    { replenish: false, drawFromDiscard: false },
    { replenish: true, drawFromDiscard: false },
    { replenish: true, drawFromDiscard: true },
];
const discardOnly: DrawOptions = { replenish: false, drawFromDiscard: true };


describe("gameOptions", () => {

    describe("validateGameOptions()", () => {

        it("accepts every length with each of the three valid draw option pairs", () => {
            for (const length of gameLengthSchema.options) {
                for (const drawOptions of validPairs) {
                    const options = { length, drawOptions };
                    expect(validateGameOptions(options).throwIfFailed()).toEqual(options);
                }
            }
        });


        it("refuses drawing from the discard pile without replenishing", () => {
            const options = { length: "Short", drawOptions: discardOnly } as const;
            expect(validateGameOptions(options).throwIfSucceeded())
            .toEqual({ reason: "DrawFromDiscardNeedsReplenish" });
        });

    });


    describe("constants", () => {

        it("defaults to Quick with both draw options on", () => {
            expect(defaultGameOptions).toEqual({ length: "Quick", drawOptions: defaultDrawOptions });
        });


        it("has a classic set with both draw options off", () => {
            expect(classicGameOptions).toEqual({ length: "Quick", drawOptions: classicDrawOptions });
        });

    });


    describe("gameOptionsSchema", () => {

        it("refuses an unknown length, a missing drawOptions and an extra key", () => {
            const good = { length: "Short", drawOptions: classicDrawOptions };
            expect(gameOptionsSchema.safeParse(good).success).toBeTrue();
            expect(gameOptionsSchema.safeParse({ ...good, length: "Huge" }).success).toBeFalse();
            expect(gameOptionsSchema.safeParse({ length: "Short" }).success).toBeFalse();
            expect(gameOptionsSchema.safeParse({ ...good, extra: 1 }).success).toBeFalse();
        });


        it("checks the shape only", () => {
            const linkBroken = { length: "Short", drawOptions: discardOnly };
            expect(gameOptionsSchema.safeParse(linkBroken).success).toBeTrue();
        });

    });

});
