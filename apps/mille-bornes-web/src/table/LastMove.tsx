import { NoneOption, type Option } from "@repo/depot/option";
import type { GameEvent } from "@repo/mille-bornes-core/events";
import type { PlayerView } from "@repo/mille-bornes-core/view";
import { useState, type ReactElement } from "react";
import { describeEvent } from "../text/describeEvent.mjs";
import { type TopBarTone } from "../text/phaseHint.mjs";
import { pickLastMove } from "./pickLastMove.mjs";
import { toneClass } from "./TopBar.js";


/** What `LastMove` shows. */
export interface LastMoveProps {
    /** The batch that started animating most recently; empty before one. */
    events: ReadonlyArray<GameEvent>;
    view:   PlayerView;
    /** The top bar's tone: the line is the second row of the same box. */
    tone:   TopBarTone;
}


/**
 * The most recent move, in one plain line (see `pickLastMove()`).  The line
 * is kept until a later non-empty batch of events replaces it.
 * @param props - The latest started batch, the view it arrived with and the
 * top bar's tone
 * @returns The line, in a polite status region
 */
export function LastMove(props: LastMoveProps): ReactElement {
    const { events, view, tone } = props;
    const [kept, setKept] = useState<Option<GameEvent>>(NoneOption.get());
    const latest = pickLastMove(events);

    // Adjusting state while rendering, so the new line never lags a frame.
    if (latest.isSome && !(kept.isSome && kept.value === latest.value)) {
        setKept(latest);
    }
    const shown = latest.isSome ? latest : kept;

    return (
        <p className={`last-move ${toneClass(tone)}`} role="status">
            <span aria-hidden="true">{"\u{1F4AC} "}</span>
            {shown.match((e) => describeEvent(e, view), () => "Good luck!")}
        </p>
    );
}
