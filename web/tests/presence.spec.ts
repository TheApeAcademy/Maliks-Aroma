import { expect, test, type Page } from "@playwright/test";

/** The pour hero, the one persistent bottle, and the fixed black and white grounds. */
const SIZES = [
  { name: "desktop", width: 1440, height: 900 },
  { name: "phone", width: 390, height: 844 },
];

const bottleOpacity = (page: Page) => page.locator(".pb").evaluate((e) => Number(getComputedStyle(e).opacity));

test.describe("presence", () => {
  test.beforeEach(({}, info) => test.skip(info.project.name !== "desktop", "sizes are set per test"));

  for (const size of SIZES) {
    test(`hero at ${size.width}x${size.height}: the open bottle first, then the pour, the seal and the line`, async ({ page }) => {
      await page.setViewportSize({ width: size.width, height: size.height });
      await page.goto("/");
      // At scroll 0: the open bottle stands there, empty, with no cap and no gold canvas.
      await expect(page.locator("canvas.hx-gold")).toHaveCount(0);
      await expect.poll(() => bottleOpacity(page), { timeout: 15_000 }).toBe(1);
      await expect.poll(() => page.locator(".pb img[data-open]").evaluate((e) => Number((e as HTMLElement).style.opacity)), { timeout: 15_000 }).toBe(1);
      await expect(page.locator(".pb")).toHaveCount(1);

      // Halfway: the pour frames are scrubbed by the scroll.
      await page.evaluate(() => window.scrollTo(0, Math.round(1.0 * window.innerHeight)));
      await expect
        .poll(() => page.locator(".pb img[data-p]").evaluateAll((ims) => ims.findIndex((im) => Number((im as HTMLElement).style.opacity) > 0.5)), { timeout: 15_000 })
        .toBeGreaterThan(5);

      // At the end of the hero: sealed (the turntable has taken over) and the line is up.
      await page.evaluate(() => window.scrollTo(0, Math.round(2.2 * window.innerHeight)));
      await expect.poll(() => bottleOpacity(page), { timeout: 15_000 }).toBe(1);
      await expect
        .poll(() => page.locator(".pb img[data-t]").evaluateAll((ims) => ims.some((im) => Number((im as HTMLElement).style.opacity) > 0.5)), { timeout: 15_000 })
        .toBe(true);
      await expect.poll(() => page.locator(".hx-line [data-w='3']").evaluate((e) => Number(getComputedStyle(e).opacity)), { timeout: 15_000 }).toBeGreaterThan(0.9);
      await expect(page.locator(".pb")).toHaveCount(1);
    });
  }

  test("exactly one bottle at every point down the page", async ({ page }) => {
    await page.goto("/");
    const max = await page.evaluate(() => document.documentElement.scrollHeight - window.innerHeight);
    for (const f of [0, 0.15, 0.3, 0.5, 0.7, 0.85, 1]) {
      await page.evaluate((y) => window.scrollTo(0, y), Math.round(max * f));
      await page.waitForTimeout(150);
      await expect(page.locator(".pb")).toHaveCount(1);
      await expect(page.locator(".pb img[data-p]")).toHaveCount(40);
    }
  });

  test("no theme toggle, and every section's ground is pure black or pure white", async ({ page }) => {
    await page.goto("/");
    await expect(page.locator(".v-toggle")).toHaveCount(0);
    await page.locator(".v-menu").click();
    await expect(page.getByRole("button", { name: /mode/i })).toHaveCount(0);
    expect(await page.evaluate(() => document.documentElement.dataset.theme ?? null)).toBeNull();
    const grounds = await page.evaluate(() =>
      Array.from(document.querySelectorAll<HTMLElement>("main > section, body footer")).map((s) => ({
        id: s.id || s.className,
        ground: s.dataset.ground ?? "",
        bg: getComputedStyle(s).backgroundColor,
      })),
    );
    expect(grounds.length).toBeGreaterThan(8);
    for (const g of grounds) {
      expect(g.ground, g.id).toMatch(/^(black|white)$/);
      expect(g.bg, g.id).toBe(g.ground === "white" ? "rgb(255, 255, 255)" : "rgb(0, 0, 0)");
    }
  });
});
