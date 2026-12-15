import { test, expect } from "@playwright/test";
import AxeBuilder from "@axe-core/playwright";

for (const editing of [false, true]) {
    test(`no axe violations in ${editing ? "edit" : "view"} mode`, async ({
        page,
    }) => {
        await page.goto("/test/fixtures/");
        await page.waitForFunction(() => customElements.get("grid-board"));

        if (editing) {
            await page
                .locator("grid-board")
                .evaluate((el) => el.setAttribute("editing", ""));
        }

        const results = await new AxeBuilder({ page }).analyze();

        expect(results.violations).toEqual([]);
    });
}

test("no axe violations while an item is picked up", async ({ page }) => {
    await page.goto("/test/fixtures/");
    await page.waitForFunction(() => customElements.get("grid-board"));
    await page
        .locator("grid-board")
        .evaluate((el) => el.setAttribute("editing", ""));
    await page.locator('[data-grid-item="c"]').click();

    const results = await new AxeBuilder({ page }).analyze();

    expect(results.violations).toEqual([]);
});
