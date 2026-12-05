import { NoneOption, Option, SomeOption } from "@repo/depot/option";
import { fireEvent, render, screen } from "@testing-library/react";
import { userEvent } from "@testing-library/user-event";
import type { ReactElement } from "react";
import { afterEach, describe, expect, it, vi } from "vitest";
import { createAudioEngine, type AudioEngine } from "../sound/audioEngine.mjs";
import { soundModeStorageKey } from "../sound/soundMode.mjs";
import { createFakeEngine, createMemoryStorage } from "../testing/fakeAudio.mjs";
import { TableMenu } from "./TableMenu.js";


function ui(
    onEndGame: Option<() => void>,
    engine: AudioEngine,
    hazard: boolean,
    underFinger: () => void
): ReactElement {
    return (
        <>
            <TableMenu engine={engine} onEndGame={onEndGame} hazard={hazard} />
            <button type="button" onClick={underFinger}>Elsewhere</button>
        </>
    );
}


function show(
    onEndGame: Option<() => void> = NoneOption.get(),
    engine: AudioEngine = createFakeEngine()
) {
    const underFinger = vi.fn();
    const rendered = render(ui(onEndGame, engine, false, underFinger));
    const hazard = (on: boolean): void => {
        rendered.rerender(ui(onEndGame, engine, on, underFinger));
    };
    return { ...rendered, engine, hazard, underFinger, user: userEvent.setup() };
}


function menuButton(): HTMLElement {
    return screen.getByRole("button", { name: "Menu" });
}


function items(): HTMLElement[] {
    const menu = screen.queryByRole("menu");
    return [...menu?.querySelectorAll<HTMLElement>("[role=menuitem], [role=menuitemradio]") ?? []];
}


function labels(): string[] {
    // The check mark of the current radio is decoration.
    return items().map((i) => i.textContent.replace("✓", ""));
}


afterEach(() => {
    vi.useRealTimers();
});


