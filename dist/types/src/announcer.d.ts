/**
 * @typedef {object} GridLabels
 * @property {string} item Fallback name for an item without a heading or label.
 * @property {string} roledescription Describes what an item is in edit mode.
 * @property {string} instructions
 * @property {string} moved
 * @property {string} resized
 */
export type GridLabels = {
    /**
     * Fallback name for an item without a heading or label.
     */
    item: string;
    /**
     * Describes what an item is in edit mode.
     */
    roledescription: string;
    instructions: string;
    moved: string;
    resized: string;
};
/** @type {GridLabels} */
export declare const LABELS: GridLabels;
/**
 * Replaces `%1`, `%2` style placeholders with the given values.
 * @param {string} text
 * @param {...(string|number)} args
 * @returns {string}
 */
export declare function format(text: string, ...args: (string | number)[]): string;
/**
 * Parses a labels JSON string over the English defaults.
 * Invalid JSON falls back to the defaults, so a typo never breaks the grid.
 * @param {string|null} json
 * @returns {GridLabels}
 */
export declare function parseLabels(json: string | null): GridLabels;
/**
 * Owns the polite live region and the instruction text inside a host element.
 * Both are recreated lazily, because consumers may reset the host with `innerHTML`.
 */
export declare class Announcer {
    /** @type {HTMLElement} */
    host: HTMLElement;
    /** @type {string} */
    instructionsId: string;
    /** @type {HTMLElement|null} */
    status: HTMLElement | null;
    /** @type {HTMLElement|null} */
    instructions: HTMLElement | null;
    /**
     * @param {HTMLElement} host
     * @param {string} id Unique prefix for generated ids.
     */
    constructor(host: HTMLElement, id: string);
    /**
     * Adds the live region and instructions when they are missing.
     * @param {GridLabels} labels
     * @returns {void}
     */
    ensure(labels: GridLabels): void;
    /**
     * Sets the live region text.
     * @param {string} message
     * @returns {void}
     */
    say(message: string): void;
}
