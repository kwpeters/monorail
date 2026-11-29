import { Card } from "@repo/mille-bornes-core/card";
import { newZone, zoneMiles } from "@repo/mille-bornes-core/drivingZone";
import type { PlayerView } from "@repo/mille-bornes-core/view";
import { describe, expect, it } from "vitest";
import type { EventBatch } from "../state/screenStore.mjs";
import {
    annPlays, bobDrivesToAnn, bobId, drawStep, midRace, reshuffleSeenBy, seenBy, setUp, viewOf
} from "../testing/engineBatches.mjs";
import { team, withPhase } from "../testing/viewFixtures.mjs";
import { rollingZone } from "../testing/zoneFixtures.mjs";
import {
    arrive, drawnSlots, land, reveal, revealStart, revealStep, shownTable, snapAll, startBatch,
    stillDrawing, type ShownTable
} from "./shownTable.mjs";
import { stepsForBatch, type Step } from "./steps.mjs";


// Real engine screens: Ann drives 50 (her play, Bob's turn and his draw),
// then Bob drives 75 (his play, Ann's turn and her draw of a Spare Tire).
const start = viewOf(midRace, "Ann");
const drove = annPlays({ type: "Drive", card: "50" });
const bob = bobDrivesToAnn;
const b1: EventBatch = { id: 1, events: drove.events };
const b2: EventBatch = { id: 2, events: bob.events };
const [bobFlies, annDraws] = stepsForBatch(bob.events, bob.view) as [Step, Step];


function milesOf(view: PlayerView): ReadonlyArray<number> {
    return view.teams.map((t) => zoneMiles(t.zone));
}


// Bob's batch arrives on the table that shows Ann's drive, and starts.
function bobPlaying(): ShownTable {
    const t = arrive(shownTable(bob.before, []), [b2], bob.view, false);
    return startBatch(t, 2);
}


