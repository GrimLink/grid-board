import AxeBuilder from "@axe-core/playwright";
import { expect, test } from "@playwright/test";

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

test("no axe violations while an item is dragged", async ({ page }) => {
    await page.goto("/test/fixtures/");
    await page.waitForFunction(() => customElements.get("grid-board"));
    await page
        .locator("grid-board")
        .evaluate((el) => el.setAttribute("editing", ""));

    const box = await page.locator('[data-grid-item="c"]').boundingBox();
    const x = (box?.x ?? 0) + (box?.width ?? 0) / 2;
    const y = (box?.y ?? 0) + (box?.height ?? 0) / 2;

    await page.mouse.move(x, y);
    await page.mouse.down();
    await page.mouse.move(x + 80, y + 40, { steps: 5 });
    await expect(page.locator("grid-board")).toHaveAttribute(
        "data-grid-busy",
        "pointer",
    );

    const results = await new AxeBuilder({ page }).analyze();

    expect(results.violations).toEqual([]);
});
