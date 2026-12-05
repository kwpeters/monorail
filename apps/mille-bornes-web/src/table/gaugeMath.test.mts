import { describe, expect, it } from "vitest";
import { gaugeNotches, gaugePercent } from "./gaugeMath.mjs";


describe("gaugePercent()", () => {

    it("is 0 with no miles", () => {
        expect(gaugePercent(0, 700)).toBe(0);
        expect(gaugePercent(0, 1000)).toBe(0);
    });


    it("is the share of the trip, rounded to two decimals", () => {
        expect(gaugePercent(385, 700)).toBe(55);
        expect(gaugePercent(125, 700)).toBe(17.86);
    });


    it("stops at 100 when the miles pass the trip", () => {
        expect(gaugePercent(800, 700)).toBe(100);
    });

});


describe("gaugeNotches()", () => {

    it("puts a notch every 100 miles of a 700-mile trip, from 8:00 clockwise", () => {
        expect(gaugeNotches(700)).toEqual([274.3, 308.6, 342.9, 17.1, 51.4, 85.7]);
    });


    it("puts nine notches in a 1,000-mile trip", () => {
        expect(gaugeNotches(1000)).toEqual([264, 288, 312, 336, 0, 24, 48, 72, 96]);
    });


    it("has none for a trip of 100 miles or less", () => {
        expect(gaugeNotches(100)).toEqual([]);
        expect(gaugeNotches(50)).toEqual([]);
    });

});
