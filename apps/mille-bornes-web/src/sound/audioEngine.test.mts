import { NoneOption, SomeOption } from "@repo/depot/option";
import { describe, expect, it, vi } from "vitest";
import {
    createFakeAudio, createFakeClipFetch, createMemoryStorage
} from "../testing/fakeAudio.mjs";
import {
    createAudioEngine, maxLoopSeconds, maxSimultaneousSounds, type AudioContextLike
} from "./audioEngine.mjs";
import { clipManifest, clipNames } from "./clips.mjs";
import { soundPack, type SoundName } from "./soundPack.mjs";
import { legacyMuteStorageKey, soundModeStorageKey } from "./soundMode.mjs";


function engineWith(
    audio = createFakeAudio(),
    initial: Record<string, string> = {},
    clips = createFakeClipFetch()
) {
    const storage = createMemoryStorage(initial);
    const createContext = vi.fn(() => new SomeOption<AudioContextLike>(audio.context));
    const engine = createAudioEngine({ createContext, storage, fetchClip: clips.fetchClip });
    return { engine, audio, storage, createContext, clips };
}


const full = { [soundModeStorageKey]: "full" };


// Lets every fetch and decode that can finish do so.
function settle(): Promise<void> {
    return new Promise((resolve) => {
        setTimeout(resolve, 0);
    });
}


// An unlocked engine in full mode whose clips have all loaded (or failed).
async function loadedEngine(clips = createFakeClipFetch(), audio = createFakeAudio()) {
    const made = engineWith(audio, full, clips);
    made.engine.unlock();
    await settle();
    return made;
}


// How long a sound's tones last, in milliseconds.
function tonesMs(name: SoundName): number {
    return Math.max(...soundPack[name].map((t) => t.delayMs + t.ms));
}


