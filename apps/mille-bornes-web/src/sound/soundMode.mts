import { z } from "zod";


/** How much sound the game makes: none, the quiet cues, or everything. */
export const soundModeSchema = z.enum(["muted", "subtle", "full"]);


/** One of the sound modes. */
export type SoundMode = z.infer<typeof soundModeSchema>;


/** The one `localStorage` key that holds the sound mode. */
export const soundModeStorageKey = "milleBornes.soundMode";


/** The key the old mute switch used; read once to carry a mute forward. */
export const legacyMuteStorageKey = "milleBornes.muted";


/**
 * Reads the stored sound mode.  The new key wins when it holds a valid mode;
 * otherwise a legacy mute of "true" means muted; anything else (nothing
 * stored, corrupt values, a storage that throws) means subtle.
 * @param storage - Where the choice is kept
 * @returns The mode
 */
export function readSoundMode(storage: { getItem(key: string): string | null }): SoundMode {
    try {
        const stored = soundModeSchema.safeParse(storage.getItem(soundModeStorageKey));
        if (stored.success) {
            return stored.data;
        }
        return storage.getItem(legacyMuteStorageKey) === "true" ? "muted" : "subtle";
    }
    catch {
        return "subtle";
    }
}
