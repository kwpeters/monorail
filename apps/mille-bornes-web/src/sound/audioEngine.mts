import { NoneOption, SomeOption, type Option } from "@repo/depot/option";
import { clipManifest, clipNames, clipUrl, type ClipName } from "./clips.mjs";
import { fullFallback, fullPack, type Playback } from "./fullPack.mjs";
import { startPlaybackSession } from "./playbackSession.mjs";
import { readSoundMode, soundModeStorageKey, type SoundMode } from "./soundMode.mjs";
import {
    fullSoundNameSchema, soundNameSchema, soundPack, type PlayableSoundName, type Tone
} from "./soundPack.mjs";


/** The most sounds that may play at once; a new one cuts the oldest short. */
export const maxSimultaneousSounds = 8;


/** The longest a looping sound plays before it stops itself. */
export const maxLoopSeconds = 15;


/** The part of `AudioParam` the engine uses. */
export interface AudioParamLike {
    setValueAtTime(value: number, time: number): unknown;
    linearRampToValueAtTime(value: number, time: number): unknown;
    exponentialRampToValueAtTime(value: number, time: number): unknown;
}


/** The part of `AudioNode` the engine uses. */
export interface AudioNodeLike {
    connect(destination: unknown): unknown;
    disconnect(): void;
}


/** The part of `OscillatorNode` the engine uses. */
export interface OscillatorLike extends AudioNodeLike {
    type:      OscillatorType;
    frequency: AudioParamLike;
    onended:   ((event: Event) => unknown) | null;
    start(when?: number): void;
    stop(when?: number): void;
}


/** The part of `GainNode` the engine uses. */
export interface GainLike extends AudioNodeLike {
    gain: AudioParamLike;
}


/** The part of `AudioBuffer` the engine uses. */
export interface AudioBufferLike {
    readonly duration: number;
}


/** The part of `AudioBufferSourceNode` the engine uses. */
export interface BufferSourceLike extends AudioNodeLike {
    buffer:  AudioBufferLike | null;
    loop:    boolean;
    onended: ((event: Event) => unknown) | null;
    start(when?: number): void;
    stop(when?: number): void;
}


/**
 * The part of `AudioContext` the engine uses, so a test can pass a fake.
 * `state` is a string because Safari adds "interrupted" to the standard
 * "running", "suspended" and "closed".
 */
export interface AudioContextLike {
    readonly currentTime: number;
    readonly destination: unknown;
    readonly state:       string;
    resume(): Promise<void>;
    createOscillator(): OscillatorLike;
    createGain(): GainLike;
    decodeAudioData(data: ArrayBuffer): Promise<AudioBufferLike>;
    createBufferSource(): BufferSourceLike;
}


/** The part of `Storage` the engine uses. */
export interface StorageLike {
    getItem(key: string): string | null;
    setItem(key: string, value: string): void;
}


/**
 * Plays the game's sounds: synthesized tones, and in Full mode recorded
 * clips.  Nothing here ever throws: sound is an enhancement, and the game is
 * fully playable without it.
 */
export interface AudioEngine {
    /** Whether a gesture has made the context run, so `play` makes noise. */
    readonly unlocked: boolean;

    /** How much sound the game makes; `play` is a no-op when it is muted. */
    readonly mode: SoundMode;

    /** Whether sounds (and vibration, which follows this) are switched off. */
    readonly muted: boolean;

    /**
     * Creates the audio context (once) and resumes it.  Call it from a user
     * gesture (browsers keep audio silent until one); calling it again is
     * cheap and retries a resume that failed.
     */
    unlock(): void;

    /**
     * Plays a sound.  A no-op until the context is running, while muted, and
     * for a sound the context fails to build.  In Full it plays the sound's
     * recording (see `fullPack`), or, while any of its clips is not loaded,
     * its fallback tones (see `fullFallback`) and starts loading the clip.
     * In Subtle a Full-only name plays its fallback tones or nothing.
     * @param name - The sound
     */
    play(name: PlayableSoundName): void;

    /**
     * Cuts short every playing sound of a name, loops included.
     * @param name - The sound
     */
    stop(name: PlayableSoundName): void;

    /**
     * Gives how long a sound would play if it were played now: in Full, from
     * its decoded clips (a sequence ends at its last step's end); otherwise,
     * or while a clip is not loaded, its fallback tones' length.
     * @param name - The sound
     * @returns The length in milliseconds; 0 for a sound that plays nothing
     */
    durationMs(name: PlayableSoundName): number;

