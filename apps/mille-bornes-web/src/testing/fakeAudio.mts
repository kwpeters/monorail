import { vi, type Mock } from "vitest";
import type {
    AudioBufferLike, AudioContextLike, AudioEngine, StorageLike
} from "../sound/audioEngine.mjs";
import { clipNames, clipUrl, type ClipName } from "../sound/clips.mjs";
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


/** One buffer source the fake context made, with what was asked of it. */
export interface FakeBufferSource {
    buffer:      AudioBufferLike | null;
    loop:        boolean;
    startedAt:   number[];
    stoppedAt:   number[];
    connected:   boolean;
    disconnects: number;
    onended:     (() => void) | null;
}


/**
 * A clip the fake context decoded.  The fake "MP3" is as many bytes long as
 * the clip lasts in milliseconds, so `duration` is its length / 1000.
 */
export interface FakeAudioBuffer extends AudioBufferLike {
    readonly data: ArrayBuffer;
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
    sources:     FakeBufferSource[];
    /** The gain nodes' envelope calls; one list per gain node, in order. */
    gains:       GainCall[][];
    /** Makes every oscillator and source end, as the browser does once a
     * sound is over. */
    endAll:      () => void;
    resume:      Mock<() => Promise<void>>;
    /** What `decodeAudioData` does (default: a `FakeAudioBuffer`). */
    decode:      Mock<(data: ArrayBuffer) => Promise<AudioBufferLike>>;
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
    const sources: FakeBufferSource[] = [];
    const decode = vi.fn((data: ArrayBuffer): Promise<AudioBufferLike> => {
        return Promise.resolve<FakeAudioBuffer>({ duration: data.byteLength / 1000, data });
    });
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
        resume:             () => resumeFn(),
        decodeAudioData:    (data) => decode(data),
        createBufferSource: () => {
            const source: FakeBufferSource = {
                buffer:      null,
                loop:        false,
                startedAt:   [],
                stoppedAt:   [],
                connected:   false,
                disconnects: 0,
                onended:     null
            };
            sources.push(source);
            return {
                get buffer() {
                    return source.buffer;
                },
                set buffer(b: AudioBufferLike | null) {
                    source.buffer = b;
                },
                get loop() {
                    return source.loop;
                },
                set loop(l: boolean) {
                    source.loop = l;
                },
                get onended() {
                    return source.onended;
                },
                set onended(f: ((e: Event) => unknown) | null) {
                    source.onended = f === null ? null : () => void f(new Event("ended"));
                },
                connect: () => {
                    source.connected = true;
                },
                disconnect: () => {
                    source.disconnects++;
                },
                start: (t = 0) => void source.startedAt.push(t),
                stop:  (t = 0) => void source.stoppedAt.push(t)
            };
        },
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
        sources,
        gains,
        endAll: () => {
            oscillators.forEach((o) => o.onended?.());
            sources.forEach((s) => s.onended?.());
        },
        resume:   resumeFn,
        decode,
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


/** A fake `fetchClip` for the engine, and what was fetched. */
export interface FakeClipFetch {
    fetchClip: Mock<(url: string) => Promise<ArrayBuffer>>;
    /** The clips asked for, in order. */
    fetched:   () => ClipName[];
    /** The clip a buffer from the fake context was decoded from. */
    clipOf:    (buffer: AudioBufferLike | null) => ClipName | undefined;
}


/**
 * Makes a fake `fetchClip` that serves every clip as a `FakeAudioBuffer`'s
 * data, unless told to fail or never answer.
 * @param options - The clips that `fail` or stay `pending`, and how many
 * seconds each clip lasts (default 1)
 * @returns The fake and a record of what was fetched
 */
export function createFakeClipFetch(options: {
    fail?:      ReadonlyArray<ClipName>;
    pending?:   ReadonlyArray<ClipName>;
    durations?: Partial<Record<ClipName, number>>;
} = {}): FakeClipFetch {
    const byUrl = new Map(clipNames.map((name) => [clipUrl(name), name]));
    const served = new Map<ArrayBuffer, ClipName>();
    const fetchClip = vi.fn((url: string): Promise<ArrayBuffer> => {
        const name = byUrl.get(url);
        if (name === undefined || options.fail?.includes(name)) {
            return Promise.reject(new Error(`404 ${url}`));
        }
        if (options.pending?.includes(name)) {
            return new Promise(() => {
                // Never answers.
            });
        }
        const data = new ArrayBuffer(Math.round((options.durations?.[name] ?? 1) * 1000));
        served.set(data, name);
        return Promise.resolve(data);
    });
    return {
        fetchClip,
        fetched: () => fetchClip.mock.calls.map(([url]) => byUrl.get(url)!),
        clipOf:  (buffer) => buffer === null ? undefined : served.get((buffer as FakeAudioBuffer).data)
    };
}


/** An engine that only records what is played. */
export interface FakeEngine extends AudioEngine {
    played:     Mock<(name: string) => void>;
    unlocks:    Mock<() => void>;
    /** Records each sound stopped. */
    stop:       Mock<AudioEngine["stop"]>;
    /** Returns 0 unless told otherwise with `mockReturnValue`. */
    durationMs: Mock<AudioEngine["durationMs"]>;
    preload:    Mock<AudioEngine["preload"]>;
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
        unlock:     unlocks,
        play:       played,
        stop:       vi.fn<AudioEngine["stop"]>(),
        durationMs: vi.fn<AudioEngine["durationMs"]>(() => 0),
        preload:    vi.fn<AudioEngine["preload"]>(),
        unlocked:   false,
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
