import { GridEngine } from "./engine.js";
export type GridNode = import("./engine.js").GridNode;
export type GridRect = import("./engine.js").GridRect;
export type GridSnapshot = import("./engine.js").GridSnapshot;
export type SerializedNode = import("./engine.js").SerializedNode;
export type GridLabels = import("./announcer.js").GridLabels;
export type DragState = import("./pointer.js").DragState;
export type ResizeEdge = import("./pointer.js").ResizeEdge;
export type ItemNode = GridNode & {
    el: HTMLElement;
};
export type ActiveState = {
    el: HTMLElement;
    node: ItemNode;
    mode: "move" | "resize";
    /**
     * `pick` covers the keyboard and single pointer clicks.
     */
    source: "pointer" | "pick";
    /**
     * Layout at the start, used to cancel and to compute pointer targets.
     */
    snapshot: GridSnapshot;
};
export type PendingPress = {
    pointerId: number;
    clientX: number;
    clientY: number;
    el: HTMLElement;
};
/**
 * @typedef {import("./engine.js").GridNode} GridNode
 * @typedef {import("./engine.js").GridRect} GridRect
 * @typedef {import("./engine.js").GridSnapshot} GridSnapshot
 * @typedef {import("./engine.js").SerializedNode} SerializedNode
 * @typedef {import("./announcer.js").GridLabels} GridLabels
 * @typedef {import("./pointer.js").DragState} DragState
 * @typedef {import("./pointer.js").ResizeEdge} ResizeEdge
 */
/**
 * @typedef {GridNode & {el: HTMLElement}} ItemNode
 */
/**
 * @typedef {object} ActiveState
 * @property {HTMLElement} el
 * @property {ItemNode} node
 * @property {"move"|"resize"} mode
 * @property {"pointer"|"pick"} source `pick` covers the keyboard and single pointer clicks.
 * @property {GridSnapshot} snapshot Layout at the start, used to cancel and to compute pointer targets.
 */
/**
 * @typedef {object} PendingPress
 * @property {number} pointerId
 * @property {number} clientX
 * @property {number} clientY
 * @property {HTMLElement} el
 */
export declare const TAG = "grid-board";
export type Control = {
    type: "move" | "resize";
    /**
     * Cells in x and y. Move steps are visual, so x flips in right to left layouts.
     */
    step: [number, number];
    icon: string;
    label: "moveLeft" | "moveUp" | "moveDown" | "moveRight" | "narrower" | "wider" | "shorter" | "taller";
};
/**
 * Accessible dashboard grid. Lays out `[data-grid-item]` children on a CSS grid
 * and lets them be moved and resized with a pointer, a single click or the keyboard.
 *
 * @fires CustomEvent#grid:added
 * @fires CustomEvent#grid:removed
 * @fires CustomEvent#grid:change
 * @fires CustomEvent#grid:movestart
 * @fires CustomEvent#grid:moveend
 * @fires CustomEvent#grid:resizestart
 * @fires CustomEvent#grid:resizeend
 * @fires CustomEvent#grid:pickup
 * @fires CustomEvent#grid:drop
 */
export declare class GridBoard extends HTMLElement {
    #private;
    static observedAttributes: string[];
    connectedCallback(): void;
    disconnectedCallback(): void;
    /**
     * @param {string} name
     * @param {string|null} _oldValue
     * @param {string|null} value
     * @returns {void}
     */
    attributeChangedCallback(name: string, _oldValue: string | null, value: string | null): void;
    /**
     * The layout engine. Read it freely; change the layout through the element
     * methods so the DOM and events stay in sync.
     * @type {GridEngine}
     */
    get engine(): GridEngine;
    /**
     * Items in reading order.
     * @type {HTMLElement[]}
     */
    get items(): HTMLElement[];
    /** @type {boolean} */
    get editing(): boolean;
    set editing(value: boolean);
    /** @type {number} */
    get columns(): number;
    set columns(value: number);
    /**
     * Announcement and control strings, merged over the English defaults.
     * @type {GridLabels}
     */
    get labels(): GridLabels;
    /**
     * Accepts a partial set of strings, the rest stays English.
     * @param {Partial<GridLabels>} value
     */
    set labels(value: Partial<GridLabels>);
    /**
     * Returns the layout node of an item.
     * @param {Element} el
     * @returns {GridNode|undefined}
     */
    nodeOf(el: Element): GridNode | undefined;
    /**
     * Adds an element to the layout, appending it when it lives elsewhere.
     * Without `data-x` and `data-y` it takes the first free spot.
     * @param {HTMLElement} el
     * @returns {GridNode|undefined} undefined when the item does not fit within `max-row`
     */
    addItem(el: HTMLElement): GridNode | undefined;
    /**
     * Takes an element out of the layout.
     * @param {HTMLElement} el
     * @param {{removeDOM?: boolean}} [options] Keep the element with `removeDOM: false`; remove its `data-grid-item` attribute to stop it from being adopted again.
     * @returns {void}
     */
    removeItem(el: HTMLElement, { removeDOM }?: {
        removeDOM?: boolean;
    }): void;
    /**
     * Clears the layout.
     * @param {{removeDOM?: boolean}} [options]
     * @returns {void}
     */
    removeAll({ removeDOM }?: {
        removeDOM?: boolean;
    }): void;
    /**
     * Moves or resizes an item, pushing others out of the way.
     * @param {HTMLElement} el
     * @param {Partial<GridRect>} rect
     * @returns {void}
     */
    updateItem(el: HTMLElement, rect: Partial<GridRect>): void;
    /**
     * Moves every item up into free space, closing all gaps. Without the `gravity`
     * attribute gaps are allowed, so this is how a layout gets tidied on request.
     * @returns {void}
     */
    compact(): void;
    /**
     * Returns the layout in reading order.
     * @returns {SerializedNode[]}
     */
    serialize(): SerializedNode[];
    /**
     * Applies a saved layout to the items with matching ids.
     * Items missing from the layout keep their spot as far as possible; unknown ids are ignored.
     * @param {Array<Partial<SerializedNode> & {id: string}>} layout
     * @returns {void}
     */
    load(layout: Array<Partial<SerializedNode> & {
        id: string;
    }>): void;
    /**
     * Picks an item up as if it was activated, and focuses it.
     * @param {HTMLElement} el
     * @returns {boolean} whether the item was picked up
     */
    startMove(el: HTMLElement): boolean;
    /**
     * Cancels an active move or resize and restores the layout from before it started.
     * @returns {void}
     */
    cancel(): void;
    /**
     * @param {Event} event
     * @returns {void}
     */
    handleEvent(event: Event): void;
}
