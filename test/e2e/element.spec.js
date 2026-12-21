import { expect, test } from "@playwright/test";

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
 * Adds item "e" at column 1, row 4 with every action button.
 * @param {import("@playwright/test").Page} page
 * @param {Record<string, string>} [data] extra data attributes
 * @returns {Promise<void>}
 */
async function addActionItem(page, data = {}) {
    await page.locator("grid-board").evaluate((el, extra) => {
        const added = document.createElement("section");
        const actions = [
            "left",
            "up",
            "down",
            "right",
            "narrower",
            "wider",
            "shorter",
            "taller",
        ];

        added.innerHTML = `<h2>Echo</h2>${actions
            .map(
                (action) =>
                    `<button type="button" id="e-${action}" data-grid-action="${action}">${action}</button>`,
            )
            .join("")}${["1", "3x2"]
            .map(
                (size) =>
                    `<button type="button" id="e-size-${size}" data-grid-size="${size}">${size}</button>`,
            )
            .join("")}`;
        Object.assign(added.dataset, {
            gridItem: "e",
            x: "0",
            y: "3",
            ...extra,
        });
        /** @type {import("../../src/element.js").GridBoard} */ (el).addItem(
            added,
        );
    }, data);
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

    test("an added item reaches mutation observers as inserted, not moved", async ({
        page,
    }) => {
        const result = await page.evaluate(async () => {
            const grid =
                /** @type {import("../../src/element.js").GridBoard} */ (
                    document.querySelector("grid-board")
                );
            const el = document.createElement("section");
            /** @type {MutationRecord[][]} */
            const batches = [];
            const observer = new MutationObserver((records) =>
                batches.push(records),
            );

            observer.observe(grid, { childList: true });
            el.dataset.gridItem = "e";
            el.dataset.x = "0";
            el.dataset.y = "0";
            grid.addItem(el);
            await new Promise((resolve) => setTimeout(resolve, 50));
            observer.disconnect();

            const first = batches[0];

            return {
                added: first.some((r) => [...r.addedNodes].includes(el)),
                removed: first.some((r) => [...r.removedNodes].includes(el)),
            };
        });

        expect(result).toEqual({ added: true, removed: false });
        expect((await domOrder(page))[0]).toBe("e");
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

    test("arrow keys move and Shift resizes", async ({ page }) => {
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

    test("Home, End, Page Up and Page Down move to the edges", async ({
        page,
    }) => {
        await item(page, "c").focus();
        await page.keyboard.press("Home");
        expect(await rect(page, "c")).toBe("0,1,1,1");
        await page.keyboard.press("End");
        expect(await rect(page, "c")).toBe("3,1,1,1");
        await page.keyboard.press("PageDown");
        expect(await rect(page, "c")).toBe("3,3,1,1");
        await page.keyboard.press("PageUp");
        expect(await rect(page, "c")).toBe("3,0,1,1");
    });

    test("Enter, Space and Escape on an item are left to the page", async ({
        page,
    }) => {
        await item(page, "b").focus();
        await page.keyboard.press("ArrowDown");
        await page.keyboard.press("Enter");
        await page.keyboard.press("Space");
        await page.keyboard.press("Escape");

        expect(await rect(page, "b")).toBe("2,1,2,1");
        await expect(item(page, "b")).not.toHaveAttribute("data-grid-active");
        await expect(page.locator("grid-board")).not.toHaveAttribute(
            "data-grid-busy",
        );
        expect(await page.evaluate(() => window.leaked)).toEqual([
            "Enter",
            "Escape",
        ]);
        expect(await eventTypes(page)).toEqual(["change"]);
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

    test("pressing a kept control does not drag", async ({ page }) => {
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

    test("a click on an item does not start a move", async ({ page }) => {
        await item(page, "c").click();

        await expect(item(page, "c")).not.toHaveAttribute("data-grid-active");
        expect(await eventTypes(page)).toEqual([]);
    });

    test("action buttons move and resize", async ({ page }) => {
        await addActionItem(page);
        await page.locator("#e-right").focus();
        await page.keyboard.press("Enter");

        expect(await rect(page, "e")).toBe("1,3,1,1");
        await expect(page.locator(status)).toHaveText(
            "Echo moved to row 4, column 2.",
        );
        await expect(page.locator("#e-right")).toBeFocused();
        await expect(page.locator("grid-board")).not.toHaveAttribute(
            "data-grid-busy",
        );

        await page.locator("#e-wider").click();
        expect(await rect(page, "e")).toBe("1,3,2,1");
        await expect(page.locator(status)).toHaveText(
            "Echo resized to 2 columns by 1 rows.",
        );

        await page.locator("#e-size-3x2").click();
        expect(await rect(page, "e")).toBe("1,3,3,2");
        await expect(page.locator("#e-size-3x2")).toHaveAttribute(
            "aria-pressed",
            "true",
        );
        await expect(page.locator("#e-size-1")).toHaveAttribute(
            "aria-pressed",
            "false",
        );
        expect(await eventTypes(page)).toEqual([
            "added",
            "change",
            "change",
            "change",
        ]);
    });

    test("action buttons that cannot act are aria-disabled and do nothing", async ({
        page,
    }) => {
        await addActionItem(page, { noResize: "" });

        await expect(page.locator("#e-left")).toHaveAttribute(
            "aria-disabled",
            "true",
        );
        await expect(page.locator("#e-up")).not.toHaveAttribute(
            "aria-disabled",
        );
        await expect(page.locator("#e-wider")).toHaveAttribute(
            "aria-disabled",
            "true",
        );
        await expect(page.locator("#e-size-1")).not.toHaveAttribute(
            "aria-disabled",
        );

        await page.locator("#e-left").focus();
        await page.keyboard.press("Enter");
        await page.locator("#e-wider").focus();
        await page.keyboard.press("Enter");

        expect(await rect(page, "e")).toBe("0,3,1,1");
        await expect(page.locator("#e-wider")).toBeFocused();
    });

    test("action buttons stay interactive while the content is inert", async ({
        page,
    }) => {
        await addActionItem(page);

        expect(
            await page
                .locator("#e-right")
                .evaluate((el) => !!el.closest("[inert]")),
        ).toBe(false);
    });

    test("action buttons do nothing outside edit mode", async ({ page }) => {
        await addActionItem(page);
        await page
            .locator("grid-board")
            .evaluate((el) => el.removeAttribute("editing"));
        await page.locator("#e-right").click();

        expect(await rect(page, "e")).toBe("0,3,1,1");
    });

    test("labels are translatable", async ({ page }) => {
        await page.locator("grid-board").evaluate((el) =>
            el.setAttribute(
                "labels",
                JSON.stringify({
                    roledescription: "verplaatsbaar item",
                    moved: "%1 verplaatst.",
                }),
            ),
        );
        await expect(item(page, "a")).toHaveAttribute(
            "aria-roledescription",
            "verplaatsbaar item",
        );
        await item(page, "a").focus();
        await page.keyboard.press("ArrowRight");
        await expect(page.locator(status)).toHaveText("Alpha verplaatst.");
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

test.describe("free placement", () => {
    test.beforeEach(async ({ page }) => {
        await page
            .locator("grid-board")
            .evaluate((el) => el.setAttribute("editing", ""));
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

    test("action buttons and keyboard arrows push like a drag", async ({
        page,
    }) => {
        await item(page, "a").evaluate((el) =>
            el.insertAdjacentHTML(
                "beforeend",
                '<button type="button" id="a-down" data-grid-action="down">Down</button>',
            ),
        );
        await page.locator("#a-down").click();

        expect(await rect(page, "a")).toBe("0,1,2,2");
        expect(await rect(page, "d")).toBe("0,3,4,1");

        await page.locator("grid-board").evaluate((el) =>
            /** @type {import("../../src/element.js").GridBoard} */ (el).load([
                { id: "a", x: 0, y: 0 },
                { id: "d", x: 0, y: 2 },
            ]),
        );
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
});

test.describe("autoscroll", () => {
    test.beforeEach(async ({ page }) => {
        await page.setViewportSize({ width: 900, height: 260 });
        await page
            .locator("grid-board")
            .evaluate((el) => el.setAttribute("editing", ""));
    });

    test("holding a drag near the bottom edge scrolls the page", async ({
        page,
    }) => {
        await dragItem(page, "a", 0, 0, { release: false });
        await page.mouse.move(60, 255, { steps: 5 });
        await expect
            .poll(() => page.evaluate(() => scrollY))
            .toBeGreaterThan(50);
        await page.mouse.up();
        expect(
            Number(await item(page, "a").getAttribute("data-y")),
        ).toBeGreaterThan(0);
    });

    test("a pointer near the edge without a drag does not scroll", async ({
        page,
    }) => {
        await page.mouse.move(60, 255);
        await page.waitForTimeout(200);

        expect(await page.evaluate(() => scrollY)).toBe(0);
    });
});

test.describe("editing below stack-below", () => {
    test.beforeEach(async ({ page }) => {
        await page.setViewportSize({ width: 400, height: 800 });
        await page
            .locator("grid-board")
            .evaluate((el) => el.setAttribute("stack-below", "820px"));
    });

    /**
     * @param {import("@playwright/test").Page} page
     * @returns {Promise<number>}
     */
    const zoom = (page) =>
        page
            .locator("grid-board")
            .evaluate((el) => Number(getComputedStyle(el).zoom));

    /**
     * @param {import("@playwright/test").Page} page
     * @returns {Promise<void>}
     */
    const edit = (page) =>
        page
            .locator("grid-board")
            .evaluate((el) => el.setAttribute("editing", ""));

    test("view mode is not zoomed", async ({ page }) => {
        expect(await zoom(page)).toBe(1);
    });

    test("edit mode lays out at the wide width and zooms it to fit", async ({
        page,
    }) => {
        await edit(page);

        await expect.poll(() => zoom(page)).toBeLessThan(0.5);
        const grid = await page.locator("grid-board").boundingBox();
        const a = await page.locator('[data-grid-item="a"]').boundingBox();
        const b = await page.locator('[data-grid-item="b"]').boundingBox();

        expect(b?.x).toBeGreaterThan((a?.x ?? 0) + (a?.width ?? 0));
        expect(a?.width).toBeCloseTo((grid?.width ?? 0) / 2, -1);
        expect(
            await page.evaluate(
                () =>
                    document.documentElement.scrollWidth <=
                    document.documentElement.clientWidth,
            ),
        ).toBe(true);
    });

    test("resize grips keep their full size", async ({ page }) => {
        await edit(page);
        await expect.poll(() => zoom(page)).toBeLessThan(0.5);

        const grip = await page
            .locator('[data-grid-item="a"] [data-grid-edge="se"]')
            .boundingBox();

        expect(grip?.width).toBeCloseTo(24, 0);
    });

    test("a drag snaps to the zoomed cells", async ({ page }) => {
        await edit(page);
        await expect.poll(() => zoom(page)).toBeLessThan(0.5);

        const a = await page.locator('[data-grid-item="a"]').boundingBox();
        const b = await page.locator('[data-grid-item="b"]').boundingBox();

        // The zoomed item is short, so press its middle rather than the resize strip at its bottom
        const x = (b?.x ?? 0) + (b?.width ?? 0) / 2;
        const y = (b?.y ?? 0) + (b?.height ?? 0) / 2;

        await page.mouse.move(x, y);
        await page.mouse.down();
        await page.mouse.move(x + (a?.x ?? 0) - (b?.x ?? 0), y, { steps: 10 });
        await page.mouse.up();

        expect(await rect(page, "b")).toBe("0,0,2,1");
    });

    test("leaving edit mode or widening the screen removes the zoom", async ({
        page,
    }) => {
        await edit(page);
        await expect.poll(() => zoom(page)).toBeLessThan(0.5);

        await page.setViewportSize({ width: 900, height: 800 });
        await expect.poll(() => zoom(page)).toBe(1);

        await page.setViewportSize({ width: 400, height: 800 });
        await expect.poll(() => zoom(page)).toBeLessThan(0.5);

        await page
            .locator("grid-board")
            .evaluate((el) => el.removeAttribute("editing"));
        await expect.poll(() => zoom(page)).toBe(1);
    });
});
