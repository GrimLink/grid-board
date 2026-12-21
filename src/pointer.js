/**
 * @typedef {object} GridMetrics
 * @property {number} left Start of the content box, in viewport pixels, on the inline start side.
 * @property {number} top
 * @property {number} colStep Column width plus one gap.
 * @property {number} rowStep Row height plus one gap.
 * @property {number} scale Viewport pixels per CSS pixel of the grid, below 1 when it is zoomed out.
 * @property {boolean} rtl
 */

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
export const RESIZE_EDGES = ["n", "e", "s", "w", "ne", "se", "sw", "nw"];

/** Distance in pixels a pointer must travel before a press on a handle becomes a drag. */
export const DRAG_THRESHOLD = 4;

/** Depth in pixels of the band along a scroll edge where a drag scrolls. */
export const SCROLL_ZONE = 48;

/** Fastest scroll while dragging, in pixels per frame, reached at the very edge. */
export const SCROLL_SPEED = 16;

/**
 * Measures the grid tracks of an element, in viewport pixels.
 * @param {HTMLElement} grid
 * @param {number} columns
 * @returns {GridMetrics}
 */
export function measure(grid, columns) {
    const style = getComputedStyle(grid);
    const rect = grid.getBoundingClientRect();
    // Zoom shrinks the rect, but client sizes and computed lengths stay unzoomed
    const scale = grid.offsetWidth ? rect.width / grid.offsetWidth : 1;
    const rtl = style.direction === "rtl";
    const contentLeft =
        rect.left + (grid.clientLeft + parseFloat(style.paddingLeft)) * scale;
    const width =
        (grid.clientWidth -
            parseFloat(style.paddingLeft) -
            parseFloat(style.paddingRight)) *
        scale;
    const columnGap = (parseFloat(style.columnGap) || 0) * scale;
    const rowGap = (parseFloat(style.rowGap) || 0) * scale;
    const firstRow =
        (parseFloat(style.gridTemplateRows) ||
            parseFloat(style.gridAutoRows) ||
            0) * scale;

    return {
        left: rtl ? contentLeft + width : contentLeft,
        top: rect.top + (grid.clientTop + parseFloat(style.paddingTop)) * scale,
        colStep: (width - columnGap * (columns - 1)) / columns + columnGap,
        rowStep: firstRow + rowGap,
        scale,
        rtl,
    };
}

/**
 * Converts a pointer position into grid pixels from the inline start and top.
 * @param {{clientX: number, clientY: number}} point
 * @param {GridMetrics} metrics
 * @returns {{x: number, y: number}}
 */
export function toGrid(point, metrics) {
    return {
        x: metrics.rtl
            ? metrics.left - point.clientX
            : point.clientX - metrics.left,
        y: point.clientY - metrics.top,
    };
}

/**
 * Returns the cell under a pointer.
 * @param {{clientX: number, clientY: number}} point
 * @param {GridMetrics} metrics
 * @returns {{x: number, y: number}}
 */
export function cellAt(point, metrics) {
    const { x, y } = toGrid(point, metrics);

    return {
        x: Math.floor(x / metrics.colStep),
        y: Math.floor(y / metrics.rowStep),
    };
}

/**
 * Returns how far to scroll per frame for a pointer near the top or bottom edge
 * of the visible area. Speed grows the deeper the pointer is in the edge band.
 * @param {number} y Pointer position, in viewport pixels.
 * @param {number} top Top of the visible area.
 * @param {number} bottom Bottom of the visible area.
 * @returns {number} Negative scrolls up, positive down, 0 outside the bands.
 */
export function edgeSpeed(y, top, bottom) {
    const zone = Math.min(SCROLL_ZONE, (bottom - top) / 4);

    if (zone <= 0) {
        return 0;
    }

    if (y < top + zone) {
        return -Math.ceil(SCROLL_SPEED * Math.min(1, (top + zone - y) / zone));
    }

    if (y > bottom - zone) {
        return Math.ceil(
            SCROLL_SPEED * Math.min(1, (y - bottom + zone) / zone),
        );
    }

    return 0;
}

/**
 * Finds the nearest ancestor that scrolls vertically, or the document scroller.
 * @param {Element} el
 * @returns {Element}
 */
export function scrollParent(el) {
    for (let node = el.parentElement; node; node = node.parentElement) {
        const { overflowY } = getComputedStyle(node);

        if (
            /auto|scroll|overlay/.test(overflowY) &&
            node.scrollHeight > node.clientHeight
        ) {
            return node;
        }
    }

    return document.scrollingElement ?? document.documentElement;
}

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
export function resizeRect(rect, edge, dc, dr, limits, rtl = false) {
    const east = edge.includes("e");
    const west = edge.includes("w");
    const atEnd = rtl ? west : east;
    const atStart = rtl ? east : west;
    const clamp = (
        /** @type {number} */ value,
        /** @type {number} */ min,
        /** @type {number} */ max,
    ) => Math.min(Math.max(value, Math.min(min, max)), max);
    let { x, y, w, h } = rect;

    if (atEnd) {
        w = clamp(
            w + dc,
            limits.minW,
            Math.min(limits.maxW, limits.columns - x),
        );
    } else if (atStart) {
        w = clamp(w - dc, limits.minW, Math.min(limits.maxW, x + w));
        x = rect.x + rect.w - w;
    }

    if (edge.includes("s")) {
        h = clamp(
            h + dr,
            limits.minH,
            Math.min(limits.maxH, limits.maxRow - y),
        );
    } else if (edge.includes("n")) {
        h = clamp(h - dr, limits.minH, Math.min(limits.maxH, y + h));
        y = rect.y + rect.h - h;
    }

    return { x, y, w, h };
}

/**
 * Computes the target rectangle of a drag from its start state, never from the
 * previous move, so rounding never accumulates.
 * @param {DragState} drag
 * @param {{clientX: number, clientY: number}} point
 * @param {GridMetrics} metrics
 * @returns {{target: {x?: number, y?: number, w?: number, h?: number}, dx: number, dy: number}}
 */
export function dragTarget(drag, point, metrics) {
    const { x, y } = toGrid(point, metrics);
    const dx = x - drag.startX;
    const dy = y - drag.startY;

    if (drag.mode === "move") {
        return {
            target: {
                x: Math.max(
                    0,
                    Math.round((drag.offsetX + dx) / metrics.colStep),
                ),
                y: Math.max(
                    0,
                    Math.round((drag.offsetY + dy) / metrics.rowStep),
                ),
            },
            dx,
            dy,
        };
    }

    return {
        target: resizeRect(
            drag.rect,
            drag.edge,
            Math.round(dx / metrics.colStep),
            Math.round(dy / metrics.rowStep),
            drag.limits,
            metrics.rtl,
        ),
        dx,
        dy,
    };
}
