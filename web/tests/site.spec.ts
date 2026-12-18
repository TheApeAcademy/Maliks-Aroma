import { expect, test } from "@playwright/test";

test.describe("site", () => {
  test("loads clean with the hero, the house and the notes", async ({ page }) => {
    const errors: string[] = [];
    page.on("pageerror", (e) => errors.push(e.message));
    page.on("console", (m) => { if (m.type() === "error") errors.push(m.text()); });
    await page.goto("/");
    await expect(page.getByRole("heading", { level: 1 })).toHaveAccessibleName("Forty-four oils, one obsession.");
    for (const id of ["presence", "house", "notes", "crown", "boutique", "stand"]) await expect(page.locator(`#${id}`)).toBeAttached();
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

  test("the mode toggle switches light and dark, and it is remembered", async ({ page }) => {
    await page.emulateMedia({ colorScheme: "light" });
    await page.goto("/");
    await expect(page.locator("html")).toHaveAttribute("data-theme", "light");
    await page.locator(".v-menu").click();
    await page.getByRole("button", { name: "Switch to dark mode" }).click();
    await expect(page.locator("html")).toHaveAttribute("data-theme", "dark");
    await page.reload();
    await expect(page.locator("html")).toHaveAttribute("data-theme", "dark");
  });

  test("the hero is scroll-driven with no film, and the notes film is the real video and loops", async ({ page }) => {
    await page.goto("/");
    await expect(page.locator("#presence video")).toHaveCount(0);
    await expect(page.locator(".hx-bottle")).toBeVisible();
    await expect(page.locator("video.nc-film source").first()).toHaveAttribute("src", "/film/notes.mp4");
    expect(await page.evaluate(() => (document.querySelector("video.nc-film") as HTMLVideoElement).loop)).toBe(true);
  });
});
