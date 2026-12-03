import type { Page } from "@playwright/test";
import {
    createGame, enterName, fillWithRobots, hand, joinGame, playToGameOver, startGame, untilMyTurn
} from "./support/game.js";
import { expect, test } from "./support/fixtures.js";
import { phone, smallPhone } from "./support/phones.js";


/** The smallest touch target, in CSS pixels. */
const minTarget = 44;


/**
 * Asserts that a screen does not scroll sideways and that every visible
 * button is big enough to tap.
 * @param page - A phone showing the screen
 * @param name - The screen, for failure messages
 * @returns Once both are checked
 */
async function expectPhoneFriendly(page: Page, name: string): Promise<void> {
    const width = await page.evaluate(() => ({
        scroll: document.documentElement.scrollWidth,
        client: document.documentElement.clientWidth
    }));
    expect(width.scroll, `${name}: the page does not scroll sideways`)
    .toBeLessThanOrEqual(width.client);

    const small = await page.evaluate((min) => {
        return [...document.querySelectorAll("button")]
        .filter((b) => b.getClientRects().length > 0)
        .map((b) => {
            const r = b.getBoundingClientRect();
            const label = b.getAttribute("aria-label") ?? b.textContent;
            return { label: label.trim(), width: r.width, height: r.height };
        })
        .filter((b) => b.width < min - 0.5 || b.height < min - 0.5);
    }, minTarget);
    expect(small, `${name}: every button is at least ${minTarget.toString()} x ` +
        minTarget.toString()).toEqual([]);
}


test("at 320 x 568: no sideways scroll, big enough buttons, the hand in view", async ({
    openPhone
}) => {
    const [ann, bea] = await Promise.all([openPhone(smallPhone), openPhone(smallPhone)]);
    await enterName(ann, "Annabelle Longname");
    await enterName(bea, "Bea 🚗🚗🚗");
    await createGame(ann);
    await expect(bea.getByRole("button", { name: /^Join / })).toBeVisible();
    await expectPhoneFriendly(bea, "lobby");

    await joinGame(bea, "Annabelle Longname");
    await fillWithRobots(ann, 6);
    await expectPhoneFriendly(ann, "organizer's waiting room");
    await expectPhoneFriendly(bea, "joiner's waiting room");

    await startGame(ann);
    await expect(hand(bea)).toBeVisible();
    for (const [page, who] of [[ann, "organizer"], [bea, "joiner"]] as const) {
        await expectPhoneFriendly(page, `${who}'s table`);
        // The table opens at the top, wherever the waiting room was scrolled;
        // in a draw step of the player's own, the app scrolls the piles into
        // view instead, above the hand.
        const draw = page.getByRole("button", { name: /^Draw a card/u });
        if (await draw.count() > 0) {
            await expect(draw, `${who}: the draw pile is in view`).toBeInViewport();
            const covered = await draw.evaluate((el) => {
                const r = el.getBoundingClientRect();
                const hit = document.elementFromPoint(r.left + r.width / 2, r.top + r.height / 2);
                return hit === null || !el.contains(hit);
            });
            expect(covered, `${who}: the draw pile is not under the hand`).toBe(false);
        }
        else {
            await expect(page.locator(".top-bar"), `${who}: the top bar is in view`)
            .toBeInViewport();
        }
        const where = await hand(page).evaluate((el) => {
            const r = el.getBoundingClientRect();
            return { top: r.top, bottom: r.bottom, viewport: window.innerHeight };
        });
        expect(where.top, `${who}: the hand's top is on screen`).toBeGreaterThanOrEqual(0);
        expect(where.bottom, `${who}: the hand ends on screen`)
        .toBeLessThanOrEqual(where.viewport + 0.5);
        expect(where.bottom, `${who}: the hand sits at the bottom`)
        .toBeGreaterThanOrEqual(where.viewport - 40);
    }
});


/** What one look at a picked-up card's targets found. */
interface TargetCheck {
    /** The targets on screen that the hand (or anything) covers, or too small. */
    readonly problems: ReadonlyArray<string>;
    /** How many lane targets were on screen and checked. */
    readonly lanes:    number;
    /**
     * False when there was nothing to check: the card was already put back
     * by the time the page was read (a new screen from the server drops a
     * pick; see `useSelection`), or it is the counter picked up in a hazard
     * window, which has a lane to play on and no Discard.
     */
    readonly checked:  boolean;
}


