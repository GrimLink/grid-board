/**
 * @typedef {object} GridRect
 * @property {number} x
 * @property {number} y
 * @property {number} w
 * @property {number} h
 */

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
export function collides(a, b) {
    return (
        a.x < b.x + b.w && b.x < a.x + a.w && a.y < b.y + b.h && b.y < a.y + a.h
    );
}

/**
 * Clamps a number between a lower and upper bound.
 * @param {number} value
 * @param {number} min
 * @param {number} max
 * @returns {number}
 */
function clamp(value, min, max) {
    return Math.min(Math.max(value, min), max);
}

/**
 * Orders nodes row by row, then column by column.
 * @param {GridRect} a
 * @param {GridRect} b
 * @returns {number}
 */
function readingOrder(a, b) {
    return a.y - b.y || a.x - b.x;
}

/**
 * Layout engine for a fixed column grid. Nodes stay where they are put and
 * overlapped nodes are pushed down, so gaps are allowed (GridStack `float: true`),
 * except rows that end up completely empty, which are removed.
 * With `gravity`, every node floats up to fill gaps (GridStack `float: false`).
 * Holds no DOM references.
 */
export class GridEngine {
    /**
     * @param {{columns?: number, maxRow?: number, gravity?: boolean}} [options]
     */
    constructor({ columns = 12, maxRow = Infinity, gravity = false } = {}) {
        /** @type {number} */
        this.columns = columns;
        /** @type {number} */
        this.maxRow = maxRow;
        /** @type {boolean} */
        this.gravity = gravity;
        /** @type {GridNode[]} */
        this.nodes = [];
    }

    /**
     * Applies the node size limits and keeps it inside the grid.
     * @param {GridNode} node
     * @returns {GridNode}
     */
    constrain(node) {
        const maxW = Math.min(node.maxW ?? this.columns, this.columns);
        const maxH = Math.min(node.maxH ?? this.maxRow, this.maxRow);

        node.w = clamp(
            Math.round(node.w) || 1,
            Math.min(node.minW ?? 1, maxW),
            maxW,
        );
        node.h = clamp(
            Math.round(node.h) || 1,
            Math.min(node.minH ?? 1, maxH),
            maxH,
        );
        node.x = clamp(Math.round(node.x) || 0, 0, this.columns - node.w);
        node.y = clamp(Math.round(node.y) || 0, 0, this.maxRow - node.h);

        return node;
    }

    /**
     * Finds the first node, other than the ignored one, that overlaps the rectangle.
     * @param {GridRect} rect
     * @param {GridNode} [ignore]
     * @returns {GridNode|undefined}
     */
    collision(rect, ignore) {
        return this.nodes.find(
            (node) => node !== ignore && collides(node, rect),
        );
    }

    /**
     * Finds the first free position for a rectangle, scanning rows top to bottom.
     * @param {number} w
     * @param {number} h
     * @returns {{x: number, y: number}|null} null when the rectangle does not fit within `maxRow`
     */
    findSpace(w, h) {
        const lastRow = Math.min(this.maxRow - h, this.getRows());

        for (let y = 0; y <= lastRow; y++) {
            for (let x = 0; x <= this.columns - w; x++) {
                if (!this.collision({ x, y, w, h })) {
                    return { x, y };
                }
            }
        }

        return null;
    }

    /**
     * Adds a node, optionally placing it in the first free spot.
     * @param {GridNode} node
     * @param {{autoPosition?: boolean}} [options]
     * @returns {GridNode[]} nodes whose position or size changed, the new one first
     * @throws {RangeError} when the node does not fit within `maxRow`
     */
    add(node, { autoPosition = false } = {}) {
        const before = this.snapshot();

        this.constrain(node);

        if (autoPosition) {
            const space = this.findSpace(node.w, node.h);

            if (!space) {
                throw new RangeError(`No space for node ${node.id}`);
            }

            Object.assign(node, space);
        } else {
            this.clearLocked(node);
        }

        this.nodes.push(node);
        node.home = node.y;
        this.resolve(node);

        if (this.getRows() > this.maxRow) {
            this.nodes = this.nodes.filter((other) => other !== node);
            this.restore(before);
            throw new RangeError(`No space for node ${node.id}`);
        }

        return [
            node,
            ...this.changedSince(before).filter((other) => other !== node),
        ];
    }

