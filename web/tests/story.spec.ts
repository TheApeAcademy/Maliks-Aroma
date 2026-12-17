import { expect, test, type Page } from "@playwright/test";

/** The scroll story: loader, sound choice, every chapter reachable by scrolling, the way into explore mode. */

type Story = { state: { s: number; target: number }; lenis: { scrollTo: (y: number, o: object) => void } };

async function jump(page: Page, s: number) {
  await page.evaluate((s) => {
    const z = (window as unknown as { __zbStory: Story }).__zbStory;
    z.lenis.scrollTo(s * innerHeight, { immediate: true, force: true });
    z.state.target = z.state.s = s;
  }, s);
  await page.waitForTimeout(1500);
}

const cam = (page: Page) =>
  page.evaluate(() => {
    const c = (window as unknown as { __zbCamera?: { position: { x: number; y: number; z: number } } }).__zbCamera;
    return c ? { ...c.position } : null;
  });

test.beforeEach(async ({ page }) => {
  const errors: string[] = [];
  page.on("pageerror", (e) => errors.push(e.message));
  page.on("console", (m) => {
    if (m.type() === "error" && !m.location().url.includes("favicon")) errors.push(m.text());
  });
  (page as unknown as { errors: string[] }).errors = errors;
});

test("the film plays from the threshold to the footer", async ({ page }) => {
  test.setTimeout(240_000);
  await page.goto("/");
  await expect(page.locator(".stage")).toHaveAttribute("data-mode", "story");
  await expect(page.getByRole("button", { name: "Enter in silence" })).toBeVisible({ timeout: 120_000 });
  await page.screenshot({ path: `test-results/story-threshold-${test.info().project.name}.png` });
  await page.getByRole("button", { name: "Enter in silence" }).click();
  await expect(page.locator(".threshold")).toHaveClass(/threshold--gone/);

  const shots: [number, string | null][] = [
    [0.5, null],
    [2.5, "with a single drop."],
    [5.5, null],
    [8.8, "of scent."],
    [12.8, "not made."],
    [16.2, "a memory."],
    [17.3, "After Dark"],
    [22.9, null],
    [25.5, null],
    [29.3, null],
  ];
  for (const [s, text] of shots) {
    await jump(page, s);
    if (text) await expect(page.getByText(text, { exact: false }).first()).toBeVisible();
    await page.screenshot({ path: `test-results/story-${String(s).replace(".", "_")}-${test.info().project.name}.png` });
  }
  await expect(page.locator(".story-footer")).toBeVisible();
  expect((page as unknown as { errors: string[] }).errors).toEqual([]);
});

test("explore opens the free walk, and back returns to the film", async ({ page }) => {
  await page.goto("/");
  await expect(page.getByRole("button", { name: "Enter in silence" })).toBeVisible({ timeout: 120_000 });
  await page.getByRole("button", { name: "Enter in silence" }).click();
  await page.locator(".masthead").getByRole("button", { name: "Explore" }).click();
  await expect(page.locator(".stage")).toHaveAttribute("data-mode", "explore");
  await expect(page.getByRole("button", { name: "Right wall" })).toBeVisible();
  const before = await cam(page);
  await page.getByRole("button", { name: "Right wall" }).click();
  await page.waitForTimeout(2500);
  const after = await cam(page);
  expect(Math.hypot(after!.x - before!.x, after!.z - before!.z)).toBeGreaterThan(0.3);
  await page.getByRole("button", { name: "Back to the film" }).click();
  await expect(page.locator(".stage")).toHaveAttribute("data-mode", "story");
  expect((page as unknown as { errors: string[] }).errors).toEqual([]);
});
