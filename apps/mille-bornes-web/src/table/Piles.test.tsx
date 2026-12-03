import { NoneOption, SomeOption } from "@repo/depot/option";
import { Card } from "@repo/mille-bornes-core/card";
import { fireEvent, render, screen, within } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";
import { Piles, type PilesProps } from "./Piles.js";


const none = NoneOption.get();


function showPiles(props: Partial<PilesProps> = {}) {
    return render(
        <Piles
            drawPileCount={10}
            discardTop={none}
            onDiscard={none}
            onDraw={none}
            onTakeDiscard={none}
            drawStep={false}
            {...props}
        />
    );
}


describe("Piles", () => {

    describe("the draw pile", () => {

        it("shows the count and says it in its label", () => {
            showPiles({ drawPileCount: 62 });
            const pile = screen.getByRole("img", { name: "Draw pile, 62 cards" });
            expect(pile).toHaveTextContent("62");
            expect(pile).toHaveAttribute("data-anim-anchor", "draw-pile");
        });


        it("says one card in the singular", () => {
            showPiles({ drawPileCount: 1 });
            expect(screen.getByRole("img", { name: "Draw pile, 1 card" })).toBeInTheDocument();
        });

    });


    describe("the discard pile", () => {

        it("shows an empty state when nothing was discarded", () => {
            showPiles();
            const pile = screen.getByRole("group", { name: "Discard pile, empty" });
            expect(pile).toHaveTextContent("Discard");
            expect(pile).toHaveAttribute("data-anim-anchor", "discard-pile");
            expect(pile.querySelector("[data-card]")).toBeNull();
        });


        it("shows the top card face", () => {
            showPiles({ discardTop: new SomeOption(Card.roll) });
            const pile = screen.getByRole("group", { name: "Discard pile" });
            expect(within(pile).getByText("Roll")).toBeInTheDocument();
            expect(pile.querySelector("[data-card]")).toHaveAttribute("data-card", "Roll");
            expect(within(pile).queryByRole("button")).not.toBeInTheDocument();
        });


        it("becomes a Discard target while a card is picked up", () => {
            const onDiscard = vi.fn();
            render(
                <Piles
                    drawPileCount={10}
                    discardTop={new SomeOption(Card.roll)}
                    onDiscard={new SomeOption(onDiscard)}
                    onDraw={none}
                    onTakeDiscard={none}
                    drawStep={false}
                />
            );
            const pile = screen.getByRole("group", { name: "Discard pile" });
            expect(pile).toHaveClass("targeted");
            fireEvent.click(within(pile).getByRole("button", { name: "Discard" }));
            expect(onDiscard).toHaveBeenCalledOnce();
        });


        it("has one Discard button, the whole pile, with its label beside it", () => {
            const onDiscard = vi.fn();
            render(
                <Piles
                    drawPileCount={10}
                    discardTop={new SomeOption(Card.roll)}
                    onDiscard={new SomeOption(onDiscard)}
                    onDraw={none}
                    onTakeDiscard={none}
                    drawStep={false}
                />
            );
            const pile = screen.getByRole("group", { name: "Discard pile" });
            const button = within(pile).getByRole("button", { name: "Discard" });
            expect(button).toHaveClass("pile-target");
            expect(button).toHaveTextContent(/^Discard$/u);
            const label = button.querySelector(".pile-target-label");
            expect(label).not.toBeNull();
            // A tap on the label is a tap on the button.
            fireEvent.click(label!);
            expect(onDiscard).toHaveBeenCalledOnce();
        });

    });


    describe("in a draw step", () => {

        it("makes the draw pile a button in the viewer's draw step", () => {
            const onDraw = vi.fn();
            showPiles({ drawPileCount: 37, onDraw: new SomeOption(onDraw), drawStep: true });
            const pile = screen.getByRole("button", { name: "Draw a card, 37 left" });
            expect(pile).toHaveClass("pile", "draw");
            expect(pile).toHaveTextContent("37");
            expect(pile).toHaveAttribute("data-anim-anchor", "draw-pile");
            fireEvent.click(pile);
            expect(onDraw).toHaveBeenCalledOnce();
        });


        it("makes the discard pile a button that names its top card", () => {
            const onTakeDiscard = vi.fn();
            showPiles({
                discardTop:    new SomeOption(Card.roll),
                onDraw:        new SomeOption(vi.fn()),
                onTakeDiscard: new SomeOption(onTakeDiscard),
                drawStep:      true,
            });
            const pile = screen.getByRole("button", { name: "Take Roll from the discard pile" });
            expect(pile).toHaveAttribute("data-anim-anchor", "discard-pile");
            expect(pile.querySelector("[data-card]")).toHaveAttribute("data-card", "Roll");
            fireEvent.click(pile);
            expect(onTakeDiscard).toHaveBeenCalledOnce();
        });


        it("shows an empty discard pile dimmed, not as a button, in a draw step", () => {
            showPiles({ onDraw: new SomeOption(vi.fn()), drawStep: true });
            const pile = screen.getByRole("group", { name: "Discard pile, empty" });
            expect(pile).toHaveClass("dimmed");
            expect(pile).toHaveAttribute("data-anim-anchor", "discard-pile");
            expect(screen.getAllByRole("button")).toHaveLength(1);
        });


        it("has no pile buttons outside the draw step", () => {
            showPiles({ discardTop: new SomeOption(Card.roll) });
            expect(screen.queryByRole("button")).not.toBeInTheDocument();
            expect(screen.getByRole("group", { name: "Discard pile" })).not.toHaveClass("dimmed");
            expect(screen.getByRole("img", { name: "Draw pile, 10 cards" })).toBeInTheDocument();
        });

    });

});
