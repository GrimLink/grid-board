import { GridBoard, TAG } from "./src/element.js";

export { format, LABELS } from "./src/announcer.js";
export { GridBoard, TAG } from "./src/element.js";
export { collides, GridEngine } from "./src/engine.js";

if (typeof customElements !== "undefined" && !customElements.get(TAG)) {
    customElements.define(TAG, GridBoard);
}