    /**
     * Fetches and decodes every clip, in Full mode once the context is
     * unlocked; otherwise a no-op.  A clip that failed is not tried again.
     */
    preload(): void;

    /**
     * Changes the sound mode and remembers the choice; muting also cuts
     * sounds that are already playing, leaving Full cuts the loops, and Full
     * (once unlocked) preloads the clips.  Never throws: a storage that fails
     * means the choice holds for this visit only.
     * @param mode - The new mode
     */
    setMode(mode: SoundMode): void;
}


// The swell at the start of a note, so it does not click.
const attackSeconds = 0.012;

// An exponential ramp cannot reach 0; this is silent enough.
const silence = 0.0001;

// How long after its end an oscillator is stopped, for the fade to finish.
const stopSlackSeconds = 0.02;


interface LiveSound {
    name:  PlayableSoundName;
    loops: boolean;
    stop:  () => void;
}


// Releases a source's nodes once it ends.  Returns what cuts it short.
function track(
    source: AudioNodeLike & Pick<BufferSourceLike, "onended" | "stop">,
    amp: GainLike,
    onEnded: () => void
): () => void {
    let released = false;
    const release = (): void => {
        if (released) {
            return;
        }
        released = true;
        try {
            source.disconnect();
            amp.disconnect();
        }
        catch {
            // Already disconnected.
        }
        onEnded();
    };
    source.onended = release;
    return () => {
        try {
            source.stop();
        }
        catch {
            // Not running any more.
        }
        release();
    };
}


// Schedules one note on the context, its delay counted from `at`.  Returns
// what cuts it short.
function startTone(
    ctx: AudioContextLike,
    tone: Tone,
    at: number,
    onEnded: () => void
): () => void {
    const osc = ctx.createOscillator();
    const amp = ctx.createGain();
    const start = at + tone.delayMs / 1000;
    const end = start + tone.ms / 1000;
    osc.type = tone.wave;
    osc.frequency.setValueAtTime(tone.hz, start);
    if (tone.slideToHz !== undefined) {
        osc.frequency.exponentialRampToValueAtTime(tone.slideToHz, end);
    }
    amp.gain.setValueAtTime(silence, start);
    amp.gain.linearRampToValueAtTime(tone.peak, start + Math.min(attackSeconds, tone.ms / 4000));
    amp.gain.exponentialRampToValueAtTime(silence, end);
    osc.connect(amp);
    amp.connect(ctx.destination);
    const stop = track(osc, amp, onEnded);
    osc.start(start);
    osc.stop(end + stopSlackSeconds);
    return stop;
}


// Schedules one decoded clip on the context at `at`; a loop stops itself
// after `maxLoopSeconds`.  Returns what cuts it short.
function startClip(
    ctx: AudioContextLike,
    buffer: AudioBufferLike,
    gain: number,
    loop: boolean,
    at: number,
    onEnded: () => void
): () => void {
    const source = ctx.createBufferSource();
    const amp = ctx.createGain();
    source.buffer = buffer;
    source.loop = loop;
    amp.gain.setValueAtTime(gain, at);
    source.connect(amp);
    amp.connect(ctx.destination);
    const stop = track(source, amp, onEnded);
    source.start(at);
    if (loop) {
        source.stop(at + maxLoopSeconds);
    }
    return stop;
}


// The clips a playback needs.
function clipsOf(playback: Playback): ReadonlyArray<ClipName> {
    switch (playback.kind) {
        case "tones":
            return [];
        case "clip":
            return playback.clips;
        case "sequence":
            return playback.steps.flatMap((step) => clipsOf(step.play));
    }
}


// How many oscillators and sources a playback starts.
function partsOf(playback: Playback): number {
    switch (playback.kind) {
        case "tones":
            return playback.tones.length;
        case "clip":
            return 1;
        case "sequence":
            return playback.steps.reduce((sum, step) => sum + partsOf(step.play), 0);
    }
}


// Whether a playback repeats until it is stopped.
function loops(playback: Playback): boolean {
    switch (playback.kind) {
        case "tones":
            return false;
        case "clip":
            return playback.loop ?? false;
        case "sequence":
            return playback.steps.some((step) => loops(step.play));
    }
}


