import {
    classicDrawOptions, defaultDrawOptions, drawOptionsSchema, maxReshuffles, setDrawOption,
    validateDrawOptions, type DrawOptions
} from "./drawOptions.mjs";
import { describeRejection } from "./rejection.mjs";


const off: DrawOptions = { replenish: false, drawFromDiscard: false };
const replenishOnly: DrawOptions = { replenish: true, drawFromDiscard: false };
const both: DrawOptions = { replenish: true, drawFromDiscard: true };
const discardOnly: DrawOptions = { replenish: false, drawFromDiscard: true };


describe("drawOptions", () => {

    describe("constants", () => {

        it("has classic options with both off and default options with both on", () => {
            expect(classicDrawOptions).toEqual(off);
            expect(defaultDrawOptions).toEqual(both);
            expect(maxReshuffles).toBe(2);
        });

    });


    describe("drawOptionsSchema", () => {

        it("accepts two booleans and refuses anything else", () => {
            expect(drawOptionsSchema.safeParse(both).success).toBeTrue();
            expect(drawOptionsSchema.safeParse({ replenish: true }).success).toBeFalse();
            expect(drawOptionsSchema.safeParse({ ...both, extra: true }).success).toBeFalse();
            expect(drawOptionsSchema.safeParse({ replenish: 1, drawFromDiscard: 0 }).success).toBeFalse();
        });


        it("does not check the link between the options", () => {
            expect(drawOptionsSchema.safeParse(discardOnly).success).toBeTrue();
        });

    });


    describe("validateDrawOptions()", () => {

        it("accepts the three valid combinations", () => {
            for (const o of [off, replenishOnly, both]) {
                expect(validateDrawOptions(o).throwIfFailed()).toEqual(o);
            }
        });


        it("refuses drawing from the discard pile without replenishing", () => {
            const rejection = validateDrawOptions(discardOnly).throwIfSucceeded();
            expect(rejection).toEqual({ reason: "DrawFromDiscardNeedsReplenish" });
            expect(describeRejection(rejection))
            .toBe("Drawing from the discard pile needs the discard pile to replenish the draw pile.");
        });

    });


    describe("setDrawOption()", () => {

        it("turns replenish on when drawFromDiscard is turned on", () => {
            expect(setDrawOption(off, "drawFromDiscard", true)).toEqual(both);
        });


        it("turns drawFromDiscard off when replenish is turned off", () => {
            expect(setDrawOption(both, "replenish", false)).toEqual(off);
        });


        it("changes one key only in the other cases", () => {
            expect(setDrawOption(off, "replenish", true)).toEqual(replenishOnly);
            expect(setDrawOption(both, "drawFromDiscard", false)).toEqual(replenishOnly);
            expect(setDrawOption(replenishOnly, "replenish", false)).toEqual(off);
            expect(setDrawOption(off, "drawFromDiscard", false)).toEqual(off);
        });


        it("always gives valid options", () => {
            for (const o of [off, replenishOnly, both]) {
                for (const name of ["replenish", "drawFromDiscard"] as const) {
                    for (const on of [true, false]) {
                        expect(validateDrawOptions(setDrawOption(o, name, on)).succeeded).toBeTrue();
                    }
                }
            }
        });

    });

});
