import { expect, test } from "@playwright/test";

type W = Window & { __zbStand: { s: number }; __zbStandPick: (x: number, y: number) => string | null };

test.describe("boutique to stand", () => {
  test("scrolls from the sign to the stand, then a tapped bottle opens its panel", async ({ page, isMobile }) => {
    test.setTimeout(480_000); // software WebGL in CI renders a frame or two a second
    const errors: string[] = [];
    page.on("pageerror", (e) => errors.push(e.message));
    page.on("console", (m) => { if (m.type() === "error" && !m.location().url.includes("favicon")) errors.push(m.text()); });
    await page.goto("/stand?tier=low");
    await expect(page.locator(".st-stage")).toHaveAttribute("data-ready", "true", { timeout: 120_000 });
    await page.evaluate(() => window.scrollTo(0, document.documentElement.scrollHeight));
    await page.waitForFunction(() => (window as unknown as W).__zbStand.s > 0.999, null, { timeout: 120_000 });
    await expect(page.locator(".st-stage")).toHaveAttribute("data-live", "true");

    // Find a point on screen that lands on a bottle, and tap it.
    const vp = page.viewportSize()!;
    const at = await page.evaluate(([w, h]) => {
      const pick = (window as unknown as W).__zbStandPick;
      for (let y = h * 0.25; y <= h * 0.9; y += h / 40) for (let x = w * 0.35; x <= w * 0.65; x += w / 50) if (pick(x, y)) return [x, y, pick(x, y)] as const;
      return null;
    }, [vp.width, vp.height]);
    expect(at).not.toBeNull();
    if (isMobile) await page.touchscreen.tap(at![0], at![1]);
    else await page.mouse.click(at![0], at![1]);
    await expect(page.locator('.st-panel[data-open="true"] h2')).toHaveText(at![2] as string);
    await expect(page.locator(".st-panel")).toContainText("£30");
    await page.locator(".st-panel").getByRole("button", { name: "Add to bag — £30" }).click();
    await expect(page.locator(".st-bag")).toHaveText("Bag (1)");
    await expect(page.locator(".st-bar")).toContainText("Bag (1)");
    await page.keyboard.press("Escape");
    await expect(page.locator('.st-panel[data-open="true"]')).toHaveCount(0);
    expect(errors).toEqual([]);
  });
});