    /**
     * Removes a node. With gravity the rest floats up. Without it the spot stays
     * empty, except rows the node leaves completely empty, which collapse.
     * @param {string} id
     * @returns {GridNode[]} nodes that moved
     */
    remove(id) {
        const before = this.snapshot();

        const removed = this.get(id);

        this.nodes = this.nodes.filter((node) => node !== removed);
        this.#settle();

        if (removed && !this.gravity) {
            this.#collapseRows(removed.y, removed.y + removed.h);
        }

        return this.changedSince(before);
    }

    /**
     * Moves or resizes a node, pushing overlapped nodes down.
     * The change is rejected when it lands on a locked node or exceeds `maxRow`.
     * @param {string} id
     * @param {Partial<GridRect>} rect
     * @returns {GridNode[]} nodes whose position or size changed
     */
    update(id, rect) {
        const node = this.get(id);

        if (!node) {
            return [];
        }

        const before = this.snapshot();

        Object.assign(node, rect);
        this.constrain(node);

        if (
            this.nodes.some(
                (other) =>
                    other.locked && other !== node && collides(other, node),
            )
        ) {
            this.restore(before);

            return [];
        }

        node.home = node.y;
        this.resolve(node);

        if (this.getRows() > this.maxRow) {
            this.restore(before);

            return [];
        }

        return this.changedSince(before);
    }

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
    moveTo(id, target) {
        const node = this.get(id);

        if (!node) {
            return [];
        }

        const before = this.snapshot();
        const from = { x: node.x, y: node.y };

        Object.assign(node, target);
        this.constrain(node);

        if (
            this.nodes.some(
                (other) =>
                    other.locked && other !== node && collides(other, node),
            )
        ) {
            this.restore(before);

            return [];
        }

        const colliders = this.nodes.filter(
            (other) => other !== node && !other.locked && collides(other, node),
        );
        const dy = node.y - from.y;
        const dx = node.x - from.x;

        if (!this.gravity) {
            if (colliders.length && dy < 0) {
                this.#passUp(node, from, colliders);
            } else if (colliders.length === 1 && dy === 0 && dx !== 0) {
                this.#passSideways(node, from, colliders[0]);
            }

            node.home = node.y;
            this.resolve(node);
        } else if (colliders.length && dy > 0) {
            const placed = { x: node.x, y: node.y };

            this.resolve(node);

            // Pushing only works when something holds the node in place. In its own
            // column it floats straight back, so there it passes its neighbours instead.
            if (node.x === from.x && node.y === from.y) {
                this.restore(before);
                Object.assign(node, placed);
                this.#passDown(node, from, colliders);
                this.resolve(node);
            }
        } else {
            if (colliders.length && dy < 0) {
                this.#passUp(node, from, colliders);
            } else if (colliders.length === 1 && dx !== 0) {
                this.#passSideways(node, from, colliders[0]);
            }

            this.resolve(node);
        }

        if (this.getRows() > this.maxRow) {
            this.restore(before);

            return [];
        }

        return this.changedSince(before);
    }

    /**
     * Moving down within its own column: the node goes below every neighbour that
     * started under it and is at least half covered. Those neighbours float up into
     * the space it left, as far as other nodes allow, so nothing else is pushed aside.
     * @param {GridNode} node
     * @param {{x: number, y: number}} from
     * @param {GridNode[]} colliders
     * @returns {void}
     */
    #passDown(node, from, colliders) {
        const passed = colliders.filter(
            (other) =>
                other.y > from.y && (node.y + node.h - other.y) * 2 >= other.h,
        );