describe("createAudioEngine", () => {

    describe("unlock", () => {

        it("makes no context until it is called, and only one however often", () => {
            const { engine, createContext } = engineWith();
            expect(createContext).not.toHaveBeenCalled();
            expect(engine.unlocked).toBe(false);
            engine.unlock();
            engine.unlock();
            expect(createContext).toHaveBeenCalledOnce();
            expect(engine.unlocked).toBe(true);
        });


        it("resumes a suspended context and plays once it is running", async () => {
            const { engine, audio } = engineWith(createFakeAudio("suspended"));
            engine.unlock();
            expect(audio.resume).toHaveBeenCalledOnce();
            expect(engine.unlocked).toBe(false);
            engine.play("drive");
            expect(audio.oscillators).toHaveLength(0);
            await Promise.resolve();
            expect(engine.unlocked).toBe(true);
            engine.play("drive");
            expect(audio.oscillators.length).toBeGreaterThan(0);
        });


        it("never throws when there is no context", () => {
            const engine = createAudioEngine({
                createContext: () => NoneOption.get(),
                storage:       createMemoryStorage()
            });
            expect(() => engine.unlock()).not.toThrow();
            expect(() => engine.play("honk")).not.toThrow();
            expect(engine.unlocked).toBe(false);
        });


        it("never throws when making the context throws", () => {
            const createContext = vi.fn((): never => {
                throw new Error("no AudioContext");
            });
            const engine = createAudioEngine({ createContext, storage: createMemoryStorage() });
            expect(() => engine.unlock()).not.toThrow();
            expect(() => engine.play("honk")).not.toThrow();
            expect(engine.unlocked).toBe(false);
        });


        it("never throws when resume() rejects or throws, and play stays a no-op", async () => {
            for (const resume of [
                () => Promise.reject(new Error("blocked")),
                (): Promise<void> => {
                    throw new Error("sync");
                }
            ]) {
                const audio = createFakeAudio("suspended", resume);
                const { engine } = engineWith(audio);
                expect(() => engine.unlock()).not.toThrow();
                await Promise.resolve();
                expect(() => engine.play("drive")).not.toThrow();
                expect(audio.oscillators).toHaveLength(0);
                expect(engine.unlocked).toBe(false);
            }
        });


        it("prepares the session on each unlock until it reports done, before the context", () => {
            const order: string[] = [];
            const results = [false, false, true];
            const prepareSession = vi.fn(() => {
                order.push("prepare");
                return results.shift() ?? true;
            });
            const createContext = vi.fn(() => {
                order.push("context");
                return new SomeOption<AudioContextLike>(createFakeAudio().context);
            });
            const engine = createAudioEngine({
                createContext,
                storage: createMemoryStorage(),
                prepareSession
            });
            expect(prepareSession).not.toHaveBeenCalled();
            for (let i = 0; i < 6; i++) {
                engine.unlock();
            }
            expect(prepareSession).toHaveBeenCalledTimes(3);
            expect(order.slice(0, 2)).toEqual(["prepare", "context"]);
        });


        it("retries a throwing prepareSession, and still makes and resumes the context", () => {
            const audio = createFakeAudio("suspended");
            const prepareSession = vi.fn((): boolean => {
                throw new Error("no session");
            });
            const engine = createAudioEngine({
                createContext: () => new SomeOption<AudioContextLike>(audio.context),
                storage:       createMemoryStorage(),
                prepareSession
            });
            expect(() => engine.unlock()).not.toThrow();
            expect(() => engine.unlock()).not.toThrow();
            expect(audio.resume).toHaveBeenCalled();
            expect(prepareSession).toHaveBeenCalledTimes(2);
        });


        it("tries again on the next gesture after a failed resume", async () => {
            let allow = false;
            const audio = createFakeAudio("suspended", () => {
                if (!allow) {
                    return Promise.reject(new Error("blocked"));
                }
                audio.setState("running");
                return Promise.resolve();
            });
            const { engine } = engineWith(audio);
            engine.unlock();
            await Promise.resolve();
            allow = true;
            engine.unlock();
            await Promise.resolve();
            engine.play("drive");
            expect(audio.oscillators.length).toBeGreaterThan(0);
        });

    });


    describe("play", () => {

        it("does nothing before unlock", () => {
            const { engine, audio, createContext } = engineWith();
            engine.play("drive");
            expect(audio.oscillators).toHaveLength(0);
            expect(createContext).not.toHaveBeenCalled();
        });


        it("schedules one oscillator per tone, with the tone's wave, pitch and timing", () => {
            const { engine, audio } = engineWith();
            engine.unlock();
            engine.play("hazard");
            const tones = soundPack.hazard;
            expect(audio.oscillators).toHaveLength(tones.length);
            tones.forEach((t, i) => {
                const osc = audio.oscillators[i]!;
                expect(osc.type).toBe(t.wave);
                expect(osc.hz).toEqual([t.hz]);
                expect(osc.slides).toEqual(t.slideToHz === undefined ? [] : [t.slideToHz]);
                // The fake clock reads 10 s.
                expect(osc.startedAt).toEqual([10 + t.delayMs / 1000]);
                expect(osc.stoppedAt[0]).toBeGreaterThan(10 + (t.delayMs + t.ms) / 1000 - 0.001);
                expect(osc.connected).toBe(true);
            });
        });


        it("schedules every sound of the pack", () => {
            const { engine, audio } = engineWith();
            engine.unlock();
            for (const [name, tones] of Object.entries(soundPack)) {
                const before = audio.oscillators.length;
                engine.play(name as keyof typeof soundPack);
                expect(audio.oscillators.length - before).toBe(tones.length);
                audio.endAll();
            }
        });


        it("schedules nothing while muted, and again after unmuting", () => {
            const { engine, audio } = engineWith();
            engine.unlock();
            engine.setMode("muted");
            engine.play("drive");
            expect(audio.oscillators).toHaveLength(0);
            engine.setMode("subtle");
            engine.play("drive");
            expect(audio.oscillators.length).toBeGreaterThan(0);
        });


        it("gives every tone an attack from silence and a release to silence", () => {
            const { engine, audio } = engineWith();
            engine.unlock();
            for (const [name, tones] of Object.entries(soundPack)) {
                const first = audio.oscillators.length;
                engine.play(name as keyof typeof soundPack);
                tones.forEach((tone, i) => {
                    const calls = audio.gains[first + i]!;
                    const osc = audio.oscillators[first + i]!;
                    const start = 10 + tone.delayMs / 1000;
                    const end = start + tone.ms / 1000;
                    const [set, attack, release] = calls;
                    expect(calls).toHaveLength(3);
                    // Starts silent at the note's start.
                    expect(set).toMatchObject({ kind: "set", time: start });
                    expect(set!.value).toBeLessThanOrEqual(0.001);
                    // Ramps to the peak within the attack window (15 ms at most).
                    expect(attack).toMatchObject({ kind: "linear", value: tone.peak });
                    expect(attack!.time).toBeGreaterThan(start);
                    expect(attack!.time - start).toBeLessThanOrEqual(0.015);
                    // Fades to near silence before the oscillator stops.
                    expect(release).toMatchObject({ kind: "exponential", time: end });
                    expect(release!.value).toBeGreaterThan(0);
                    expect(release!.value).toBeLessThanOrEqual(0.001);
                    expect(osc.stoppedAt[0]).toBeGreaterThan(release!.time);
                    for (const call of calls) {
                        expect(call.value).toBeLessThanOrEqual(1);
                        expect(call.value).toBeGreaterThanOrEqual(0);
                    }
                });
                audio.endAll();
            }
        });


        it("releases the nodes of a sound once its oscillators end", () => {
            const { engine, audio } = engineWith();
            engine.unlock();
            engine.play("yourTurn");
            expect(audio.oscillators.every((o) => o.disconnects === 0)).toBe(true);
            audio.endAll();
            expect(audio.oscillators.every((o) => o.disconnects > 0)).toBe(true);
        });


        it("never throws when the context fails to build a node", () => {
            const audio = createFakeAudio();
            audio.context.createOscillator = () => {
                throw new Error("out of nodes");
            };
            const { engine } = engineWith(audio);
            engine.unlock();
            expect(() => engine.play("drive")).not.toThrow();
            // The failed sound does not hold a slot.
            const working = createFakeAudio();
            audio.context.createOscillator = () => working.context.createOscillator();
            expect(() => engine.play("drive")).not.toThrow();
        });


        it("starts nothing when the context was closed or interrupted", () => {
            const { engine, audio } = engineWith();
            engine.unlock();
            audio.setState("interrupted");
            engine.play("drive");
            expect(audio.oscillators).toHaveLength(0);
        });


        it("drops the oldest sound when too many play at once", () => {
            const { engine, audio } = engineWith();
            engine.unlock();
            const tones = soundPack.discard.length;
            for (let i = 0; i < maxSimultaneousSounds + 3; i++) {
                engine.play("discard");
            }
            expect(audio.oscillators).toHaveLength((maxSimultaneousSounds + 3) * tones);
            const stopped = audio.oscillators.filter((o) => o.stoppedAt.length > 1);
            // The three oldest were cut short (stop() called again, at once).
            expect(stopped).toHaveLength(3 * tones);
            expect(audio.oscillators.slice(0, 3 * tones)).toEqual(stopped);
        });


        it("makes room again as sounds end", () => {
            const { engine, audio } = engineWith();
            engine.unlock();
            for (let i = 0; i < maxSimultaneousSounds; i++) {
                engine.play("discard");
            }
            audio.endAll();
            engine.play("discard");
            expect(audio.oscillators.filter((o) => o.stoppedAt.length > 1)).toHaveLength(0);
        });

    });


    describe("mode", () => {

        it("starts in the stored mode", () => {
            for (const mode of ["muted", "subtle", "full"] as const) {
                const initial = { [soundModeStorageKey]: mode };
                expect(engineWith(createFakeAudio(), initial).engine.mode).toBe(mode);
            }
            expect(engineWith().engine.mode).toBe("subtle");
        });


        it("starts muted when only the legacy mute key says so", () => {
            const { engine } = engineWith(createFakeAudio(), { [legacyMuteStorageKey]: "true" });
            expect(engine.mode).toBe("muted");
        });


        it("setMode stores the mode under soundModeStorageKey", () => {
            const { engine, storage } = engineWith();
            engine.setMode("full");
            expect(engine.mode).toBe("full");
            expect(storage.items.get(soundModeStorageKey)).toBe("full");
            const next = createAudioEngine({ createContext: () => NoneOption.get(), storage });
            expect(next.mode).toBe("full");
            engine.setMode("muted");
            expect(storage.items.get(soundModeStorageKey)).toBe("muted");
            expect(storage.items.size).toBe(1);
        });


        it("switching to muted cuts running sounds and play is a no-op", () => {
            const { engine, audio } = engineWith();
            engine.unlock();
            engine.play("coupFourre");
            engine.play("hazard");
            const scheduled = audio.oscillators.length;
            expect(audio.oscillators.every((o) => o.stoppedAt.length === 1)).toBe(true);
            engine.setMode("muted");
            expect(audio.oscillators).toHaveLength(scheduled);
            // Each was stopped at once (a second stop call) and disconnected.
            expect(audio.oscillators.every((o) => o.stoppedAt.length === 2)).toBe(true);
            expect(audio.oscillators.every((o) => o.disconnects > 0)).toBe(true);
            // The browser then fires `ended`: releasing twice is harmless.
            expect(() => audio.endAll()).not.toThrow();
            expect(audio.oscillators.every((o) => o.disconnects === 1)).toBe(true);
            engine.play("drive");
            expect(audio.oscillators).toHaveLength(scheduled);
            // Muting again, or leaving muted, stops nothing more.
            engine.setMode("muted");
            engine.setMode("subtle");
            expect(audio.oscillators.every((o) => o.stoppedAt.length === 2)).toBe(true);
        });


        it("switching from muted to subtle plays again", () => {
            const { engine, audio } = engineWith(createFakeAudio(), {
                [soundModeStorageKey]: "muted"
            });
            engine.unlock();
            engine.play("drive");
            expect(audio.oscillators).toHaveLength(0);
            engine.setMode("subtle");
            engine.play("drive");
            expect(audio.oscillators.length).toBeGreaterThan(0);
        });


        it("a storage that throws still lets setMode change the mode for this visit", () => {
            const storage = {
                getItem: (): string | null => {
                    throw new Error("denied");
                },
                setItem: (): void => {
                    throw new Error("denied");
                }
            };
            const engine = createAudioEngine({ createContext: () => NoneOption.get(), storage });
            expect(engine.mode).toBe("subtle");
            expect(() => engine.setMode("muted")).not.toThrow();
            expect(engine.mode).toBe("muted");
            expect(() => engine.setMode("full")).not.toThrow();
            expect(engine.mode).toBe("full");
        });


        it("muted is true only in the muted mode", () => {
            const { engine } = engineWith();
            for (const mode of ["muted", "subtle", "full"] as const) {
                engine.setMode(mode);
                expect(engine.muted).toBe(mode === "muted");
            }
        });


        it("switching to subtle stops a running loop; switching to muted stops a sequence in flight", async () => {
            const { engine, audio } = await loadedEngine();
            engine.play("windowClock");
            engine.play("honk");
            const [clock, horn] = audio.sources;
            engine.setMode("subtle");
            // Stopped at once: a second stop() after the 15 s safety net.
            expect(clock!.stoppedAt).toHaveLength(2);
            expect(clock!.disconnects).toBe(1);
            expect(horn!.stoppedAt).toHaveLength(0);
            engine.setMode("full");
            engine.play("coupFourre");
            const pair = audio.sources.slice(2);
            expect(pair).toHaveLength(2);
            engine.setMode("muted");
            expect(pair.every((s) => s.stoppedAt.length === 1 && s.disconnects === 1)).toBe(true);
        });

    });


    describe("play in full", () => {

        it("plays a clip through a buffer source once it has loaded in full", async () => {
            const { engine, audio, clips } = await loadedEngine();
            engine.play("honk");
            expect(audio.oscillators).toHaveLength(0);
            expect(audio.sources).toHaveLength(1);
            const source = audio.sources[0]!;
            expect(clips.clipOf(source.buffer)).toBe("horn");
            expect(source.loop).toBe(false);
            // The fake clock reads 10 s.
            expect(source.startedAt).toEqual([10]);
            expect(source.stoppedAt).toEqual([]);
            expect(source.connected).toBe(true);
            expect(audio.gains.at(-1)).toEqual([
                { kind: "set", value: clipManifest.horn.gain, time: 10 }
            ]);
            audio.endAll();
            expect(source.disconnects).toBe(1);
        });


        it("plays the fallback tones while the clip is still loading, and starts loading it", async () => {
            // A context that would not resume: unlock loads nothing.
            const audio = createFakeAudio("suspended", () => Promise.reject(new Error("no")));
            const clips = createFakeClipFetch({ pending: ["ding"] });
            const { engine } = engineWith(audio, full, clips);
            engine.unlock();
            await settle();
            expect(clips.fetched()).toEqual([]);
            audio.setState("running");
            engine.play("honk");
            engine.play("yourTurn");
            expect(audio.sources).toHaveLength(0);
            expect(audio.oscillators).toHaveLength(
                soundPack.honk.length + soundPack.yourTurn.length
            );
            expect(clips.fetched()).toEqual(["horn", "ding"]);
            await settle();
            // The horn has loaded; the ding is still on its way.
            engine.play("honk");
            engine.play("yourTurn");
            expect(audio.sources.map((s) => clips.clipOf(s.buffer))).toEqual(["horn"]);
            expect(audio.oscillators).toHaveLength(
                soundPack.honk.length + 2 * soundPack.yourTurn.length
            );
            expect(clips.fetched()).toEqual(["horn", "ding"]);
        });


        it("plays the fallback and does not fetch again after a failed fetch or decode", async () => {
            const failedFetch = await loadedEngine(createFakeClipFetch({ fail: ["horn"] }));
            const badData = createFakeAudio();
            badData.decode.mockRejectedValue(new Error("not an MP3"));
            const failedDecode = await loadedEngine(createFakeClipFetch(), badData);
            for (const { engine, audio, clips } of [failedFetch, failedDecode]) {
                engine.play("honk");
                engine.play("honk");
                await settle();
                expect(audio.sources).toHaveLength(0);
                expect(audio.oscillators).toHaveLength(2 * soundPack.honk.length);
                expect(clips.fetched().filter((c) => c === "horn")).toHaveLength(1);
            }
        });


        it("picks a clip that differs from the last pick of the same list", async () => {
            const { engine, audio, clips } = await loadedEngine();
            for (let i = 0; i < 30; i++) {
                engine.play("cardPlace");
                audio.endAll();
            }
            const picked = audio.sources.map((s) => clips.clipOf(s.buffer));
            expect(picked).toHaveLength(30);
            picked.slice(1).forEach((clip, i) => expect(clip).not.toBe(picked[i]));
            expect(new Set(picked).size).toBeGreaterThan(2);
            expect(picked.every((c) => ["place1", "place2", "place3", "place4"].includes(c!)))
            .toBe(true);
        });


        it("plays a sequence's steps at their delays as one live sound", async () => {
            const { engine, audio, clips } = await loadedEngine();
            engine.play("coupFourre");
            expect(audio.sources.map((s) => clips.clipOf(s.buffer)))
            .toEqual(["orchestraHit", "kaChing"]);
            expect(audio.sources.map((s) => s.startedAt)).toEqual([[10], [10 + 0.5]]);
            engine.stop("coupFourre");
            expect(audio.sources.every((s) => s.stoppedAt.length === 1)).toBe(true);
            engine.play("deal");
            const deal = audio.sources.slice(2);
            expect(deal.map((s) => s.startedAt)).toEqual(
                [0, 130, 260, 390, 520, 650].map((ms) => [10 + ms / 1000])
            );
            const slides = deal.map((s) => clips.clipOf(s.buffer)!);
            expect(slides.every((c) => c.startsWith("slide"))).toBe(true);
            slides.slice(1).forEach((clip, i) => expect(clip).not.toBe(slides[i]));
        });


        it("plays the fallback for the whole sound when one clip of a sequence is unavailable", async () => {
            const { engine, audio } = await loadedEngine(createFakeClipFetch({ fail: ["kaChing"] }));
            engine.play("coupFourre");
            expect(audio.sources).toHaveLength(0);
            expect(audio.oscillators).toHaveLength(soundPack.coupFourre.length);
        });


        it("a sequence counts once toward the limit of 8", async () => {
            const { engine, audio } = await loadedEngine();
            engine.play("deal");
            for (let i = 0; i < maxSimultaneousSounds - 1; i++) {
                engine.play("honk");
            }
            expect(audio.sources.every((s) => s.stoppedAt.length === 0)).toBe(true);
            engine.play("honk");
            // The deal, the oldest, was cut short: all six of its slides.
            expect(audio.sources.filter((s) => s.stoppedAt.length > 0))
            .toEqual(audio.sources.slice(0, 6));
        });


        it("names with no full playback play today's tones in full (roll, discard, gameOver)", async () => {
            const { engine, audio } = await loadedEngine();
            for (const name of ["roll", "discard", "gameOver"] as const) {
                const before = audio.oscillators.length;
                engine.play(name);
                expect(audio.oscillators.length - before).toBe(soundPack[name].length);
                audio.endAll();
            }
            expect(audio.sources).toHaveLength(0);
        });

    });


    describe("play in subtle", () => {

        it("a full-only name in subtle plays its fallback or nothing", async () => {
            const { engine, audio, clips } = engineWith();
            engine.unlock();
            const expected = [
                ["cardSlide", "draw"], ["shuffle", "draw"], ["discardPlace", "discard"],
                ["screech", "hazard"], ["accident", "hazard"], ["flatTire", "hazard"],
                ["outOfGas", "hazard"], ["windowClock", "windowAlert"]
            ] as const;
            for (const [name, fallback] of expected) {
                const before = audio.oscillators.length;
                engine.play(name);
                expect(audio.oscillators.length - before).toBe(soundPack[fallback].length);
                audio.endAll();
            }
            const before = audio.oscillators.length;
            engine.play("deal");
            engine.play("cardPlace");
            expect(audio.oscillators).toHaveLength(before);
            await settle();
            expect(audio.sources).toHaveLength(0);
            expect(clips.fetched()).toEqual([]);
        });

    });


    describe("stop", () => {

        it("stop(name) stops a live clip and a loop", async () => {
            const { engine, audio } = await loadedEngine();
            engine.play("honk");
            engine.play("windowClock");
            const [horn, clock] = audio.sources;
            engine.stop("honk");
            expect(horn!.stoppedAt).toHaveLength(1);
            expect(horn!.disconnects).toBe(1);
            expect(clock!.stoppedAt).toHaveLength(1);
            engine.stop("windowClock");
            expect(clock!.stoppedAt).toHaveLength(2);
            expect(clock!.disconnects).toBe(1);
            // Stopping a sound that is not playing does nothing.
            expect(() => engine.stop("honk")).not.toThrow();
            expect(horn!.stoppedAt).toHaveLength(1);
        });


        it("a loop stops itself after 15 s", async () => {
            const { engine, audio, clips } = await loadedEngine();
            engine.play("windowClock");
            const clock = audio.sources[0]!;
            expect(clips.clipOf(clock.buffer)).toBe("clock");
            expect(clock.loop).toBe(true);
            expect(maxLoopSeconds).toBe(15);
            expect(clock.stoppedAt).toEqual([10 + maxLoopSeconds]);
            audio.endAll();
            expect(clock.disconnects).toBe(1);
        });

    });


    describe("preload", () => {

        it("loads no clip in subtle or muted, and none before unlock", async () => {
            const locked = engineWith(createFakeAudio(), full);
            locked.engine.preload();
            locked.engine.play("honk");
            await settle();
            expect(locked.clips.fetched()).toEqual([]);
            for (const mode of ["subtle", "muted"] as const) {
                const { engine, clips } = engineWith(createFakeAudio(), {
                    [soundModeStorageKey]: mode
                });
                engine.unlock();
                engine.preload();
                engine.play("honk");
                engine.play("cardSlide");
                await settle();
                expect(clips.fetched()).toEqual([]);
            }
        });


        it("loads every clip when the mode becomes full once unlocked, and when unlock finds full", async () => {
            const switched = engineWith();
            switched.engine.setMode("full");
            expect(switched.clips.fetched()).toEqual([]);
            switched.engine.setMode("subtle");
            switched.engine.unlock();
            expect(switched.clips.fetched()).toEqual([]);
            switched.engine.setMode("full");
            expect([...switched.clips.fetched()].sort()).toEqual([...clipNames].sort());
            // A context that runs only once resume() has settled.
            const resumed = engineWith(createFakeAudio("suspended"), full);
            resumed.engine.unlock();
            await settle();
            expect([...resumed.clips.fetched()].sort()).toEqual([...clipNames].sort());
            // Loading again fetches nothing more.
            resumed.engine.preload();
            resumed.engine.unlock();
            expect(resumed.clips.fetched()).toHaveLength(clipNames.length);
        });

    });


    describe("durationMs", () => {

        it("durationMs gives a sequence's end from decoded clips and the fallback's length when not loaded", async () => {
            const durations = { orchestraHit: 2, kaChing: 1, fanfare: 3, cheer: 4 };
            const locked = engineWith(createFakeAudio(), full, createFakeClipFetch({ durations }));
            expect(locked.engine.durationMs("coupFourre")).toBe(tonesMs("coupFourre"));
            expect(locked.engine.durationMs("cardSlide")).toBe(tonesMs("draw"));
            expect(locked.engine.durationMs("deal")).toBe(0);
            const { engine } = await loadedEngine(createFakeClipFetch({ durations }));
            expect(engine.durationMs("coupFourre")).toBe(2000);
            expect(engine.durationMs("raceWon")).toBe(2500 + 4000);
            expect(engine.durationMs("deal")).toBe(650 + 1000);
            expect(engine.durationMs("gameOver")).toBe(tonesMs("gameOver"));
            engine.setMode("subtle");
            expect(engine.durationMs("raceWon")).toBe(tonesMs("raceWon"));
            engine.setMode("muted");
            expect(engine.durationMs("raceWon")).toBe(0);
        });

    });

});
