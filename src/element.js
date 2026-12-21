import { Announcer, format, parseLabels } from "./announcer.js";
import { GridEngine } from "./engine.js";
import { keyAction } from "./keyboard.js";
import {
    DRAG_THRESHOLD,
    dragTarget,
    edgeSpeed,
    measure,
    RESIZE_EDGES,
    scrollParent,
    toGrid,
} from "./pointer.js";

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
 * @property {GridSnapshot} snapshot Layout at the start, used to cancel and to compute pointer targets.
 */

/**
 * @typedef {object} PendingPress
 * @property {number} pointerId
 * @property {number} clientX
 * @property {number} clientY
 * @property {HTMLElement} el
 */

export const TAG = "grid-board";

const ITEM = "[data-grid-item]";
const ACTION = "[data-grid-action], [data-grid-size]";
const KEEP = `[data-grid-handle], [data-grid-keep], ${ACTION}`;
const INTERACTIVE =
    "a[href], button, input, select, textarea, summary, label, [contenteditable], [tabindex]";
const HEADING = "h1, h2, h3, h4, h5, h6, [role='heading']";

/** @type {Array<"x"|"y"|"w"|"h">} */
const RECT_KEYS = ["x", "y", "w", "h"];

/**
 * @typedef {object} Action
 * @property {"move"|"resize"} type
 * @property {[number, number]} step Cells in x and y. Move steps are visual, so x flips in right to left layouts.
 */

/** @type {Record<string, Action>} */
const ACTIONS = {
    left: { type: "move", step: [-1, 0] },
    up: { type: "move", step: [0, -1] },
    down: { type: "move", step: [0, 1] },
    right: { type: "move", step: [1, 0] },
    narrower: { type: "resize", step: [-1, 0] },
    wider: { type: "resize", step: [1, 0] },
    shorter: { type: "resize", step: [0, -1] },
    taller: { type: "resize", step: [0, 1] },
};

/** Landmark and widget roles keep their own role; anything else becomes a group, so it can carry a name. */
const OWN_ROLE = new Set(["article", "li", "aside", "form", "fieldset"]);

let uid = 0;

/**
 * Narrows a layout node to one that belongs to an element.
 * @param {GridNode} node
 * @returns {node is ItemNode}
 */
function hasElement(node) {
    return node.el instanceof HTMLElement;
}

/**
 * Reads an integer attribute, returning undefined when it is missing or not a number.
 * @param {Element} el
 * @param {string} name
 * @returns {number|undefined}
 */
function intAttr(el, name) {
    const value = parseInt(el.getAttribute(name) ?? "", 10);

    return Number.isNaN(value) ? undefined : value;
}

/**
 * Reads a boolean attribute, where `="false"` counts as off.
 * @param {Element} el
 * @param {string} name
 * @returns {boolean}
 */
function flag(el, name) {
    return el.hasAttribute(name) && el.getAttribute(name) !== "false";
}

/**
 * Sets an attribute only when it differs, to keep mutation noise down.
 * @param {Element} el
 * @param {string} name
 * @param {string} value
 * @returns {void}
 */
function setAttr(el, name, value) {
    if (el.getAttribute(name) !== value) {
        el.setAttribute(name, value);
    }
}

/**
 * Parses a `data-grid-size` value, `w` or `wxh`.
 * @param {string} value
 * @returns {{w: number|null, h: number|null}}
 */
function parseSize(value) {
    const [w, h] = value.split("x").map((part) => Number.parseInt(part, 10));

    return {
        w: Number.isInteger(w) ? w : null,
        h: Number.isInteger(h) ? h : null,
    };
}

/** @type {WeakMap<Document|ShadowRoot, {sheet: CSSStyleSheet, values: Set<string>}>} */
const stackSheets = new WeakMap();

/**
 * Adds the container query for a `stack-below` value to the stylesheet of a
 * document or shadow root. Container queries cannot read attribute values or
 * custom properties, so each distinct value gets its own rule, shared by every grid using it.
 * @param {Node} root
 * @param {string} value A CSS length, such as `40rem`.
 * @returns {void}
 */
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
        entry = { sheet: new CSSStyleSheet(), values: new Set() };
        root.adoptedStyleSheets = [...root.adoptedStyleSheets, entry.sheet];
        stackSheets.set(root, entry);
    }

    if (!entry.values.has(value)) {
        entry.values.add(value);
        entry.sheet.insertRule(
            `@container (inline-size < ${value}) { :where(${TAG}[stack-below="${value}"]:not([editing])) > :where([data-grid-item]) { grid-column: 1 / -1; grid-row: auto / span var(--h, 1); } }`,
        );
    }
}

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
 */
