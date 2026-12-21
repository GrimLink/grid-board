"use strict";
var GridBoard = (() => {
  var __defProp = Object.defineProperty;
  var __getOwnPropDesc = Object.getOwnPropertyDescriptor;
  var __getOwnPropNames = Object.getOwnPropertyNames;
  var __hasOwnProp = Object.prototype.hasOwnProperty;
  var __export = (target, all) => {
    for (var name in all)
      __defProp(target, name, { get: all[name], enumerable: true });
  };
  var __copyProps = (to, from, except, desc) => {
    if (from && typeof from === "object" || typeof from === "function") {
      for (let key of __getOwnPropNames(from))
        if (!__hasOwnProp.call(to, key) && key !== except)
          __defProp(to, key, { get: () => from[key], enumerable: !(desc = __getOwnPropDesc(from, key)) || desc.enumerable });
    }
    return to;
  };
  var __toCommonJS = (mod) => __copyProps(__defProp({}, "__esModule", { value: true }), mod);

  // index.js
  var index_exports = {};
  __export(index_exports, {
    GridBoard: () => GridBoard,
    GridEngine: () => GridEngine,
    LABELS: () => LABELS,
    TAG: () => TAG,
    collides: () => collides,
    format: () => format
  });

  // src/announcer.js
  var LABELS = {
    item: "Item",
    roledescription: "movable item",
    instructions: "Arrow keys move, Shift and arrow keys resize.",
    moved: "%1 moved to row %2, column %3.",
    resized: "%1 resized to %2 columns by %3 rows."
  };
  function format(text, ...args) {
    return text.replace(
      /%(\d+)/g,
      (match, index) => String(args[index - 1] ?? match)
    );
  }
  function parseLabels(json) {
    try {
      return { ...LABELS, ...JSON.parse(json || "{}") };
    } catch {
      return { ...LABELS };
    }
  }
  var Announcer = class {
    /**
     * @param {HTMLElement} host
     * @param {string} id Unique prefix for generated ids.
     */
    constructor(host, id) {
      this.host = host;
      this.instructionsId = `${id}-instructions`;
      this.status = null;
      this.instructions = null;
    }
    /**
     * Adds the live region and instructions when they are missing.
     * @param {GridLabels} labels
     * @returns {void}
     */
    ensure(labels) {
      if (!this.status?.isConnected) {
        this.status = document.createElement("div");
        this.status.setAttribute("role", "status");
        this.status.setAttribute("data-grid-status", "");
        this.host.prepend(this.status);
      }
      if (!this.instructions?.isConnected) {
        this.instructions = document.createElement("div");
        this.instructions.id = this.instructionsId;
        this.instructions.hidden = true;
        this.instructions.setAttribute("data-grid-instructions", "");
        this.host.prepend(this.instructions);
      }
      this.instructions.textContent = labels.instructions;
    }
    /**
     * Sets the live region text.
     * @param {string} message
     * @returns {void}
     */
    say(message) {
      if (this.status) {
        this.status.textContent = message;
      }
    }
  };

  // src/engine.js
  function collides(a, b) {
    return a.x < b.x + b.w && b.x < a.x + a.w && a.y < b.y + b.h && b.y < a.y + a.h;
  }
  function clamp(value, min, max) {
    return Math.min(Math.max(value, min), max);
  }
  function readingOrder(a, b) {
    return a.y - b.y || a.x - b.x;
  }
  var GridEngine = class {
    /**
     * @param {{columns?: number, maxRow?: number}} [options]
     */
    constructor({ columns = 12, maxRow = Infinity } = {}) {
      this.columns = columns;
      this.maxRow = maxRow;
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
        maxW
      );
      node.h = clamp(
        Math.round(node.h) || 1,
        Math.min(node.minH ?? 1, maxH),
        maxH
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
        (node) => node !== ignore && collides(node, rect)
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
        ...this.changedSince(before).filter((other) => other !== node)
      ];
    }
    /**
     * Removes a node. Its spot stays empty, except rows it leaves completely
     * empty, which collapse.
     * @param {string} id
     * @returns {GridNode[]} nodes that moved
     */
    remove(id) {
      const before = this.snapshot();
      const removed = this.get(id);
      this.nodes = this.nodes.filter((node) => node !== removed);
      this.#settle();
      if (removed) {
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
      if (this.nodes.some(
        (other) => other.locked && other !== node && collides(other, node)
      )) {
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
      if (this.nodes.some(
        (other) => other.locked && other !== node && collides(other, node)
      )) {
        this.restore(before);
        return [];
      }
      const colliders = this.nodes.filter(
        (other) => other !== node && !other.locked && collides(other, node)
      );
      const dy = node.y - from.y;
      const dx = node.x - from.x;
      if (colliders.length && dy < 0) {
        this.#passUp(node, from, colliders);
      } else if (colliders.length === 1 && dy === 0 && dx !== 0) {
        this.#passSideways(node, from, colliders[0]);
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
     * Moving up: neighbours that started above the node and are less than half
     * covered keep the node underneath them; the rest are pushed below it.
     * @param {GridNode} node
     * @param {{x: number, y: number}} from
     * @param {GridNode[]} colliders
     * @returns {void}
     */
    #passUp(node, from, colliders) {
      const kept = colliders.filter(
        (other) => other.y < from.y && (other.y + other.h - node.y) * 2 < other.h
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
      const overlap = right ? node.x + node.w - other.x : other.x + other.w - node.x;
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
     * Moves a node by a number of cells, for the keyboard and the action buttons.
     * It behaves like a drag by one cell, pushing whatever is in the way down. When
     * the drag rules hold the node back (a neighbour above or beside it covered less
     * than half), the step pushes that neighbour down as well, so a node never gets stuck.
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
      const from = { x: node.x, y: node.y };
      const target = { x: node.x + dx, y: Math.max(0, node.y + dy) };
      const changed = this.moveTo(id, target);
      if (node.x !== from.x || node.y !== from.y) {
        return changed;
      }
      return this.update(id, target);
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
     * Pushes nodes that overlap the anchor down, breadth first, then lets pushed
     * nodes return towards their own row.
     * @param {GridNode} anchor
     * @returns {void}
     */
    resolve(anchor) {
      const queue = [anchor];
      for (let current = queue.shift(); current; current = queue.shift()) {
        this.nodes.filter(
          (other) => other !== current && other !== anchor && !other.locked && collides(other, current)
        ).forEach((other) => {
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
        (other) => other.locked && other !== node && collides(other, node)
      );
      while (blocker) {
        node.y = blocker.y + blocker.h;
        blocker = this.nodes.find(
          (other) => other.locked && other !== node && collides(other, node)
        );
      }
    }
    /**
     * Floats every node up into free space, closing all gaps.
     * @returns {GridNode[]} nodes that moved
     */
    compact() {
      const before = this.snapshot();
      this.#place(void 0, true);
      this.#placeAll();
      return this.changedSince(before);
    }
    /**
     * Clears any remaining overlap after a change, then lets pushed nodes
     * return towards the row they were put on.
     * @param {GridNode} [anchor]
     * @returns {void}
     */
    #settle(anchor) {
      this.#place(anchor, false);
      this.#returnHome();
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
          while (!node.locked && node.y > home && !this.collision({ ...node, y: node.y - 1 }, node)) {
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
      const start = this.nodes.filter((node) => node.locked).reduce((rows, node) => Math.max(rows, node.y + node.h), from);
      const used = /* @__PURE__ */ new Set();
      this.nodes.forEach((node) => {
        for (let row = node.y; row < node.y + node.h; row++) {
          used.add(row);
        }
      });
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
        if (node.home !== void 0) {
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
      const ordered = this.nodes.filter((node) => !node.locked).sort(
        (a, b) => a.y - b.y || Number(b === anchor) - Number(a === anchor) || a.x - b.x
      );
      const blocked = (node, y) => placed.some((other) => collides(other, { ...node, y }));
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
        0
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
          { x, y, w, h, home }
        ])
      );
    }
    /**
     * Restores node rectangles from a snapshot.
     * @param {GridSnapshot} snapshot
     * @returns {GridNode[]} nodes that changed
     */
    restore(snapshot) {
      const before = this.snapshot();
      this.nodes.forEach(
        (node) => Object.assign(node, snapshot.get(node.id) ?? {})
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
        return !old || old.x !== node.x || old.y !== node.y || old.w !== node.w || old.h !== node.h;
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
      const nodes = items.map(
        (item) => Object.assign(
          existing.get(item.id) ?? { x: 0, y: 0, w: 1, h: 1 },
          item
        )
      );
      const isAuto = (item) => item.x === void 0 || item.y === void 0;
      this.nodes = [];
      nodes.filter((_node, index) => !isAuto(items[index])).sort(readingOrder).forEach((node) => {
        this.constrain(node);
        this.nodes.push(node);
      });
      this.nodes.filter((node) => node.locked).forEach((node) => this.clearLocked(node));
      this.#placeAll();
      this.#settle();
      nodes.filter((_node, index) => isAuto(items[index])).forEach((node) => {
        this.constrain(node);
        Object.assign(
          node,
          this.findSpace(node.w, node.h) ?? {
            x: 0,
            y: this.getRows()
          }
        );
        this.nodes.push(node);
      });
      this.nodes.sort(readingOrder);
      this.#placeAll();
      return this.changedSince(before);
    }
  };

  // src/keyboard.js
  var ARROWS = {
    ArrowUp: [0, -1],
    ArrowDown: [0, 1],
    ArrowLeft: [-1, 0],
    ArrowRight: [1, 0]
  };
  var EDGES = {
    Home: "start",
    End: "end",
    PageUp: "top",
    PageDown: "bottom"
  };
  function keyAction(event, { rtl = false } = {}) {
    if (event.altKey || event.ctrlKey || event.metaKey) {
      return null;
    }
    const arrow = ARROWS[event.key];
    if (arrow) {
      const dx = rtl ? -arrow[0] : arrow[0];
      return event.shiftKey ? { type: "resize", dw: dx, dh: arrow[1] } : { type: "move", dx, dy: arrow[1] };
    }
    const edge = EDGES[event.key];
    return edge ? { type: "place", edge } : null;
  }

  // src/pointer.js
  var RESIZE_EDGES = ["n", "e", "s", "w", "ne", "se", "sw", "nw"];
  var DRAG_THRESHOLD = 4;
  var SCROLL_ZONE = 48;
  var SCROLL_SPEED = 16;
  function measure(grid, columns) {
    const style = getComputedStyle(grid);
    const rect = grid.getBoundingClientRect();
    const scale = grid.offsetWidth ? rect.width / grid.offsetWidth : 1;
    const rtl = style.direction === "rtl";
    const contentLeft = rect.left + (grid.clientLeft + parseFloat(style.paddingLeft)) * scale;
    const width = (grid.clientWidth - parseFloat(style.paddingLeft) - parseFloat(style.paddingRight)) * scale;
    const columnGap = (parseFloat(style.columnGap) || 0) * scale;
    const rowGap = (parseFloat(style.rowGap) || 0) * scale;
    const firstRow = (parseFloat(style.gridTemplateRows) || parseFloat(style.gridAutoRows) || 0) * scale;
    return {
      left: rtl ? contentLeft + width : contentLeft,
      top: rect.top + (grid.clientTop + parseFloat(style.paddingTop)) * scale,
      colStep: (width - columnGap * (columns - 1)) / columns + columnGap,
      rowStep: firstRow + rowGap,
      scale,
      rtl
    };
  }
  function toGrid(point, metrics) {
    return {
      x: metrics.rtl ? metrics.left - point.clientX : point.clientX - metrics.left,
      y: point.clientY - metrics.top
    };
  }
  function edgeSpeed(y, top, bottom) {
    const zone = Math.min(SCROLL_ZONE, (bottom - top) / 4);
    if (zone <= 0) {
      return 0;
    }
    if (y < top + zone) {
      return -Math.ceil(SCROLL_SPEED * Math.min(1, (top + zone - y) / zone));
    }
    if (y > bottom - zone) {
      return Math.ceil(
        SCROLL_SPEED * Math.min(1, (y - bottom + zone) / zone)
      );
    }
    return 0;
  }
  function scrollParent(el) {
    for (let node = el.parentElement; node; node = node.parentElement) {
      const { overflowY } = getComputedStyle(node);
      if (/auto|scroll|overlay/.test(overflowY) && node.scrollHeight > node.clientHeight) {
        return node;
      }
    }
    return document.scrollingElement ?? document.documentElement;
  }
  function resizeRect(rect, edge, dc, dr, limits, rtl = false) {
    const east = edge.includes("e");
    const west = edge.includes("w");
    const atEnd = rtl ? west : east;
    const atStart = rtl ? east : west;
    const clamp2 = (value, min, max) => Math.min(Math.max(value, Math.min(min, max)), max);
    let { x, y, w, h } = rect;
    if (atEnd) {
      w = clamp2(
        w + dc,
        limits.minW,
        Math.min(limits.maxW, limits.columns - x)
      );
    } else if (atStart) {
      w = clamp2(w - dc, limits.minW, Math.min(limits.maxW, x + w));
      x = rect.x + rect.w - w;
    }
    if (edge.includes("s")) {
      h = clamp2(
        h + dr,
        limits.minH,
        Math.min(limits.maxH, limits.maxRow - y)
      );
    } else if (edge.includes("n")) {
      h = clamp2(h - dr, limits.minH, Math.min(limits.maxH, y + h));
      y = rect.y + rect.h - h;
    }
    return { x, y, w, h };
  }
  function dragTarget(drag, point, metrics) {
    const { x, y } = toGrid(point, metrics);
    const dx = x - drag.startX;
    const dy = y - drag.startY;
    if (drag.mode === "move") {
      return {
        target: {
          x: Math.max(
            0,
            Math.round((drag.offsetX + dx) / metrics.colStep)
          ),
          y: Math.max(
            0,
            Math.round((drag.offsetY + dy) / metrics.rowStep)
          )
        },
        dx,
        dy
      };
    }
    return {
      target: resizeRect(
        drag.rect,
        drag.edge,
        Math.round(dx / metrics.colStep),
        Math.round(dy / metrics.rowStep),
        drag.limits,
        metrics.rtl
      ),
      dx,
      dy
    };
  }

  // src/element.js
  var TAG = "grid-board";
  var ITEM = "[data-grid-item]";
  var ACTION = "[data-grid-action], [data-grid-size]";
  var KEEP = `[data-grid-handle], [data-grid-keep], ${ACTION}`;
  var INTERACTIVE = "a[href], button, input, select, textarea, summary, label, [contenteditable], [tabindex]";
  var HEADING = "h1, h2, h3, h4, h5, h6, [role='heading']";
  var RECT_KEYS = ["x", "y", "w", "h"];
  var ACTIONS = {
    left: { type: "move", step: [-1, 0] },
    up: { type: "move", step: [0, -1] },
    down: { type: "move", step: [0, 1] },
    right: { type: "move", step: [1, 0] },
    narrower: { type: "resize", step: [-1, 0] },
    wider: { type: "resize", step: [1, 0] },
    shorter: { type: "resize", step: [0, -1] },
    taller: { type: "resize", step: [0, 1] }
  };
  var OWN_ROLE = /* @__PURE__ */ new Set(["article", "li", "aside", "form", "fieldset"]);
  var uid = 0;
  function hasElement(node) {
    return node.el instanceof HTMLElement;
  }
  function intAttr(el, name) {
    const value = parseInt(el.getAttribute(name) ?? "", 10);
    return Number.isNaN(value) ? void 0 : value;
  }
  function flag(el, name) {
    return el.hasAttribute(name) && el.getAttribute(name) !== "false";
  }
  function setAttr(el, name, value) {
    if (el.getAttribute(name) !== value) {
      el.setAttribute(name, value);
    }
  }
  function parseSize(value) {
    const [w, h] = value.split("x").map((part) => Number.parseInt(part, 10));
    return {
      w: Number.isInteger(w) ? w : null,
      h: Number.isInteger(h) ? h : null
    };
  }
  var stackSheets = /* @__PURE__ */ new WeakMap();
  function addStackRule(root, value) {
    if (!(root instanceof Document || root instanceof ShadowRoot)) {
      return;
    }
    if (!/^\d+(\.\d+)?(px|rem|em|ch)$/.test(value)) {
      console.warn(`Invalid stack-below length "${value}"`);
      return;
    }
    let entry = stackSheets.get(root);
    if (!entry) {
      entry = { sheet: new CSSStyleSheet(), values: /* @__PURE__ */ new Set() };
      root.adoptedStyleSheets = [...root.adoptedStyleSheets, entry.sheet];
      stackSheets.set(root, entry);
    }
    if (!entry.values.has(value)) {
      entry.values.add(value);
      entry.sheet.insertRule(
        `@container (inline-size < ${value}) { :where(${TAG}[stack-below="${value}"]:not([editing])) > :where([data-grid-item]) { grid-column: 1 / -1; grid-row: auto / span var(--h, 1); } }`
      );
    }
  }
  var GridBoard = class extends HTMLElement {
    static observedAttributes = [
      "columns",
      "max-row",
      "min-row",
      "editing",
      "labels",
      "stack-below",
      "inert-content"
    ];
    /** @type {GridEngine} */
    #engine = new GridEngine();
    /** @type {WeakMap<Element, ItemNode>} */
    #nodes = /* @__PURE__ */ new WeakMap();
    /** @type {string} */
    #id = `${TAG}-${++uid}`;
    /** @type {GridLabels} */
    #labels = parseLabels(null);
    /** @type {Announcer} */
    #announcer = new Announcer(this, this.#id);
    /** @type {boolean} */
    #editing = false;
    /** @type {ActiveState|null} */
    #active = null;
    /** @type {DragState|null} */
    #drag = null;
    /** @type {string} */
    #dragKey = "";
    /** @type {{clientX: number, clientY: number}|null} Last pointer position of a drag, replayed while scrolling. */
    #dragPoint = null;
    /** @type {Element|null} */
    #scroller = null;
    /** @type {number} Rows a drag may scroll down to: the layout at the start plus the item. */
    #scrollRows = 0;
    /** @type {number} */
    #scrollFrame = 0;
    /** @type {WeakSet<Element>} */
    #placed = /* @__PURE__ */ new WeakSet();
    /** @type {WeakMap<Element, Animation>} */
    #animations = /* @__PURE__ */ new WeakMap();
    /** @type {WeakMap<Element, Record<string, string|null>>} Item attributes from before edit mode. */
    #savedAttributes = /* @__PURE__ */ new WeakMap();
    /** @type {Element|null} Element that animates itself and must not be slid by a render. */
    #still = null;
    /** @type {PendingPress|null} */
    #pending = null;
    /** @type {HTMLElement|null} */
    #placeholder = null;
    /** @type {HTMLElement|null} */
    #cells = null;
    /** @type {Set<HTMLElement>} */
    #inerted = /* @__PURE__ */ new Set();
    /** @type {Set<HTMLElement>} Items inserted in the current task, see #reorder */
    #fresh = /* @__PURE__ */ new Set();
    /** @type {boolean} */
    #pointerDown = false;
    /** @type {boolean} */
    #suppressClick = false;
    /** @type {boolean} */
    #listening = false;
    /** @type {MutationObserver} */
    #mutations = new MutationObserver((records) => this.#onMutation(records));
    /** @type {number} The `stack-below` width in CSS pixels, 0 when unset or invalid. */
    #stackWidth = 0;
    /** @type {number} */
    #zoomFrame = 0;
    // Zooming resizes the grid again, so refit a frame later to avoid a resize observer loop error
    /** @type {ResizeObserver} */
    #resizes = new ResizeObserver(() => {
      cancelAnimationFrame(this.#zoomFrame);
      this.#zoomFrame = requestAnimationFrame(() => this.#fitZoom());
    });
    connectedCallback() {
      if (!this.#listening) {
        this.#listening = true;
        ["pointerdown", "keydown", "click"].forEach(
          (type) => this.addEventListener(type, this)
        );
      }
      this.#mutations.observe(this, { childList: true });
      this.#resizes.observe(this);
      this.#addStackRule();
      this.#adopt([...this.children], { silent: true });
      this.#render();
    }
    disconnectedCallback() {
      this.#mutations.disconnect();
      this.#resizes.disconnect();
      cancelAnimationFrame(this.#zoomFrame);
      this.#endPointer();
      this.#finish(false);
    }
    /**
     * @param {string} name
     * @param {string|null} _oldValue
     * @param {string|null} value
     * @returns {void}
     */
    attributeChangedCallback(name, _oldValue, value) {
      switch (name) {
        case "columns": {
          const columns = Math.max(1, intAttr(this, "columns") ?? 12);
          if (columns !== this.#engine.columns) {
            this.#finish(false);
            this.#commit(this.#engine.setColumns(columns));
          }
          break;
        }
        case "max-row":
          this.#engine.maxRow = intAttr(this, "max-row") ?? Infinity;
          this.#render();
          break;
        case "editing":
          this.#setEditing(flag(this, "editing"));
          break;
        case "labels":
          this.#labels = parseLabels(value);
          this.#refreshLabels();
          break;
        case "stack-below":
          this.#addStackRule();
          break;
        default:
          this.#render();
      }
    }
    /**
     * The layout engine. Read it freely; change the layout through the element
     * methods so the DOM and events stay in sync.
     * @type {GridEngine}
     */
    get engine() {
      return this.#engine;
    }
    /**
     * Items in reading order.
     * @type {HTMLElement[]}
     */
    get items() {
      return this.#engine.sorted().map((node) => node.el).filter((el) => el !== void 0);
    }
    /** @type {boolean} */
    get editing() {
      return this.#editing;
    }
    set editing(value) {
      this.toggleAttribute("editing", value);
    }
    /** @type {number} */
    get columns() {
      return this.#engine.columns;
    }
    set columns(value) {
      this.setAttribute("columns", String(value));
    }
    /**
     * Announcement and control strings, merged over the English defaults.
     * @type {GridLabels}
     */
    get labels() {
      return { ...this.#labels };
    }
    /**
     * Accepts a partial set of strings, the rest stays English.
     * @param {Partial<GridLabels>} value
     */
    set labels(value) {
      this.setAttribute("labels", JSON.stringify(value));
    }
    /**
     * Returns the layout node of an item.
     * @param {Element} el
     * @returns {GridNode|undefined}
     */
    nodeOf(el) {
      return this.#nodes.get(el);
    }
    /**
     * Adds an element to the layout, appending it when it lives elsewhere.
     * Without `data-x` and `data-y` it takes the first free spot.
     * @param {HTMLElement} el
     * @returns {GridNode|undefined} undefined when the item does not fit within `max-row`
     */
    addItem(el) {
      if (!el.hasAttribute("data-grid-item")) {
        el.setAttribute("data-grid-item", "");
      }
      if (el.parentElement !== this) {
        this.append(el);
      }
      this.#adopt([el]);
      return this.#nodes.get(el);
    }
    /**
     * Takes an element out of the layout.
     * @param {HTMLElement} el
     * @param {{removeDOM?: boolean}} [options] Keep the element with `removeDOM: false`; remove its `data-grid-item` attribute to stop it from being adopted again.
     * @returns {void}
     */
    removeItem(el, { removeDOM = true } = {}) {
      const node = this.#nodes.get(el);
      if (!node) {
        return;
      }
      const before = this.#engine.snapshot();
      this.#untrack(el);
      if (removeDOM) {
        el.remove();
      }
      this.#emit("removed", { items: [node] });
      this.#commit(this.#engine.changedSince(before));
    }
    /**
     * Clears the layout.
     * @param {{removeDOM?: boolean}} [options]
     * @returns {void}
     */
    removeAll({ removeDOM = true } = {}) {
      const nodes = [...this.#engine.nodes];
      nodes.forEach((node) => {
        if (node.el) {
          this.#untrack(node.el);
          if (removeDOM) {
            node.el.remove();
          }
        }
      });
      this.#render();
      if (nodes.length) {
        this.#emit("removed", { items: nodes });
      }
    }
    /**
     * Moves or resizes an item, pushing others out of the way.
     * @param {HTMLElement} el
     * @param {Partial<GridRect>} rect
     * @returns {void}
     */
    updateItem(el, rect) {
      const node = this.#nodes.get(el);
      if (node) {
        this.#commit(this.#engine.update(node.id, rect));
      }
    }
    /**
     * Moves every item up into free space, closing all gaps. Gaps are allowed
     * otherwise, so this is how a layout gets tidied on request.
     * @returns {void}
     */
    compact() {
      this.#finish(false);
      this.#commit(this.#engine.compact());
    }
    /**
     * Returns the layout in reading order.
     * @returns {SerializedNode[]}
     */
    serialize() {
      return this.#engine.serialize();
    }
    /**
     * Applies a saved layout to the items with matching ids.
     * Items missing from the layout keep their spot as far as possible; unknown ids are ignored.
     * @param {Array<Partial<SerializedNode> & {id: string}>} layout
     * @returns {void}
     */
    load(layout) {
      this.#finish(false);
      const known = layout.filter((item) => this.#engine.get(item.id));
      const listed = new Set(known.map((item) => item.id));
      const rest = this.#engine.nodes.filter((node) => !listed.has(node.id)).map(({ id, x, y }) => ({ id, x, y }));
      this.#commit(this.#engine.load([...known, ...rest]));
    }
    /**
     * Cancels an active pointer drag and restores the layout from before it started.
     * @returns {void}
     */
    cancel() {
      this.#endPointer();
      this.#finish(false);
    }
    /**
     * @param {Event} event
     * @returns {void}
     */
    handleEvent(event) {
      if (event instanceof PointerEvent) {
        if (event.type === "pointerdown") {
          this.#onPointerDown(event);
        } else if (event.type === "pointermove") {
          this.#onPointerMove(event);
        } else if (event.type === "click") {
          this.#onClick(event);
        } else {
          this.#onPointerUp(event);
        }
      } else if (event instanceof KeyboardEvent) {
        this.#onKeyDown(event);
      } else if (event instanceof MouseEvent) {
        this.#onClick(event);
      }
    }
    /**
     * Adopts item elements that are children of the grid and not yet tracked.
     * Items with a position go first, so auto placed items fill the gaps around them.
     * @param {Element[]} elements
     * @param {{silent?: boolean}} [options]
     * @returns {void}
     */
    #adopt(elements, { silent = false } = {}) {
      const items = [];
      elements.forEach((el) => {
        if (el instanceof HTMLElement && el.parentElement === this && el.matches(ITEM) && !this.#nodes.has(el)) {
          items.push(el);
        }
      });
      if (!items.length) {
        return;
      }
      const before = this.#engine.snapshot();
      const isAuto = (el) => !el.hasAttribute("data-x") || !el.hasAttribute("data-y");
      const added = [];
      [...items.filter((el) => !isAuto(el)), ...items.filter(isAuto)].forEach(
        (el) => {
          const node = this.#createNode(el);
          try {
            this.#engine.add(node, { autoPosition: isAuto(el) });
          } catch (error) {
            console.warn(error, el);
            return;
          }
          this.#nodes.set(el, node);
          this.#decorate(node);
          added.push(node);
          if (!silent) {
            this.#markFresh(el);
          }
        }
      );
      if (!silent && added.length) {
        this.#emit("added", { items: added });
      }
      this.#commit(
        this.#engine.changedSince(before).filter((node) => !added.some((other) => other === node))
      );
    }
    /**
     * Builds a layout node from the item attributes.
     * @param {HTMLElement} el
     * @returns {ItemNode}
     */
    #createNode(el) {
      let id = el.getAttribute("data-grid-item") || `${this.#id}-item-${++uid}`;
      if (this.#engine.get(id)) {
        console.warn(`Duplicate grid item id "${id}"`, el);
        id = `${id}-${++uid}`;
      }
      el.setAttribute("data-grid-item", id);
      return {
        id,
        el,
        x: intAttr(el, "data-x") ?? 0,
        y: intAttr(el, "data-y") ?? 0,
        w: intAttr(el, "data-w") ?? 1,
        h: intAttr(el, "data-h") ?? 1,
        minW: intAttr(el, "data-min-w"),
        maxW: intAttr(el, "data-max-w"),
        minH: intAttr(el, "data-min-h"),
        maxH: intAttr(el, "data-max-h"),
        locked: flag(el, "data-locked"),
        noMove: flag(el, "data-no-move"),
        noResize: flag(el, "data-no-resize")
      };
    }
    /**
     * Takes an element out of the engine and removes what the grid added to it.
     * @param {HTMLElement} el
     * @returns {void}
     */
    #untrack(el) {
      const node = this.#nodes.get(el);
      if (!node) {
        return;
      }
      if (this.#active?.el === el) {
        this.#endPointer();
        this.#finish(false);
      }
      this.#engine.remove(node.id);
      this.#nodes.delete(el);
      const saved = this.#savedAttributes.get(el);
      if (saved) {
        this.#savedAttributes.delete(el);
        Object.entries(saved).forEach(
          ([name, value]) => value === null ? el.removeAttribute(name) : el.setAttribute(name, value)
        );
      }
      el.querySelectorAll("[data-grid-injected]").forEach(
        (part) => part.remove()
      );
      [el, ...el.querySelectorAll("*")].forEach((part) => {
        if (part instanceof HTMLElement && this.#inerted.delete(part)) {
          part.inert = false;
        }
      });
    }
    /**
     * Adds the resize handles an item is missing.
     * @param {ItemNode} node
     * @returns {void}
     */
    #decorate({ el, locked, noResize }) {
      if (locked || noResize) {
        return;
      }
      const handles = el.querySelectorAll('[data-grid-handle="resize"]');
      handles.forEach((handle) => {
        if (!handle.hasAttribute("data-grid-edge")) {
          handle.setAttribute("data-grid-edge", "se");
        }
      });
      if (handles.length) {
        return;
      }
      this.#resizeEdges().forEach((edge) => {
        const handle = document.createElement("div");
        handle.setAttribute("data-grid-handle", "resize");
        handle.setAttribute("data-grid-edge", edge);
        handle.setAttribute("data-grid-injected", "");
        handle.setAttribute("aria-hidden", "true");
        el.append(handle);
      });
    }
    /**
     * In edit mode an item is the control itself: focusable, named, described by
     * the instructions. The attributes it had before are restored in view mode.
     * @param {ItemNode} node
     * @returns {void}
     */
    #syncItem({ el, locked }) {
      const on = this.#editing && !locked;
      const wanted = on ? {
        tabindex: "0",
        role: el.getAttribute("role") ?? (OWN_ROLE.has(el.localName) ? null : "group"),
        "aria-roledescription": this.#labels.roledescription,
        "aria-describedby": this.#announcer.instructionsId,
        "aria-label": el.hasAttribute("aria-labelledby") ? el.getAttribute("aria-label") : this.#nameOf(el)
      } : {};
      let saved = this.#savedAttributes.get(el);
      if (on && !saved) {
        saved = {};
        for (const name of Object.keys(wanted)) {
          saved[name] = el.getAttribute(name);
        }
        this.#savedAttributes.set(el, saved);
      }
      if (!on && saved) {
        this.#savedAttributes.delete(el);
        Object.assign(wanted, saved);
      }
      Object.entries(wanted).forEach(([name, value]) => {
        if (value === null) {
          el.removeAttribute(name);
        } else {
          setAttr(el, name, value);
        }
      });
    }
    /**
     * Returns the edges and corners that get a resize handle, from the
     * `resize-edges` attribute, all of them by default.
     * @returns {ResizeEdge[]}
     */
    #resizeEdges() {
      const value = this.getAttribute("resize-edges");
      if (!value) {
        return RESIZE_EDGES;
      }
      return RESIZE_EDGES.filter(
        (edge) => value.split(/[\s,]+/).includes(edge)
      );
    }
    /**
     * Applies the current labels to the items and the instructions.
     * @returns {void}
     */
    #refreshLabels() {
      this.#announcer.ensure(this.#labels);
      this.#engine.nodes.filter(hasElement).forEach((node) => {
        this.#syncItem(node);
      });
    }
    /**
     * Returns the accessible name of an item: its label, else its first heading, else a generic name.
     * @param {HTMLElement} el
     * @returns {string}
     */
    #nameOf(el) {
      const label = (this.#savedAttributes.get(el)?.["aria-label"] ?? (this.#savedAttributes.has(el) ? null : el.getAttribute("aria-label")))?.trim();
      if (label) {
        return label;
      }
      const labelledBy = (el.getAttribute("aria-labelledby") ?? "").split(/\s+/).map((id) => document.getElementById(id)?.textContent?.trim()).filter(Boolean).join(" ");
      return labelledBy || el.querySelector(HEADING)?.textContent?.trim() || this.#labels.item;
    }
    /**
     * Returns the grid item that contains a node, if it belongs to this grid.
     * @param {Element} node
     * @returns {HTMLElement|null}
     */
    #itemOf(node) {
      const el = node.closest(ITEM);
      return el instanceof HTMLElement && this.#nodes.has(el) ? el : null;
    }
    /**
     * Renders, emits `grid:change` and reorders the DOM after a committed change.
     * @param {GridNode[]} changed
     * @returns {void}
     */
    #commit(changed) {
      this.#render();
      if (changed.length) {
        this.#emit("change", { items: changed });
      }
      this.#reorder();
    }
    /**
     * Writes positions to the items as custom properties and `data-*` attributes.
     * It never writes `top`, `left`, `width` or `height`.
     * @returns {void}
     */
    #render() {
      const rows = Math.max(
        intAttr(this, "min-row") ?? 1,
        this.#engine.getRows(),
        1
      );
      this.#announcer.ensure(this.#labels);
      const motion = this.#motion();
      const moving = [];
      const dragged = this.#active?.mode === "move" ? this.#active.el : null;
      if (motion) {
        this.#engine.nodes.filter(hasElement).forEach((node) => {
          const el = node.el;
          if (el !== dragged && el !== this.#still && this.#placed.has(el) && RECT_KEYS.some(
            (key) => el.getAttribute(`data-${key}`) !== String(node[key])
          )) {
            moving.push([el, el.getBoundingClientRect()]);
          }
        });
        if (this.#placeholder && this.#placed.has(this.#placeholder)) {
          moving.push([
            this.#placeholder,
            this.#placeholder.getBoundingClientRect()
          ]);
        }
      }
      this.#engine.nodes.filter(hasElement).forEach((node) => {
        const el = node.el;
        this.#placed.add(el);
        for (const key of RECT_KEYS) {
          el.style.setProperty(`--${key}`, String(node[key]));
          setAttr(el, `data-${key}`, String(node[key]));
        }
        el.querySelectorAll("[data-grid-handle]").forEach((handle) => {
          if (handle instanceof HTMLElement) {
            handle.hidden = !this.#editing;
          }
        });
        this.#syncItem(node);
        this.#syncActions(node);
      });
      if (this.#placeholder && this.#active) {
        for (const key of RECT_KEYS) {
          this.#placeholder.style.setProperty(
            `--${key}`,
            String(this.#active.node[key])
          );
        }
        this.#placed.add(this.#placeholder);
      }
      this.style.setProperty("--grid-columns", String(this.#engine.columns));
      this.style.setProperty("--grid-rows", String(rows));
      this.#syncCells(rows);
      this.#applyInert();
      if (motion) {
        moving.forEach(([el, before]) => this.#slide(el, before, motion));
      }
    }
    /**
     * Returns the placement animation timing, or null when motion is reduced or turned off.
     * Set `--grid-duration: 0s` to turn it off.
     * @returns {{duration: number, easing: string}|null}
     */
    #motion() {
      if (!this.isConnected || matchMedia("(prefers-reduced-motion: reduce)").matches) {
        return null;
      }
      const style = getComputedStyle(this);
      const value = style.getPropertyValue("--grid-duration").trim();
      const duration = value ? parseFloat(value) * (value.endsWith("ms") ? 1 : 1e3) : 200;
      return duration > 0 ? {
        duration,
        easing: style.getPropertyValue("--grid-easing").trim() || "cubic-bezier(0.2, 0.8, 0.2, 1)"
      } : null;
    }
    /**
     * Slides an element from its previous box to its current one (FLIP).
     * A running slide is replaced, starting from where the element is on screen.
     * @param {HTMLElement} el
     * @param {DOMRect} before
     * @param {{duration: number, easing: string}} motion
     * @returns {void}
     */
    #slide(el, before, motion) {
      this.#animations.get(el)?.cancel();
      const after = el.getBoundingClientRect();
      const dx = before.left - after.left;
      const dy = before.top - after.top;
      const scale = el.offsetWidth ? after.width / el.offsetWidth : 1;
      if (Math.abs(dx) < 0.5 && Math.abs(dy) < 0.5) {
        return;
      }
      this.#animations.set(
        el,
        el.animate(
          [
            { translate: `${dx / scale}px ${dy / scale}px` },
            { translate: "0px 0px" }
          ],
          motion
        )
      );
    }
    /**
     * Draws one empty cell per grid cell behind the items while editing.
     * @param {number} rows
     * @returns {void}
     */
    #syncCells(rows) {
      if (!this.#editing) {
        this.#cells?.remove();
        this.#cells = null;
        return;
      }
      if (!this.#cells?.isConnected) {
        this.#cells = document.createElement("div");
        this.#cells.setAttribute("data-grid-cells", "");
        this.#cells.setAttribute("aria-hidden", "true");
        this.prepend(this.#cells);
      }
      const count = this.#engine.columns * rows;
      while (this.#cells.childElementCount < count) {
        this.#cells.append(document.createElement("div"));
      }
      while (this.#cells.childElementCount > count) {
        this.#cells.lastElementChild?.remove();
      }
    }
    /**
     * While an item is active the other items are inert. While editing, item
     * content is inert too (unless `inert-content="false"`), so keyboard users
     * only tab through the grid controls.
     * @returns {void}
     */
    #applyInert() {
      this.#inerted.forEach((el) => {
        el.inert = false;
      });
      this.#inerted.clear();
      const active = this.#active?.el;
      const content = this.#editing && this.getAttribute("inert-content") !== "false";
      this.#engine.nodes.forEach(({ el }) => {
        if (!el) {
          return;
        }
        if (active && el !== active) {
          this.#makeInert(el);
        } else if (content) {
          this.#makeContentInert(el);
        }
      });
    }
    /**
     * @param {Element} el
     * @returns {void}
     */
    #makeInert(el) {
      if (el instanceof HTMLElement && !el.inert) {
        el.inert = true;
        this.#inerted.add(el);
      }
    }
    /**
     * Makes everything inside a container inert except grid controls and
     * `[data-grid-keep]`. Drag surfaces stay hit testable so they can still be dragged.
     * @param {Element} container
     * @returns {void}
     */
    #makeContentInert(container) {
      [...container.children].forEach((child) => {
        if (child.matches(KEEP)) {
          return;
        }
        if (child.matches("[data-grid-drag]") || child.querySelector(KEEP)) {
          this.#makeContentInert(child);
        } else {
          this.#makeInert(child);
        }
      });
    }
    /**
     * Moves the item elements into reading order, keeping focus where it was.
     * Uses `moveBefore` where supported, which keeps focus and element state.
     * @returns {void}
     */
    #reorder() {
      if (this.#active || this.getAttribute("reorder") === "none") {
        return;
      }
      const desired = this.items;
      const current = [...this.children].filter((el) => this.#nodes.has(el));
      if (desired.every((el, index) => current[index] === el)) {
        return;
      }
      if (this.#fresh.size) {
        return;
      }
      const focused = document.activeElement;
      const moveBefore = Reflect.get(this, "moveBefore");
      desired.forEach((el) => {
        try {
          moveBefore ? moveBefore.call(this, el, null) : this.append(el);
        } catch {
          this.append(el);
        }
      });
      if (focused instanceof HTMLElement && this.contains(focused) && document.activeElement !== focused) {
        focused.focus({ preventScroll: true });
      }
    }
    /**
     * Holds back reordering until the task that inserted the element has ended.
     * @param {HTMLElement} el
     * @returns {void}
     */
    #markFresh(el) {
      if (!this.#fresh.size) {
        setTimeout(() => {
          this.#fresh.clear();
          this.#reorder();
        });
      }
      this.#fresh.add(el);
    }
    /**
     * @param {boolean} editing
     * @returns {void}
     */
    #setEditing(editing) {
      if (this.#editing === editing) {
        return;
      }
      this.#editing = editing;
      if (!editing) {
        this.#endPointer();
        this.#finish(true);
      }
      this.#refreshLabels();
      this.#render();
      this.#fitZoom();
    }
    /**
     * While editing a grid narrower than its `stack-below` width, lays it out at
     * that width and zooms it down to fit, so items keep their wide screen shape.
     * Sets `--grid-zoom` for controls that should keep their full size.
     * @returns {void}
     */
    #fitZoom() {
      const width = this.#editing ? this.#stackWidth : 0;
      this.style.removeProperty("zoom");
      this.style.removeProperty("--grid-zoom");
      const available = width ? this.offsetWidth : 0;
      const zoom = available && available < width ? available / width : 1;
      if (zoom < 1) {
        this.style.setProperty("zoom", String(zoom));
        this.style.setProperty("--grid-zoom", String(zoom));
      }
    }
    /**
     * Makes sure the container query for the `stack-below` width exists, and
     * resolves that width to CSS pixels for the zoom while editing.
     * @returns {void}
     */
    #addStackRule() {
      const value = this.getAttribute("stack-below")?.trim();
      this.#stackWidth = 0;
      if (value && this.isConnected) {
        addStackRule(this.getRootNode(), value);
        const probe = document.createElement("div");
        probe.style.setProperty("position", "absolute");
        probe.style.setProperty("visibility", "hidden");
        probe.style.setProperty("inline-size", value);
        this.append(probe);
        this.#stackWidth = probe.style.inlineSize ? probe.offsetWidth : 0;
        probe.remove();
      }
      this.#fitZoom();
    }
    /**
     * Adopts added items and forgets removed ones, also after an `innerHTML` reset.
     * @param {MutationRecord[]} records
     * @returns {void}
     */
    #onMutation(records) {
      const removed = /* @__PURE__ */ new Set();
      const added = [];
      records.forEach((record) => {
        record.removedNodes.forEach(
          (node) => node instanceof Element && removed.add(node)
        );
        record.addedNodes.forEach(
          (node) => node instanceof Element && added.push(node)
        );
      });
      const gone = [];
      removed.forEach((el) => {
        const node = this.#nodes.get(el);
        if (node && el.parentElement !== this) {
          gone.push(node);
        }
      });
      if (gone.length) {
        const before = this.#engine.snapshot();
        gone.forEach((node) => this.#untrack(node.el));
        this.#emit("removed", { items: gone });
        this.#commit(this.#engine.changedSince(before));
      }
      this.#adopt(added);
    }
    /**
     * Starts a pointer move from the item or a drag surface, or a resize from
     * one of the resize handles. Interactive content and kept elements do not drag.
     * @param {PointerEvent} event
     * @returns {void}
     */
    #onPointerDown(event) {
      this.#pointerDown = true;
      window.addEventListener(
        "pointerup",
        () => setTimeout(() => this.#pointerDown = false),
        { once: true, capture: true }
      );
      if (!this.#editing || this.#active || this.#drag || event.button !== 0 || !event.isPrimary || !(event.target instanceof Element)) {
        return;
      }
      const target = event.target;
      const resize = target.closest('[data-grid-handle="resize"]');
      const surface = target.closest("[data-grid-drag]");
      const el = this.#itemOf(target);
      const node = el && this.#nodes.get(el);
      if (!el || !node || node.locked) {
        return;
      }
      if (resize) {
        const edge = RESIZE_EDGES.find(
          (name) => name === resize.getAttribute("data-grid-edge")
        );
        if (!node.noResize) {
          event.preventDefault();
          this.#beginDrag(event, el, "resize", edge ?? "se");
        }
        return;
      }
      const control = target.closest(`${INTERACTIVE}, [data-grid-keep]`);
      const onControl = !!control && control !== el && el.contains(control);
      const draggable = !onControl && (event.pointerType !== "touch" || !!surface);
      if (draggable && !node.noMove) {
        this.#pending = {
          pointerId: event.pointerId,
          clientX: event.clientX,
          clientY: event.clientY,
          el
        };
        ["pointermove", "pointerup", "pointercancel"].forEach(
          (type) => this.addEventListener(type, this)
        );
      }
    }
    /**
     * Turns a press into a drag once it travels far enough, then snaps the item to the cell under the pointer.
     * @param {PointerEvent} event
     * @returns {void}
     */
    #onPointerMove(event) {
      const pending = this.#pending;
      if (pending && event.pointerId === pending.pointerId) {
        if (Math.hypot(
          event.clientX - pending.clientX,
          event.clientY - pending.clientY
        ) < DRAG_THRESHOLD) {
          return;
        }
        this.#pending = null;
        this.#beginDrag(pending, pending.el, "move");
      }
      if (!this.#drag || event.pointerId !== this.#drag.pointerId) {
        return;
      }
      this.#dragPoint = { clientX: event.clientX, clientY: event.clientY };
      this.#dragTo(this.#dragPoint);
      if (!this.#scrollFrame) {
        this.#scrollFrame = requestAnimationFrame(this.#autoScroll);
      }
    }
    /**
     * Snaps the dragged item to the cell under a pointer position.
     * @param {{clientX: number, clientY: number}} point
     * @returns {void}
     */
    #dragTo(point) {
      const drag = this.#drag;
      const active = this.#active;
      if (!drag || !active) {
        return;
      }
      const metrics = measure(this, this.#engine.columns);
      const { target, dx, dy } = dragTarget(drag, point, metrics);
      const key = JSON.stringify(target);
      if (key !== this.#dragKey) {
        this.#dragKey = key;
        this.#engine.restore(active.snapshot);
        if (drag.mode === "move") {
          this.#engine.moveTo(active.node.id, {
            x: target.x ?? active.node.x,
            y: target.y ?? active.node.y
          });
        } else {
          this.#engine.update(active.node.id, target);
        }
        this.#render();
      }
      if (drag.mode === "move") {
        const x = drag.offsetX + dx - active.node.x * metrics.colStep;
        const y = drag.offsetY + dy - active.node.y * metrics.rowStep;
        active.el.style.translate = `${(metrics.rtl ? -x : x) / metrics.scale}px ${y / metrics.scale}px`;
      }
    }
    /**
     * Scrolls while a drag holds the pointer near the top or bottom of the visible
     * area, one step per frame, and moves the item along with the content.
     * Scrolling down stops one item height below the layout the drag started with,
     * as the grid grows with the item and would otherwise scroll forever.
     * @type {FrameRequestCallback}
     */
    #autoScroll = () => {
      this.#scrollFrame = 0;
      const point = this.#dragPoint;
      const scroller = this.#scroller;
      if (!this.#drag || !point || !scroller) {
        return;
      }
      const page = scroller === document.scrollingElement;
      const area = page ? null : scroller.getBoundingClientRect();
      const top = Math.max(area?.top ?? 0, 0);
      const bottom = Math.min(area?.bottom ?? innerHeight, innerHeight);
      const speed = edgeSpeed(point.clientY, top, bottom);
      const metrics = measure(this, this.#engine.columns);
      if (!speed || speed < 0 && top <= this.getBoundingClientRect().top || speed > 0 && bottom >= metrics.top + this.#scrollRows * metrics.rowStep) {
        return;
      }
      const before = scroller.scrollTop;
      scroller.scrollBy({ top: speed, behavior: "instant" });
      if (scroller.scrollTop === before) {
        return;
      }
      this.#dragTo(point);
      this.#scrollFrame = requestAnimationFrame(this.#autoScroll);
    };
    /**
     * @param {PointerEvent} event
     * @returns {void}
     */
    #onPointerUp(event) {
      if (this.#pending?.pointerId === event.pointerId) {
        this.#endPointer();
        return;
      }
      if (this.#drag?.pointerId !== event.pointerId) {
        return;
      }
      this.#endPointer();
      this.#suppressClick = true;
      setTimeout(() => this.#suppressClick = false);
      this.#finish(event.type === "pointerup");
    }
    /**
     * Starts a pointer drag, measured from where the press began.
     * @param {{pointerId: number, clientX: number, clientY: number}} point
     * @param {HTMLElement} el
     * @param {"move"|"resize"} mode
     * @param {ResizeEdge} [edge]
     * @returns {void}
     */
    #beginDrag(point, el, mode, edge = "se") {
      const node = this.#nodes.get(el);
      if (!node) {
        return;
      }
      const metrics = measure(this, this.#engine.columns);
      const start = toGrid(point, metrics);
      const rect = el.getBoundingClientRect();
      const { columns, maxRow } = this.#engine;
      this.#drag = {
        pointerId: point.pointerId,
        mode,
        startX: start.x,
        startY: start.y,
        offsetX: metrics.rtl ? metrics.left - rect.right : rect.left - metrics.left,
        offsetY: rect.top - metrics.top,
        edge,
        rect: { x: node.x, y: node.y, w: node.w, h: node.h },
        limits: {
          columns,
          maxRow,
          minW: node.minW ?? 1,
          maxW: node.maxW ?? columns,
          minH: node.minH ?? 1,
          maxH: node.maxH ?? maxRow
        }
      };
      this.#dragKey = "";
      this.#scroller = scrollParent(this);
      this.#scrollRows = this.#engine.getRows() + node.h;
      try {
        this.setPointerCapture(point.pointerId);
      } catch {
      }
      ["pointermove", "pointerup", "pointercancel"].forEach(
        (type) => this.addEventListener(type, this)
      );
      this.#start(el, mode);
    }
    /**
     * Removes the listeners added for a pointer press or drag.
     * @returns {void}
     */
    #endPointer() {
      if (this.#drag && this.hasPointerCapture(this.#drag.pointerId)) {
        this.releasePointerCapture(this.#drag.pointerId);
      }
      ["pointermove", "pointerup", "pointercancel"].forEach(
        (type) => this.removeEventListener(type, this)
      );
      cancelAnimationFrame(this.#scrollFrame);
      this.#scrollFrame = 0;
      this.#drag = null;
      this.#dragPoint = null;
      this.#scroller = null;
      this.#pending = null;
    }
    /**
     * Escape cancels the active item wherever focus is. Registered on `window`
     * in the capture phase, so host page Escape handlers never see it.
     * @param {KeyboardEvent} event
     * @returns {void}
     */
    #onEscape = (event) => {
      if (event.key === "Escape" && this.#active) {
        event.preventDefault();
        event.stopPropagation();
        this.#endPointer();
        this.#finish(false);
      }
    };
    /**
     * Keyboard control on a focused item. Arrow keys move it and Shift with the
     * arrow keys resizes it, each step applied at once. Handled keys stop here,
     * the rest (such as Enter and Escape) reach the page.
     * @param {KeyboardEvent} event
     * @returns {void}
     */
    #onKeyDown(event) {
      const el = event.target;
      if (!this.#editing || this.#drag || !(el instanceof HTMLElement) || !el.matches(ITEM) || this.#active) {
        return;
      }
      const node = this.#nodes.get(el);
      if (!node || node.locked) {
        return;
      }
      const action = keyAction(event, {
        rtl: getComputedStyle(this).direction === "rtl"
      });
      if (!action) {
        return;
      }
      event.stopPropagation();
      event.preventDefault();
      const before = this.#engine.snapshot();
      const { id } = node;
      switch (action.type) {
        case "move":
          if (node.noMove) {
            return;
          }
          this.#engine.moveBy(id, action.dx, action.dy);
          break;
        case "resize":
          if (node.noResize) {
            return;
          }
          this.#engine.resizeBy(id, action.dw, action.dh);
          break;
        case "place":
          if (node.noMove) {
            return;
          }
          this.#engine.update(
            id,
            {
              start: { x: 0 },
              end: { x: this.#engine.columns - node.w },
              top: { y: 0 },
              bottom: { y: this.#engine.getRows() }
            }[action.edge]
          );
          break;
      }
      this.#commit(this.#engine.changedSince(before));
      this.#announce(action.type === "resize" ? "resized" : "moved", node);
      el.scrollIntoView({ block: "nearest", inline: "nearest" });
    }
    /**
     * Runs the `data-grid-action` and `data-grid-size` buttons inside an item, the
     * single pointer alternative to dragging. A click right after a drag is swallowed.
     * @param {MouseEvent} event
     * @returns {void}
     */
    #onClick(event) {
      if (this.#suppressClick) {
        this.#suppressClick = false;
        event.preventDefault();
        event.stopPropagation();
        return;
      }
      if (!this.#editing || !(event.target instanceof Element)) {
        return;
      }
      const button = event.target.closest(ACTION);
      const el = button && this.#itemOf(button);
      const node = el && this.#nodes.get(el);
      if (!button || !el || !node || this.#active) {
        return;
      }
      event.preventDefault();
      if (button.getAttribute("aria-disabled") === "true") {
        return;
      }
      const rect = this.#actionRect(node, button);
      if (!rect) {
        return;
      }
      const before = this.#engine.snapshot();
      const moved = rect.x !== node.x || rect.y !== node.y;
      const changed = moved ? this.#engine.moveBy(node.id, rect.x - node.x, rect.y - node.y) : this.#engine.update(node.id, rect);
      if (!changed.length) {
        return;
      }
      this.#commit(this.#engine.changedSince(before));
      this.#announce(moved ? "moved" : "resized", node);
    }
    /**
     * Returns where an action button would put its item, or null when it cannot act.
     * @param {ItemNode} node
     * @param {Element} button
     * @returns {GridRect|null}
     */
    #actionRect(node, button) {
      if (node.locked) {
        return null;
      }
      const { x, y, w, h } = node;
      const size = button.getAttribute("data-grid-size");
      if (size !== null) {
        const preset = parseSize(size);
        const next2 = { x, y, w: preset.w ?? w, h: preset.h ?? h };
        const limits2 = this.#limits(node);
        if (node.noResize || next2.w < limits2.minW || next2.w > limits2.maxW || next2.h < limits2.minH || next2.h > limits2.maxH) {
          return null;
        }
        return next2.w === w && next2.h === h ? null : next2;
      }
      const action = ACTIONS[button.getAttribute("data-grid-action") ?? ""];
      if (!action) {
        return null;
      }
      const [dx, dy] = action.step;
      if (action.type === "move") {
        const rtl = getComputedStyle(this).direction === "rtl";
        const next2 = { x: x + (rtl ? -dx : dx), y: y + dy, w, h };
        if (node.noMove || next2.x < 0 || next2.x + w > this.#engine.columns || next2.y < 0 || next2.y + h > this.#engine.maxRow) {
          return null;
        }
        return next2;
      }
      const limits = this.#limits(node);
      const next = { x, y, w: w + dx, h: h + dy };
      if (node.noResize || next.w < limits.minW || next.w > limits.maxW || next.h < limits.minH || next.h > limits.maxH) {
        return null;
      }
      return next;
    }
    /**
     * The size limits of an item, within the grid.
     * @param {ItemNode} node
     * @returns {{minW: number, maxW: number, minH: number, maxH: number}}
     */
    #limits(node) {
      const maxW = Math.min(
        node.maxW ?? this.#engine.columns,
        this.#engine.columns
      );
      const maxH = Math.min(
        node.maxH ?? this.#engine.maxRow,
        this.#engine.maxRow
      );
      return {
        minW: Math.min(node.minW ?? 1, maxW),
        maxW,
        minH: Math.min(node.minH ?? 1, maxH),
        maxH
      };
    }
    /**
     * Marks the action buttons of an item that cannot act with `aria-disabled`, and the
     * size button that matches the item with `aria-pressed`. Buttons stay focusable.
     * @param {ItemNode} node
     * @returns {void}
     */
    #syncActions(node) {
      const el = node.el;
      if (!el) {
        return;
      }
      el.querySelectorAll(ACTION).forEach((button) => {
        if (this.#itemOf(button) !== el) {
          return;
        }
        const size = button.getAttribute("data-grid-size");
        if (this.#actionRect(node, button) || this.#matchesSize(node, size)) {
          button.removeAttribute("aria-disabled");
        } else {
          setAttr(button, "aria-disabled", "true");
        }
        if (size !== null) {
          setAttr(
            button,
            "aria-pressed",
            String(this.#matchesSize(node, size))
          );
        }
      });
    }
    /**
     * @param {ItemNode} node
     * @param {string|null} size `w` or `wxh`
     * @returns {boolean}
     */
    #matchesSize(node, size) {
      if (size === null) {
        return false;
      }
      const preset = parseSize(size);
      return node.w === preset.w && (preset.h === null || node.h === preset.h);
    }
    /**
     * Activates an item for a pointer move or resize.
     * @param {HTMLElement} el
     * @param {"move"|"resize"} mode
     * @returns {void}
     */
    #start(el, mode) {
      const node = this.#nodes.get(el);
      if (!node) {
        return;
      }
      this.#active = {
        el,
        node,
        mode,
        snapshot: this.#engine.snapshot()
      };
      el.setAttribute("data-grid-active", mode);
      this.setAttribute("data-grid-busy", "pointer");
      window.addEventListener("keydown", this.#onEscape, true);
      if (mode === "move") {
        this.#placeholder = document.createElement("div");
        this.#placeholder.setAttribute("data-grid-placeholder", "");
        this.#placeholder.setAttribute("aria-hidden", "true");
        this.append(this.#placeholder);
      }
      this.#render();
      this.#emit(`${mode}start`, { item: el });
    }
    /**
     * Ends the active move or resize, keeping or reverting the new layout.
     * @param {boolean} commit
     * @returns {void}
     */
    #finish(commit) {
      const active = this.#active;
      if (!active) {
        return;
      }
      const { el, mode, snapshot } = active;
      const motion = this.#motion();
      const before = motion ? el.getBoundingClientRect() : null;
      if (!commit) {
        this.#engine.restore(snapshot);
      }
      this.#active = null;
      window.removeEventListener("keydown", this.#onEscape, true);
      el.style.removeProperty("translate");
      el.removeAttribute("data-grid-active");
      this.removeAttribute("data-grid-busy");
      this.#placeholder?.remove();
      this.#placeholder = null;
      this.#emit(`${mode}end`, {
        item: el,
        cancelled: !commit
      });
      this.#still = el;
      this.#commit(this.#engine.changedSince(snapshot));
      this.#still = null;
      if (motion && before) {
        this.#slide(el, before, motion);
      }
    }
    /**
     * Announces an item position or size in the live region.
     * @param {"moved"|"resized"} key
     * @param {ItemNode} node
     * @returns {void}
     */
    #announce(key, node) {
      const args = key === "resized" ? [node.w, node.h] : [node.y + 1, node.x + 1];
      this.#announcer.ensure(this.#labels);
      this.#announcer.say(
        format(this.#labels[key], this.#nameOf(node.el), ...args)
      );
    }
    /**
     * Dispatches a prefixed event, so it never collides with native events bubbling from item content.
     * @param {string} type
     * @param {object} detail
     * @returns {void}
     */
    #emit(type, detail) {
      this.dispatchEvent(
        new CustomEvent(`grid:${type}`, { detail, bubbles: true })
      );
    }
  };

  // index.js
  if (typeof customElements !== "undefined" && !customElements.get(TAG)) {
    customElements.define(TAG, GridBoard);
  }
  return __toCommonJS(index_exports);
})();
