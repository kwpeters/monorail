import { createGame, enterName, joinGame } from "./support/game.js";
import { expect, test } from "./support/fixtures.js";
import { phone, smallPhone } from "./support/phones.js";


test.describe("game options", () => {


    test("sets the options in the waiting room and shows them to a joiner", async ({
        openPhone
    }) => {
        const ann = await openPhone(smallPhone);
        const bob = await openPhone(phone);
        await enterName(ann, "Ann");
        await enterName(bob, "Bob");
        // The options are not set in the lobby.
        await expect(ann.getByRole("checkbox")).toHaveCount(0);

        await createGame(ann);
        await joinGame(bob, "Ann");

        // Drawing from the discard pile is on by default; turning it off
        // leaves the replenishing on.
        await ann.getByRole("checkbox", { name: "Allow draw from discard pile" }).tap();
        await expect(bob.getByText("The discards refill the draw pile.", { exact: true }))
        .toBeVisible();
        await expect(bob.getByRole("checkbox")).toHaveCount(0);

        await ann.getByRole("button", { name: "Short", exact: true }).tap();
        await expect(bob.getByText("Short: play races until a team reaches 2,000 points"))
        .toBeVisible();

        const fits = await ann.evaluate(() => {
            return document.documentElement.scrollWidth <= document.documentElement.clientWidth;
        });
        expect(fits, "no horizontal overflow on the organizer's page").toBe(true);
    });


});
