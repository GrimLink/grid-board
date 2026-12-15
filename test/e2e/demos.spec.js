import AxeBuilder from "@axe-core/playwright";
import { expect, test } from "@playwright/test";

test.describe("landing page", () => {
    test("no axe violations", async ({ page }) => {
        await page.goto("/demo/");
        expect((await new AxeBuilder({ page }).analyze()).violations).toEqual(
            [],
        );
    });

    test("cards link to both demos", async ({ page }) => {
        await page.goto("/demo/");
        await page.getByRole("link", { name: "Tailwind CSS" }).click();
        await expect(page).toHaveURL(/\/demo\/tailwind\/$/);
    });
});

for (const demo of ["fylgja", "tailwind"]) {
    test.describe(`${demo} demo`, () => {
        test.beforeEach(async ({ page }) => {
            await page.setViewportSize({ width: 1280, height: 900 });
            await page.goto(`/demo/${demo}/`);
            await page.evaluate(() => localStorage.clear());
            await page.reload();
            await expect(page.locator("[data-grid-item]")).toHaveCount(11);
        });

        test("no axe violations in view and edit mode", async ({ page }) => {
            expect(
                (await new AxeBuilder({ page }).analyze()).violations,
            ).toEqual([]);

            await page.locator('[data-action="edit"]').click();
            expect(
                (await new AxeBuilder({ page }).analyze()).violations,
            ).toEqual([]);

            await page.keyboard.press("Space");
            expect(
                (await new AxeBuilder({ page }).analyze()).violations,
            ).toEqual([]);
        });

        test("keyboard move survives save and reload", async ({ page }) => {
            await page.locator('[data-action="edit"]').click();
            await expect(
                page.locator('[data-grid-item="revenue"]'),
            ).toBeFocused();

            // Enter and Escape are page shortcuts for save and cancel, the grid must keep them
            await page.keyboard.press("Enter");
            await page.keyboard.press("ArrowRight");
            await page.keyboard.press("Escape");
            await expect(page.locator("grid-board")).toHaveAttribute(
                "editing",
                "",
            );
            await page.keyboard.press("Enter");
            await page.keyboard.press("ArrowDown");
            await page.keyboard.press("Enter");
            await expect(page.locator("grid-board")).toHaveAttribute(
                "editing",
                "",
            );

            const moved = await page
                .locator('[data-grid-item="revenue"]')
                .getAttribute("data-y");

            expect(Number(moved)).toBeGreaterThan(0);
            await page.locator('[data-action="save"]').click();
            await page.reload();
            await expect(
                page.locator('[data-grid-item="revenue"]'),
            ).toHaveAttribute("data-y", String(moved));
        });

        test("dragging a card onto a taller one pushes the taller one down", async ({
            page,
        }) => {
            await page.locator('[data-action="edit"]').click();
            const box = await page
                .locator('[data-grid-item="revenue"]')
                .boundingBox();
            const x = (box?.x ?? 0) + 60;
            const y = (box?.y ?? 0) + 60;

            await page.mouse.move(x, y);
            await page.mouse.down();
            await page.mouse.move(x + (box?.width ?? 0) + 16, y + 140, {
                steps: 15,
            });
            await page.mouse.up();

            const y1 = Number(
                await page
                    .locator('[data-grid-item="revenue"]')
                    .getAttribute("data-y"),
            );
            const y2 = Number(
                await page
                    .locator('[data-grid-item="sales"]')
                    .getAttribute("data-y"),
            );

            expect(y1).toBeLessThan(y2);
        });

        test("cards pushed down return when the card moves back up", async ({
            page,
        }) => {
            await page.locator('[data-action="edit"]').click();

            /**
             * @param {number} dy
             * @returns {Promise<void>}
             */
            const drag = async (dy) => {
                const box = await page
                    .locator('[data-grid-item="revenue"]')
                    .boundingBox();
                const x = (box?.x ?? 0) + 60;
                const y = (box?.y ?? 0) + 60;

                await page.mouse.move(x, y);
                await page.mouse.down();
                await page.mouse.move(x, y + dy, { steps: 10 });
                await page.mouse.up();
            };
            const sales = page.locator('[data-grid-item="sales"]');

            await expect(sales).toHaveAttribute("data-y", "2");
            await drag(350);
            await expect(sales).not.toHaveAttribute("data-y", "2");
            await drag(-350);
            await expect(sales).toHaveAttribute("data-y", "2");
            await expect(
                page.locator('[data-grid-item="tasks"]'),
            ).toHaveAttribute("data-y", "9");
        });

        test("logo links back to the landing page", async ({ page }) => {
            await page.getByRole("link", { name: "grid-board" }).click();
            await expect(page).toHaveURL(/\/demo\/$/);
        });

        test("save shows a toast", async ({ page }) => {
            await page.locator('[data-action="edit"]').click();
            await page.locator('[data-action="save"]').click();

            await expect(page.locator("[data-toast-region]")).toContainText(
                "Layout saved.",
            );
        });

        test("cancel restores the layout and removed cards", async ({
            page,
        }) => {
            await page.locator('[data-action="edit"]').click();
            await page
                .locator('[data-grid-item="notes"] [data-remove]')
                .click();
            await page
                .locator('button[popovertarget="add-menu"]:not([data-action])')
                .click();
            await page
                .locator('[data-action="add"][data-card-type="traffic"]')
                .click();
            await expect(page.locator("#add-menu")).toBeHidden();
            await expect(page.locator("[data-grid-item]")).toHaveCount(11);
            await page.locator('[data-action="cancel"]').click();

            await expect(page.locator('[data-grid-item="notes"]')).toHaveCount(
                1,
            );
            await expect(page.locator("[data-grid-item]")).toHaveCount(11);
        });

        test("content is inert while editing", async ({ page }) => {
            const link = page.locator('[data-grid-item="recent"] a').first();

            expect(await link.evaluate((el) => !!el.closest("[inert]"))).toBe(
                false,
            );
            await page.locator('[data-action="edit"]').click();
            expect(await link.evaluate((el) => !!el.closest("[inert]"))).toBe(
                true,
            );
        });

        test("language switch translates the grid labels", async ({ page }) => {
            await page.locator("[data-lang]").selectOption("nl");
            await page.locator('[data-action="edit"]').click();

            await expect(
                page.locator('[data-grid-item="revenue"]'),
            ).toHaveAttribute("aria-roledescription", "verplaatsbaar item");
            await page.keyboard.press("Space");
            await expect(page.locator("[data-grid-status]")).toHaveText(
                "Omzet opgepakt op rij 1, kolom 1.",
            );
        });
    });
}
