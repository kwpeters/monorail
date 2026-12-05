import type { Page, Response } from "@playwright/test";
import { createGame, enterName, fillWithRobots, hand, startGame, untilMyTurn } from "./support/game.js";
import { expect, test } from "./support/fixtures.js";


/** What a test saw of a page's clips and errors. */
interface Watch {
    /** The URLs of every request for an MP3 clip, or for audio inlined as data. */
    requests:  Array<string>;
    /** Every response for an MP3 clip. */
    responses: Array<Response>;
    /** The text of every console error. */
    errors:    Array<string>;
}


const isClipUrl = (url: string): boolean => /\.mp3(?:\?|$)/u.test(url) || url.startsWith("data:audio");


/**
 * Starts recording a page's clip requests, clip responses and console errors.
 * @param page - The page to watch
 * @returns The record, which fills as the page runs
 */
function watch(page: Page): Watch {
    const seen: Watch = { requests: [], responses: [], errors: [] };
    page.on("request", (req) => {
        if (isClipUrl(req.url())) {
            seen.requests.push(req.url());
        }
    });
    page.on("response", (res) => {
        if (isClipUrl(res.url())) {
            seen.responses.push(res);
        }
    });
    page.on("console", (msg) => {
        if (msg.type() === "error") {
            seen.errors.push(msg.text());
        }
    });
    return seen;
}


/**
 * Opens a game with the organizer and one robot, at the table.
 * @param page - The organizer's phone, at name entry
 * @returns Once the table shows
 */
async function toTable(page: Page): Promise<void> {
    await enterName(page, "Ann");
    await createGame(page);
    await fillWithRobots(page, 2);
    await startGame(page);
}


/**
 * Chooses a sound mode in the table menu and closes the menu.
 * @param page - A phone at the table
 * @param mode - The mode's name in the menu
 * @returns Once the mode is checked and the menu is closed
 */
async function chooseMode(page: Page, mode: "Muted" | "Subtle" | "Full"): Promise<void> {
    await page.getByRole("button", { name: "Menu" }).tap();
    await page.getByRole("menuitemradio", { name: mode }).tap();
    await expect(page.getByRole("menuitemradio", { name: mode })).toHaveAttribute("aria-checked", "true");
    await page.keyboard.press("Escape");
    await expect(page.getByRole("menu")).toBeHidden();
}


/**
 * Plays one turn by discarding the first card.
 * @param page - A phone at the table
 * @returns Once the discard has been sent
 */
async function discardOne(page: Page): Promise<void> {
    await untilMyTurn(page);
    await hand(page).locator("button.card-button").first().tap({ force: true });
    const discard = page.getByRole("button", { name: "Discard", exact: true });
    await discard.tap();
    await expect(discard).toBeHidden();
}


test("loads no clip in subtle", async ({ openPhone }) => {
    const ann = await openPhone();
    const seen = watch(ann);
    await toTable(ann);
    await discardOne(ann);
    // The game goes on to the next turn, with the clips' time to arrive.
    await untilMyTurn(ann);
    expect(seen.requests, "no clip is requested").toEqual([]);
    expect(seen.errors, "no console error").toEqual([]);
});


test("loads every clip it requests, with status 200, in full", async ({ openPhone }) => {
    const ann = await openPhone();
    const seen = watch(ann);
    await toTable(ann);
    await chooseMode(ann, "Full");
    await discardOne(ann);
    // The clips are bundled as hashed files, but the smallest is inlined as
    // data, which is no network request: count only the network ones.
    await expect.poll(
        () => seen.responses.filter((r) => /\.mp3(?:\?|$)/u.test(r.url())).length,
        { message: "at least one clip is fetched over the network" }
    ).toBeGreaterThan(0);
    await untilMyTurn(ann);
    const statuses = seen.responses.map((r) => r.status());
    expect(statuses.length).toBeGreaterThan(0);
    expect(statuses.filter((s) => s !== 200), "every clip response is 200").toEqual([]);
    expect(seen.errors, "no console error").toEqual([]);
});


test("keeps playing when a clip is missing", async ({ openPhone }) => {
    const ann = await openPhone();
    const seen = watch(ann);
    // The first clip asked for gets a 404; the others come as usual.
    const missing: Array<string> = [];
    await ann.route(/\.mp3(?:\?|$)/u, async (route) => {
        if (missing.length === 0) {
            missing.push(route.request().url());
            await route.fulfill({ status: 404, body: "not found" });
        }
        else {
            await route.continue();
        }
    });
    await toTable(ann);
    await chooseMode(ann, "Full");
    await discardOne(ann);
    await expect.poll(() => missing.length, { message: "a clip is requested" }).toBe(1);
    // The game goes on: the next turn comes round, and the table still works.
    await untilMyTurn(ann);
    await expect(hand(ann)).toBeVisible();
    // The browser logs the 404 itself; nothing else may be an error (a page
    // error fails the test through the phone fixture).
    expect(seen.errors.filter((e) => !e.includes("404")), "no console error but the 404").toEqual([]);
});
