import { Card, cardSchema } from "./card.mjs";
import { cardCounts, createDeck, ShuffledDeck, shuffleCards, shuffleDeck } from "./deck.mjs";
import { deckFor, deepFreeze, fnv1a32 } from "./testHelpers.mjs";


/**
 * Creates a deterministic pseudo-random number generator (mulberry32).
 * @param seed - The seed
 * @returns A function returning numbers in [0, 1)
 */
function seededRand(seed: number): () => number {
    let a = seed;
    return () => {
        a = (a + 0x6D2B79F5) | 0;
        let t = Math.imul(a ^ (a >>> 15), 1 | a);
        t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
        return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
}


// Hashes of shuffleDeck(kind, seededRand(seed)) for Standard then Reduced,
// seeds 1 to 3, taken before shuffleCards() existed.
const pinnedDecks = ["ab4f4915", "0e6585eb", "88df0f3b", "b6b071e1", "71f770e7", "b0092035"];


function countOf(deck: ReadonlyArray<Card>, card: Card): number {
    return deck.filter((x) => x === card).length;
}


describe("deck", () => {

    describe("cardCounts()", () => {

        it("returns the standard counts", () => {
            const counts = cardCounts("Standard");
            expect(counts[Card.dist25]).toBe(10);
            expect(counts[Card.dist50]).toBe(10);
            expect(counts[Card.dist75]).toBe(10);
            expect(counts[Card.dist100]).toBe(12);
            expect(counts[Card.dist200]).toBe(4);
            expect(counts[Card.accident]).toBe(3);
            expect(counts[Card.outOfGas]).toBe(3);
            expect(counts[Card.flatTire]).toBe(3);
            expect(counts[Card.speedLimit]).toBe(4);
            expect(counts[Card.stop]).toBe(5);
            expect(counts[Card.repairs]).toBe(6);
            expect(counts[Card.gasoline]).toBe(6);
            expect(counts[Card.spareTire]).toBe(6);
            expect(counts[Card.endOfSpeedLimit]).toBe(6);
            expect(counts[Card.roll]).toBe(14);
            expect(counts[Card.drivingAce]).toBe(1);
            expect(counts[Card.extraTank]).toBe(1);
            expect(counts[Card.punctureProof]).toBe(1);
            expect(counts[Card.rightOfWay]).toBe(1);
        });


        it("returns the reduced counts", () => {
            const standard = cardCounts("Standard");
            const reduced = cardCounts("Reduced");
            const changed: Partial<Record<Card, number>> = {
                [Card.stop]:       4,
                [Card.accident]:   2,
                [Card.outOfGas]:   2,
                [Card.flatTire]:   2,
                [Card.speedLimit]: 3
            };
            for (const card of cardSchema.options) {
                expect(reduced[card]).toBe(changed[card] ?? standard[card]);
            }
        });

    });


    describe("createDeck()", () => {

        it("has 106 cards with the standard counts", () => {
            const deck = createDeck();
            expect(deck.length).toBe(106);
            for (const c of cardSchema.options) {
                expect(deck.filter((x) => x === c).length).toBe(cardCounts("Standard")[c]);
            }
        });


        it("creates a valid 101-card reduced deck", () => {
            const deck = createDeck("Reduced");
            expect(deck.length).toBe(101);
            expect(ShuffledDeck.kind(deck)).toBe("Reduced");
        });

    });


    describe("ShuffledDeck.tryCreate()", () => {

        it("rejects a deck missing a card", () => {
            expect(ShuffledDeck.tryCreate(createDeck().slice(1)).failed).toBeTrue();
        });


        it("accepts a permutation of either kind", () => {
            const standard = [...createDeck()].reverse();
            const reduced = [...createDeck("Reduced")].reverse();
            expect(ShuffledDeck.tryCreate(standard).succeeded).toBeTrue();
            expect(ShuffledDeck.tryCreate(reduced).succeeded).toBeTrue();
        });


        it("rejects a 106-card deck with one card swapped for another", () => {
            const cards = [...createDeck()];
            const idx = cards.indexOf(Card.roll);
            cards[idx] = Card.stop;
            expect(ShuffledDeck.tryCreate(cards).failed).toBeTrue();
        });


        it("rejects a 101-card deck with one extra Stop", () => {
            const cards = [...createDeck("Reduced"), Card.stop];
            expect(ShuffledDeck.tryCreate(cards).failed).toBeTrue();
        });


        it("rejects a huge or sparse array before visiting its elements", () => {
            for (const length of [4_294_967_295, 1e7]) {
                const start = Date.now();
                expect(ShuffledDeck.tryCreate(new Array<Card>(length)).failed).withContext(`${length}`).toBeTrue();
                expect(Date.now() - start).withContext(`${length}`).toBeLessThan(1000);
            }
        });

    });


    describe("ShuffledDeck.kind()", () => {

        it("reports the kind of the deck", () => {
            expect(ShuffledDeck.kind(createDeck("Standard"))).toBe("Standard");
            expect(ShuffledDeck.kind(createDeck("Reduced"))).toBe("Reduced");
        });

    });


    describe("shuffleDeck()", () => {

        it("returns a valid standard deck that differs from creation order", () => {
            const deck = shuffleDeck("Standard", seededRand(1));
            expect(ShuffledDeck.tryCreate(deck).succeeded).toBeTrue();
            expect(ShuffledDeck.kind(deck)).toBe("Standard");
            expect(deck).not.toEqual(createDeck());
        });


        it("is deterministic for the same seeded rand", () => {
            expect(shuffleDeck("Standard", seededRand(7))).toEqual(
                shuffleDeck("Standard", seededRand(7))
            );
        });


        it("returns a valid 101-card reduced deck", () => {
            const deck = shuffleDeck("Reduced", seededRand(3));
            expect(deck.length).toBe(101);
            expect(ShuffledDeck.kind(deck)).toBe("Reduced");
        });


        it("returns a valid deck whatever rand returns", () => {
            for (const x of [1, NaN, -1, 1.5, Infinity]) {
                const deck = shuffleDeck("Standard", () => x);
                expect(ShuffledDeck.tryCreate(deck).succeeded).withContext(`${x}`).toBeTrue();
            }
        });


        it("defaults to a standard deck with a default rand", () => {
            const deck = shuffleDeck();
            expect(ShuffledDeck.kind(deck)).toBe("Standard");
        });


        it("gives the same decks as before for the same seeds", () => {
            const hashes = (["Standard", "Reduced"] as const).flatMap((kind) => [1, 2, 3].map(
                (seed) => fnv1a32(JSON.stringify(shuffleDeck(kind, seededRand(seed))))
            ));
            expect(hashes).toEqual(pinnedDecks);
        });

    });


    describe("shuffleCards()", () => {

        const cards = deepFreeze([Card.dist25, Card.roll, Card.stop, Card.roll, Card.drivingAce]);


        it("returns a permutation of the cards", () => {
            for (const rand of [seededRand(1), seededRand(2), (): number => 1, (): number => NaN]) {
                const shuffled = shuffleCards(cards, rand);
                expect([...shuffled].sort()).toEqual([...cards].sort());
            }
        });


        it("never changes its input", () => {
            const shuffled = shuffleCards(cards, seededRand(1));
            expect(shuffled).not.toBe(cards);
            expect(cards).toEqual([Card.dist25, Card.roll, Card.stop, Card.roll, Card.drivingAce]);
        });


        it("returns an empty list for no cards", () => {
            expect(shuffleCards([])).toEqual([]);
        });

    });


    describe("deckFor()", () => {

        it("places the hands, then the next draws, then the rest", () => {
            const hand0 = [Card.roll, Card.roll, Card.stop, Card.dist25, Card.dist25, Card.dist200];
            const hand1 = [Card.drivingAce, Card.roll, Card.gasoline, Card.dist50, Card.dist50, Card.dist75];
            const deck = deckFor([hand0, hand1], [Card.extraTank]);
            expect(deck.slice(0, 6)).toEqual(hand0);
            expect(deck.slice(6, 12)).toEqual(hand1);
            expect(deck[12]).toBe(Card.extraTank);
            expect(ShuffledDeck.tryCreate(deck).succeeded).toBeTrue();
            expect(deck.length).toBe(106);
            expect(countOf(deck, Card.roll)).toBe(14);
        });


        it("supports the reduced kind", () => {
            const deck = deckFor([[Card.stop]], [], "Reduced");
            expect(ShuffledDeck.kind(deck)).toBe("Reduced");
            expect(deck[0]).toBe(Card.stop);
        });


        it("throws if the requested cards exceed the kind's counts", () => {
            expect(() => deckFor([[Card.drivingAce, Card.drivingAce]])).toThrow();
            const fiveStops = [Card.stop, Card.stop, Card.stop, Card.stop, Card.stop];
            expect(() => deckFor([fiveStops], [], "Reduced")).toThrow();
        });

    });

});
