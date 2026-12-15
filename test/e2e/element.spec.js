import { test, expect } from "@playwright/test";

/**
 * Returns an item rectangle as "x,y,w,h" from its data attributes.
 * @param {import("@playwright/test").Page} page
 * @param {string} id
 * @returns {Promise<string>}
 */
function rect(page, id) {
    return page
        .locator(`[data-grid-item="${id}"]`)
        .evaluate((el) =>
            ["x", "y", "w", "h"]
                .map((key) => el.getAttribute(`data-${key}`))
                .join(","),
        );
}

/**
 * Returns the item ids in DOM order.
 * @param {import("@playwright/test").Page} page
 * @returns {Promise<string[]>}
 */
function domOrder(page) {
    return page
        .locator("grid-board > [data-grid-item]")
        .evaluateAll((items) =>
            items.map((el) => el.getAttribute("data-grid-item") ?? ""),
        );
}

/**
 * Returns the ids in reading order according to the element.
 * @param {import("@playwright/test").Page} page
 * @returns {Promise<string[]>}
 */
function readingOrder(page) {
    return page.evaluate(() =>
        /** @type {import("../../src/element.js").GridBoard} */ (
            document.querySelector("grid-board")
        )
            .serialize()
            .map((node) => node.id),
    );
}

/**
 * @param {import("@playwright/test").Page} page
 * @param {string} id
 * @returns {import("@playwright/test").Locator}
 */
function item(page, id) {
    return page.locator(`[data-grid-item="${id}"]`);
}

/**
 * Presses the mouse inside an item, clear of its resize edges, and drags it by an offset.
 * @param {import("@playwright/test").Page} page
 * @param {string} id
 * @param {number} dx
 * @param {number} dy
 * @param {{release?: boolean}} [options]
 * @returns {Promise<void>}
 */
async function dragItem(page, id, dx, dy, { release = true } = {}) {
    const box = await item(page, id).boundingBox();
    const x = (box?.x ?? 0) + 40;
    const y = (box?.y ?? 0) + 40;

    await page.mouse.move(x, y);
    await page.mouse.down();
    await page.mouse.move(x + dx, y + dy, { steps: 10 });

    if (release) {
        await page.mouse.up();
    }
}

/**
 * Drags a resize handle of an item by an offset.
 * @param {import("@playwright/test").Page} page
 * @param {string} id
 * @param {string} edge
 * @param {number} dx
 * @param {number} dy
 * @returns {Promise<void>}
 */
async function dragEdge(page, id, edge, dx, dy) {
    const box = await page
        .locator(`[data-grid-item="${id}"] [data-grid-edge="${edge}"]`)
        .boundingBox();
    const x = (box?.x ?? 0) + (box?.width ?? 0) / 2;
    const y = (box?.y ?? 0) + (box?.height ?? 0) / 2;

    await page.mouse.move(x, y);
    await page.mouse.down();
    await page.mouse.move(x + dx, y + dy, { steps: 10 });
    await page.mouse.up();
}

/**
 * @param {import("@playwright/test").Page} page
 * @returns {Promise<string[]>}
 */
function eventTypes(page) {
    return page.evaluate(() => window.events.map((event) => event.type));
}

const status = "grid-board [data-grid-status]";

test.beforeEach(async ({ page }) => {
    await page.setViewportSize({ width: 900, height: 800 });
    await page.goto("/test/fixtures/");
    await page.waitForFunction(() => customElements.get("grid-board"));
});

