import assert from "node:assert/strict";
import { test } from "node:test";
import { collides, GridEngine } from "../../src/engine.js";

/**
 * Builds an engine with gravity and the given nodes already placed.
 * @param {Array<Partial<import("../../src/engine.js").GridNode>>} nodes
 * @param {number} [columns]
 * @returns {GridEngine}
 */
function grid(nodes, columns = 4) {
    const engine = new GridEngine({ columns, gravity: true });

    nodes.forEach((node) =>
        engine.add(
            /** @type {import("../../src/engine.js").GridNode} */ ({ ...node }),
        ),
    );

    return engine;
}

/**
 * Returns the rectangle of a node as a compact string.
 * @param {GridEngine} engine
 * @param {string} id
 * @returns {string}
 */
function rect(engine, id) {
    const node = engine.get(id);

    assert.ok(node, `node ${id} exists`);

    return `${node.x},${node.y},${node.w},${node.h}`;
}

/**
 * Asserts the layout has no overlaps, stays inside the grid and, with gravity, is fully compacted.
 * @param {GridEngine} engine
 * @returns {void}
 */
function assertValid(engine) {
    engine.nodes.forEach((node) => {
        assert.equal(
            engine.collision(node, node),
            undefined,
            `${node.id} overlaps`,
        );
        assert.ok(
            node.x >= 0 && node.x + node.w <= engine.columns,
            `${node.id} outside columns`,
        );
        assert.ok(
            node.y >= 0 && node.y + node.h <= engine.maxRow,
            `${node.id} outside rows`,
        );

        if (engine.gravity && !node.locked && node.y > 0) {
            assert.ok(
                engine.collision({ ...node, y: node.y - 1 }, node),
                `${node.id} could float up`,
            );
        }
    });
}

/**
 * Seeded pseudo random generator (mulberry32), so failures can be replayed.
 * @param {number} seed
 * @returns {() => number}
 */
