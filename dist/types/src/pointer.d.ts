/**
 * @typedef {object} GridMetrics
 * @property {number} left Start of the content box, in viewport pixels, on the inline start side.
 * @property {number} top
 * @property {number} colStep Column width plus one gap.
 * @property {number} rowStep Row height plus one gap.
 * @property {number} scale Viewport pixels per CSS pixel of the grid, below 1 when it is zoomed out.
 * @property {boolean} rtl
 */
export type GridMetrics = {
    /**
     * Start of the content box, in viewport pixels, on the inline start side.
     */
    left: number;
    top: number;
    /**
     * Column width plus one gap.
     */
    colStep: number;
    /**
     * Row height plus one gap.
     */
    rowStep: number;
    /**
     * Viewport pixels per CSS pixel of the grid, below 1 when it is zoomed out.
     */
    scale: number;
    rtl: boolean;
};
export type DragState = {
    pointerId: number;
    mode: "move" | "resize";
    /**
     * Pointer position at the start, in grid pixels from the inline start.
     */
    startX: number;
    startY: number;
    /**
     * Item position at the start, in grid pixels from the inline start.
     */
    offsetX: number;
    offsetY: number;
    /**
     * Edge or corner being dragged, for a resize.
     */
    edge: ResizeEdge;
    /**
     * Item cells at the start.
     */
    rect: import("./engine.js").GridRect;
    limits: ResizeLimits;
};
export type ResizeEdge = "n" | "e" | "s" | "w" | "ne" | "se" | "sw" | "nw";
export type ResizeLimits = {
    columns: number;
    maxRow: number;
    minW: number;
    maxW: number;
    minH: number;
    maxH: number;
};
/**
 * @typedef {object} DragState
 * @property {number} pointerId
 * @property {"move"|"resize"} mode
 * @property {number} startX Pointer position at the start, in grid pixels from the inline start.
 * @property {number} startY
 * @property {number} offsetX Item position at the start, in grid pixels from the inline start.
 * @property {number} offsetY
 * @property {ResizeEdge} edge Edge or corner being dragged, for a resize.
 * @property {import("./engine.js").GridRect} rect Item cells at the start.
 * @property {ResizeLimits} limits
 */
/**
 * Physical edge or corner of an item, as in GridStack's `resizable.handles`.
 * @typedef {"n"|"e"|"s"|"w"|"ne"|"se"|"sw"|"nw"} ResizeEdge
 */
/**
 * @typedef {object} ResizeLimits
 * @property {number} columns
 * @property {number} maxRow
 * @property {number} minW
 * @property {number} maxW
 * @property {number} minH
 * @property {number} maxH
 */
/** @type {ResizeEdge[]} */
export declare const RESIZE_EDGES: ResizeEdge[];
/** Distance in pixels a pointer must travel before a press on a handle becomes a drag. */
export declare const DRAG_THRESHOLD = 4;
/** Depth in pixels of the band along a scroll edge where a drag scrolls. */
export declare const SCROLL_ZONE = 48;
/** Fastest scroll while dragging, in pixels per frame, reached at the very edge. */
export declare const SCROLL_SPEED = 16;
/**
 * Measures the grid tracks of an element, in viewport pixels.
 * @param {HTMLElement} grid
 * @param {number} columns
 * @returns {GridMetrics}
 */
export declare function measure(grid: HTMLElement, columns: number): GridMetrics;
/**
 * Converts a pointer position into grid pixels from the inline start and top.
 * @param {{clientX: number, clientY: number}} point
 * @param {GridMetrics} metrics
 * @returns {{x: number, y: number}}
 */
export declare function toGrid(point: {
    clientX: number;
    clientY: number;
}, metrics: GridMetrics): {
    x: number;
    y: number;
};
/**
 * Returns the cell under a pointer.
 * @param {{clientX: number, clientY: number}} point
 * @param {GridMetrics} metrics
 * @returns {{x: number, y: number}}
 */
export declare function cellAt(point: {
    clientX: number;
    clientY: number;
}, metrics: GridMetrics): {
    x: number;
    y: number;
};
/**
 * Returns how far to scroll per frame for a pointer near the top or bottom edge
 * of the visible area. Speed grows the deeper the pointer is in the edge band.
 * @param {number} y Pointer position, in viewport pixels.
 * @param {number} top Top of the visible area.
 * @param {number} bottom Bottom of the visible area.
 * @returns {number} Negative scrolls up, positive down, 0 outside the bands.
 */
export declare function edgeSpeed(y: number, top: number, bottom: number): number;
/**
 * Finds the nearest ancestor that scrolls vertically, or the document scroller.
 * @param {Element} el
 * @returns {Element}
 */
export declare function scrollParent(el: Element): Element;
/**
 * Resizes a rectangle from one edge or corner, keeping the opposite edge in place.
 * Column deltas are in reading direction, so in right to left layouts the east edge is the start.
 * @param {import("./engine.js").GridRect} rect
 * @param {ResizeEdge} edge
 * @param {number} dc Columns moved, positive towards the inline end.
 * @param {number} dr Rows moved, positive downwards.
 * @param {ResizeLimits} limits
 * @param {boolean} [rtl]
 * @returns {import("./engine.js").GridRect}
 */
export declare function resizeRect(rect: import("./engine.js").GridRect, edge: ResizeEdge, dc: number, dr: number, limits: ResizeLimits, rtl?: boolean): import("./engine.js").GridRect;
/**
 * Computes the target rectangle of a drag from its start state, never from the
 * previous move, so rounding never accumulates.
 * @param {DragState} drag
 * @param {{clientX: number, clientY: number}} point
 * @param {GridMetrics} metrics
 * @returns {{target: {x?: number, y?: number, w?: number, h?: number}, dx: number, dy: number}}
 */
export declare function dragTarget(drag: DragState, point: {
    clientX: number;
    clientY: number;
}, metrics: GridMetrics): {
    target: {
        x?: number;
        y?: number;
        w?: number;
        h?: number;
    };
    dx: number;
    dy: number;
};
