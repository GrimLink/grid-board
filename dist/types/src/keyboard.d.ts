/**
 * @typedef {{type: "move", dx: number, dy: number}
 *   | {type: "resize", dw: number, dh: number}
 *   | {type: "place", edge: "start"|"end"|"top"|"bottom"}} KeyAction
 */
export type KeyAction = {
    type: "move";
    dx: number;
    dy: number;
} | {
    type: "resize";
    dw: number;
    dh: number;
} | {
    type: "place";
    edge: "start" | "end" | "top" | "bottom";
};
/**
 * Maps a key press on a focused item to a grid action, applied at once.
 * Enter, Space and Escape are left to the page, for example to save or cancel an edit.
 * Horizontal arrows follow the visual direction, so they flip in right to left layouts.
 * @param {Pick<KeyboardEvent, "key"|"shiftKey"|"altKey"|"ctrlKey"|"metaKey">} event
 * @param {{rtl?: boolean}} [state]
 * @returns {KeyAction|null}
 */
export declare function keyAction(event: Pick<KeyboardEvent, "key" | "shiftKey" | "altKey" | "ctrlKey" | "metaKey">, { rtl }?: {
    rtl?: boolean;
}): KeyAction | null;