// The tones a sound plays without its recording: its own, its fallback's
// (see `fullFallback`), or none.
function fallbackFor(name: PlayableSoundName): Playback {
    const fullOnly = fullSoundNameSchema.safeParse(name).data;
    const fallback = fullOnly === undefined ?
        soundNameSchema.safeParse(name).data :
        fullFallback[fullOnly];
    return { kind: "tones", tones: fallback === undefined ? [] : soundPack[fallback] };
}


// Fetches a clip's bytes; a response that is not OK is a failure.
async function fetchOverNetwork(url: string): Promise<ArrayBuffer> {
    const response = await fetch(url);
    if (!response.ok) {
        throw new Error(`HTTP ${response.status} fetching ${url}`);
    }
    return response.arrayBuffer();
}


/**
 * Makes the audio engine.  The context is made lazily by `unlock()`, which a
 * user gesture calls; before that, with no context (the constructor throws or
 * is missing), with a context that cannot resume, or while muted, `play` is a
 * no-op.  The sound mode is kept in `storage` under `soundModeStorageKey`
 * (see `readSoundMode` for how it is read); a storage that throws means
 * subtle.
 * `prepareSession`, if given, runs on every `unlock()`, before the context is
 * made, until it returns true (nothing more to do); a throw counts as false.
 * `fetchClip` gets a clip's bytes (default: `fetch`, failing on a response
 * that is not OK); it is called only in Full mode once the context runs.
 * @param deps - How to make the context, where to keep the sound mode, an
 * optional gesture-time audio session setup, and how to fetch a clip
 * @returns The engine, locked
 */
