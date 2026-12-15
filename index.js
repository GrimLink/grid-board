import { GridBoard, TAG } from "./src/element.js";

export { GridBoard, TAG } from "./src/element.js";
export { GridEngine, collides } from "./src/engine.js";
export { LABELS, format } from "./src/announcer.js";

if (typeof customElements !== "undefined" && !customElements.get(TAG)) {
    customElements.define(TAG, GridBoard);
}