test.describe("view mode", () => {
    test("lays out items from their attributes", async ({ page }) => {
        const a = await page.locator('[data-grid-item="a"]').boundingBox();
        const b = await page.locator('[data-grid-item="b"]').boundingBox();
        const d = await page.locator('[data-grid-item="d"]').boundingBox();

        expect(a && b && d).toBeTruthy();
        expect(b?.x).toBeGreaterThan((a?.x ?? 0) + (a?.width ?? 0));
        expect(a?.height).toBeCloseTo(190, 0);
        expect(d?.y).toBeCloseTo((a?.y ?? 0) + 200, 0);
        expect(
            await page.locator("grid-board").getAttribute("style"),
        ).toContain("--grid-columns: 4");
    });

    test("DOM order follows reading order", async ({ page }) => {
        expect(await domOrder(page)).toEqual(["a", "b", "c", "d"]);
    });

    test("items are not focusable and content is interactive", async ({
        page,
    }) => {
        await expect(item(page, "a")).not.toHaveAttribute("tabindex");
        await expect(item(page, "a")).not.toHaveAttribute("role");
        await expect(
            page
                .locator('[data-grid-item="c"] [data-grid-handle="resize"]')
                .first(),
        ).toBeHidden();
        expect(
            await page
                .locator("#alpha-button")
                .evaluate((el) => el.closest("[inert]")),
        ).toBeNull();
    });

    test("serialize and load round trip", async ({ page }) => {
        const result = await page.evaluate(() => {
            const grid =
                /** @type {import("../../src/element.js").GridBoard} */ (
                    document.querySelector("grid-board")
                );
            const saved = grid.serialize();

            grid.load([
                { id: "d", x: 0, y: 0, w: 1, h: 1 },
                { id: "a", x: 1, y: 0, w: 1, h: 1 },
            ]);
            const changed = grid.serialize();

            grid.load(saved);

            return { changed, restored: grid.serialize(), saved };
        });

        expect(result.changed[0]).toEqual({ id: "d", x: 0, y: 0, w: 1, h: 1 });
        expect(result.restored).toEqual(result.saved);
        expect(await domOrder(page)).toEqual(["a", "b", "c", "d"]);
    });

    test("adds and removes items", async ({ page }) => {
        await page.evaluate(() => {
            const grid =
                /** @type {import("../../src/element.js").GridBoard} */ (
                    document.querySelector("grid-board")
                );
            const el = document.createElement("section");

            el.innerHTML = "<h2>Echo</h2>";
            el.dataset.gridItem = "e";
            el.dataset.w = "2";
            grid.addItem(el);
            grid.removeItem(
                /** @type {HTMLElement} */ (
                    document.querySelector('[data-grid-item="c"]')
                ),
            );
        });

        expect(await rect(page, "e")).toBe("0,3,2,1");
        expect(await page.locator('[data-grid-item="c"]').count()).toBe(0);
        const events = await page.evaluate(() =>
            window.events.map((event) => event.type),
        );

        expect(events).toContain("added");
        expect(events).toContain("removed");
    });

    test("an innerHTML reset recreates the live region", async ({ page }) => {
        await page.evaluate(() => {
            const grid = /** @type {HTMLElement} */ (
                document.querySelector("grid-board")
            );

            grid.innerHTML =
                '<div data-grid-item="z" data-w="2"><h2>Zulu</h2></div>';
        });

        await expect(page.locator(status)).toHaveCount(1);
        expect(await rect(page, "z")).toBe("0,0,2,1");
    });

    test("stacks below the threshold without horizontal scroll", async ({
        page,
    }) => {
        await page.setViewportSize({ width: 320, height: 800 });

        const boxes = await page
            .locator("grid-board > [data-grid-item]")
            .evaluateAll((items) =>
                items.map((el) => el.getBoundingClientRect().toJSON()),
            );

        boxes.forEach((box, index) => {
            expect(box.x).toBeCloseTo(boxes[0].x, 0);
            if (index > 0) {
                expect(box.y).toBeGreaterThan(boxes[index - 1].y);
            }
        });
        expect(
            await page.evaluate(
                () =>
                    document.documentElement.scrollWidth <=
                    document.documentElement.clientWidth,
            ),
        ).toBe(true);
    });

    test("at 320 pixels wide in edit mode there is no horizontal scroll", async ({
        page,
    }) => {
        await page.setViewportSize({ width: 320, height: 800 });
        await page
            .locator("grid-board")
            .evaluate((el) => el.setAttribute("editing", ""));

        expect(
            await page.evaluate(
                () =>
                    document.documentElement.scrollWidth <=
                    document.documentElement.clientWidth,
            ),
        ).toBe(true);
    });
});

