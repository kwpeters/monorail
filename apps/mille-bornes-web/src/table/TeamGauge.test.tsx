import { render, screen } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import { team } from "../testing/viewFixtures.mjs";
import { gaugeNotches } from "./gaugeMath.mjs";
import { TeamGauge } from "./TeamGauge.js";


function showGauge(index: number, miles: number, trip: number) {
    return render(<TeamGauge team={team(index)} miles={miles} trip={trip} titleId="title-id" />);
}


describe("TeamGauge", () => {

    it("is a progress bar named for the team", () => {
        showGauge(2, 125, 700);
        const dial = screen.getByRole("progressbar", { name: "Team 3 miles" });
        expect(dial).toHaveAttribute("aria-valuemin", "0");
        expect(dial).toHaveAttribute("aria-valuemax", "700");
        expect(dial).toHaveAttribute("aria-valuenow", "125");
        expect(dial).toHaveAttribute("aria-valuetext", "125 of 700 miles");
    });


    it("counts a 1,000-mile trip with a thousands separator", () => {
        showGauge(0, 385, 1000);
        const dial = screen.getByRole("progressbar", { name: "Team 1 miles" });
        expect(dial).toHaveAttribute("aria-valuemax", "1000");
        expect(dial).toHaveAttribute("aria-valuetext", "385 of 1,000 miles");
    });


    it("shows the miles and the trip as text", () => {
        const { container, rerender } = showGauge(2, 125, 700);
        expect(container.querySelector(".miles-number")).toHaveTextContent("125");
        expect(container.querySelector(".miles-of")).toHaveTextContent("of 700");
        rerender(<TeamGauge team={team(2)} miles={125} trip={1000} titleId="title-id" />);
        expect(container.querySelector(".miles-of")).toHaveTextContent("of 1,000");
    });


    it("has the team's name as a heading outside the dial", () => {
        showGauge(2, 125, 700);
        const heading = screen.getByRole("heading", { level: 2, name: "Team 3" });
        expect(heading).toHaveAttribute("id", "title-id");
        expect(screen.getByRole("progressbar").contains(heading)).toBe(false);
    });


    it("anchors the dial for the card flights", () => {
        showGauge(2, 125, 700);
        expect(screen.getByRole("progressbar")).toHaveAttribute("data-anim-anchor", "team-2-card");
    });


    it("fills in proportion to the trip, and no further than the trip", () => {
        const { rerender } = showGauge(0, 385, 700);
        expect(screen.getByRole("progressbar").style.getPropertyValue("--p")).toBe("55");
        rerender(<TeamGauge team={team(0)} miles={800} trip={700} titleId="title-id" />);
        expect(screen.getByRole("progressbar").style.getPropertyValue("--p")).toBe("100");
    });


    it("has a notch for every 100 miles below the trip", () => {
        const { container, rerender } = showGauge(0, 0, 700);
        const angles = (): Array<string> => [...container.querySelectorAll<HTMLElement>(".gauge-tick")]
        .map((tick) => tick.style.getPropertyValue("--a"));
        expect(angles()).toEqual(gaugeNotches(700).map((a) => `${a}deg`));
        expect(angles()).toHaveLength(6);
        rerender(<TeamGauge team={team(0)} miles={0} trip={1000} titleId="title-id" />);
        expect(angles()).toEqual(gaugeNotches(1000).map((a) => `${a}deg`));
        expect(angles()).toHaveLength(9);
    });

});
