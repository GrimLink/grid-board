/**
 * @typedef {object} GridRect
 * @property {number} x
 * @property {number} y
 * @property {number} w
 * @property {number} h
 */
export type GridRect = {
    x: number;
    y: number;
    w: number;
    h: number;
};
export type GridNode = {
    id: string;
    x: number;
    y: number;
    w: number;
    h: number;
    minW?: number;
    maxW?: number;
    minH?: number;
    maxH?: number;
    /**
     * Never pushed or floated by other nodes.
     */
    locked?: boolean;
    noMove?: boolean;
    noResize?: boolean;
    /**
     * Row the node was last put on. Without gravity a node pushed below it returns there once there is room again.
     */
    home?: number;
    el?: HTMLElement;
};
export type SerializedNode = {
    id: string;
    x: number;
    y: number;
    w: number;
    h: number;
};
export type GridSnapshot = Map<string, GridRect & {
    home?: number;
}>;
/**
 * @typedef {object} GridNode
 * @property {string} id
 * @property {number} x
 * @property {number} y
 * @property {number} w
 * @property {number} h
 * @property {number} [minW]
 * @property {number} [maxW]
 * @property {number} [minH]
 * @property {number} [maxH]
 * @property {boolean} [locked] Never pushed or floated by other nodes.
 * @property {boolean} [noMove]
 * @property {boolean} [noResize]
 * @property {number} [home] Row the node was last put on. Without gravity a node pushed below it returns there once there is room again.
 * @property {HTMLElement} [el]
 */
/**
 * @typedef {{id: string, x: number, y: number, w: number, h: number}} SerializedNode
 */
/**
 * @typedef {Map<string, GridRect & {home?: number}>} GridSnapshot
 */
/**
 * Returns whether two rectangles overlap.
 * @param {GridRect} a
 * @param {GridRect} b
 * @returns {boolean}
 */
export declare function collides(a: GridRect, b: GridRect): boolean;
/**
 * Layout engine for a fixed column grid. Nodes stay where they are put and
 * overlapped nodes are pushed down, so gaps are allowed (GridStack `float: true`),
 * except rows that end up completely empty, which are removed.
 * With `gravity`, every node floats up to fill gaps (GridStack `float: false`).
 * Holds no DOM references.
 */
