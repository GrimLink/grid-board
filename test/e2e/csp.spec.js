import { expect, test } from "@playwright/test";

test.beforeEach(async ({ page }) => {
    await page.addInitScript(() => {
        /** @type {string[]} */
        const violations = [];

        Reflect.set(window, "violations", violations);
        document.addEventListener("securitypolicyviolation", (event) => {
            violations.push(`${event.violatedDirective} ${event.blockedURI}`);
        });
    });
    await page.setViewportSize({ width: 900, height: 800 });
    await page.goto("/test/fixtures/csp/");
    await page.waitForFunction(() => customElements.get("grid-board"));
});

/**
 * @param {import("@playwright/test").Page} page
 * @returns {Promise<string[]>}
 */
function violations(page) {
    return page.evaluate(() => Reflect.get(window, "violations"));
}

test("works without unsafe-inline styles or scripts", async ({ page }) => {
    const grid = page.locator("grid-board");
    const alpha = page.locator('[data-grid-item="a"]');

    await grid.evaluate((el) => el.setAttribute("editing", ""));
    await alpha.focus();
    await page.keyboard.press("ArrowRight");
    await expect(alpha).toHaveAttribute("data-x", "2");

    const box = await alpha.boundingBox();
    const x = (box?.x ?? 0) + 40;
    const y = (box?.y ?? 0) + 40;

    await page.mouse.move(x, y);
    await page.mouse.down();
    await page.mouse.move(x, y + 110, { steps: 10 });
    await page.mouse.up();
    await expect(alpha).toHaveAttribute("data-y", "1");

    await alpha.click();
    await expect(page.locator("[data-grid-controls]")).toBeVisible();
    await page.locator('[data-grid-control="up"]').click();
    await expect(alpha).toHaveAttribute("data-y", "0");

    await grid.evaluate((el) => el.removeAttribute("editing"));
    await page.setViewportSize({ width: 380, height: 800 });
    await expect(alpha).toHaveCSS("grid-column-start", "1");
    await expect(page.locator('[data-grid-item="b"]')).toHaveCSS(
        "grid-column-start",
        "1",
    );

    expect(await violations(page)).toEqual([]);
});
