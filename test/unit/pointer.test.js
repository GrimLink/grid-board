import assert from "node:assert/strict";
import { test } from "node:test";
import { edgeSpeed, resizeRect, SCROLL_SPEED } from "../../src/pointer.js";

const rect = { x: 2, y: 2, w: 2, h: 2 };
const limits = {
    columns: 6,
    maxRow: 10,
    minW: 1,
    maxW: 6,
    minH: 1,
    maxH: 10,
};

test("end and bottom edges grow away from the origin", () => {
    assert.deepEqual(resizeRect(rect, "se", 1, 2, limits), {
        x: 2,
        y: 2,
        w: 3,
        h: 4,
    });
});

test("start and top edges keep the opposite edge in place", () => {
    assert.deepEqual(resizeRect(rect, "nw", -1, -1, limits), {
        x: 1,
        y: 1,
        w: 3,
        h: 3,
    });
    assert.deepEqual(resizeRect(rect, "nw", 1, 1, limits), {
        x: 3,
        y: 3,
        w: 1,
        h: 1,
    });
});

test("side edges only change one axis", () => {
    assert.deepEqual(resizeRect(rect, "n", 3, -1, limits), {
        x: 2,
        y: 1,
        w: 2,
        h: 3,
    });
    assert.deepEqual(resizeRect(rect, "e", 1, 3, limits), {
        x: 2,
        y: 2,
        w: 3,
        h: 2,
    });
});

test("sizes stay within the limits and the grid", () => {
    assert.deepEqual(resizeRect(rect, "w", -9, 0, limits), {
        x: 0,
        y: 2,
        w: 4,
        h: 2,
    });
    assert.deepEqual(resizeRect(rect, "e", 9, 0, limits), {
        x: 2,
        y: 2,
        w: 4,
        h: 2,
    });
    assert.deepEqual(resizeRect(rect, "s", 0, -9, { ...limits, minH: 2 }), {
        x: 2,
        y: 2,
        w: 2,
        h: 2,
    });
});

test("in right to left layouts the east edge is the start", () => {
    assert.deepEqual(resizeRect(rect, "e", -1, 0, limits, true), {
        x: 1,
        y: 2,
        w: 3,
        h: 2,
    });
});

test("edgeSpeed scrolls only inside the edge bands, faster towards the edge", () => {
    assert.equal(edgeSpeed(400, 0, 800), 0);
    assert.ok(edgeSpeed(40, 0, 800) < 0);
    assert.ok(edgeSpeed(760, 0, 800) > 0);
    assert.ok(edgeSpeed(795, 0, 800) > edgeSpeed(760, 0, 800));
    assert.equal(edgeSpeed(900, 0, 800), SCROLL_SPEED);
    assert.equal(edgeSpeed(-50, 0, 800), -SCROLL_SPEED);
});

test("edgeSpeed narrows the bands in a small scroll area", () => {
    assert.equal(edgeSpeed(50, 0, 100), 0);
    assert.ok(edgeSpeed(90, 0, 100) > 0);
});