test.describe("edit mode", () => {
    test.beforeEach(async ({ page }) => {
        await page
            .locator("grid-board")
            .evaluate((el) => el.setAttribute("editing", ""));
    });

    test("items become named, described, focusable controls", async ({
        page,
    }) => {
        await expect(item(page, "a")).toHaveAttribute("tabindex", "0");
        await expect(item(page, "a")).toHaveAttribute("role", "group");
        await expect(item(page, "a")).toHaveAttribute("aria-label", "Alpha");
        await expect(item(page, "a")).toHaveAttribute(
            "aria-roledescription",
            "movable item",
        );
        await expect(item(page, "a")).toHaveAttribute(
            "aria-describedby",
            /instructions/,
        );
        await expect(item(page, "c")).toHaveAttribute(
            "aria-label",
            "Charlie card",
        );
        expect(
            await page
                .locator("#alpha-button")
                .evaluate((el) => !!el.closest("[inert]")),
        ).toBe(true);
        expect(
            await page
                .locator("#alpha-keep")
                .evaluate((el) => !!el.closest("[inert]")),
        ).toBe(false);
    });

    test("view mode restores the item attributes", async ({ page }) => {
        await page
            .locator("grid-board")
            .evaluate((el) => el.removeAttribute("editing"));

        await expect(item(page, "a")).not.toHaveAttribute("tabindex");
        await expect(item(page, "a")).not.toHaveAttribute("role");
        await expect(item(page, "a")).not.toHaveAttribute("aria-label");
        await expect(item(page, "c")).toHaveAttribute(
            "aria-label",
            "Charlie card",
        );
    });

    test("Tab goes from an item to its kept controls to the next item", async ({
        page,
    }) => {
        await item(page, "a").focus();
        await page.keyboard.press("Tab");
        await expect(page.locator("#alpha-keep")).toBeFocused();
        await page.keyboard.press("Tab");
        await expect(item(page, "b")).toBeFocused();
    });

    test("arrow keys move and Shift resizes without picking up", async ({
        page,
    }) => {
        await item(page, "c").focus();
        await page.keyboard.press("ArrowRight");

        expect(await rect(page, "c")).toBe("3,1,1,1");
        await expect(page.locator(status)).toHaveText(
            "Charlie card moved to row 2, column 4.",
        );
        await expect(page.locator("grid-board")).not.toHaveAttribute(
            "data-grid-busy",
        );

        await page.keyboard.press("Shift+ArrowDown");
        expect(await rect(page, "c")).toBe("3,1,1,2");
        await expect(page.locator(status)).toHaveText(
            "Charlie card resized to 1 columns by 2 rows.",
        );
        await expect(item(page, "c")).toBeFocused();
        expect(await eventTypes(page)).toEqual(["change", "change"]);
        expect(await domOrder(page)).toEqual(await readingOrder(page));
    });

    test("pick up, move, resize and drop", async ({ page }) => {
        await item(page, "c").focus();
        await page.keyboard.press("Space");

        await expect(item(page, "c")).toHaveAttribute(
            "data-grid-active",
            "move",
        );
        await expect(page.locator(status)).toHaveText(
            "Charlie card picked up at row 2, column 3.",
        );
        expect(
            await item(page, "a").evaluate(
                (el) => /** @type {HTMLElement} */ (el).inert,
            ),
        ).toBe(true);

        await page.keyboard.press("ArrowRight");
        await page.keyboard.press("Shift+ArrowDown");
        await page.keyboard.press("ArrowUp");
        expect(await rect(page, "c")).toBe("3,0,1,2");

        await page.keyboard.press("Enter");
        await expect(page.locator(status)).toHaveText(
            "Charlie card dropped at row 1, column 4.",
        );
        await expect(item(page, "c")).not.toHaveAttribute("data-grid-active");
        await expect(item(page, "c")).toBeFocused();
        expect(
            await item(page, "a").evaluate(
                (el) => /** @type {HTMLElement} */ (el).inert,
            ),
        ).toBe(false);
        expect(await domOrder(page)).toEqual(await readingOrder(page));
        expect(await eventTypes(page)).toEqual(["pickup", "drop", "change"]);
    });

    test("Escape cancels a pick up and restores the layout", async ({
        page,
    }) => {
        await item(page, "c").focus();
        await page.keyboard.press("Enter");
        await page.keyboard.press("ArrowLeft");
        await page.keyboard.press("ArrowLeft");
        await page.keyboard.press("Escape");

        expect(await rect(page, "c")).toBe("2,1,1,1");
        expect(await rect(page, "a")).toBe("0,0,2,2");
        await expect(page.locator(status)).toHaveText(
            "Move cancelled. Charlie card is back at row 2, column 3.",
        );
        await expect(item(page, "c")).toBeFocused();
    });

    test("Home, End, Page Up and Page Down move to the edges", async ({
        page,
    }) => {
        await item(page, "c").focus();
        await page.keyboard.press("Home");
        expect(await rect(page, "c")).toBe("0,0,1,1");
        await page.keyboard.press("End");
        expect(await rect(page, "c")).toBe("3,0,1,1");
        await page.keyboard.press("PageDown");
        expect(await rect(page, "c")).toBe("3,3,1,1");
        await page.keyboard.press("PageUp");
        expect(await rect(page, "c")).toBe("3,0,1,1");
    });

    test("tabbing away drops in place", async ({ page }) => {
        await item(page, "a").focus();
        await page.keyboard.press("Space");
        await page.keyboard.press("ArrowRight");
        await page.keyboard.press("Tab");
        await expect(page.locator("#alpha-keep")).toBeFocused();
        await expect(page.locator("grid-board")).toHaveAttribute(
            "data-grid-busy",
            "pick",
        );

        // The resize toolbar belongs to the picked up item, past it focus leaves
        for (let step = 0; step < 9; step++) {
            await page.keyboard.press("Tab");
        }

        await expect(page.locator("grid-board")).not.toHaveAttribute(
            "data-grid-busy",
        );
        expect(await rect(page, "a")).toBe("1,0,2,2");
        expect(await page.evaluate(() => window.events.at(-2))).toMatchObject({
            type: "drop",
            cancelled: false,
        });
    });

    test("Enter and Escape for the grid never reach a window listener", async ({
        page,
    }) => {
        await item(page, "b").focus();
        await page.keyboard.press("Enter");
        await page.keyboard.press("ArrowDown");
        await page.keyboard.press("Escape");
        await page.keyboard.press("Enter");
        await page.keyboard.press("Enter");

        expect(await page.evaluate(() => window.leaked)).toEqual([]);

        // Without a pick up Escape is not the grid's, the page may use it
        await page.keyboard.press("Escape");
        expect(await page.evaluate(() => window.leaked)).toEqual(["Escape"]);
    });

    test("keys on kept controls inside an item are left alone", async ({
        page,
    }) => {
        await page.locator("#alpha-keep").focus();
        await page.keyboard.press("ArrowRight");

        expect(await rect(page, "a")).toBe("0,0,2,2");
    });

    test("dragging an item shows a placeholder and moves it", async ({
        page,
    }) => {
        await dragItem(page, "b", -410, 10, { release: false });

        await expect(page.locator("[data-grid-placeholder]")).toBeVisible();
        await expect(item(page, "b")).toHaveAttribute(
            "data-grid-active",
            "move",
        );

        await page.mouse.up();

        await expect(page.locator("[data-grid-placeholder]")).toHaveCount(0);
        expect(await rect(page, "b")).toBe("0,0,2,1");
        expect(await rect(page, "a")).toBe("2,0,2,2");
        expect(await domOrder(page)).toEqual(["b", "a", "c", "d"]);
        expect(await eventTypes(page)).toEqual([
            "movestart",
            "moveend",
            "change",
        ]);
    });

    test("Escape cancels a pointer drag", async ({ page }) => {
        await dragItem(page, "b", -410, 0, { release: false });
        await page.keyboard.press("Escape");
        await page.mouse.up();

        expect(await rect(page, "b")).toBe("2,0,2,1");
        expect(await page.evaluate(() => window.leaked)).toEqual([]);
        expect(await page.evaluate(() => window.events.at(-1))).toMatchObject({
            type: "moveend",
            cancelled: true,
        });
    });

    test("pressing a kept control does not drag or pick up", async ({
        page,
    }) => {
        const box = await page.locator("#alpha-keep").boundingBox();
        const x = (box?.x ?? 0) + 5;
        const y = (box?.y ?? 0) + 5;

        await page.mouse.move(x, y);
        await page.mouse.down();
        await page.mouse.move(x + 300, y, { steps: 5 });
        await page.mouse.up();
        await page.locator("#alpha-keep").click();

        expect(await rect(page, "a")).toBe("0,0,2,2");
        await expect(page.locator("grid-board")).not.toHaveAttribute(
            "data-grid-busy",
        );
    });

    test("every edge and corner has a resize handle", async ({ page }) => {
        const edges = await page
            .locator('[data-grid-item="c"] [data-grid-handle="resize"]')
            .evaluateAll((handles) =>
                handles.map((el) => el.getAttribute("data-grid-edge")),
            );

        expect(edges.sort()).toEqual([
            "e",
            "n",
            "ne",
            "nw",
            "s",
            "se",
            "sw",
            "w",
        ]);
    });

    test("dragging the south east corner resizes", async ({ page }) => {
        await dragEdge(page, "c", "se", 205, 100);

        expect(await rect(page, "c")).toBe("2,1,2,2");
        expect(await rect(page, "d")).toBe("0,3,4,1");
    });

    test("dragging the west edge keeps the east edge in place", async ({
        page,
    }) => {
        await dragEdge(page, "c", "w", -210, 0);

        expect(await rect(page, "c")).toBe("1,1,2,1");
    });

    test("dragging the north edge grows upwards", async ({ page }) => {
        await dragEdge(page, "c", "n", 0, -110);

        expect(await rect(page, "c")).toBe("2,0,1,2");
        expect(await rect(page, "b")).toBe("2,2,2,1");
    });

    test("resize-edges limits the handles", async ({ page }) => {
        await page.locator("grid-board").evaluate((el) => {
            el.setAttribute("resize-edges", "se e");
            const added = document.createElement("section");

            added.innerHTML = "<h2>Echo</h2>";
            added.dataset.gridItem = "e";
            /** @type {import("../../src/element.js").GridBoard} */ (
                el
            ).addItem(added);
        });

        const edges = await page
            .locator('[data-grid-item="e"] [data-grid-handle="resize"]')
            .evaluateAll((handles) =>
                handles.map((el) => el.getAttribute("data-grid-edge")),
            );

        expect(edges).toEqual(["e", "se"]);
    });

    test("click picks up and shows the toolbar, a click elsewhere drops without moving", async ({
        page,
    }) => {
        await item(page, "c").click();
        await expect(item(page, "c")).toHaveAttribute(
            "data-grid-active",
            "move",
        );

        const toolbar = page.locator("grid-board > [data-grid-controls]");

        await expect(toolbar).toBeVisible();
        await expect(toolbar).toHaveAttribute(
            "aria-label",
            "Move or resize Charlie card",
        );
        await expect(toolbar.locator("button:visible")).toHaveCount(8);

        const grid = await page.locator("grid-board").boundingBox();

        // An empty cell, column 4 row 2
        await page.mouse.click((grid?.x ?? 0) + 720, (grid?.y ?? 0) + 150);

        expect(await rect(page, "c")).toBe("2,1,1,1");
        await expect(item(page, "c")).not.toHaveAttribute("data-grid-active");
        await expect(toolbar).toBeHidden();
        expect(await eventTypes(page)).toEqual(["pickup", "drop"]);
    });

    test("toolbar arrows move the picked up item", async ({ page }) => {
        await item(page, "c").click();
        await page.locator('[data-grid-control="right"]').click();

        expect(await rect(page, "c")).toBe("3,1,1,1");
        await expect(page.locator(status)).toHaveText(
            "Charlie card moved to row 2, column 4.",
        );
        await expect(page.locator("grid-board")).toHaveAttribute(
            "data-grid-busy",
            "pick",
        );

        await item(page, "c").click({ position: { x: 60, y: 40 } });
        expect(await eventTypes(page)).toEqual(["pickup", "drop", "change"]);
    });

    test("toolbar hides the buttons an item does not allow", async ({
        page,
    }) => {
        await page.locator("grid-board").evaluate((el) => {
            const added = document.createElement("section");

            added.innerHTML = "<h2>Echo</h2>";
            Object.assign(added.dataset, { gridItem: "e", noResize: "" });
            /** @type {import("../../src/element.js").GridBoard} */ (
                el
            ).addItem(added);
        });
        await item(page, "e").click();

        await expect(
            page.locator("grid-board > [data-grid-controls] button:visible"),
        ).toHaveCount(4);
        await expect(page.locator('[data-grid-control="wider"]')).toBeHidden();
    });

    test("the toolbar resizes, a second click on the item drops", async ({
        page,
    }) => {
        await item(page, "c").click();
        await page.locator('[data-grid-control="wider"]').click();
        await expect(page.locator(status)).toHaveText(
            "Charlie card resized to 2 columns by 1 rows.",
        );
        await page.locator('[data-grid-control="taller"]').click();
        expect(await rect(page, "c")).toBe("2,1,2,2");
        await expect(page.locator("grid-board")).toHaveAttribute(
            "data-grid-busy",
            "pick",
        );

        await item(page, "c").click({ position: { x: 60, y: 40 } });
        await expect(page.locator("grid-board")).not.toHaveAttribute(
            "data-grid-busy",
        );
        expect(await rect(page, "c")).toBe("2,1,2,2");
    });

    test("the toolbar is not clipped on a one row item", async ({ page }) => {
        await item(page, "c").click();

        const toolbar = await page
            .locator("grid-board > [data-grid-controls]")
            .boundingBox();
        const card = await item(page, "c").boundingBox();

        expect(toolbar?.height).toBeGreaterThanOrEqual(24);
        expect((toolbar?.y ?? 0) + (toolbar?.height ?? 0)).toBeGreaterThan(
            (card?.y ?? 0) + (card?.height ?? 0),
        );
        for (const button of await page.locator("[data-grid-control]").all()) {
            const box = await button.boundingBox();

            expect(box?.width).toBeGreaterThanOrEqual(24);
            expect(box?.height).toBeGreaterThanOrEqual(24);
        }
    });

    test("Escape cancels click mode even when focus is on the toolbar", async ({
        page,
    }) => {
        await item(page, "c").click();
        await page.locator('[data-grid-control="wider"]').click();
        await page.keyboard.press("Escape");

        expect(await rect(page, "c")).toBe("2,1,1,1");
        expect(await page.evaluate(() => window.leaked)).toEqual([]);
    });

    test("labels are translatable", async ({ page }) => {
        await page.locator("grid-board").evaluate((el) =>
            el.setAttribute(
                "labels",
                JSON.stringify({
                    roledescription: "verplaatsbaar item",
                    pickedUp: "%1 opgepakt.",
                }),
            ),
        );
        await expect(item(page, "a")).toHaveAttribute(
            "aria-roledescription",
            "verplaatsbaar item",
        );
        await item(page, "a").focus();
        await page.keyboard.press("Space");
        await expect(page.locator(status)).toHaveText("Alpha opgepakt.");
    });

    test("right to left arrows and pointer drags follow the visual direction", async ({
        page,
    }) => {
        await page
            .locator("grid-board")
            .evaluate((el) => el.setAttribute("dir", "rtl"));
        await item(page, "c").focus();
        await page.keyboard.press("ArrowLeft");
        expect(await rect(page, "c")).toBe("3,1,1,1");

        await dragItem(page, "b", 415, 0);
        expect(await rect(page, "b")).toBe("0,0,2,1");
    });

    test("locked items are not focusable, get no handles and are never pushed", async ({
        page,
    }) => {
        await page.locator("grid-board").evaluate((el) => {
            const added = document.createElement("section");

            added.innerHTML = "<h2>Lock</h2>";
            Object.assign(added.dataset, {
                gridItem: "lock",
                x: "0",
                y: "3",
                w: "4",
                h: "1",
                locked: "",
            });
            /** @type {import("../../src/element.js").GridBoard} */ (
                el
            ).addItem(added);
        });
        await expect(item(page, "lock")).not.toHaveAttribute("tabindex");
        await expect(
            page.locator('[data-grid-item="lock"] [data-grid-handle]'),
        ).toHaveCount(0);

        await item(page, "d").focus();
        await page.keyboard.press("Shift+ArrowDown");

        expect(await rect(page, "lock")).toBe("0,3,4,1");
        expect(await rect(page, "d")).toBe("0,2,4,1");
    });
});