export function createAudioEngine(deps: {
    createContext:   () => Option<AudioContextLike>;
    storage:         StorageLike;
    prepareSession?: () => boolean;
    fetchClip?:      (url: string) => Promise<ArrayBuffer>;
}): AudioEngine {
    const fetchClip = deps.fetchClip ?? fetchOverNetwork;
    let context: Option<AudioContextLike> = NoneOption.get();
    let prepared = false;
    let mode = readSoundMode(deps.storage);
    let live: LiveSound[] = [];
    // A clip is requested once; it is in `buffers` only if it decoded.
    const requested = new Set<ClipName>();
    const buffers = new Map<ClipName, AudioBufferLike>();
    const lastPick = new Map<ReadonlyArray<ClipName>, ClipName>();

    const running = (): Option<AudioContextLike> => (
        context.isSome && context.value.state === "running" ? context : NoneOption.get()
    );

    // Fetches and decodes a clip, once: a failure is remembered.
    const load = (ctx: AudioContextLike, clip: ClipName): void => {
        if (requested.has(clip)) {
            return;
        }
        requested.add(clip);
        try {
            fetchClip(clipUrl(clip))
            .then((data) => ctx.decodeAudioData(data))
            .then((buffer) => {
                buffers.set(clip, buffer);
            })
            .catch(() => undefined);
        }
        catch {
            // Failed like a fetch that rejects.
        }
    };

    const preload = (): void => {
        const ctx = running();
        if (mode === "full" && ctx.isSome) {
            clipNames.forEach((clip) => load(ctx.value, clip));
        }
    };

    // Asks the context to run, and loads the clips once it does; a rejection
    // only means "not yet".
    const resume = (ctx: AudioContextLike): void => {
        try {
            ctx.resume()
            .then(() => preload())
            .catch(() => undefined);
        }
        catch {
            // A context that cannot resume stays silent.
        }
    };

    // A clip of the list, never the one the list gave last time.
    const pick = (clips: ReadonlyArray<ClipName>): ClipName => {
        const fresh = clips.filter((clip) => clip !== lastPick.get(clips));
        const choice = fresh[Math.floor(Math.random() * fresh.length)] ?? clips[0]!;
        lastPick.set(clips, choice);
        return choice;
    };

    // What a sound plays now: its recording in Full once every clip of it
    // has decoded, otherwise its fallback.  Also lists the clips it lacks.
    const choose = (name: PlayableSoundName): {
        playback: Playback;
        missing:  ReadonlyArray<ClipName>;
    } => {
        const recording = mode === "full" ? fullPack[name] : undefined;
        if (recording === undefined) {
            return { playback: fallbackFor(name), missing: [] };
        }
        const missing = clipsOf(recording).filter((clip) => !buffers.has(clip));
        return { playback: missing.length === 0 ? recording : fallbackFor(name), missing };
    };

    // How long a playback lasts, in milliseconds.
    const lengthMs = (playback: Playback): number => {
        switch (playback.kind) {
            case "tones":
                return Math.max(0, ...playback.tones.map((t) => t.delayMs + t.ms));
            case "clip":
                return Math.max(
                    0,
                    ...playback.clips.map((clip) => (buffers.get(clip)?.duration ?? 0) * 1000)
                );
            case "sequence":
                return Math.max(0, ...playback.steps.map((s) => s.atMs + lengthMs(s.play)));
        }
    };

    // Schedules a playback's parts from `at` on, collecting what stops them.
    const schedule = (
        ctx: AudioContextLike,
        playback: Playback,
        at: number,
        stops: Array<() => void>,
        ended: () => void
    ): void => {
        switch (playback.kind) {
            case "tones":
                playback.tones.forEach((tone) => stops.push(startTone(ctx, tone, at, ended)));
                break;
            case "clip": {
                const clip = pick(playback.clips);
                const loop = playback.loop ?? false;
                const gain = clipManifest[clip].gain;
                stops.push(startClip(ctx, buffers.get(clip)!, gain, loop, at, ended));
                break;
            }
            case "sequence":
                playback.steps.forEach((step) => {
                    schedule(ctx, step.play, at + step.atMs / 1000, stops, ended);
                });
                break;
        }
    };

    return {
        unlock: () => {
            if (!prepared) {
                try {
                    prepared = deps.prepareSession?.() ?? true;
                }
                catch {
                    // Without a playback session the sounds still play; the
                    // next gesture tries again.
                }
            }
            try {
                if (context.isNone) {
                    context = deps.createContext();
                }
                if (context.isSome && context.value.state !== "running") {
                    resume(context.value);
                }
            }
            catch {
                // No AudioContext here: the game stays silent.
            }
            preload();
        },

        play: (name) => {
            const ctx = running();
            if (mode === "muted" || ctx.isNone) {
                // A phone that locked suspended the context; try to wake it.
                if (mode !== "muted" && context.isSome && context.value.state !== "closed") {
                    resume(context.value);
                }
                return;
            }
            const { playback, missing } = choose(name);
            missing.forEach((clip) => load(ctx.value, clip));
            let remaining = partsOf(playback);
            if (remaining === 0) {
                return;
            }
            const stops: Array<() => void> = [];
            const sound: LiveSound = {
                name,
                loops: loops(playback),
                stop:  () => stops.forEach((stop) => stop())
            };
            const forget = (): void => {
                live = live.filter((s) => s !== sound);
            };
            const partEnded = (): void => {
                remaining--;
                if (remaining === 0) {
                    forget();
                }
            };
            try {
                while (live.length >= maxSimultaneousSounds) {
                    live.shift()!.stop();
                }
                live.push(sound);
                schedule(ctx.value, playback, ctx.value.currentTime, stops, partEnded);
            }
            catch {
                sound.stop();
                forget();
            }
        },

        stop: (name) => {
            live.filter((sound) => sound.name === name).forEach((sound) => sound.stop());
        },

        durationMs: (name) => mode === "muted" ? 0 : lengthMs(choose(name).playback),

        preload,

        get unlocked() {
            return running().isSome;
        },

        get mode() {
            return mode;
        },

        get muted() {
            return mode === "muted";
        },

        setMode: (next) => {
            mode = next;
            // Muting cuts every sound already scheduled; leaving Full, the
            // loops.
            live
            .filter((sound) => next === "muted" || (next !== "full" && sound.loops))
            .forEach((sound) => sound.stop());
            preload();
            try {
                deps.storage.setItem(soundModeStorageKey, next);
            }
            catch {
                // The choice holds for this visit only.
            }
        }
    };
}


/**
 * Makes the engine for the browser: an `AudioContext` made on first use and
 * `window.localStorage`.
 * @returns The engine; silent where the browser has no Web Audio
 */
export function createBrowserAudioEngine(): AudioEngine {
    return createAudioEngine({
        createContext: () => typeof AudioContext === "function" ?
            new SomeOption<AudioContextLike>(new AudioContext()) :
            NoneOption.get(),
        prepareSession: () => startPlaybackSession({ navigator, document }),
        // Looked up per call: reading `window.localStorage` can itself throw.
        storage:        {
            getItem: (key) => window.localStorage.getItem(key),
            setItem: (key, value) => {
                window.localStorage.setItem(key, value);
            }
        }
    });
}
