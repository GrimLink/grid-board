/**
 * @typedef {object} GridLabels
 * @property {string} item Fallback name for an item without a heading or label.
 * @property {string} roledescription Describes what an item is in edit mode.
 * @property {string} instructions
 * @property {string} moved
 * @property {string} resized
 */

/** @type {GridLabels} */
export const LABELS = {
    item: "Item",
    roledescription: "movable item",
    instructions: "Arrow keys move, Shift and arrow keys resize.",
    moved: "%1 moved to row %2, column %3.",
    resized: "%1 resized to %2 columns by %3 rows.",
};

/**
 * Replaces `%1`, `%2` style placeholders with the given values.
 * @param {string} text
 * @param {...(string|number)} args
 * @returns {string}
 */
export function format(text, ...args) {
    return text.replace(/%(\d+)/g, (match, index) =>
        String(args[index - 1] ?? match),
    );
}

/**
 * Parses a labels JSON string over the English defaults.
 * Invalid JSON falls back to the defaults, so a typo never breaks the grid.
 * @param {string|null} json
 * @returns {GridLabels}
 */
export function parseLabels(json) {
    try {
        return { ...LABELS, ...JSON.parse(json || "{}") };
    } catch {
        return { ...LABELS };
    }
}

/**
 * Owns the polite live region and the instruction text inside a host element.
 * Both are recreated lazily, because consumers may reset the host with `innerHTML`.
 */
export class Announcer {
    /**
     * @param {HTMLElement} host
     * @param {string} id Unique prefix for generated ids.
     */
    constructor(host, id) {
        /** @type {HTMLElement} */
        this.host = host;
        /** @type {string} */
        this.instructionsId = `${id}-instructions`;
        /** @type {HTMLElement|null} */
        this.status = null;
        /** @type {HTMLElement|null} */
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
}
