/**
 * The names of the bundled sound clips, one MP3 file each in `./clips`.
 */
export const clipNames = [
    "shuffle",
    "slide1", "slide2", "slide3", "slide4", "slide5", "slide6", "slide7", "slide8",
    "place1", "place2", "place3", "place4",
    "engine", "screech", "accident", "hiss", "sputter", "clock",
    "horn", "ding", "tada", "shield", "orchestraHit", "kaChing", "fanfare", "cheer"
] as const;


/** The name of one bundled sound clip. */
export type ClipName = typeof clipNames[number];


/** What the player needs to know about a clip. */
export interface ClipInfo {
    /** The file name inside `./clips`. */
    readonly file: string;
    /** The playback gain: 1 leaves the clip's own level (all are mastered to
     * about -3 dBFS); the player tunes this by ear. */
    readonly gain: number;
}


function info(name: ClipName, gain = 1): ClipInfo {
    return {file: `${name}.mp3`, gain};
}


/** The file and gain of every clip. */
export const clipManifest: Readonly<Record<ClipName, ClipInfo>> = {
    shuffle:      info("shuffle"),
    slide1:       info("slide1"),
    slide2:       info("slide2"),
    slide3:       info("slide3"),
    slide4:       info("slide4"),
    slide5:       info("slide5"),
    slide6:       info("slide6"),
    slide7:       info("slide7"),
    slide8:       info("slide8"),
    place1:       info("place1"),
    place2:       info("place2"),
    place3:       info("place3"),
    place4:       info("place4"),
    engine:       info("engine"),
    screech:      info("screech", 0.8),
    accident:     info("accident", 0.8),
    hiss:         info("hiss"),
    sputter:      info("sputter"),
    clock:        info("clock"),
    horn:         info("horn", 0.8),
    ding:         info("ding"),
    tada:         info("tada"),
    shield:       info("shield"),
    orchestraHit: info("orchestraHit"),
    kaChing:      info("kaChing"),
    fanfare:      info("fanfare", 0.8),
    cheer:        info("cheer", 0.7)
};


/**
 * Gives the URL of a clip.  Vite bundles the file and rewrites the URL.
 * @param name - The clip.
 * @returns The URL the clip can be fetched from.
 */
export function clipUrl(name: ClipName): string {
    // The literal `.mp3` makes Vite bundle only `./clips/*.mp3`, not the
    // docs beside them; the test checks this matches `clipManifest`'s `file`.
    return new URL(`./clips/${name}.mp3`, import.meta.url).href;
}