export declare class GridEngine {
    #private;
    /** @type {number} */
    columns: number;
    /** @type {number} */
    maxRow: number;
    /** @type {boolean} */
    gravity: boolean;
    /** @type {GridNode[]} */
    nodes: GridNode[];
    /**
     * @param {{columns?: number, maxRow?: number, gravity?: boolean}} [options]
     */
    constructor({ columns, maxRow, gravity }?: {
        columns?: number;
        maxRow?: number;
        gravity?: boolean;
    });
    /**
     * Applies the node size limits and keeps it inside the grid.
     * @param {GridNode} node
     * @returns {GridNode}
     */
    constrain(node: GridNode): GridNode;
    /**
     * Finds the first node, other than the ignored one, that overlaps the rectangle.
     * @param {GridRect} rect
     * @param {GridNode} [ignore]
     * @returns {GridNode|undefined}
     */
    collision(rect: GridRect, ignore?: GridNode): GridNode | undefined;
    /**
     * Finds the first free position for a rectangle, scanning rows top to bottom.
     * @param {number} w
     * @param {number} h
     * @returns {{x: number, y: number}|null} null when the rectangle does not fit within `maxRow`
     */
    findSpace(w: number, h: number): {
        x: number;
        y: number;
    } | null;
    /**
     * Adds a node, optionally placing it in the first free spot.
     * @param {GridNode} node
     * @param {{autoPosition?: boolean}} [options]
     * @returns {GridNode[]} nodes whose position or size changed, the new one first
     * @throws {RangeError} when the node does not fit within `maxRow`
     */
    add(node: GridNode, { autoPosition }?: {
        autoPosition?: boolean;
    }): GridNode[];
    /**
     * Removes a node. With gravity the rest floats up. Without it the spot stays
     * empty, except rows the node leaves completely empty, which collapse.
     * @param {string} id
     * @returns {GridNode[]} nodes that moved
     */
    remove(id: string): GridNode[];
    /**
     * Moves or resizes a node, pushing overlapped nodes down.
     * The change is rejected when it lands on a locked node or exceeds `maxRow`.
     * @param {string} id
     * @param {Partial<GridRect>} rect
     * @returns {GridNode[]} nodes whose position or size changed
     */
    update(id: string, rect: Partial<GridRect>): GridNode[];
    /**
     * Moves a node towards a target cell the way a drag should feel. Moving down,
     * the node lands where it is pointed and overlapped nodes are pushed down. Moving
     * up or sideways, a neighbour only gives way once it is half covered, so small
     * pointer movements never shuffle the layout.
     * With gravity a push alone would float back, so in the node's own column it
     * passes every neighbour it covers by half instead.
     * @param {string} id
     * @param {{x: number, y: number}} target
     * @returns {GridNode[]} nodes whose position changed
     */
    moveTo(id: string, target: {
        x: number;
        y: number;
    }): GridNode[];
    /**
     * Moves a node by a number of cells, used for the keyboard and toolbar buttons.
     * Without gravity it pushes like a drag. With gravity a plain step would float
     * back, so a vertical step jumps the node past its neighbour above or below.
     * @param {string} id
     * @param {number} dx
     * @param {number} dy
     * @returns {GridNode[]}
     */
    moveBy(id: string, dx: number, dy: number): GridNode[];
    /**
     * Grows or shrinks a node by a number of cells.
     * @param {string} id
     * @param {number} dw
     * @param {number} dh
     * @returns {GridNode[]}
     */
    resizeBy(id: string, dw: number, dh: number): GridNode[];
    /**
     * Swaps the positions of two nodes, keeping their sizes.
     * @param {string} id
     * @param {string} otherId
     * @returns {GridNode[]}
     */
    swap(id: string, otherId: string): GridNode[];
    /**
     * Pushes nodes that overlap the anchor down, breadth first, then floats everything up.
     * @param {GridNode} anchor
     * @returns {void}
     */
    resolve(anchor: GridNode): void;
    /**
     * Moves a node down until it no longer overlaps a locked node.
     * @param {GridNode} node
     * @returns {void}
     */
    clearLocked(node: GridNode): void;
    /**
     * Floats every node up into free space, closing all gaps. Works with or
     * without gravity, so a free layout can be tidied on request.
     * @returns {GridNode[]} nodes that moved
     */
    compact(): GridNode[];
    /**
     * Re-lays out the nodes for a new column count. Widths are clamped,
     * nodes are pulled inside the grid and reading order is kept.
     * @param {number} columns
     * @returns {GridNode[]} nodes whose position or size changed
     */
    setColumns(columns: number): GridNode[];
    /**
     * Returns the nodes in reading order, row by row then column by column.
     * @returns {GridNode[]}
     */
    sorted(): GridNode[];
    /**
     * Returns a node by id.
     * @param {string} id
     * @returns {GridNode|undefined}
     */
    get(id: string): GridNode | undefined;
    /**
     * Returns the number of rows in use.
     * @returns {number}
     */
    getRows(): number;
    /**
     * Captures every node rectangle, to diff against later or to restore.
     * @returns {GridSnapshot}
     */
    snapshot(): GridSnapshot;
    /**
     * Restores node rectangles from a snapshot.
     * @param {GridSnapshot} snapshot
     * @returns {GridNode[]} nodes that changed
     */
    restore(snapshot: GridSnapshot): GridNode[];
    /**
     * Lists nodes that differ from a snapshot, including nodes added since.
     * @param {GridSnapshot} snapshot
     * @returns {GridNode[]}
     */
    changedSince(snapshot: GridSnapshot): GridNode[];
    /**
     * Returns the layout in reading order as plain data.
     * @returns {SerializedNode[]}
     */
    serialize(): SerializedNode[];
    /**
     * Replaces the layout. Nodes keep their identity when the id matches,
     * so extra fields such as `el` survive. Overlaps are pushed down,
     * nodes without a position are placed in the first free spot.
     * @param {Array<Partial<GridNode> & {id: string}>} items
     * @returns {GridNode[]} nodes that are new or whose position or size changed
     */
    load(items: Array<Partial<GridNode> & {
        id: string;
    }>): GridNode[];
}
