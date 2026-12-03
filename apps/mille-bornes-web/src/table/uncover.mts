/** The vertical extent of a box on screen, as `getBoundingClientRect()` gives it. */
export interface VerticalSpan {
    readonly top:    number;
    readonly bottom: number;
}


/** The gap kept between a revealed target and the hand above it. */
const marginPx = 8;


/**
 * Works out how far to scroll down so that no target is under the hand,
 * which stays at the bottom of a short screen while the rest scrolls under
 * it.  The targets all sit above the hand in the page, so scrolling down
 * brings the lowest covered one out from under it, and the others with it.
 * A target counts as covered when it overlaps the hand, comes within the
 * margin of it, or is below it (off the screen, under where the hand is);
 * a hand of no height (no layout) covers nothing.
 * On a short screen the targets may not all fit above the hand.  The `keep`
 * target (the topmost lane, where most plays land) wins then: the scroll
 * stops before it leaves the top of the screen, so a lower target (Discard)
 * may stay covered, but never takes the lane out from under the hand.  A
 * `keep` target already partly above the screen (an earlier scroll left it
 * there) is scrolled back down into view: the result is then negative.
 * @param targets - Where the targets are now
 * @param hand - Where the hand is now
 * @param keep - A target to keep fully on screen, if it can be
 * @returns The pixels to scroll down (negative: up); 0 when nothing is covered
 */
export function scrollToUncover(
    targets: ReadonlyArray<VerticalSpan>,
    hand:    VerticalSpan,
    keep?:   VerticalSpan
): number {
    if (hand.bottom <= hand.top) {
        return 0;
    }
    const uncovering = (spans: ReadonlyArray<VerticalSpan>): number => {
        const covered = spans
        .filter((t) => t.bottom + marginPx > hand.top)
        .map((t) => t.bottom + marginPx - hand.top);
        return Math.max(0, ...covered);
    };
    const all = uncovering(targets);
    if (keep === undefined) {
        return all;
    }
    // How far the page may scroll before the lane leaves the top of the screen;
    // negative when it has already left it.
    const room = keep.top < 0 ? keep.top : Math.max(keep.top - marginPx, 0);
    const clearLane = uncovering([keep]);
    return Math.min(all, clearLane > 0 ? Math.max(room, clearLane) : room);
}
