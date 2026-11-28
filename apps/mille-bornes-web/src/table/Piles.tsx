import { type Option } from "@repo/depot/option";
import type { Card } from "@repo/mille-bornes-core/card";
import type { ReactElement } from "react";
import { cardFace } from "../text/cardFace.mjs";
import { CardView } from "./CardView.js";


/** What `Piles` shows. */
export interface PilesProps {
    drawPileCount: number;
    discardTop:    Option<Card>;
    /** Discards the picked-up card, when the rules allow it. */
    onDiscard:     Option<() => void>;
    /** Draws from the draw pile; some only in the viewer's draw step. */
    onDraw:        Option<() => void>;
    /**
     * Takes the discard pile's top card; some only in the viewer's draw step
     * with a card on the discard pile.
     */
    onTakeDiscard: Option<() => void>;
    /** Whether it is the viewer's draw step: an empty discard pile is dimmed. */
    drawStep:      boolean;
}


// The draw pile's words: its name in the draw step is the action.
function drawPile(count: number, onDraw: Option<() => void>): ReactElement {
    const inside = (
        <>
            <span>Draw</span>
            <span className="pile-count">{count}</span>
        </>
    );
    return onDraw.isSome ?
        <button
            type="button"
            className="pile draw tappable"
            aria-label={`Draw a card, ${count} left`}
            data-anim-anchor="draw-pile"
            onClick={onDraw.value}
        >
            {inside}
        </button> :
        <div
            className="pile draw"
            role="img"
            aria-label={`Draw pile, ${count} ${count === 1 ? "card" : "cards"}`}
            data-anim-anchor="draw-pile"
        >
            {inside}
        </div>;
}


/**
 * The draw pile with its card count and the discard pile showing its top
 * card, or an empty state.  While a card that can be discarded is picked up,
 * the discard pile has a Discard button.  In the viewer's draw step the draw
 * pile is a button, and so is a discard pile with a card on it; an empty one
 * is dimmed, so the draw pile is visibly the only choice.
 * @param props - The draw pile count, the top of the discard pile, the
 * discard and the draws
 * @returns The two piles
 */
export function Piles(props: PilesProps): ReactElement {
    const { drawPileCount, discardTop, onDiscard, onDraw, onTakeDiscard, drawStep } = props;
    return (
        <div className="piles">
            {drawPile(drawPileCount, onDraw)}
            {discardTop.isSome && onTakeDiscard.isSome ?
                <button
                    type="button"
                    className="pile discard tappable"
                    aria-label={`Take ${cardFace(discardTop.value).label} from the discard pile`}
                    data-anim-anchor="discard-pile"
                    onClick={onTakeDiscard.value}
                >
                    <CardView card={discardTop.value} />
                </button> :
                <div
                    className={[
                        "pile discard",
                        onDiscard.isSome ? "targeted" : "",
                        drawStep && discardTop.isNone ? "dimmed" : "",
                    ].filter((c) => c !== "").join(" ")}
                    role="group"
                    aria-label={discardTop.isSome ? "Discard pile" : "Discard pile, empty"}
                    data-anim-anchor="discard-pile"
                >
                    {discardTop.isSome ? <CardView card={discardTop.value} /> : null}
                    {discardTop.isNone && onDiscard.isNone ? <span>Discard</span> : null}
                    {onDiscard.isSome ?
                        <button
                            type="button"
                            className="button primary pile-target"
                            onClick={onDiscard.value}
                        >
                            Discard
                        </button> :
                        null}
                </div>}
        </div>
    );
}
