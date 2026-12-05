import { SomeOption } from "@repo/depot/option";
import { render, screen } from "@testing-library/react";
import { userEvent } from "@testing-library/user-event";
import { describe, expect, it, vi } from "vitest";
import { createFakeAudio, createMemoryStorage } from "../testing/fakeAudio.mjs";
import { createAudioEngine, type AudioContextLike } from "./audioEngine.mjs";
import { SoundModeButton } from "./SoundModeButton.js";
import { soundModeStorageKey } from "./soundMode.mjs";


function show(initial: Record<string, string> = {}) {
    const audio = createFakeAudio();
    const storage = createMemoryStorage(initial);
    const createContext = vi.fn(() => new SomeOption<AudioContextLike>(audio.context));
    const engine = createAudioEngine({ createContext, storage });
    return { ...render(<SoundModeButton engine={engine} />), engine, storage, createContext };
}


describe("SoundModeButton", () => {

    it("names the mode and what a press does, for each of the three modes", () => {
        const names = {
            muted:  "Sound: Muted. Press for Subtle.",
            subtle: "Sound: Subtle. Press for Full.",
            full:   "Sound: Full. Press to mute."
        };
        for (const [mode, name] of Object.entries(names)) {
            const { unmount } = show({ [soundModeStorageKey]: mode });
            expect(screen.getByRole("button", { name })).toHaveClass("button", "mute-button");
            unmount();
        }
    });


    it("cycles Muted, Subtle, Full, Muted, and stores each", async () => {
        const user = userEvent.setup();
        const { engine, storage } = show({ [soundModeStorageKey]: "muted" });
        for (const [name, next] of [
            ["Sound: Muted. Press for Subtle.", "subtle"],
            ["Sound: Subtle. Press for Full.", "full"],
            ["Sound: Full. Press to mute.", "muted"]
        ] as const) {
            await user.click(screen.getByRole("button", { name }));
            expect(engine.mode).toBe(next);
            expect(storage.items.get(soundModeStorageKey)).toBe(next);
        }
        expect(screen.getByRole("button", { name: "Sound: Muted. Press for Subtle." }))
        .toBeInTheDocument();
    });


    it("has no aria-pressed, since its name already says what a press does", async () => {
        const user = userEvent.setup();
        show();
        const button = screen.getByRole("button");
        expect(button).not.toHaveAttribute("aria-pressed");
        await user.click(button);
        expect(button).not.toHaveAttribute("aria-pressed");
    });


    it("keeps the icon of each mode from screen readers", async () => {
        const user = userEvent.setup();
        show({ [soundModeStorageKey]: "muted" });
        const button = screen.getByRole("button");
        const icons: (string | null)[] = [];
        for (let i = 0; i < 3; i += 1) {
            const icon = button.querySelector("[aria-hidden='true']");
            icons.push(icon?.textContent ?? null);
            await user.click(button);
        }
        expect(icons).toEqual(["\u{1F507}", "\u{1F509}", "\u{1F50A}"]);
    });


    it("is the first gesture: it unlocks the audio", async () => {
        const user = userEvent.setup();
        const { createContext, engine } = show();
        expect(createContext).not.toHaveBeenCalled();
        await user.click(screen.getByRole("button"));
        expect(createContext).toHaveBeenCalledOnce();
        expect(engine.unlocked).toBe(true);
    });


    it("works from the keyboard", async () => {
        const user = userEvent.setup();
        const { engine } = show();
        await user.tab();
        await user.keyboard("{Enter}");
        expect(engine.mode).toBe("full");
        await user.keyboard(" ");
        expect(engine.mode).toBe("muted");
    });

});