/**
 * Checks that the Discard button is on screen, on top at its centre and at
 * least 44 x 44 (unless the topmost lane is at the top of the screen, fully in view,
 * and Discard is the price of that), and that every lane button (the whole lane) has a part on
 * screen above the hand, at least 24 px high, that is on top at its centre.
 * One read of the page decides whether a card is still picked up
 * and checks it: the pick can be dropped between the caller seeing it and
 * this read (the robots' moves bring new screens, more often when the machine
 * is busy), and then the buttons are rightly gone; and a hazard window against
 * the player's team has no Discard (see below).
 * @param page - A phone with a card picked up
 * @returns What was found
 */
async function checkTargets(page: Page): Promise<TargetCheck> {
    return page.evaluate((min) => {
        const problems: Array<string> = [];
        let lanes = 0;
        if (document.querySelector(".hand [aria-pressed='true']") === null) {
            return { problems, lanes, checked: false };
        }
        const onTop = (b: Element): boolean => {
            const r = b.getBoundingClientRect();
            const hit = document.elementFromPoint(r.left + r.width / 2, r.top + r.height / 2);
            return hit !== null && b.contains(hit);
        };
        const discard = document.querySelector(".pile-target");
        if (discard === null) {
            // A hazard window against the player's team (the hazard banner)
            // allows no discard: the card picked up there is the counter,
            // played on the own lane, with nothing to check here.  The window can
            // open between the harness seeing it is the player's turn and
            // the pick; its length makes that likely only on a busy machine.
            if (document.querySelector(".hazard-banner") !== null) {
                return { problems, lanes, checked: false };
            }
            problems.push("no Discard button");
        }
        else {
            const r = discard.getBoundingClientRect();
            // On a short screen the lane comes first (see scrollToUncover): the
            // scroll stops 8 px short of the topmost lane leaving the screen, so
            // Discard may stay under the hand, but only once the lane is at the
            // top, fully in view; a lane lower down means it could scroll more.
            const boxes = [...document.querySelectorAll(".lane-target")]
            .map((l) => l.getBoundingClientRect());
            const first = boxes.sort((a, b) => a.top - b.top)[0];
            const handTopNow = document.querySelector(".hand")?.getBoundingClientRect().top ?? NaN;
            const laneInView = first !== undefined && first.top >= -0.5 && first.top <= 9 &&
                first.bottom <= handTopNow + 0.5;
            if ((r.top < 0 || r.bottom > window.innerHeight || !onTop(discard)) && !laneInView) {
                // Enough to tell a covered button from a scroll that did not happen.
                const handTop = document.querySelector(".hand")?.getBoundingClientRect().top ?? NaN;
                problems.push(`Discard is covered or off screen at ${r.top.toString()} ` +
                    `(hand top ${handTop.toString()}, scrolled ${window.scrollY.toString()} ` +
                    `of ${document.documentElement.scrollHeight.toString()})`);
            }
            if (r.width < min - 0.5 || r.height < min - 0.5) {
                problems.push(`Discard is ${r.width.toString()} x ${r.height.toString()}`);
            }
        }
        const handTop = document.querySelector(".hand")?.getBoundingClientRect().top ?? NaN;
        for (const lane of document.querySelectorAll(".lane-target")) {
            // A lane is the whole of its row: part of it may be scrolled off the
            // top, or be under the hand, and it still takes a tap in what shows.
            const r = lane.getBoundingClientRect();
            const top = Math.max(r.top, 0);
            const bottom = Math.min(r.bottom, handTop);
            lanes++;
            if (bottom - top < 24) {
                problems.push(`${lane.textContent} has ${(bottom - top).toString()} px in view`);
                continue;
            }
            const hit = document.elementFromPoint(r.left + r.width * 0.75, (top + bottom) / 2);
            if (hit === null || !lane.contains(hit)) {
                problems.push(`${lane.textContent} is covered at ${r.top.toString()}`);
            }
        }
        return { problems, lanes, checked: true };
    }, minTarget);
}


