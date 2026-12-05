import { describe, expect, it } from "vitest";
import { createMemoryStorage } from "../testing/fakeAudio.mjs";
import {
    legacyMuteStorageKey, readSoundMode, soundModeSchema, soundModeStorageKey
} from "./soundMode.mjs";


describe("soundMode", () => {

    describe("soundModeSchema", () => {

        it("accepts exactly muted, subtle and full", () => {
            expect(soundModeSchema.options).toEqual(["muted", "subtle", "full"]);
        });

    });


    describe("readSoundMode", () => {

        it("gives subtle when nothing is stored", () => {
            expect(readSoundMode(createMemoryStorage())).toBe("subtle");
        });


        it("gives back each mode stored under the new key", () => {
            for (const mode of ["muted", "subtle", "full"] as const) {
                const storage = createMemoryStorage({ [soundModeStorageKey]: mode });
                expect(readSoundMode(storage)).toBe(mode);
            }
        });


        it("gives muted for the legacy key alone holding true", () => {
            expect(readSoundMode(createMemoryStorage({ [legacyMuteStorageKey]: "true" })))
            .toBe("muted");
        });


        it("gives subtle for a legacy false or a corrupt legacy value", () => {
            for (const legacy of ["false", "", "yes", "TRUE", "1"]) {
                expect(readSoundMode(createMemoryStorage({ [legacyMuteStorageKey]: legacy })))
                .toBe("subtle");
            }
        });


        it("gives subtle for a corrupt new value with no legacy value", () => {
            for (const corrupt of ["", "loud", "FULL", "true", "{\"mode\":\"full\"}"]) {
                expect(readSoundMode(createMemoryStorage({ [soundModeStorageKey]: corrupt })))
                .toBe("subtle");
            }
        });


        it("lets the new key win over the legacy key", () => {
            const storage = createMemoryStorage({
                [soundModeStorageKey]:  "full",
                [legacyMuteStorageKey]: "true"
            });
            expect(readSoundMode(storage)).toBe("full");
        });


        it("gives subtle when getItem throws", () => {
            const storage = {
                getItem: (): string | null => {
                    throw new Error("denied");
                }
            };
            expect(readSoundMode(storage)).toBe("subtle");
        });

    });

});