test.describe("drag feel", () => {
    test.beforeEach(async ({ page }) => {
        await page
            .locator("grid-board")
            .evaluate((el) => el.setAttribute("editing", ""));
    });

    test("with gravity, dragging down over half of the item below passes it", async ({
        page,
    }) => {
        const box = await item(page, "a").boundingBox();
        const x = (box?.x ?? 0) + 40;
        const y = (box?.y ?? 0) + 40;

        await page.mouse.move(x, y);
        await page.mouse.down();
        await page.mouse.move(x, y + 30, { steps: 5 });
        expect(await rect(page, "a")).toBe("0,0,2,2");

        await page.mouse.move(x, y + 60, { steps: 5 });
        expect(await rect(page, "a")).toBe("0,3,2,2");
        expect(await rect(page, "d")).toBe("0,2,4,1");

        await page.mouse.up();
        expect(await rect(page, "a")).toBe("0,3,2,2");
    });

    test("dragging sideways over half of a neighbour swaps them", async ({
        page,
    }) => {
        await dragItem(page, "b", -120, 0);

        expect(await rect(page, "b")).toBe("0,0,2,1");
        expect(await rect(page, "a")).toBe("2,0,2,2");
    });

    test.describe("with motion", () => {
        test.use({ reducedMotion: "no-preference" });

        test("items slide to their new place", async ({ page }) => {
            await item(page, "c").focus();
            await page.keyboard.press("ArrowLeft");

            expect(
                await item(page, "c").evaluate(
                    (el) => el.getAnimations().length,
                ),
            ).toBe(1);
            expect(
                await item(page, "a").evaluate(
                    (el) => el.getAnimations().length,
                ),
            ).toBe(1);
        });

        test("--grid-duration: 0s turns sliding off", async ({ page }) => {
            await page
                .locator("grid-board")
                .evaluate((el) =>
                    el.style.setProperty("--grid-duration", "0s"),
                );
            await item(page, "c").focus();
            await page.keyboard.press("ArrowLeft");

            expect(
                await item(page, "c").evaluate(
                    (el) => el.getAnimations().length,
                ),
            ).toBe(0);
        });
    });
});

