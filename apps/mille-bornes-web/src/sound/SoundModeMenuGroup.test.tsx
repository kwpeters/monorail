import { SomeOption } from "@repo/depot/option";
import { render, screen } from "@testing-library/react";
import { userEvent } from "@testing-library/user-event";
import { describe, expect, it, vi } from "vitest";
import { createFakeAudio, createMemoryStorage } from "../testing/fakeAudio.mjs";
import { createAudioEngine, type AudioContextLike } from "./audioEngine.mjs";
import { SoundModeMenuGroup } from "./SoundModeMenuGroup.js";
import { soundModeStorageKey } from "./soundMode.mjs";


function show() {
    const storage = createMemoryStorage();
    const createContext = vi.fn(() => new SomeOption<AudioContextLike>(createFakeAudio().context));
    const engine = createAudioEngine({ createContext, storage });
    return { ...render(<SoundModeMenuGroup engine={engine} />), engine, storage, createContext };
}


const check = "✓";


function checked(): string[] {
    return screen.getAllByRole("menuitemradio")
    .filter((r) => r.getAttribute("aria-checked") === "true")
    .map((r) => r.textContent.replace(check, ""));
}


// The radios that show a check mark.
function withCheckMark(): string[] {
    return screen.getAllByRole("menuitemradio")
    .filter((r) => r.textContent.includes(check))
    .map((r) => r.textContent.replace(check, ""));
}


describe("SoundModeMenuGroup", () => {

    it("is a group named Sound", () => {
        show();
        expect(screen.getByRole("group", { name: "Sound" })).toBeInTheDocument();
    });


    it("has three radios, out of the tab order, with the current mode checked", () => {
        show();
        const radios = screen.getAllByRole("menuitemradio");
        expect(radios.map((r) => r.textContent.replace(check, ""))).toEqual([
            "\u{1F507}Muted", "\u{1F509}Subtle", "\u{1F50A}Full"
        ]);
        expect(screen.getByRole("menuitemradio", { name: "Subtle" })).toBeInTheDocument();
        for (const radio of radios) {
            expect(radio).toHaveAttribute("tabindex", "-1");
            expect(radio).toHaveClass("menu-item");
            expect(radio.querySelector("[aria-hidden='true']")).not.toBeNull();
        }
        expect(checked()).toEqual(["\u{1F509}Subtle"]);
    });


    it("sets the mode on a press, stores it and moves aria-checked", async () => {
        const user = userEvent.setup();
        const { engine, storage } = show();
        await user.click(screen.getByRole("menuitemradio", { name: "Full" }));
        expect(engine.mode).toBe("full");
        expect(storage.items.get(soundModeStorageKey)).toBe("full");
        expect(checked()).toEqual(["\u{1F50A}Full"]);
        await user.click(screen.getByRole("menuitemradio", { name: "Muted" }));
        expect(engine.mode).toBe("muted");
        expect(checked()).toEqual(["\u{1F507}Muted"]);
    });


    it("shows a hidden check mark in the checked radio only, and it moves on a press", async () => {
        const user = userEvent.setup();
        show();
        const marks = (): Element[] => [...document.querySelectorAll("[role=menuitemradio] *")]
        .filter((el) => el.textContent === check);
        expect(withCheckMark()).toEqual(["\u{1F509}Subtle"]);
        expect(marks()).toHaveLength(1);
        expect(marks()[0]).toHaveAttribute("aria-hidden", "true");
        expect(marks()[0]?.closest("[role=menuitemradio]")).toHaveAttribute("aria-checked", "true");
        await user.click(screen.getByRole("menuitemradio", { name: "Full" }));
        expect(withCheckMark()).toEqual(["\u{1F50A}Full"]);
        expect(marks()).toHaveLength(1);
    });


    it("is the first gesture: a press unlocks the audio", async () => {
        const user = userEvent.setup();
        const { createContext, engine } = show();
        expect(createContext).not.toHaveBeenCalled();
        await user.click(screen.getByRole("menuitemradio", { name: "Muted" }));
        expect(createContext).toHaveBeenCalledOnce();
        expect(engine.unlocked).toBe(true);
    });

});
