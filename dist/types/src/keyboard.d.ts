/**
 * @typedef {{type: "toggle"}
 *   | {type: "cancel"}
 *   | {type: "move", dx: number, dy: number}
 *   | {type: "resize", dw: number, dh: number}
 *   | {type: "place", edge: "start"|"end"|"top"|"bottom"}} KeyAction
 */
export type KeyAction = {
    type: "toggle";
} | {
    type: "cancel";
} | {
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
 * Maps a key press on a focused item to a grid action. Moving and resizing work
 * with or without picking the item up; Escape only cancels a pick up.
 * Horizontal arrows follow the visual direction, so they flip in right to left layouts.
 * @param {Pick<KeyboardEvent, "key"|"shiftKey"|"altKey"|"ctrlKey"|"metaKey">} event
 * @param {{active: boolean, rtl?: boolean}} state
 * @returns {KeyAction|null}
 */
export declare function keyAction(event: Pick<KeyboardEvent, "key" | "shiftKey" | "altKey" | "ctrlKey" | "metaKey">, { active, rtl }: {
    active: boolean;
    rtl?: boolean;
}): KeyAction | null;
