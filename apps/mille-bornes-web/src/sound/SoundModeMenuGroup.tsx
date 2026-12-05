import { useState, type ReactElement } from "react";
import type { AudioEngine } from "./audioEngine.mjs";
import type { SoundMode } from "./soundMode.mjs";


const choices: { mode: SoundMode; icon: string; label: string }[] = [
    { mode: "muted", icon: "\u{1F507}", label: "Muted" },
    { mode: "subtle", icon: "\u{1F509}", label: "Subtle" },
    { mode: "full", icon: "\u{1F50A}", label: "Full" }
];


/** What `SoundModeMenuGroup` needs. */
export interface SoundModeMenuGroupProps {
    engine: AudioEngine;
}


/**
 * The sound mode as three radio rows (Muted, Subtle, Full) of the table menu,
 * the current one `aria-checked` and, for sighted users, marked with a check.  A press sets the mode and leaves the menu
 * open; it also counts as the first user gesture that unlocks audio.  The
 * rows are not in the tab order: the menu is one stop, and the arrow keys move
 * in it.
 * @param props - The engine
 * @returns The group of rows
 */
export function SoundModeMenuGroup(props: SoundModeMenuGroupProps): ReactElement {
    const { engine } = props;
    const [mode, setMode] = useState(engine.mode);
    return (
        <div role="group" aria-label="Sound">
            {choices.map((choice) => (
                <button
                    key={choice.mode}
                    type="button"
                    role="menuitemradio"
                    aria-checked={mode === choice.mode}
                    tabIndex={-1}
                    className="menu-item"
                    onClick={() => {
                        engine.unlock();
                        engine.setMode(choice.mode);
                        setMode(engine.mode);
                    }}
                >
                    <span aria-hidden="true">{choice.icon}</span>
                    {choice.label}
                    {mode === choice.mode ?
                        <span aria-hidden="true" className="menu-check">{"✓"}</span> :
                        null}
                </button>
            ))}
        </div>
    );
}