describe("TableMenu", () => {

    describe("the button", () => {

        it("is named Menu, announces a menu popup, and starts collapsed", () => {
            show();
            const button = menuButton();
            expect(button).toHaveAttribute("type", "button");
            expect(button).toHaveAttribute("aria-haspopup", "menu");
            expect(button).toHaveAttribute("aria-expanded", "false");
            expect(screen.queryByRole("menu")).not.toBeInTheDocument();
        });


        it("keeps its icon from screen readers", () => {
            show();
            expect(menuButton().querySelector("[aria-hidden='true']")).not.toBeNull();
        });


        it("opens the menu on a tap, leaving the focus on the button", async () => {
            const { user } = show();
            await user.click(menuButton());
            expect(menuButton()).toHaveAttribute("aria-expanded", "true");
            expect(screen.getByRole("menu", { name: "Menu" })).toBeInTheDocument();
            expect(menuButton()).toHaveFocus();
        });


        it("closes the menu on a second tap", async () => {
            const { user } = show();
            await user.click(menuButton());
            await user.click(menuButton());
            expect(screen.queryByRole("menu")).not.toBeInTheDocument();
            expect(menuButton()).toHaveAttribute("aria-expanded", "false");
        });


        it("opens on Enter and on Space, with the first item focused", async () => {
            for (const key of ["{Enter}", " "]) {
                const { user, unmount } = show();
                menuButton().focus();
                await user.keyboard(key);
                expect(screen.getAllByRole("menuitemradio")[0]).toHaveFocus();
                unmount();
            }
        });


        it("opens on the Down arrow, with the first item focused", async () => {
            const { user } = show();
            menuButton().focus();
            await user.keyboard("{ArrowDown}");
            expect(screen.getByRole("menu")).toBeInTheDocument();
            expect(screen.getAllByRole("menuitemradio")[0]).toHaveFocus();
        });

    });


    describe("the items", () => {

        it("are the three sound radios alone for a player who is not the organizer", async () => {
            const { user } = show();
            await user.click(menuButton());
            expect(labels()).toEqual(["\u{1F507}Muted", "\u{1F509}Subtle", "\u{1F50A}Full"]);
            expect(screen.queryAllByRole("menuitem")).toHaveLength(0);
        });


        it("add End game after the radios for the organizer", async () => {
            const { user } = show(new SomeOption(vi.fn()));
            await user.click(menuButton());
            expect(labels()).toEqual([
                "\u{1F507}Muted", "\u{1F509}Subtle", "\u{1F50A}Full", "End game"
            ]);
        });


        it("are not in the tab order, since the menu is one stop", async () => {
            const { user } = show(new SomeOption(vi.fn()));
            await user.click(menuButton());
            expect(items()).toHaveLength(4);
            for (const item of items()) {
                expect(item).toHaveAttribute("tabindex", "-1");
            }
        });


        it("take the arrow keys, Home and End across the radios, wrapping at both ends", async () => {
            const { user } = show(new SomeOption(vi.fn()));
            menuButton().focus();
            await user.keyboard("{Enter}");
            const [muted, subtle, full] = screen.getAllByRole("menuitemradio");
            const end = screen.getByRole("menuitem", { name: "End game" });
            expect(muted).toHaveFocus();
            await user.keyboard("{ArrowDown}");
            expect(subtle).toHaveFocus();
            await user.keyboard("{ArrowDown}");
            expect(full).toHaveFocus();
            await user.keyboard("{ArrowDown}");
            expect(end).toHaveFocus();
            await user.keyboard("{ArrowDown}");
            expect(muted).toHaveFocus();
            await user.keyboard("{ArrowUp}");
            expect(end).toHaveFocus();
            await user.keyboard("{ArrowUp}");
            expect(full).toHaveFocus();
            await user.keyboard("{Home}");
            expect(muted).toHaveFocus();
            await user.keyboard("{End}");
            expect(end).toHaveFocus();
        });


        it("take the focus from the button on the Down arrow once open", async () => {
            const { user } = show(new SomeOption(vi.fn()));
            await user.click(menuButton());
            await user.keyboard("{ArrowDown}");
            expect(screen.getAllByRole("menuitemradio")[0]).toHaveFocus();
        });

    });


    describe("a tap outside that closes it", () => {

        const elsewhere = (): HTMLElement => screen.getByRole("button", { name: "Elsewhere" });


        it("does nothing else: what was under the finger gets no click", async () => {
            const { user, underFinger } = show();
            await user.click(menuButton());
            await user.click(elsewhere());
            expect(screen.queryByRole("menu")).not.toBeInTheDocument();
            expect(underFinger).not.toHaveBeenCalled();
        });


        it("leaves the next tap alone", async () => {
            const { user, underFinger } = show();
            await user.click(menuButton());
            await user.click(elsewhere());
            await user.click(elsewhere());
            expect(underFinger).toHaveBeenCalledOnce();
        });


        it("swallows only its own click: a press that makes no click ends it", () => {
            const { underFinger } = show();
            fireEvent.click(menuButton());
            fireEvent.pointerDown(elsewhere());
            // A scroll that began there: the browser cancels the pointer and
            // makes no click.
            fireEvent.pointerCancel(elsewhere());
            fireEvent.click(elsewhere());
            expect(underFinger).toHaveBeenCalledOnce();
        });


        it("ends at the next press, so a later tap is never lost", () => {
            const { underFinger } = show();
            fireEvent.click(menuButton());
            fireEvent.pointerDown(elsewhere());
            fireEvent.pointerDown(elsewhere());
            fireEvent.click(elsewhere());
            expect(underFinger).toHaveBeenCalledOnce();
        });


        it("ends by itself after a moment (a long press makes its click much later)", () => {
            vi.useFakeTimers();
            const { underFinger } = show();
            fireEvent.click(menuButton());
            fireEvent.pointerDown(elsewhere());
            vi.advanceTimersByTime(500);
            fireEvent.click(elsewhere());
            expect(underFinger).toHaveBeenCalledOnce();
        });


        it("is not started by a press inside the menu", async () => {
            const { user, underFinger } = show();
            await user.click(menuButton());
            await user.click(screen.getByRole("menuitemradio", { name: "Full" }));
            await user.click(elsewhere());
            expect(underFinger).not.toHaveBeenCalled();
            await user.click(elsewhere());
            expect(underFinger).toHaveBeenCalledOnce();
        });

    });


    describe("the sound radios", () => {

        it("set the mode, persist it, and leave the menu open", async () => {
            const storage = createMemoryStorage();
            const engine = createAudioEngine({
                createContext: () => NoneOption.get(),
                storage
            });
            const { user } = show(NoneOption.get(), engine);
            await user.click(menuButton());
            await user.click(screen.getByRole("menuitemradio", { name: "Full" }));
            expect(engine.mode).toBe("full");
            expect(storage.items.get(soundModeStorageKey)).toBe("full");
            expect(screen.getByRole("menuitemradio", { name: "Full" }))
            .toHaveAttribute("aria-checked", "true");
            expect(screen.getByRole("menuitemradio", { name: "Subtle" }))
            .toHaveAttribute("aria-checked", "false");
            expect(screen.getByRole("menu")).toBeInTheDocument();
            await user.click(screen.getByRole("menuitemradio", { name: "Muted" }));
            expect(engine.muted).toBe(true);
            expect(screen.getByRole("menu")).toBeInTheDocument();
        });


        it("show the engine's mode when the menu opens again", async () => {
            const { user, engine } = show();
            await user.click(menuButton());
            await user.click(screen.getByRole("menuitemradio", { name: "Muted" }));
            await user.click(menuButton());
            await user.click(menuButton());
            expect(engine.muted).toBe(true);
            expect(screen.getByRole("menuitemradio", { name: "Muted" }))
            .toHaveAttribute("aria-checked", "true");
        });

    });


    describe("End game", () => {

        it("calls the action, closes the menu and gives the focus back to the button", async () => {
            const endGame = vi.fn();
            const { user } = show(new SomeOption(endGame));
            await user.click(menuButton());
            await user.click(screen.getByRole("menuitem", { name: "End game" }));
            expect(endGame).toHaveBeenCalledOnce();
            expect(screen.queryByRole("menu")).not.toBeInTheDocument();
            expect(menuButton()).toHaveFocus();
        });


        it("has the button focused when the action runs, so a dialog returns there", async () => {
            let focused: Element | null = null;
            const { user } = show(new SomeOption(() => {
                focused = document.activeElement;
            }));
            await user.click(menuButton());
            await user.click(screen.getByRole("menuitem", { name: "End game" }));
            expect(focused).toBe(menuButton());
        });

    });


    describe("closing", () => {

        it("happens on Escape, and the focus returns to the button", async () => {
            const { user } = show();
            menuButton().focus();
            await user.keyboard("{Enter}");
            await user.keyboard("{Escape}");
            expect(screen.queryByRole("menu")).not.toBeInTheDocument();
            expect(menuButton()).toHaveFocus();
            expect(menuButton()).toHaveAttribute("aria-expanded", "false");
        });


        it("happens on Escape pressed with the focus on the button", async () => {
            const { user } = show();
            await user.click(menuButton());
            await user.keyboard("{Escape}");
            expect(screen.queryByRole("menu")).not.toBeInTheDocument();
            expect(menuButton()).toHaveFocus();
        });


        it("happens on a tap outside", async () => {
            const { user } = show();
            await user.click(menuButton());
            await user.click(document.body);
            expect(screen.queryByRole("menu")).not.toBeInTheDocument();
        });


        it("happens on a press outside with no click after it (iOS, on plain text)", () => {
            show();
            fireEvent.click(menuButton());
            fireEvent.pointerDown(document.body);
            expect(screen.queryByRole("menu")).not.toBeInTheDocument();
        });


        it("happens on Escape wherever the focus is, and the focus returns to the button", async () => {
            const { user } = show();
            await user.click(menuButton());
            menuButton().blur();
            expect(document.body).toHaveFocus();
            await user.keyboard("{Escape}");
            expect(screen.queryByRole("menu")).not.toBeInTheDocument();
            expect(menuButton()).toHaveFocus();
        });


        it("happens when a hazard comes against the player's team", async () => {
            const { user, hazard } = show();
            await user.click(menuButton());
            hazard(true);
            expect(screen.queryByRole("menu")).not.toBeInTheDocument();
        });


        it("can still be opened while that hazard lasts, and stays open", async () => {
            const { user, hazard } = show();
            hazard(true);
            await user.click(menuButton());
            expect(screen.getByRole("menu")).toBeInTheDocument();
        });


        it("does not happen on a press inside the menu", async () => {
            const { user } = show();
            await user.click(menuButton());
            fireEvent.pointerDown(screen.getByRole("menu"));
            expect(screen.getByRole("menu")).toBeInTheDocument();
        });


        it("happens when Tab moves the focus out of it, and leaves the focus there", async () => {
            const { user } = show();
            menuButton().focus();
            await user.keyboard("{Enter}");
            await user.tab();
            expect(screen.getByRole("button", { name: "Elsewhere" })).toHaveFocus();
            expect(screen.queryByRole("menu")).not.toBeInTheDocument();
        });

    });

});
