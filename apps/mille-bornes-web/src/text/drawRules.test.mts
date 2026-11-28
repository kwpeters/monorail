import { classicDrawOptions, defaultDrawOptions } from "@repo/mille-bornes-core/drawOptions";
import { describe, expect, it } from "vitest";
import { describeDrawOptions } from "./drawRules.mjs";


describe("drawRules", () => {

    describe("describeDrawOptions", () => {

        it("describes both options on", () => {
            expect(describeDrawOptions(defaultDrawOptions))
            .toBe("The discards refill the draw pile, and you may draw the top discard.");
        });


        it("describes replenishing alone", () => {
            expect(describeDrawOptions({ replenish: true, drawFromDiscard: false }))
            .toBe("The discards refill the draw pile.");
        });


        it("describes both options off as the classic rules", () => {
            expect(describeDrawOptions(classicDrawOptions))
            .toBe("Classic rules: no reshuffle, and no drawing from the discard pile.");
        });

    });

});