test.describe("free placement, the default", () => {
    test.beforeEach(async ({ page }) => {
        await page.locator("grid-board").evaluate((el) => {
            el.removeAttribute("gravity");
            el.setAttribute("editing", "");
        });
    });

    test("a dragged item stays where it is dropped and pushes the item below", async ({
        page,
    }) => {
        await dragItem(page, "a", 0, 110, { release: false });

        expect(await rect(page, "a")).toBe("0,1,2,2");
        expect(await rect(page, "d")).toBe("0,3,4,1");

        await page.mouse.up();
        expect(await rect(page, "a")).toBe("0,1,2,2");
        expect(await rect(page, "d")).toBe("0,3,4,1");
    });

    test("toolbar and keyboard arrows push like a drag", async ({ page }) => {
        await item(page, "a").click();
        await page.locator('[data-grid-control="down"]').click();

        expect(await rect(page, "a")).toBe("0,1,2,2");
        expect(await rect(page, "d")).toBe("0,3,4,1");

        await page.keyboard.press("Escape");
        await item(page, "a").focus();
        await page.keyboard.press("ArrowDown");

        expect(await rect(page, "a")).toBe("0,1,2,2");
        expect(await rect(page, "d")).toBe("0,3,4,1");
    });

    test("removing an item leaves a gap", async ({ page }) => {
        await page.locator("grid-board").evaluate((el) => {
            /** @type {import("../../src/element.js").GridBoard} */ (
                el
            ).removeItem(
                /** @type {HTMLElement} */ (
                    el.querySelector('[data-grid-item="a"]')
                ),
            );
        });

        expect(await rect(page, "d")).toBe("0,2,4,1");
    });

    test("compact() closes the gaps", async ({ page }) => {
        await dragItem(page, "a", 0, 110);
        await page.locator("grid-board").evaluate((el) => {
            /** @type {import("../../src/element.js").GridBoard} */ (
                el
            ).compact();
        });

        expect(await rect(page, "a")).toBe("0,0,2,2");
        expect(await rect(page, "d")).toBe("0,2,4,1");
    });

    test("turning gravity on closes the gaps", async ({ page }) => {
        await dragItem(page, "a", 0, 110);
        await page
            .locator("grid-board")
            .evaluate((el) => el.setAttribute("gravity", ""));

        expect(await rect(page, "a")).toBe("0,0,2,2");
    });
});