        if (passed.length) {
            node.y = Math.max(
                node.y,
                ...passed.map((other) => other.y + other.h),
            );
        }
    }

    /**
     * Moving up: neighbours that started above the node and are less than half
     * covered keep the node underneath them; the rest are pushed below it.
     * @param {GridNode} node
     * @param {{x: number, y: number}} from
     * @param {GridNode[]} colliders
     * @returns {void}
     */
    #passUp(node, from, colliders) {
        const kept = colliders.filter(
            (other) =>
                other.y < from.y && (other.y + other.h - node.y) * 2 < other.h,
        );

        if (kept.length) {
            node.y = Math.max(...kept.map((other) => other.y + other.h));
        }
    }

    /**
     * Moving sideways onto a neighbour that starts on the same row:
     * at least half covered, they swap columns, otherwise the node stays beside it.
     * @param {GridNode} node
     * @param {{x: number, y: number}} from
     * @param {GridNode} other
     * @returns {void}
     */
    #passSideways(node, from, other) {
        if (other.y !== from.y || node.y !== from.y) {
            return;
        }

        const right = node.x > from.x;
        const overlap = right
            ? node.x + node.w - other.x
            : other.x + other.w - node.x;

        if (overlap * 2 < other.w) {
            node.x = right ? other.x - node.w : other.x + other.w;
        } else if (right) {
            other.x = from.x;
            node.x = from.x + other.w;
        } else {
            node.x = other.x;
            other.x = other.x + node.w;
        }

        this.constrain(node);
        this.constrain(other);
    }

    /**
     * Moves a node by a number of cells, used for the keyboard and toolbar buttons.
     * Without gravity it pushes like a drag. With gravity a plain step would float
     * back, so a vertical step jumps the node past its neighbour above or below.
     * @param {string} id
     * @param {number} dx
     * @param {number} dy
     * @returns {GridNode[]}
     */
    moveBy(id, dx, dy) {
        const node = this.get(id);

        if (!node) {
            return [];
        }

        if (!this.gravity) {
            return this.#stepBy(node, dx, dy);
        }

        let y = node.y + dy;

        if (dy < 0) {
            y = this.nodes
                .filter(
                    (other) =>
                        other !== node &&
                        collides(other, { x: node.x, y, w: node.w, h: node.h }),
                )
                .reduce((top, other) => Math.min(top, other.y), y);
        } else if (dy > 0) {
            const below = this.nodes
                .filter(
                    (other) =>
                        other !== node &&
                        other.y >= node.y + node.h &&
                        other.x < node.x + node.w &&
                        node.x < other.x + other.w,
                )
                .sort(readingOrder)[0];

            y = below ? below.y + below.h : node.y;
        }

        return this.update(id, { x: node.x + dx, y });
    }

    /**
     * Step without gravity, for the keyboard and the toolbar buttons. It behaves like
     * a drag by one cell, pushing whatever is in the way down. When the drag rules hold
     * the node back (a neighbour above or beside it covered less than half), the step
     * pushes that neighbour down as well, so a node never gets stuck.
     * @param {GridNode} node
     * @param {number} dx
     * @param {number} dy
     * @returns {GridNode[]}
     */
    #stepBy(node, dx, dy) {
        const from = { x: node.x, y: node.y };
        const target = { x: node.x + dx, y: Math.max(0, node.y + dy) };
        const changed = this.moveTo(node.id, target);

        if (node.x !== from.x || node.y !== from.y) {
            return changed;
        }

        return this.update(node.id, target);
    }

    /**
     * Grows or shrinks a node by a number of cells.
     * @param {string} id
     * @param {number} dw
     * @param {number} dh
     * @returns {GridNode[]}
     */
    resizeBy(id, dw, dh) {
        const node = this.get(id);

        return node ? this.update(id, { w: node.w + dw, h: node.h + dh }) : [];
    }

    /**
     * Swaps the positions of two nodes, keeping their sizes.
     * @param {string} id
     * @param {string} otherId
     * @returns {GridNode[]}
     */
    swap(id, otherId) {
        const node = this.get(id);
        const other = this.get(otherId);

        if (!node || !other || node === other || node.locked || other.locked) {
            return [];
        }

        const before = this.snapshot();
        const { x, y } = node;

        node.x = other.x;
        node.y = other.y;
        other.x = x;
        other.y = y;
        this.constrain(node);
        this.constrain(other);
        node.home = node.y;
        other.home = other.y;
        this.resolve(node);

        if (this.getRows() > this.maxRow) {
            this.restore(before);

            return [];
        }

        return this.changedSince(before);
    }

    /**
     * Pushes nodes that overlap the anchor down, breadth first, then floats everything up.
     * @param {GridNode} anchor
     * @returns {void}
     */
    resolve(anchor) {
        const queue = [anchor];

        for (let current = queue.shift(); current; current = queue.shift()) {
            this.nodes
                .filter(
                    (other) =>
                        other !== current &&
                        other !== anchor &&
                        !other.locked &&
                        collides(other, current),
                )
                .forEach((other) => {
                    other.y = current.y + current.h;
                    this.clearLocked(other);
                    queue.push(other);
                });
        }

        this.#settle(anchor);
    }

    /**
     * Moves a node down until it no longer overlaps a locked node.
     * @param {GridNode} node
     * @returns {void}
     */
    clearLocked(node) {
        let blocker = this.nodes.find(
            (other) => other.locked && other !== node && collides(other, node),
        );

        while (blocker) {
            node.y = blocker.y + blocker.h;
            blocker = this.nodes.find(
                (other) =>
                    other.locked && other !== node && collides(other, node),
            );
        }
    }

    /**
     * Floats every node up into free space, closing all gaps. Works with or
     * without gravity, so a free layout can be tidied on request.
     * @returns {GridNode[]} nodes that moved
     */
    compact() {
        const before = this.snapshot();

        this.#place(undefined, true);
        this.#placeAll();

        return this.changedSince(before);
    }

    /**
     * Clears any remaining overlap after a change. With gravity nodes float up,
     * without it pushed nodes return towards the row they were put on.
     * @param {GridNode} [anchor]
     * @returns {void}
     */
    #settle(anchor) {
        this.#place(anchor, this.gravity);

        if (!this.gravity) {
            this.#returnHome();
        }
    }

    /**
     * Records every node's current row as the row it was put on.
     * @returns {void}
     */
    #placeAll() {
        this.nodes.forEach((node) => {
            node.home = node.y;
        });
    }

    /**
     * Moves pushed nodes back up towards the row they were put on, as far as
     * free space allows, so a push is undone once the pushing node moves away.
     * Nodes never rise above their own row, so the layout stays as placed.
     * @returns {void}
     */
    #returnHome() {
        let moved = true;

        while (moved) {
            moved = false;

            this.sorted().forEach((node) => {
                const home = node.home ?? node.y;

                while (
                    !node.locked &&
                    node.y > home &&
                    !this.collision({ ...node, y: node.y - 1 }, node)
                ) {
                    node.y--;
                    moved = true;
                }
            });
        }

        this.nodes.sort(readingOrder);
    }

    /**
     * Removes the rows in a range that no node covers, by moving everything below
     * them up. Rows above a locked node stay, as the locked node cannot move with them.
     * @param {number} from First row to check.
     * @param {number} to Row after the last one to check.
     * @returns {void}
     */
    #collapseRows(from, to) {
        const start = this.nodes
            .filter((node) => node.locked)
            .reduce((rows, node) => Math.max(rows, node.y + node.h), from);
        const used = new Set();

        this.nodes.forEach((node) => {
            for (let row = node.y; row < node.y + node.h; row++) {
                used.add(row);
            }
        });

        /** @type {number[]} */
        const empty = [];

        for (let row = start; row < Math.min(to, this.getRows()); row++) {
            if (!used.has(row)) {
                empty.push(row);
            }
        }

        if (!empty.length) {
            return;
        }

        this.nodes.forEach((node) => {
            if (!node.locked) {
                node.y -= empty.filter((row) => row < node.y).length;
            }

            if (node.home !== undefined) {
                const home = node.home;

                node.home -= empty.filter((row) => row < home).length;
            }
        });
    }

    /**
     * Places nodes in reading order, pushing each one down past any overlap and,
     * when floating, up through free space one row at a time, so nodes never jump
     * past each other. The anchor goes first among nodes on its row, so the node being
     * moved claims its target spot. Locked nodes stay where they are.
     * @param {GridNode|undefined} anchor
     * @param {boolean} float
     * @returns {void}
     */
    #place(anchor, float) {
        const placed = this.nodes.filter((node) => node.locked);
        const ordered = this.nodes
            .filter((node) => !node.locked)
            .sort(
                (a, b) =>
                    a.y - b.y ||
                    Number(b === anchor) - Number(a === anchor) ||
                    a.x - b.x,
            );
        /**
         * @param {GridNode} node
         * @param {number} y
         * @returns {boolean}
         */
        const blocked = (node, y) =>
            placed.some((other) => collides(other, { ...node, y }));

        ordered.forEach((node) => {
            let y = node.y;

            while (blocked(node, y)) {
                y++;
            }

            while (float && y > 0 && !blocked(node, y - 1)) {
                y--;
            }

            node.y = y;
            placed.push(node);
        });

        this.nodes.sort(readingOrder);
    }

    /**
     * Re-lays out the nodes for a new column count. Widths are clamped,
     * nodes are pulled inside the grid and reading order is kept.
     * @param {number} columns
     * @returns {GridNode[]} nodes whose position or size changed
     */
    setColumns(columns) {
        const before = this.snapshot();
        const ordered = this.sorted();

        this.columns = columns;
        this.nodes = [];

        ordered.forEach((node) => {
            this.constrain(node);
            this.nodes.push(node);
        });
        this.#settle();
        this.#placeAll();

        return this.changedSince(before);
    }

    /**
     * Returns the nodes in reading order, row by row then column by column.
     * @returns {GridNode[]}
     */
    sorted() {
        return [...this.nodes].sort(readingOrder);
    }

    /**
     * Returns a node by id.
     * @param {string} id
     * @returns {GridNode|undefined}
     */
    get(id) {
        return this.nodes.find((node) => node.id === id);
    }

    /**
     * Returns the number of rows in use.
     * @returns {number}
     */
    getRows() {
        return this.nodes.reduce(
            (rows, node) => Math.max(rows, node.y + node.h),
            0,
        );
    }

    /**
     * Captures every node rectangle, to diff against later or to restore.
     * @returns {GridSnapshot}
     */
    snapshot() {
        return new Map(
            this.nodes.map(({ id, x, y, w, h, home }) => [
                id,
                { x, y, w, h, home },
            ]),
        );
    }

    /**
     * Restores node rectangles from a snapshot.
     * @param {GridSnapshot} snapshot
     * @returns {GridNode[]} nodes that changed
     */
    restore(snapshot) {
        const before = this.snapshot();

        this.nodes.forEach((node) =>
            Object.assign(node, snapshot.get(node.id) ?? {}),
        );
        this.nodes.sort(readingOrder);

        return this.changedSince(before);
    }

    /**
     * Lists nodes that differ from a snapshot, including nodes added since.
     * @param {GridSnapshot} snapshot
     * @returns {GridNode[]}
     */
    changedSince(snapshot) {
        return this.nodes.filter((node) => {
            const old = snapshot.get(node.id);

            return (
                !old ||
                old.x !== node.x ||
                old.y !== node.y ||
                old.w !== node.w ||
                old.h !== node.h
            );
        });
    }

    /**
     * Returns the layout in reading order as plain data.
     * @returns {SerializedNode[]}
     */
    serialize() {
        return this.sorted().map(({ id, x, y, w, h }) => ({ id, x, y, w, h }));
    }

    /**
     * Replaces the layout. Nodes keep their identity when the id matches,
     * so extra fields such as `el` survive. Overlaps are pushed down,
     * nodes without a position are placed in the first free spot.
     * @param {Array<Partial<GridNode> & {id: string}>} items
     * @returns {GridNode[]} nodes that are new or whose position or size changed
     */
    load(items) {
        const before = this.snapshot();
        const existing = new Map(this.nodes.map((node) => [node.id, node]));
        /** @type {GridNode[]} */
        const nodes = items.map((item) =>
            Object.assign(
                existing.get(item.id) ?? { x: 0, y: 0, w: 1, h: 1 },
                item,
            ),
        );
        const isAuto = (/** @type {Partial<GridNode>} */ item) =>
            item.x === undefined || item.y === undefined;

        this.nodes = [];

        nodes
            .filter((_node, index) => !isAuto(items[index]))
            .sort(readingOrder)
            .forEach((node) => {
                this.constrain(node);
                this.nodes.push(node);
            });

        this.nodes
            .filter((node) => node.locked)
            .forEach((node) => this.clearLocked(node));
        this.#placeAll();
        this.#settle();

        nodes
            .filter((_node, index) => isAuto(items[index]))
            .forEach((node) => {
                this.constrain(node);
                Object.assign(
                    node,
                    this.findSpace(node.w, node.h) ?? {
                        x: 0,
                        y: this.getRows(),
                    },
                );
                this.nodes.push(node);
            });

        this.nodes.sort(readingOrder);
        this.#placeAll();

        return this.changedSince(before);
    }
}