export class GridBoard extends HTMLElement {
    static observedAttributes = [
        "columns",
        "max-row",
        "min-row",
        "editing",
        "labels",
        "stack-below",
        "inert-content",
    ];

    /** @type {GridEngine} */
    #engine = new GridEngine();
    /** @type {WeakMap<Element, ItemNode>} */
    #nodes = new WeakMap();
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
    #placed = new WeakSet();
    /** @type {WeakMap<Element, Animation>} */
    #animations = new WeakMap();
    /** @type {WeakMap<Element, Record<string, string|null>>} Item attributes from before edit mode. */
    #savedAttributes = new WeakMap();
    /** @type {Element|null} Element that animates itself and must not be slid by a render. */
    #still = null;
    /** @type {PendingPress|null} */
    #pending = null;
    /** @type {HTMLElement|null} */
    #placeholder = null;
    /** @type {HTMLElement|null} */
    #cells = null;
    /** @type {Set<HTMLElement>} */
    #inerted = new Set();
    /** @type {Set<HTMLElement>} Items inserted in the current task, see #reorder */
    #fresh = new Set();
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
            ["pointerdown", "keydown", "click"].forEach((type) =>
                this.addEventListener(type, this),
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
        return this.#engine
            .sorted()
            .map((node) => node.el)
            .filter((el) => el !== undefined);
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
        const rest = this.#engine.nodes
            .filter((node) => !listed.has(node.id))
            .map(({ id, x, y }) => ({ id, x, y }));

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
        /** @type {HTMLElement[]} */
        const items = [];

        elements.forEach((el) => {
            if (
                el instanceof HTMLElement &&
                el.parentElement === this &&
                el.matches(ITEM) &&
                !this.#nodes.has(el)
            ) {
                items.push(el);
            }
        });

        if (!items.length) {
            return;
        }

        const before = this.#engine.snapshot();
        const isAuto = (/** @type {Element} */ el) =>
            !el.hasAttribute("data-x") || !el.hasAttribute("data-y");
        /** @type {ItemNode[]} */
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
            },
        );

        if (!silent && added.length) {
            this.#emit("added", { items: added });
        }

        this.#commit(
            this.#engine
                .changedSince(before)
                .filter((node) => !added.some((other) => other === node)),
        );
    }

    /**
     * Builds a layout node from the item attributes.
     * @param {HTMLElement} el
     * @returns {ItemNode}
     */
    #createNode(el) {
        let id =
            el.getAttribute("data-grid-item") || `${this.#id}-item-${++uid}`;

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
            noResize: flag(el, "data-no-resize"),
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
            Object.entries(saved).forEach(([name, value]) =>
                value === null
                    ? el.removeAttribute(name)
                    : el.setAttribute(name, value),
            );
        }

        el.querySelectorAll("[data-grid-injected]").forEach((part) =>
            part.remove(),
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
        /** @type {Record<string, string|null>} */
        const wanted = on
            ? {
                  tabindex: "0",
                  role:
                      el.getAttribute("role") ??
                      (OWN_ROLE.has(el.localName) ? null : "group"),
                  "aria-roledescription": this.#labels.roledescription,
                  "aria-describedby": this.#announcer.instructionsId,
                  "aria-label": el.hasAttribute("aria-labelledby")
                      ? el.getAttribute("aria-label")
                      : this.#nameOf(el),
              }
            : {};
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

        return RESIZE_EDGES.filter((edge) =>
            value.split(/[\s,]+/).includes(edge),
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
        const label = (
            this.#savedAttributes.get(el)?.["aria-label"] ??
            (this.#savedAttributes.has(el)
                ? null
                : el.getAttribute("aria-label"))
        )?.trim();

        if (label) {
            return label;
        }

        const labelledBy = (el.getAttribute("aria-labelledby") ?? "")
            .split(/\s+/)
            .map((id) => document.getElementById(id)?.textContent?.trim())
            .filter(Boolean)
            .join(" ");

        return (
            labelledBy ||
            el.querySelector(HEADING)?.textContent?.trim() ||
            this.#labels.item
        );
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
            1,
        );

        this.#announcer.ensure(this.#labels);

        const motion = this.#motion();
        /** @type {Array<[HTMLElement, DOMRect]>} */
        const moving = [];
        const dragged = this.#active?.mode === "move" ? this.#active.el : null;

        // Read every old box before writing anything, so the browser lays out only once
        if (motion) {
            this.#engine.nodes.filter(hasElement).forEach((node) => {
                const el = node.el;

                if (
                    el !== dragged &&
                    el !== this.#still &&
                    this.#placed.has(el) &&
                    RECT_KEYS.some(
                        (key) =>
                            el.getAttribute(`data-${key}`) !==
                            String(node[key]),
                    )
                ) {
                    moving.push([el, el.getBoundingClientRect()]);
                }
            });

            if (this.#placeholder && this.#placed.has(this.#placeholder)) {
                moving.push([
                    this.#placeholder,
                    this.#placeholder.getBoundingClientRect(),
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
                    String(this.#active.node[key]),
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
        if (
            !this.isConnected ||
            matchMedia("(prefers-reduced-motion: reduce)").matches
        ) {
            return null;
        }

        const style = getComputedStyle(this);
        const value = style.getPropertyValue("--grid-duration").trim();
        const duration = value
            ? parseFloat(value) * (value.endsWith("ms") ? 1 : 1000)
            : 200;

        return duration > 0
            ? {
                  duration,
                  easing:
                      style.getPropertyValue("--grid-easing").trim() ||
                      "cubic-bezier(0.2, 0.8, 0.2, 1)",
              }
            : null;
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
        // Translate is in CSS pixels of the element, the rects in viewport pixels
        const scale = el.offsetWidth ? after.width / el.offsetWidth : 1;

        if (Math.abs(dx) < 0.5 && Math.abs(dy) < 0.5) {
            return;
        }

        this.#animations.set(
            el,
            el.animate(
                [
                    { translate: `${dx / scale}px ${dy / scale}px` },
                    { translate: "0px 0px" },
                ],
                motion,
            ),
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
        const content =
            this.#editing && this.getAttribute("inert-content") !== "false";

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

            if (
                child.matches("[data-grid-drag]") ||
                child.querySelector(KEEP)
            ) {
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

        // A node inserted and moved in the same task reaches mutation observers as both
        // added and removed, which frameworks such as Alpine read as a move and never initialise
        if (this.#fresh.size) {
            return;
        }

        const focused = document.activeElement;
        /** @type {((node: Node, child: Node|null) => void)|undefined} */
        const moveBefore = Reflect.get(this, "moveBefore");

        desired.forEach((el) => {
            try {
                moveBefore ? moveBefore.call(this, el, null) : this.append(el);
            } catch {
                this.append(el);
            }
        });

        if (
            focused instanceof HTMLElement &&
            this.contains(focused) &&
            document.activeElement !== focused
        ) {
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

        // Measure unzoomed, so the room the grid gets includes its own max-inline-size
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
        /** @type {Set<Element>} */
        const removed = new Set();
        /** @type {Element[]} */
        const added = [];

        records.forEach((record) => {
            record.removedNodes.forEach(
                (node) => node instanceof Element && removed.add(node),
            );
            record.addedNodes.forEach(
                (node) => node instanceof Element && added.push(node),
            );
        });

        /** @type {ItemNode[]} */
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
            () => setTimeout(() => (this.#pointerDown = false)),
            { once: true, capture: true },
        );

        if (
            !this.#editing ||
            this.#active ||
            this.#drag ||
            event.button !== 0 ||
            !event.isPrimary ||
            !(event.target instanceof Element)
        ) {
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
                (name) => name === resize.getAttribute("data-grid-edge"),
            );

            if (!node.noResize) {
                event.preventDefault();
                this.#beginDrag(event, el, "resize", edge ?? "se");
            }

            return;
        }

        const control = target.closest(`${INTERACTIVE}, [data-grid-keep]`);
        const onControl = !!control && control !== el && el.contains(control);
        // On touch only drag surfaces drag, so the rest of the item still scrolls the page
        const draggable =
            !onControl && (event.pointerType !== "touch" || !!surface);

        if (draggable && !node.noMove) {
            this.#pending = {
                pointerId: event.pointerId,
                clientX: event.clientX,
                clientY: event.clientY,
                el,
            };
            ["pointermove", "pointerup", "pointercancel"].forEach((type) =>
                this.addEventListener(type, this),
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
            if (
                Math.hypot(
                    event.clientX - pending.clientX,
                    event.clientY - pending.clientY,
                ) < DRAG_THRESHOLD
            ) {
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
                    y: target.y ?? active.node.y,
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

        if (
            !speed ||
            (speed < 0 && top <= this.getBoundingClientRect().top) ||
            (speed > 0 &&
                bottom >= metrics.top + this.#scrollRows * metrics.rowStep)
        ) {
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
        setTimeout(() => (this.#suppressClick = false));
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
            offsetX: metrics.rtl
                ? metrics.left - rect.right
                : rect.left - metrics.left,
            offsetY: rect.top - metrics.top,
            edge,
            rect: { x: node.x, y: node.y, w: node.w, h: node.h },
            limits: {
                columns,
                maxRow,
                minW: node.minW ?? 1,
                maxW: node.maxW ?? columns,
                minH: node.minH ?? 1,
                maxH: node.maxH ?? maxRow,
            },
        };
        this.#dragKey = "";
        this.#scroller = scrollParent(this);
        this.#scrollRows = this.#engine.getRows() + node.h;

        try {
            this.setPointerCapture(point.pointerId);
        } catch {
            // The pointer may already be gone, the drag then ends on the next pointer event.
        }

        ["pointermove", "pointerup", "pointercancel"].forEach((type) =>
            this.addEventListener(type, this),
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

        ["pointermove", "pointerup", "pointercancel"].forEach((type) =>
            this.removeEventListener(type, this),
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

        if (
            !this.#editing ||
            this.#drag ||
            !(el instanceof HTMLElement) ||
            !el.matches(ITEM) ||
            this.#active
        ) {
            return;
        }

        const node = this.#nodes.get(el);

        if (!node || node.locked) {
            return;
        }

        const action = keyAction(event, {
            rtl: getComputedStyle(this).direction === "rtl",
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
                        bottom: { y: this.#engine.getRows() },
                    }[action.edge],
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
        const changed = moved
            ? this.#engine.moveBy(node.id, rect.x - node.x, rect.y - node.y)
            : this.#engine.update(node.id, rect);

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
            const next = { x, y, w: preset.w ?? w, h: preset.h ?? h };
            const limits = this.#limits(node);

            if (
                node.noResize ||
                next.w < limits.minW ||
                next.w > limits.maxW ||
                next.h < limits.minH ||
                next.h > limits.maxH
            ) {
                return null;
            }

            return next.w === w && next.h === h ? null : next;
        }

        const action = ACTIONS[button.getAttribute("data-grid-action") ?? ""];

        if (!action) {
            return null;
        }

        const [dx, dy] = action.step;

        if (action.type === "move") {
            const rtl = getComputedStyle(this).direction === "rtl";
            const next = { x: x + (rtl ? -dx : dx), y: y + dy, w, h };

            if (
                node.noMove ||
                next.x < 0 ||
                next.x + w > this.#engine.columns ||
                next.y < 0 ||
                next.y + h > this.#engine.maxRow
            ) {
                return null;
            }

            return next;
        }

        const limits = this.#limits(node);
        const next = { x, y, w: w + dx, h: h + dy };

        if (
            node.noResize ||
            next.w < limits.minW ||
            next.w > limits.maxW ||
            next.h < limits.minH ||
            next.h > limits.maxH
        ) {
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
            this.#engine.columns,
        );
        const maxH = Math.min(
            node.maxH ?? this.#engine.maxRow,
            this.#engine.maxRow,
        );

        return {
            minW: Math.min(node.minW ?? 1, maxW),
            maxW,
            minH: Math.min(node.minH ?? 1, maxH),
            maxH,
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

            if (
                this.#actionRect(node, button) ||
                this.#matchesSize(node, size)
            ) {
                button.removeAttribute("aria-disabled");
            } else {
                setAttr(button, "aria-disabled", "true");
            }

            if (size !== null) {
                setAttr(
                    button,
                    "aria-pressed",
                    String(this.#matchesSize(node, size)),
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

        return (
            node.w === preset.w && (preset.h === null || node.h === preset.h)
        );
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
            snapshot: this.#engine.snapshot(),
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
            cancelled: !commit,
        });
        this.#still = el;
        this.#commit(this.#engine.changedSince(snapshot));
        this.#still = null;

        // A dropped item glides from under the pointer into its cell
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
        const args =
            key === "resized" ? [node.w, node.h] : [node.y + 1, node.x + 1];

        this.#announcer.ensure(this.#labels);
        this.#announcer.say(
            format(this.#labels[key], this.#nameOf(node.el), ...args),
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
            new CustomEvent(`grid:${type}`, { detail, bubbles: true }),
        );
    }
}
