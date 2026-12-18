import { expect, test } from "@playwright/test";

test.describe("landing page", () => {
  test("loads clean with the headline and every section", async ({ page }) => {
    const errors: string[] = [];
    page.on("pageerror", (e) => errors.push(e.message));
    page.on("console", (m) => { if (m.type() === "error") errors.push(m.text()); });
    await page.goto("/");
    await expect(page.getByRole("heading", { level: 1 })).toContainText("Crafted");
    for (const id of ["scents", "stand", "families", "finder", "house"]) await expect(page.locator(`#${id}`)).toBeAttached();
    await expect(page.locator(".ma-review")).toHaveCount(5);
    expect(errors).toEqual([]);
  });

  test("tapping a bottle on the stand opens its own panel, and it can be bagged", async ({ page }) => {
    await page.goto("/");
    await page.locator(".ma-thumb").nth(2).click();
    await expect(page.locator(".ma-panel h3")).toHaveText("Black Cherry Noir");
    await expect(page.locator(".ma-panel .ma-chips li").first()).toHaveText("Dark cherry");
    await page.locator(".ma-panel").getByRole("button", { name: "Add to bag" }).click();
    await expect(page.locator(".ma-bag")).toContainText("1");
  });

  test("families switch the grid to that family's real oils", async ({ page }) => {
    await page.goto("/");
    await expect(page.locator(".ma-card")).toHaveCount(13);
    await page.locator(".ma-tabs button", { hasText: "Dark & Bold" }).click();
    await expect(page.locator(".ma-card")).toHaveCount(6);
    await expect(page.locator(".ma-card").first()).toContainText("Black Cherry Noir");
  });

  test("the scent finder ends on three picks from the chosen family", async ({ page }) => {
    await page.goto("/");
    const finder = page.locator("#finder");
    await finder.getByRole("button", { name: /Floral/ }).click();
    await finder.getByRole("button", { name: /After dark/ }).click();
    await finder.getByRole("button", { name: /A gift/ }).click();
    await expect(finder.locator(".ma-result")).toHaveCount(3);
    await expect(finder).toContainText("Floral & Elegant");
    await finder.getByRole("button", { name: "Start again" }).click();
    await expect(finder).toContainText("Question 1 of 3");
  });

  test("with reduced motion nothing waits on a scroll reveal", async ({ browser }) => {
    const ctx = await browser.newContext({ reducedMotion: "reduce" });
    const page = await ctx.newPage();
    await page.goto("/");
    await expect(page.locator(".ma-js")).toHaveCount(0);
    await expect(page.locator(".ma-review").last()).toHaveCSS("opacity", "1");
    await ctx.close();
  });
});
