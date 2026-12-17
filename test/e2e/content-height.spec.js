import { expect, test } from "@playwright/test";

/**
 * @param {import("@playwright/test").Page} page
 * @param {string} id
 * @returns {Promise<number>}
 */
async function height(page, id) {
    const box = await page.locator(`[data-grid-item="${id}"]`).boundingBox();

    return box?.height ?? 0;
}

test("stacked items take the height of their content", async ({ page }) => {
    await page.setViewportSize({ width: 900, height: 800 });
    await page.goto("/test/fixtures/content-height/");
    await page.waitForFunction(() => customElements.get("grid-board"));

    expect(await height(page, "a")).toBeCloseTo(90, 0);

    await page.setViewportSize({ width: 375, height: 800 });
    await expect.poll(() => height(page, "a")).toBeGreaterThan(300);

    const a = await page.locator('[data-grid-item="a"]').boundingBox();
    const b = await page.locator('[data-grid-item="b"]').boundingBox();

    expect(b?.y).toBeGreaterThanOrEqual((a?.y ?? 0) + (a?.height ?? 0));
    expect(await height(page, "b")).toBeLessThan(90);
});