test("at 320 x 568 a picked-up card's Discard and lane buttons are never under the hand", async ({
    openPhone
}) => {
    // Three seats make three teams, the tallest table with lane buttons.
    const ann = await openPhone(smallPhone);
    await enterName(ann, "Ann");
    await createGame(ann);
    await fillWithRobots(ann, 3);
    await startGame(ann);
    await untilMyTurn(ann);

    // A dimmed card still answers a tap: it says why, and can be discarded.
    const dimmed = hand(ann).locator("button.card-button[aria-disabled='true']").first();
    await dimmed.tap({ force: true });
    await expect(ann.locator(".top-bar")).not.toHaveText(/^Your turn/u);
    await expect(ann.getByRole("button", { name: "Discard", exact: true })).toBeVisible();
    await dimmed.tap({ force: true });
    await expect(dimmed).toHaveAttribute("aria-pressed", "false");

    const problems: Array<string> = [];
    let picks = 0;
    let lanes = 0;
    let offers = 0;
    await playToGameOver(ann, "Ann", {
        onPicked: async (page) => {
            const found = await checkTargets(page);
            if (found.checked) {
                picks++;
            }
            lanes += found.lanes;
            problems.push(...found.problems);
        },
        // The offer sits at the top of the table, which a pick may have
        // scrolled away; it scrolls itself back into view.
        onOffer: async (page) => {
            offers++;
            // The offer lasts 1.5 s; one that ran out fails this step only.
            const top = await page.locator(".extension-offer").evaluate((el) => {
                return el.getBoundingClientRect().top;
            }, undefined, { timeout: 1000 });
            // Scrolled to the top gives a sub-pixel position, not exactly 0.
            if (top < -1) {
                problems.push(`the Extension offer is above the screen at ${top.toString()}`);
            }
        }
    });
    test.info().annotations.push({
        type:        "targets checked",
        description: `${picks.toString()} picks, ${lanes.toString()} lane buttons on screen, ` +
            `${offers.toString()} Extension offers`
    });
    expect(picks, "cards were picked up").toBeGreaterThan(5);
    expect(problems, "no target under the hand").toEqual([]);
});


test("the What's this? button takes no room until a keyboard focuses it", async ({
    openPhone
}) => {
    const ann = await openPhone(phone);
    await enterName(ann, "Ann");
    await createGame(ann);
    await fillWithRobots(ann, 3);
    await startGame(ann);
    await untilMyTurn(ann);

    const first = hand(ann).locator("button.card-button").first();
    await first.tap({ force: true });
    await expect(first).toHaveAttribute("aria-pressed", "true");

    const help = hand(ann).getByRole("button", { name: "What's this?" });
    const sizeOf = async (): Promise<{ width: number; height: number }> => help.evaluate((el) => {
        const r = el.getBoundingClientRect();
        return { width: r.width, height: r.height };
    });
    const hidden = await sizeOf();
    expect(hidden.width).toBeLessThanOrEqual(1);
    expect(hidden.height).toBeLessThanOrEqual(1);

    await help.focus();
    const shown = await sizeOf();
    expect(shown.width).toBeGreaterThanOrEqual(24);
    expect(shown.height).toBeGreaterThanOrEqual(24);
    const inside = await help.evaluate((el) => {
        const r = el.getBoundingClientRect();
        const h = el.closest(".hand")!.getBoundingClientRect();
        return r.top >= h.top && r.bottom <= h.bottom && r.left >= h.left && r.right <= h.right;
    });
    expect(inside, "the focused help button is inside the hand").toBe(true);
});


test("at 320 x 568 a long last move stays within its two reserved lines", async ({ openPhone }) => {
    const ann = await openPhone(smallPhone);
    await enterName(ann, "Ann");
    await createGame(ann);
    await fillWithRobots(ann, 3);
    await startGame(ann);

    // A third line would push the whole table down: the row is above it.
    const heights = await ann.evaluate(() => {
        const line = document.querySelector(".last-move")!;
        const kept = [...line.childNodes];
        const heightWith = (text: string): number => {
            // Keeps the 💬 the line starts with, which takes room too.
            line.replaceChildren(kept[0]!.cloneNode(true), text);
            return line.getBoundingClientRect().height;
        };
        const reserved = heightWith("Good luck!");
        const long = [
            "Sir Honks-a-Lot blocked Flat Tire with a Coup Fourre, playing Puncture Proof!",
            "Team 2 reached 700 miles. Baron von Beepington can stop or go for 1,000."
        ].map(heightWith);
        line.replaceChildren(...kept);
        return { reserved, long };
    });
    for (const height of heights.long) {
        expect(height, "a long move does not grow the box").toBeLessThanOrEqual(
            heights.reserved + 0.5
        );
    }
});
