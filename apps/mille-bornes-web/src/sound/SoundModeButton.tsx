import { useState, type ReactElement } from "react";
import type { AudioEngine } from "./audioEngine.mjs";
import type { SoundMode } from "./soundMode.mjs";


// Per mode: the icon, the name for the screen reader (what it is and what a
// press does) and the mode a press switches to.
const modes: Record<SoundMode, { icon: string; name: string; next: SoundMode }> = {
    muted:  { icon: "\u{1F507}", name: "Sound: Muted. Press for Subtle.", next: "subtle" },
    subtle: { icon: "\u{1F509}", name: "Sound: Subtle. Press for Full.", next: "full" },
    full:   { icon: "\u{1F50A}", name: "Sound: Full. Press to mute.", next: "muted" }
};


/** What `SoundModeButton` needs. */
export interface SoundModeButtonProps {
    engine: AudioEngine;
}


/**
 * The icon button for the shell's header that cycles the sound mode: Muted,
 * Subtle, Full, Muted.  Its name says the current mode and what a press does;
 * it has no `aria-pressed`, because a pressed button whose name also changes
 * reads as the opposite of the truth.  The emoji is decoration.  A press also
 * counts as the first user gesture that unlocks audio.
 * @param props - The engine
 * @returns The button
 */
export function SoundModeButton(props: SoundModeButtonProps): ReactElement {
    const { engine } = props;
    const [mode, setMode] = useState(engine.mode);
    const { icon, name, next } = modes[mode];
    return (
        <button
            type="button"
            className="button mute-button"
            aria-label={name}
            title={name}
            onClick={() => {
                engine.unlock();
                engine.setMode(next);
                setMode(engine.mode);
            }}
        >
            <span aria-hidden="true">{icon}</span>
        </button>
    );
}
