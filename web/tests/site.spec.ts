import { expect, test } from "@playwright/test";

test.describe("site", () => {
  test("loads clean with the hero, the house and the notes", async ({ page }) => {
    const errors: string[] = [];
    page.on("pageerror", (e) => errors.push(e.message));
    page.on("console", (m) => { if (m.type() === "error") errors.push(m.text()); });
    await page.goto("/");
    await expect(page.getByRole("heading", { level: 1 })).toHaveAccessibleName("Forty-four oils, one obsession.");
    for (const id of ["presence", "house", "notes", "crown", "families"]) await expect(page.locator(`#${id}`)).toBeAttached();
    await expect(page.locator(".hs-row")).toHaveCount(8);
    expect(errors).toEqual([]);
  });

  test("a signature opens, and Add to bag counts it", async ({ page }) => {
    await page.goto("/");
    const row = page.locator(".hs-row").nth(2);
    await row.locator(".hs-btn").click();
    await expect(row.locator(".hs-btn")).toHaveAttribute("aria-expanded", "true");
    await expect(row.locator(".hs-desc")).toContainText("cherry");
    await row.getByRole("button", { name: /Add to bag/ }).click();
    await expect(page.locator(".v-dot")).toHaveText("1");
    await page.locator(".v-menu").click();
    await expect(page.locator(".v-bagbtn")).toHaveText("Bag (1)");
  });

  test("the hero shows the bottle straight away and the page has no video", async ({ page }) => {
    await page.goto("/");
    await expect(page.locator("#presence video")).toHaveCount(0);
    await expect(page.locator(".pb img[data-t='0']")).toBeVisible();
    await expect(page.locator("video")).toHaveCount(0);
  });
});
