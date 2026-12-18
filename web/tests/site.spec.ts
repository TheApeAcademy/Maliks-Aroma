import { expect, test, type Page } from "@playwright/test";

/** The hero holds the page until its film has played once; jump the film to its end to go on. */
async function skipHold(page: Page) {
  await page.waitForFunction(() => (document.querySelector("video.hx-film") as HTMLVideoElement | null)?.readyState! >= 1);
  await page.evaluate(() => { const v = document.querySelector("video.hx-film") as HTMLVideoElement; v.currentTime = (v.duration || 10) - 0.05; });
  await page.waitForFunction(() => getComputedStyle(document.documentElement).overflow !== "hidden");
  await page.waitForTimeout(6800); // the page carries itself through the pour
}

test.describe("site", () => {
  test("loads clean with the hero, the house and the notes", async ({ page }) => {
    const errors: string[] = [];
    page.on("pageerror", (e) => errors.push(e.message));
    page.on("console", (m) => { if (m.type() === "error") errors.push(m.text()); });
    await page.goto("/");
    await skipHold(page);
    await expect(page.getByRole("heading", { level: 1 })).toHaveAccessibleName("Crafted for Presence.");
    for (const id of ["presence", "house", "notes", "crown", "boutique", "stand"]) await expect(page.locator(`#${id}`)).toBeAttached();
    await expect(page.locator(".hs-row")).toHaveCount(8);
    expect(errors).toEqual([]);
  });

  test("a signature opens, and Add to bag counts it", async ({ page }) => {
    await page.goto("/");
    await skipHold(page);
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
    await skipHold(page);
    await expect(page.locator("html")).toHaveAttribute("data-theme", "light");
    await page.locator(".v-menu").click();
    await page.getByRole("button", { name: "Switch to dark mode" }).click();
    await expect(page.locator("html")).toHaveAttribute("data-theme", "dark");
    await page.reload();
    await expect(page.locator("html")).toHaveAttribute("data-theme", "dark");
  });

  test("the hero and notes films are the real videos, loop, and the hero holds the page until it has played", async ({ page }) => {
    await page.goto("/");
    await expect(page.locator("video.hx-film source").first()).toHaveAttribute("src", "/film/hero.mp4");
    await expect(page.locator("video.nc-film source").first()).toHaveAttribute("src", "/film/notes.mp4");
    await expect(page.locator(".nc-tag, .nc-rail, .hx-bloom, .hx-flare")).toHaveCount(0);
    const hero = () => page.evaluate(() => { const v = document.querySelector("video.hx-film") as HTMLVideoElement; return { t: v.currentTime, loop: v.loop, paused: v.paused }; });
    await expect.poll(async () => (await hero()).t, { timeout: 15000 }).toBeGreaterThan(1);
    expect((await hero()).loop).toBe(true);
    // Held: a scroll does not move the page while the film plays its first time.
    await page.mouse.wheel(0, 1200);
    await page.waitForTimeout(500);
    expect(await page.evaluate(() => window.scrollY)).toBe(0);
  });
});
