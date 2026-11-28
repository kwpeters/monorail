import {
    createGame, enterName, fillWithRobots, hand, startGame
} from "./support/game.js";
import { expect, test } from "./support/fixtures.js";


test("asks for a draw at the start of a turn and draws on a tap", async ({ openPhone }) => {
    const ann = await openPhone();
    await enterName(ann, "Ann");
    await createGame(ann);
    await fillWithRobots(ann, 2);
    await startGame(ann);

    // The seats are drawn at random: the robot may move first.
    const bar = ann.locator(".top-bar");
    await expect(bar).toHaveText("Your turn: draw a card", { timeout: 20_000 });
    const cards = hand(ann).locator("button.card-button");
    await expect(cards).toHaveCount(6);
    for (const card of await cards.all()) {
        await expect(card).toHaveAttribute("aria-disabled", "true");
    }
    const pile = ann.getByRole("button", { name: /^Draw a card/u });
    await expect(pile).toBeVisible();

    await pile.tap();
    await expect(bar).toHaveText("Your turn: play or discard a card");
    await expect(cards).toHaveCount(7);
});
