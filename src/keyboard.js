/**
 * @typedef {{type: "toggle"}
 *   | {type: "cancel"}
 *   | {type: "move", dx: number, dy: number}
 *   | {type: "resize", dw: number, dh: number}
 *   | {type: "place", edge: "start"|"end"|"top"|"bottom"}} KeyAction
 */

/** @type {Record<string, [number, number]>} */
const ARROWS = {
    ArrowUp: [0, -1],
    ArrowDown: [0, 1],
    ArrowLeft: [-1, 0],
    ArrowRight: [1, 0],
};

/** @type {Record<string, "start"|"end"|"top"|"bottom">} */
const EDGES = {
    Home: "start",
    End: "end",
    PageUp: "top",
    PageDown: "bottom",
};

/**
 * Maps a key press on a focused item to a grid action. Moving and resizing work
 * with or without picking the item up; Escape only cancels a pick up.
 * Horizontal arrows follow the visual direction, so they flip in right to left layouts.
 * @param {Pick<KeyboardEvent, "key"|"shiftKey"|"altKey"|"ctrlKey"|"metaKey">} event
 * @param {{active: boolean, rtl?: boolean}} state
 * @returns {KeyAction|null}
 */
export function keyAction(event, { active, rtl = false }) {
    if (event.altKey || event.ctrlKey || event.metaKey) {
        return null;
    }

    if (event.key === " " || event.key === "Enter") {
        return { type: "toggle" };
    }

    if (event.key === "Escape") {
        return active ? { type: "cancel" } : null;
    }

    const arrow = ARROWS[event.key];

    if (arrow) {
        const dx = rtl ? -arrow[0] : arrow[0];

        return event.shiftKey
            ? { type: "resize", dw: dx, dh: arrow[1] }
            : { type: "move", dx, dy: arrow[1] };
    }

    const edge = EDGES[event.key];

    return edge ? { type: "place", edge } : null;
}