function random(seed) {
    return () => {
        seed = (seed + 0x6d2b79f5) | 0;
        let t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
        t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;

        return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
}

test("nodes float up into empty space", () => {
    const engine = grid([{ id: "a", x: 0, y: 5, w: 2, h: 2 }]);

    assert.equal(rect(engine, "a"), "0,0,2,2");
});

test("constrain clamps size and keeps the node inside the grid", () => {
    const engine = new GridEngine({ columns: 4, maxRow: 16 });

    engine.add({ id: "a", x: 3, y: 0, w: 3, h: 30, minW: 2 });

    assert.equal(rect(engine, "a"), "1,0,3,16");
});

test("min and max sizes are respected", () => {
    const engine = grid([
        { id: "a", x: 0, y: 0, w: 1, h: 9, minW: 2, maxH: 3 },
    ]);

    assert.equal(rect(engine, "a"), "0,0,2,3");
    engine.update("a", { w: 4, h: 1 });
    assert.equal(rect(engine, "a"), "0,0,4,1");
});

test("moving onto another node pushes it below", () => {
    const engine = grid([
        { id: "a", x: 0, y: 0, w: 2, h: 2 },
        { id: "b", x: 2, y: 0, w: 2, h: 2 },
    ]);

    engine.update("b", { x: 0, y: 0 });

    assert.equal(rect(engine, "b"), "0,0,2,2");
    assert.equal(rect(engine, "a"), "0,2,2,2");
});

test("removing a node lets the rest float up", () => {
    const engine = grid([
        { id: "a", x: 0, y: 0, w: 4, h: 3 },
        { id: "b", x: 0, y: 3, w: 2, h: 2 },
    ]);

    const changed = engine.remove("a");

    assert.equal(rect(engine, "b"), "0,0,2,2");
    assert.deepEqual(
        changed.map((node) => node.id),
        ["b"],
    );
});

test("autoPosition places a new node in the first free spot", () => {
    const engine = grid([{ id: "a", x: 0, y: 0, w: 3, h: 2 }]);

    engine.add({ id: "b", x: 0, y: 0, w: 1, h: 2 }, { autoPosition: true });
    engine.add({ id: "c", x: 0, y: 0, w: 2, h: 2 }, { autoPosition: true });

    assert.equal(rect(engine, "b"), "3,0,1,2");
    assert.equal(rect(engine, "c"), "0,2,2,2");
});

test("findSpace handles mixed sizes and returns null when full", () => {
    const engine = new GridEngine({ columns: 4, maxRow: 4 });

    engine.add({ id: "a", x: 0, y: 0, w: 1, h: 4 });
    engine.add({ id: "b", x: 1, y: 0, w: 2, h: 1 });
    engine.add({ id: "c", x: 3, y: 0, w: 1, h: 3 });

    assert.deepEqual(engine.findSpace(2, 3), { x: 1, y: 1 });
    assert.deepEqual(engine.findSpace(3, 1), { x: 1, y: 3 });
    assert.equal(engine.findSpace(4, 1), null);
    assert.throws(
        () =>
            engine.add(
                { id: "d", x: 0, y: 0, w: 4, h: 1 },
                { autoPosition: true },
            ),
        RangeError,
    );
    assert.equal(engine.get("d"), undefined);
});

test("moveBy up passes the node above", () => {
    const engine = grid([
        { id: "a", x: 0, y: 0, w: 2, h: 4 },
        { id: "b", x: 0, y: 4, w: 2, h: 2 },
    ]);

    engine.moveBy("b", 0, -1);

    assert.equal(rect(engine, "b"), "0,0,2,2");
    assert.equal(rect(engine, "a"), "0,2,2,4");
});

test("moveBy right stops at the last column", () => {
    const engine = grid([{ id: "a", x: 2, y: 0, w: 2, h: 2 }]);

    engine.moveBy("a", 1, 0);

    assert.equal(rect(engine, "a"), "2,0,2,2");
});

test("moveBy down passes the node below", () => {
    const engine = grid([
        { id: "a", x: 0, y: 0, w: 2, h: 4 },
        { id: "b", x: 0, y: 4, w: 2, h: 3 },
    ]);

    engine.moveBy("a", 0, 1);

    assert.equal(rect(engine, "b"), "0,0,2,3");
    assert.equal(rect(engine, "a"), "0,3,2,4");
});

test("moveBy down without a node below stays put", () => {
    const engine = grid([{ id: "a", x: 0, y: 0, w: 2, h: 4 }]);

    engine.moveBy("a", 0, 1);

    assert.equal(rect(engine, "a"), "0,0,2,4");
});

test("restore reverts every node to the snapshot", () => {
    const engine = grid([
        { id: "a", x: 0, y: 0, w: 2, h: 2 },
        { id: "b", x: 2, y: 0, w: 2, h: 2 },
    ]);
    const snapshot = engine.snapshot();

    engine.update("a", { x: 2, y: 0, w: 2, h: 3 });
    engine.restore(snapshot);

    assert.equal(rect(engine, "a"), "0,0,2,2");
    assert.equal(rect(engine, "b"), "2,0,2,2");
});

test("nodes never overlap after a series of moves", () => {
    const engine = grid([
        { id: "a", x: 0, y: 0, w: 2, h: 6 },
        { id: "b", x: 2, y: 0, w: 1, h: 4 },
        { id: "c", x: 3, y: 0, w: 1, h: 6 },
        { id: "d", x: 0, y: 6, w: 4, h: 3 },
        { id: "e", x: 2, y: 4, w: 1, h: 2 },
    ]);

    engine.update("d", { x: 1, y: 1, w: 3 });
    engine.moveBy("a", 1, 0);
    engine.update("e", { w: 3, h: 5 });
    engine.moveBy("c", -2, -3);

    assertValid(engine);
});

test("resizing into a neighbour pushes it below", () => {
    const engine = grid([
        { id: "a", x: 0, y: 0, w: 2, h: 2 },
        { id: "b", x: 2, y: 0, w: 2, h: 2 },
        { id: "c", x: 0, y: 2, w: 4, h: 1 },
    ]);

    engine.resizeBy("a", 1, 1);

    assert.equal(rect(engine, "a"), "0,0,3,3");
    assert.equal(rect(engine, "b"), "2,3,2,2");
    assert.equal(rect(engine, "c"), "0,5,4,1");
    assertValid(engine);
});

test("shrinking lets nodes below float up", () => {
    const engine = grid([
        { id: "a", x: 0, y: 0, w: 4, h: 3 },
        { id: "b", x: 0, y: 3, w: 4, h: 1 },
    ]);

    engine.resizeBy("a", 0, -2);

    assert.equal(rect(engine, "b"), "0,1,4,1");
});

test("locked nodes are not pushed and do not float", () => {
    const engine = grid([
        { id: "lock", x: 0, y: 2, w: 2, h: 2, locked: true },
        { id: "a", x: 2, y: 0, w: 2, h: 2 },
    ]);

    assert.equal(rect(engine, "lock"), "0,2,2,2");

    const changed = engine.update("a", { x: 0, y: 2 });

    assert.deepEqual(changed, []);
    assert.equal(rect(engine, "a"), "2,0,2,2");

    engine.update("a", { x: 0, y: 1 });
    assert.equal(rect(engine, "lock"), "0,2,2,2");
    assert.equal(rect(engine, "a"), "2,0,2,2");
    assertValid(engine);
});

test("nodes pushed by a move skip past locked nodes", () => {
    const engine = grid([
        { id: "lock", x: 0, y: 2, w: 4, h: 1, locked: true },
        { id: "a", x: 0, y: 0, w: 2, h: 2 },
        { id: "b", x: 2, y: 0, w: 2, h: 2 },
    ]);

    engine.update("b", { x: 0, y: 0 });

    assert.equal(rect(engine, "b"), "0,0,2,2");
    assert.equal(rect(engine, "a"), "0,3,2,2");
    assertValid(engine);
});

test("changes beyond maxRow are rejected", () => {
    const engine = new GridEngine({ columns: 2, maxRow: 3 });

    engine.add({ id: "a", x: 0, y: 0, w: 2, h: 2 });
    engine.add({ id: "b", x: 0, y: 2, w: 2, h: 1 });

    assert.deepEqual(engine.resizeBy("a", 0, 1), []);
    assert.equal(rect(engine, "a"), "0,0,2,2");
    assert.equal(rect(engine, "b"), "0,2,2,1");
});

test("swap exchanges positions", () => {
    const engine = grid([
        { id: "a", x: 0, y: 0, w: 2, h: 2 },
        { id: "b", x: 2, y: 0, w: 2, h: 2 },
    ]);

    engine.swap("a", "b");

    assert.equal(rect(engine, "a"), "2,0,2,2");
    assert.equal(rect(engine, "b"), "0,0,2,2");
});

test("setColumns clamps widths and keeps reading order", () => {
    const engine = grid(
        [
            { id: "a", x: 0, y: 0, w: 6, h: 2 },
            { id: "b", x: 6, y: 0, w: 6, h: 2 },
            { id: "c", x: 0, y: 2, w: 3, h: 1 },
        ],
        12,
    );

    engine.setColumns(4);

    assert.equal(rect(engine, "a"), "0,0,4,2");
    assert.equal(rect(engine, "b"), "0,2,4,2");
    assert.equal(rect(engine, "c"), "0,4,3,1");
    assert.deepEqual(
        engine.sorted().map((node) => node.id),
        ["a", "b", "c"],
    );
    assertValid(engine);
});

test("serialize and load round trip", () => {
    const engine = grid([
        { id: "a", x: 0, y: 0, w: 2, h: 3 },
        { id: "b", x: 2, y: 0, w: 2, h: 1 },
        { id: "c", x: 2, y: 1, w: 1, h: 1 },
    ]);
    const saved = engine.serialize();
    const other = new GridEngine({ columns: 4 });

    other.load(saved);

    assert.deepEqual(other.serialize(), saved);
    assert.deepEqual(saved[0], { id: "a", x: 0, y: 0, w: 2, h: 3 });
});

test("load keeps node identity and places nodes without a position", () => {
    const engine = grid([{ id: "a", x: 0, y: 0, w: 2, h: 2 }]);
    const node = engine.get("a");

    engine.load([
        { id: "a", x: 2, y: 0, w: 2, h: 2 },
        { id: "b", w: 2, h: 1 },
        { id: "c", x: 2, y: 0, w: 2, h: 1 },
    ]);

    assert.equal(engine.get("a"), node);
    assert.equal(rect(engine, "a"), "2,0,2,2");
    assert.equal(rect(engine, "c"), "2,2,2,1");
    assert.equal(rect(engine, "b"), "0,0,2,1");
    assertValid(engine);
});

test("random sequences of changes never produce an invalid layout, with and without gravity", () => {
    for (let seed = 1; seed <= 50; seed++) {
        const next = random(seed);
        const int = (/** @type {number} */ max) => Math.floor(next() * max);
        const columns = 2 + int(11);
        const engine = new GridEngine({ columns, gravity: seed % 2 === 0 });
        let id = 0;

        for (let step = 0; step < 200; step++) {
            const nodes = engine.nodes;
            const target = nodes[int(nodes.length)];
            const op = nodes.length < 3 ? 0 : int(8);

            switch (op) {
                case 0:
                    engine.add(
                        {
                            id: `n${id++}`,
                            x: int(columns),
                            y: int(10),
                            w: 1 + int(4),
                            h: 1 + int(4),
                            locked: next() < 0.05,
                        },
                        { autoPosition: next() < 0.5 },
                    );
                    break;
                case 1:
                    engine.update(target.id, { x: int(columns), y: int(12) });
                    break;
                case 2:
                    engine.update(target.id, { w: 1 + int(5), h: 1 + int(5) });
                    break;
                case 3:
                    engine.moveBy(target.id, int(3) - 1, int(3) - 1);
                    break;
                case 4:
                    engine.resizeBy(target.id, int(3) - 1, int(3) - 1);
                    break;
                case 6:
                    engine.moveTo(target.id, { x: int(columns), y: int(12) });
                    break;
                case 5:
                    engine.swap(target.id, nodes[int(nodes.length)].id);
                    break;
                case 7:
                    engine.remove(target.id);
                    break;
            }

            try {
                assertValid(engine);
            } catch (error) {
                throw new Error(`seed ${seed}, step ${step}, op ${op}`, {
                    cause: error,
                });
            }
        }
    }
});

test("moveTo onto a taller node in the next column pushes it down", () => {
    const engine = grid(
        [
            { id: "revenue", x: 0, y: 0, w: 3, h: 2 },
            { id: "orders", x: 3, y: 0, w: 3, h: 2 },
            { id: "sales", x: 0, y: 2, w: 6, h: 4 },
        ],
        12,
    );

    engine.moveTo("revenue", { x: 3, y: 3 });

    assert.equal(rect(engine, "revenue"), "3,2,3,2");
    assert.equal(rect(engine, "sales"), "0,4,6,4");
});

test("with gravity moving down in its own column passes a neighbour covered by half", () => {
    const engine = grid([
        { id: "a", x: 0, y: 0, w: 2, h: 1 },
        { id: "b", x: 0, y: 1, w: 2, h: 4 },
    ]);

    assert.deepEqual(engine.moveTo("a", { x: 0, y: 1 }), []);
    engine.moveTo("a", { x: 0, y: 2 });
    assert.equal(rect(engine, "b"), "0,0,2,4");
    assert.equal(rect(engine, "a"), "0,4,2,1");
});

test("with gravity moving up passes a neighbour covered by half", () => {
    const engine = grid([
        { id: "a", x: 0, y: 0, w: 2, h: 4 },
        { id: "b", x: 0, y: 4, w: 2, h: 2 },
    ]);

    assert.deepEqual(engine.moveTo("b", { x: 0, y: 3 }), []);
    engine.moveTo("b", { x: 0, y: 2 });
    assert.equal(rect(engine, "b"), "0,0,2,2");
    assert.equal(rect(engine, "a"), "0,2,2,4");
});

test("moveTo into another column pushes the node under the pointer, not the one above", () => {
    const engine = grid([
        { id: "a", x: 0, y: 0, w: 1, h: 1 },
        { id: "d", x: 2, y: 0, w: 1, h: 1 },
        { id: "b", x: 2, y: 1, w: 1, h: 4 },
    ]);

    engine.moveTo("a", { x: 2, y: 1 });

    assert.equal(rect(engine, "d"), "2,0,1,1");
    assert.equal(rect(engine, "a"), "2,1,1,1");
    assert.equal(rect(engine, "b"), "2,2,1,4");
});

test("moveTo sideways swaps with a neighbour of the same height", () => {
    const engine = grid([
        { id: "a", x: 0, y: 0, w: 2, h: 2 },
        { id: "b", x: 2, y: 0, w: 2, h: 2 },
    ]);

    engine.moveTo("a", { x: 1, y: 0 });
    assert.equal(rect(engine, "b"), "0,0,2,2");
    assert.equal(rect(engine, "a"), "2,0,2,2");

    engine.moveTo("a", { x: 1, y: 0 });
    assert.equal(rect(engine, "a"), "0,0,2,2");
    assert.equal(rect(engine, "b"), "2,0,2,2");
});

test("moveTo sideways stays beside a wide neighbour covered less than half", () => {
    const engine = grid(
        [
            { id: "a", x: 0, y: 0, w: 2, h: 2 },
            { id: "b", x: 2, y: 0, w: 4, h: 2 },
        ],
        6,
    );

    assert.deepEqual(engine.moveTo("a", { x: 1, y: 0 }), []);
});

/**
 * Builds an engine without gravity, the default, with the given nodes placed.
 * @param {Array<Partial<import("../../src/engine.js").GridNode>>} nodes
 * @param {number} [columns]
 * @returns {GridEngine}
 */
function free(nodes, columns = 12) {
    const engine = new GridEngine({ columns });

    nodes.forEach((node) =>
        engine.add(
            /** @type {import("../../src/engine.js").GridNode} */ ({ ...node }),
        ),
    );

    return engine;
}

const DASHBOARD = [
    { id: "revenue", x: 0, y: 0, w: 3, h: 2 },
    { id: "orders", x: 3, y: 0, w: 3, h: 2 },
    { id: "sales", x: 0, y: 2, w: 6, h: 4 },
];

test("without gravity nodes stay where they are put, leaving gaps beside others", () => {
    const engine = free([
        { id: "a", x: 0, y: 0, w: 2, h: 4 },
        { id: "b", x: 2, y: 2, w: 2, h: 2 },
    ]);

    assert.equal(rect(engine, "b"), "2,2,2,2");
});

test("without gravity moving a node down off its own row leaves that row empty", () => {
    const engine = free([
        { id: "a", x: 0, y: 0, w: 4, h: 1 },
        { id: "b", x: 0, y: 1, w: 2, h: 1 },
        { id: "c", x: 2, y: 1, w: 2, h: 1 },
    ]);

    engine.moveBy("a", 0, 1);
    assert.equal(rect(engine, "a"), "0,1,4,1");
    assert.equal(rect(engine, "b"), "0,2,2,1");
    assert.equal(rect(engine, "c"), "2,2,2,1");

    engine.moveTo("a", { x: 0, y: 2 });
    assert.equal(rect(engine, "a"), "0,2,4,1");
    assert.equal(rect(engine, "b"), "0,3,2,1");
});

test("without gravity removing a node leaves its spot empty", () => {
    const engine = free(DASHBOARD);

    assert.deepEqual(engine.remove("revenue"), []);
    assert.equal(rect(engine, "sales"), "0,2,6,4");
});

test("without gravity removing the last node on some rows collapses them", () => {
    const engine = free(DASHBOARD);

    engine.remove("revenue");
    engine.remove("orders");

    assert.equal(rect(engine, "sales"), "0,0,6,4");
});

test("without gravity dragging onto a taller node pushes it down, the node stays", () => {
    const engine = free([
        ...DASHBOARD,
        { id: "recent", x: 6, y: 0, w: 6, h: 6 },
    ]);

    engine.moveTo("revenue", { x: 0, y: 3 });

    assert.equal(rect(engine, "revenue"), "0,3,3,2");
    assert.equal(rect(engine, "sales"), "0,5,6,4");
    assert.equal(rect(engine, "orders"), "3,0,3,2");
});

test("without gravity moving back up lets pushed nodes return", () => {
    const engine = free(DASHBOARD);

    engine.moveTo("revenue", { x: 0, y: 3 });
    assert.equal(rect(engine, "sales"), "0,5,6,4");

    engine.moveTo("revenue", { x: 0, y: 0 });
    assert.equal(rect(engine, "revenue"), "0,0,3,2");
    assert.equal(rect(engine, "sales"), "0,2,6,4");
});

test("without gravity pushed nodes return once the pushing node moves away", () => {
    const engine = free([
        ...DASHBOARD,
        { id: "recent", x: 6, y: 2, w: 6, h: 4 },
        { id: "tasks", x: 0, y: 6, w: 4, h: 4 },
    ]);

    engine.moveTo("revenue", { x: 0, y: 4 });
    assert.equal(rect(engine, "sales"), "0,6,6,4");
    assert.equal(rect(engine, "tasks"), "0,10,4,4");

    engine.moveTo("revenue", { x: 0, y: 0 });
    assert.equal(rect(engine, "sales"), "0,2,6,4");
    assert.equal(rect(engine, "tasks"), "0,6,4,4");
});

test("without gravity pushed nodes never rise above the row they were put on", () => {
    const engine = free([
        { id: "a", x: 0, y: 0, w: 2, h: 2 },
        { id: "side", x: 2, y: 0, w: 2, h: 6 },
        { id: "b", x: 0, y: 4, w: 2, h: 2 },
    ]);

    engine.remove("a");
    assert.equal(rect(engine, "b"), "0,4,2,2");
});

test("without gravity a pushed node pushes the ones below it", () => {
    const engine = free([
        ...DASHBOARD,
        { id: "tasks", x: 0, y: 6, w: 4, h: 4 },
    ]);

    engine.moveTo("revenue", { x: 0, y: 2 });

    assert.equal(rect(engine, "sales"), "0,4,6,4");
    assert.equal(rect(engine, "tasks"), "0,8,4,4");
});

test("without gravity moving up onto a node needs half cover to push it below", () => {
    const engine = free([
        { id: "a", x: 0, y: 0, w: 2, h: 4 },
        { id: "b", x: 0, y: 4, w: 2, h: 2 },
        { id: "side", x: 2, y: 0, w: 2, h: 6 },
    ]);

    engine.moveTo("b", { x: 0, y: 3 });
    assert.equal(rect(engine, "b"), "0,4,2,2");
    assert.equal(rect(engine, "a"), "0,0,2,4");

    engine.moveTo("b", { x: 0, y: 2 });
    assert.equal(rect(engine, "b"), "0,2,2,2");
    assert.equal(rect(engine, "a"), "0,4,2,4");
});

test("without gravity steps push like a drag", () => {
    const engine = free([
        { id: "a", x: 0, y: 0, w: 2, h: 2 },
        { id: "side", x: 2, y: 0, w: 2, h: 6 },
        { id: "b", x: 0, y: 3, w: 2, h: 2 },
    ]);

    engine.moveBy("a", 0, 1);
    assert.equal(rect(engine, "a"), "0,1,2,2");
    assert.equal(rect(engine, "b"), "0,3,2,2");

    engine.moveBy("a", 0, 1);
    assert.equal(rect(engine, "a"), "0,2,2,2");
    assert.equal(rect(engine, "b"), "0,4,2,2");

    engine.moveBy("a", 0, -1);
    assert.equal(rect(engine, "a"), "0,1,2,2");
    assert.equal(rect(engine, "b"), "0,3,2,2");
});

test("without gravity a step up pushes a taller neighbour that holds it back", () => {
    const engine = free([
        { id: "tall", x: 0, y: 0, w: 2, h: 4 },
        { id: "a", x: 0, y: 4, w: 2, h: 1 },
        { id: "side", x: 2, y: 0, w: 2, h: 8 },
    ]);

    engine.moveBy("a", 0, -1);
    assert.equal(rect(engine, "a"), "0,3,2,1");
    assert.equal(rect(engine, "tall"), "0,4,2,4");
});

test("without gravity a step sideways pushes a wider neighbour that holds it back", () => {
    const engine = free([
        { id: "a", x: 0, y: 0, w: 2, h: 1 },
        { id: "wide", x: 2, y: 0, w: 4, h: 1 },
        { id: "side", x: 6, y: 0, w: 2, h: 3 },
    ]);

    engine.moveBy("a", 1, 0);
    assert.equal(rect(engine, "a"), "1,0,2,1");
    assert.equal(rect(engine, "wide"), "2,1,4,1");
});

test("without gravity rows above a locked node do not collapse", () => {
    const engine = free([
        { id: "a", x: 0, y: 0, w: 2, h: 1 },
        { id: "b", x: 0, y: 1, w: 2, h: 1 },
        { id: "lock", x: 0, y: 2, w: 2, h: 1, locked: true },
    ]);

    engine.remove("b");
    assert.equal(rect(engine, "lock"), "0,2,2,1");
});

test("compact closes every gap on request", () => {
    const engine = free([
        { id: "a", x: 0, y: 0, w: 2, h: 2 },
        { id: "b", x: 2, y: 0, w: 2, h: 1 },
        { id: "c", x: 2, y: 2, w: 2, h: 1 },
    ]);

    assert.equal(rect(engine, "c"), "2,2,2,1");
    assert.deepEqual(
        engine.compact().map((node) => node.id),
        ["c"],
    );
    assert.equal(rect(engine, "c"), "2,1,2,1");
});

test("collides is exported for adapters", () => {
    assert.equal(
        collides({ x: 0, y: 0, w: 1, h: 1 }, { x: 1, y: 0, w: 1, h: 1 }),
        false,
    );
});
