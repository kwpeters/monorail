import type { ClipName } from "./clips.mjs";
import type { FullSoundName, PlayableSoundName, SoundName, Tone } from "./soundPack.mjs";


/**
 * What the engine plays for a sound: synthesized tones, one clip picked at
 * random from a list (repeated while `loop` is set), or a sequence of
 * playbacks, each starting `atMs` after the sound.
 */
export type Playback =
    | { readonly kind: "tones"; readonly tones: ReadonlyArray<Tone> }
    | { readonly kind: "clip"; readonly clips: ReadonlyArray<ClipName>; readonly loop?: boolean }
    | {
        readonly kind:  "sequence";
        readonly steps: ReadonlyArray<{ readonly atMs: number; readonly play: Playback }>;
    };


// Shared lists: a list never picks the same clip twice in a row, so every
// step of the deal must use the same one.
const slides: ReadonlyArray<ClipName> = [
    "slide1", "slide2", "slide3", "slide4", "slide5", "slide6", "slide7", "slide8"
];
const places: ReadonlyArray<ClipName> = ["place1", "place2", "place3", "place4"];


function clip(clips: ReadonlyArray<ClipName>, loop = false): Playback {
    return loop ? { kind: "clip", clips, loop } : { kind: "clip", clips };
}


function sequence(...steps: ReadonlyArray<readonly [number, Playback]>): Playback {
    return { kind: "sequence", steps: steps.map(([atMs, play]) => ({ atMs, play })) };
}


/**
 * The recorded sounds Full mode plays.  A name with no entry (`roll`,
 * `discard`, `draw`, `hazard`, `windowAlert`, `gameOver`) plays its tones
 * from `soundPack`.
 */
export const fullPack: Readonly<Partial<Record<PlayableSoundName, Playback>>> = {
    deal:         sequence(...[0, 130, 260, 390, 520, 650].map((ms) => [ms, clip(slides)] as const)),
    cardSlide:    clip(slides),
    cardPlace:    clip(places),
    discardPlace: clip(places),
    shuffle:      clip(["shuffle"]),
    drive:        clip(["engine"]),
    screech:      clip(["screech"]),
    accident:     clip(["accident"]),
    flatTire:     clip(["hiss"]),
    outOfGas:     clip(["sputter"]),
    windowClock:  clip(["clock"], true),
    honk:         clip(["horn"]),
    yourTurn:     clip(["ding"]),
    remedy:       clip(["tada"]),
    safety:       clip(["shield"]),
    coupFourre:   sequence([0, clip(["orchestraHit"])], [500, clip(["kaChing"])]),
    raceWon:      sequence([0, clip(["fanfare"])], [2500, clip(["cheer"])])
};


/**
 * The `soundPack` sound a Full-only name plays when its clips are not ready,
 * and in Subtle.  A name with no entry (`deal`, `cardPlace`) is silent then.
 * A name that has its own tones in `soundPack` falls back to those.
 */
export const fullFallback: Readonly<Partial<Record<FullSoundName, SoundName>>> = {
    cardSlide:    "draw",
    shuffle:      "draw",
    discardPlace: "discard",
    screech:      "hazard",
    accident:     "hazard",
    flatTire:     "hazard",
    outOfGas:     "hazard",
    windowClock:  "windowAlert"
};