describe("shownTable", () => {

    it("shows the live view, waiting for no batch already pending", () => {
        const t = shownTable(start, [b1]);
        expect(t.view).toBe(start);
        expect(arrive(t, [b1], start, false).view).toBe(start);
    });


    describe("arrive", () => {

        it("keeps the table from before a new batch", () => {
            const t = arrive(shownTable(start, []), [b1], drove.view, false);
            expect(t.view).toBe(start);
            expect(t.live).toBe(drove.view);
        });


        it("keeps the first batch's table while a second one queues", () => {
            let t = arrive(shownTable(start, []), [b1], drove.view, false);
            t = arrive(t, [b1, b2], bob.view, false);
            expect(t.view).toBe(start);
            expect(land(t, 1).view).toBe(drove.view);
            expect(land(land(t, 1), 2).view).toBe(bob.view);
        });


        it("follows a screen that brings no batch while nothing is waiting", () => {
            const t = arrive(shownTable(start, []), [], drove.view, false);
            expect(t.view).toBe(drove.view);
        });


        it("shows the live view when the store drops a batch that has not landed", () => {
            const queued = arrive(shownTable(start, []), [b1], drove.view, false);
            const t = arrive(queued, [], drove.view, false);
            expect(t.view).toBe(drove.view);
            expect(t.queue).toEqual([]);
        });


        it("does not wait for a batch that landed when the store drops it", () => {
            let t = arrive(shownTable(start, []), [b1], drove.view, false);
            t = arrive(t, [b1, b2], bob.view, false);
            t = arrive(land(t, 1), [b2], bob.view, false);
            expect(t.view).toBe(drove.view);
            expect(t.queue.map((a) => a.id)).toEqual([2]);
        });


        it("does not queue a batch again once it was seen", () => {
            let t = arrive(shownTable(start, []), [b1], drove.view, false);
            t = land(t, 1);
            t = arrive(t, [{ ...b1 }], drove.view, false);
            expect(t.queue).toEqual([]);
        });


        it("shows the live view under reduced motion", () => {
            const t = arrive(shownTable(start, []), [b1], drove.view, true);
            expect(t.view).toBe(drove.view);
            expect(t.queue).toEqual([]);
        });


        it("shows a new race, and the end of one, at once", () => {
            const nextRace: PlayerView = { ...drove.view, raceNumber: start.raceNumber + 1 };
            expect(arrive(shownTable(start, []), [b1], nextRace, false).view).toBe(nextRace);
            const result = {
                outcome: {
                    kind: "TripCompleted", team: team(0), delayedAction: false, extensionCaller: null
                },
                scores: []
            } as const;
            const over = withPhase(drove.view, { kind: "RaceOver", result });
            expect(arrive(shownTable(start, []), [b1], over, false).view).toBe(over);
        });

    });


    describe("a batch that draws the last card and ends the race", () => {

        // Bob discards his 75; Ann draws the last card, a 75 that nobody can
        // play (Ann is at 650 of 700, Bob needs a Roll), so the race ends in
        // the same batch: CardDiscarded, TurnStarted, CardDrawn, RaceEnded.
        const before = {
            ...setUp(
                [Card.spareTire],
                [Card.dist75, Card.gasoline],
                [rollingZone([Card.dist200, Card.dist200, Card.dist100, Card.dist100, Card.dist50]), newZone()]
            ),
            drawPile: [Card.dist75],
        };
        const seen = seenBy(
            { ...before, phase: { kind: "Turn", player: bobId } },
            "Bob",
            { type: "Discard", card: Card.dist75 },
            "Ann"
        );
        const batch: EventBatch = { id: 1, events: seen.events };


        it("is the draw and the end of the race, with the card shown to the drawer", () => {
            expect(seen.events.map((e) => e.type))
            .toEqual(["CardDiscarded", "TurnStarted", "CardDrawn", "RaceEnded"]);
            expect(seen.events.find((e) => e.type === "CardDrawn"))
            .toEqual({ type: "CardDrawn", player: seen.view.me.id, card: Card.dist75 });
            expect(seen.view.phase.kind).toBe("RaceOver");
        });


        it("shows the live view at once and hides no drawn card", () => {
            const t = arrive(shownTable(seen.before, []), [batch], seen.view, false);
            expect(t.view).toBe(seen.view);
            expect(t.queue).toEqual([]);
            expect(stillDrawing(t)).toEqual([]);
            expect(stillDrawing(startBatch(t, 1))).toEqual([]);
        });


        it("still flies the drawn card from the draw pile to the hand", () => {
            const steps = stepsForBatch(seen.events, seen.view);
            expect(steps.some((st) => st.kind === "Fly" && st.from.kind === "DrawPile" && st.to.kind === "Hand"))
            .toBe(true);
        });

    });


    describe("revealStep", () => {

        it("shows a lane when its card lands, and the turn when the batch lands", () => {
            let t = revealStep(bobPlaying(), bobFlies);
            expect(milesOf(t.view)).toEqual(milesOf(bob.view));
            expect(t.view.drawPileCount).toBe(bob.before.drawPileCount);
            expect(t.view.phase).toEqual(bob.before.phase);
            t = revealStep(t, annDraws);
            expect(t.view.drawPileCount).toBe(bob.view.drawPileCount);
            expect(t.view.phase).toEqual(bob.before.phase);
            expect(land(t, 2).view).toBe(bob.view);
        });


        it("stops hiding the viewer's drawn card when it lands", () => {
            const t = bobPlaying();
            expect(stillDrawing(t)).toEqual([Card.spareTire]);
            expect(stillDrawing(revealStep(t, bobFlies))).toEqual([Card.spareTire]);
            expect(stillDrawing(revealStep(t, annDraws))).toEqual([]);
            expect(stillDrawing(land(t, 2))).toEqual([]);
            expect(stillDrawing(snapAll(t))).toEqual([]);
        });


        it("changes nothing for a batch that is not playing", () => {
            const t = arrive(shownTable(bob.before, []), [b2], bob.view, false);
            expect(revealStep(t, bobFlies)).toBe(t);
            expect(revealStep(land(startBatch(t, 2), 2), bobFlies).view).toBe(bob.view);
        });

    });


    describe("reveal", () => {

        it("shows the discard pile's top when a card lands on it", () => {
            const discarded = annPlays({ type: "Discard", card: "25" });
            const [toPile] = stepsForBatch(discarded.events, discarded.view);
            const shown = reveal(start, discarded.view, toPile!);
            expect(shown.discardTop).toBe(discarded.view.discardTop);
            expect(shown.teams).toEqual(start.teams);
        });


        it("shows a lane when a pulse starts on it, and nothing for a hold", () => {
            const bobs = { kind: "Team", team: team(1) } as const;
            const pulse: Step = { kind: "Pulse", target: bobs, tone: "Good", big: false, ms: 450 };
            expect(milesOf(reveal(bob.before, bob.view, pulse))).toEqual(milesOf(bob.view));
            const hold: Step = { kind: "Hold", card: "Stop", at: bobs, tone: "Bad", ms: 1 };
            expect(reveal(bob.before, bob.view, hold)).toBe(bob.before);
        });

    });


    describe("a draw from the discard pile", () => {

        // Ann or Bob takes the Roll that tops the discard pile of 50, Roll.
        const annTakes = seenBy(
            drawStep("Ann", ["25"], ["50", "Roll"]), "Ann", { type: "DrawFromDiscard" }, "Ann"
        );
        const bobTakes = seenBy(
            drawStep("Bob", ["25"], ["50", "Roll"]), "Bob", { type: "DrawFromDiscard" }, "Ann"
        );
        const playing = (screen: typeof annTakes): ShownTable => startBatch(
            arrive(
                shownTable(screen.before, []),
                [{ id: 1, events: screen.events }],
                screen.view,
                false
            ),
            1
        );


        it("shows the next card down as the top when the card leaves the pile", () => {
            const [flight] = stepsForBatch(bobTakes.events, bobTakes.view) as [Step];
            expect(flight).toMatchObject({ from: { kind: "DiscardPile" } });
            expect(bobTakes.before.discardTop).toBe("Roll");
            expect(reveal(bobTakes.before, bobTakes.view, flight).discardTop).toBe("50");
            const emptied = seenBy(
                drawStep("Bob", ["25"], ["Roll"]), "Bob", { type: "DrawFromDiscard" }, "Ann"
            );
            const [leaves] = stepsForBatch(emptied.events, emptied.view) as [Step];
            expect(reveal(emptied.before, emptied.view, leaves).discardTop).toBeNull();
        });


        it("shows the new top as the flight out of the pile starts, and again when it lands", () => {
            const t = playing(bobTakes);
            const [flight] = stepsForBatch(bobTakes.events, bobTakes.view) as [Step];
            const started = revealStart(t, flight);
            expect(t.view.discardTop).toBe("Roll");
            expect(started.view.discardTop).toBe("50");
            expect(started.view.drawPileCount).toBe(bobTakes.before.drawPileCount);
            expect(started.view.phase).toEqual(bobTakes.before.phase);
            const landed = revealStep(started, flight);
            expect(landed.view.discardTop).toBe("50");
            expect(landed.view.drawPileCount).toBe(started.view.drawPileCount);
        });


        it("shows an empty pile as the flight starts when the taken card was the only one", () => {
            const emptied = seenBy(
                drawStep("Bob", ["25"], ["Roll"]), "Bob", { type: "DrawFromDiscard" }, "Ann"
            );
            const [flight] = stepsForBatch(emptied.events, emptied.view) as [Step];
            expect(revealStart(playing(emptied), flight).view.discardTop).toBeNull();
        });


        it("starts nothing for other flights, other steps, or a batch that is not playing", () => {
            const t = playing(bobTakes);
            const [flight] = stepsForBatch(bobTakes.events, bobTakes.view) as [Step];
            const toPile = { ...flight, from: { kind: "Hand" }, to: { kind: "DiscardPile" } } as Step;
            expect(revealStart(t, toPile)).toBe(t);
            const pause: Step = { kind: "Pause", ms: 1 };
            expect(revealStart(t, pause)).toBe(t);
            const batch: EventBatch = { id: 1, events: bobTakes.events };
            const waiting = arrive(shownTable(bobTakes.before, []), [batch], bobTakes.view, false);
            expect(revealStart(waiting, flight)).toBe(waiting);
        });


        it("keeps the viewer's own card hidden in the hand until it lands", () => {
            const t = playing(annTakes);
            expect(stillDrawing(t)).toEqual([Card.roll]);
            const [flight] = stepsForBatch(annTakes.events, annTakes.view) as [Step];
            expect(flight).toMatchObject({
                from: { kind: "DiscardPile" }, to: { kind: "Hand" }
            });
            const landed = revealStep(t, flight);
            expect(stillDrawing(landed)).toEqual([]);
            expect(landed.view.discardTop).toBe("50");
            expect(landed.view.phase).toEqual(annTakes.before.phase);
            expect(land(landed, 1).view).toBe(annTakes.view);
        });


        it("hides nothing for a card another player took", () => {
            expect(stillDrawing(playing(bobTakes))).toEqual([]);
        });

    });


    describe("a reshuffle", () => {

        // Ann or Bob draws from an empty draw pile, and the 50, Roll and 25
        // under the discard pile's top (a Stop) become the new draw pile.
        const discards: ReadonlyArray<Card> = ["50", "Roll", "25", "Stop"];
        const annSees = reshuffleSeenBy(drawStep("Ann", [], discards), "Ann");
        const bobSees = reshuffleSeenBy(drawStep("Bob", [], discards), "Ann");
        const playing = (screen: typeof annSees): ShownTable => startBatch(
            arrive(
                shownTable(screen.before, []),
                [{ id: 1, events: screen.events }],
                screen.view,
                false
            ),
            1
        );


        it("is the reshuffle and the draw", () => {
            expect(annSees.events.map((e) => e.type)).toEqual(["DrawPileReplenished", "CardDrawn"]);
            expect(annSees.before.drawPileCount).toBe(0);
            expect(annSees.view.drawPileCount).toBe(2);
        });


        it("shows the new draw pile when the cards land on it", () => {
            const [shuffle] = stepsForBatch(annSees.events, annSees.view) as [Step, Step];
            expect(shuffle).toMatchObject({
                from: { kind: "DiscardPile" }, to: { kind: "DrawPile" }
            });
            const shown = reveal(annSees.before, annSees.view, shuffle);
            expect(shown.drawPileCount).toBe(annSees.view.drawPileCount);
            expect(shown.discardTop).toBe("Stop");
        });


        it("leaves nothing hidden or stale once its flights have landed", () => {
            const steps = stepsForBatch(annSees.events, annSees.view);
            let t = playing(annSees);
            expect(stillDrawing(t)).toEqual([Card.dist50]);
            for (const step of steps) {
                t = revealStep(t, step);
            }
            expect(stillDrawing(t)).toEqual([]);
            expect(t.view.drawPileCount).toBe(annSees.view.drawPileCount);
            expect(t.view.discardTop).toBe(annSees.view.discardTop);
            expect(land(t, 1).view).toBe(annSees.view);
        });


        it("hides nothing when another player draws after it", () => {
            expect(stillDrawing(playing(bobSees))).toEqual([]);
        });

    });


    describe("drawnSlots", () => {

        it("finds a drawn card at the last place that holds it", () => {
            expect([...drawnSlots(["25", "Stop", "25"], ["25"])]).toEqual([2]);
            expect([...drawnSlots(["25", "Stop", "25"], ["25", "25"])]).toEqual([2, 0]);
            expect([...drawnSlots(["Roll", "Stop"], ["Stop", "Roll"])]).toEqual([0, 1]);
        });


        it("finds nothing for a card that is not in the hand", () => {
            expect(drawnSlots(["25"], ["Stop"]).size).toBe(0);
            expect(drawnSlots(["25"], []).size).toBe(0);
        });

    });

});
