import { expect, test, type Page } from "@playwright/test";

/** The scroll story: loader, sound choice, every chapter reachable by scrolling, the way into explore mode. */

type Story = {
  state: { s: number; target: number };
  lenis: { scrollTo: (y: number, o: object) => void; limit: number };
  nav: { hover: string };
  unit: () => number;
};
const story = () => (window as unknown as { __zbStory: Story }).__zbStory;

async function jump(page: Page, s: number) {
  await page.evaluate((s) => {
    const z = (window as unknown as { __zbStory: Story }).__zbStory;
    z.lenis.scrollTo(s * z.unit(), { immediate: true, force: true });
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
  await page.goto("/story");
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
  await page.goto("/story");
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

async function enter(page: Page) {
  await page.goto("/story");
  await expect(page.getByRole("button", { name: "Enter in silence" })).toBeVisible({ timeout: 120_000 });
  await page.getByRole("button", { name: "Enter in silence" }).click();
  await expect(page.locator(".threshold")).toHaveClass(/threshold--gone/);
}

test("the end of the page is the end of the film", async ({ page }) => {
  test.setTimeout(180_000);
  await enter(page);
  // Scroll only (no state writes): the real scroll range must map onto the whole story.
  await page.evaluate(`(${story})().lenis.scrollTo((${story})().lenis.limit, { immediate: true, force: true })`);
  await page.waitForTimeout(2500);
  const target = await page.evaluate(`(${story})().state.target`);
  expect(target as number).toBeGreaterThan(29.4);
  await expect(page.getByRole("button", { name: "Explore the boutique" })).toBeVisible();
});

test("tapping a bottle on the walls opens its own portal", async ({ page }, info) => {
  test.skip(info.project.name !== "desktop", "hover picking needs a fine pointer");
  test.setTimeout(240_000);
  await enter(page);
  await jump(page, 14.3);
  await page.waitForTimeout(2500);
  const size = page.viewportSize()!;
  let name = "";
  let at = { x: 0, y: 0 };
  for (let y = 0.25; y <= 0.75 && !name; y += 0.1)
    for (let x = 0.1; x <= 0.9 && !name; x += 0.08) {
      at = { x: size.width * x, y: size.height * y };
      await page.mouse.move(at.x, at.y);
      await page.waitForTimeout(250);
      name = (await page.evaluate(`(${story})().nav.hover`)) as string;
    }
  expect(name, "a bottle under the pointer somewhere on the walls").not.toBe("");
  await page.mouse.click(at.x, at.y);
  await page.waitForTimeout(500);
  expect(await page.evaluate(`(${story})().nav.hover`)).toBe("");
  await jump(page, 22.9);
  await expect(page.locator(".portal-card .pc-name")).toHaveText(name);
});
