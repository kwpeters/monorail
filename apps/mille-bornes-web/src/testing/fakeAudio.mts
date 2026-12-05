import { vi, type Mock } from "vitest";
import type { AudioContextLike, AudioEngine, StorageLike } from "../sound/audioEngine.mjs";
import type { SoundMode } from "../sound/soundMode.mjs";


// Test support: never import this from production code.


/** One oscillator the fake context made, with what was asked of it. */
export interface FakeOscillator {
    type:        OscillatorType;
    hz:          number[];
    slides:      number[];
    startedAt:   number[];
    stoppedAt:   number[];
    connected:   boolean;
    disconnects: number;
    onended:     (() => void) | null;
}


/** One envelope call made on a gain node's `gain` param. */
export interface GainCall {
    kind:  "set" | "linear" | "exponential";
    value: number;
    time:  number;
}


/** A fake `AudioContext` and what happened to it. */
export interface FakeAudio {
    context:     AudioContextLike;
    oscillators: FakeOscillator[];
    /** The gain nodes' envelope calls; one list per oscillator, in order. */
    gains:       GainCall[][];
    /** Makes every oscillator end, as the browser does once a sound is over. */
    endAll:      () => void;
    resume:      Mock<() => Promise<void>>;
    setState:    (state: string) => void;
}


/**
 * Makes a fake `AudioContext`.
 * @param state - Its state at first (default `running`)
 * @param resume - What `resume()` does (default: becomes `running`)
 * @returns The fake and a record of what is done to it
 */
export function createFakeAudio(
    state = "running",
    resume?: () => Promise<void>
): FakeAudio {
    const oscillators: FakeOscillator[] = [];
    let current = state;
    // Like a browser, it is running a moment after resume() is called.
    const resumeFn = vi.fn(resume ?? ((): Promise<void> => Promise.resolve().then(() => {
        current = "running";
    })));
    const gains: GainCall[][] = [];
    const param = (record: number[], slides: number[]) => ({
        setValueAtTime:               (v: number) => void record.push(v),
        linearRampToValueAtTime:      () => undefined,
        exponentialRampToValueAtTime: (v: number) => void slides.push(v)
    });
    const gainParam = (calls: GainCall[]) => ({
        setValueAtTime: (value: number, time: number) => {
            calls.push({ kind: "set", value, time });
        },
        linearRampToValueAtTime: (value: number, time: number) => {
            calls.push({ kind: "linear", value, time });
        },
        exponentialRampToValueAtTime: (value: number, time: number) => {
            calls.push({ kind: "exponential", value, time });
        }
    });
    const context: AudioContextLike = {
        currentTime: 10,
        destination: {},
        get state() {
            return current;
        },
        resume:     () => resumeFn(),
        createGain: () => {
            const calls: GainCall[] = [];
            gains.push(calls);
            return {
                gain:       gainParam(calls),
                connect:    () => undefined,
                disconnect: () => undefined
            };
        },
        createOscillator: () => {
            const osc: FakeOscillator = {
                type:        "sine",
                hz:          [],
                slides:      [],
                startedAt:   [],
                stoppedAt:   [],
                connected:   false,
                disconnects: 0,
                onended:     null
            };
            oscillators.push(osc);
            return {
                get type() {
                    return osc.type;
                },
                set type(t: OscillatorType) {
                    osc.type = t;
                },
                get onended() {
                    return osc.onended;
                },
                set onended(f: ((e: Event) => unknown) | null) {
                    osc.onended = f === null ? null : () => void f(new Event("ended"));
                },
                frequency: param(osc.hz, osc.slides),
                connect:   () => {
                    osc.connected = true;
                },
                disconnect: () => {
                    osc.disconnects++;
                },
                start: (t = 0) => void osc.startedAt.push(t),
                stop:  (t = 0) => void osc.stoppedAt.push(t)
            };
        }
    };
    return {
        context,
        oscillators,
        gains,
        endAll:   () => oscillators.forEach((o) => o.onended?.()),
        resume:   resumeFn,
        setState: (s) => {
            current = s;
        }
    };
}


/** An in-memory storage, with the items it holds. */
export interface MemoryStorage extends StorageLike {
    items: Map<string, string>;
}


/**
 * Makes an in-memory storage.
 * @param initial - Items saved before the test starts
 * @returns The storage
 */
export function createMemoryStorage(initial: Record<string, string> = {}): MemoryStorage {
    const items = new Map(Object.entries(initial));
    return {
        items,
        getItem: (key) => items.get(key) ?? null,
        setItem: (key, value) => void items.set(key, value)
    };
}


/** An engine that only records what is played. */
export interface FakeEngine extends AudioEngine {
    played:  Mock<(name: string) => void>;
    unlocks: Mock<() => void>;
}


/**
 * Makes an engine that plays nothing and records the calls.
 * @param initialMode - The mode it starts in (default `subtle`)
 * @returns The engine
 */
export function createFakeEngine(initialMode: SoundMode = "subtle"): FakeEngine {
    let mode = initialMode;
    const played = vi.fn<(name: string) => void>();
    const unlocks = vi.fn<() => void>();
    return {
        played,
        unlocks,
        unlock:   unlocks,
        play:     played,
        unlocked: false,
        get mode() {
            return mode;
        },
        get muted() {
            return mode === "muted";
        },
        setMode: (next) => {
            mode = next;
        }
    };
}
