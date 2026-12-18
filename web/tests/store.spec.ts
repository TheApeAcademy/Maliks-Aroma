import { expect, test } from "@playwright/test";

type Cam = { position: { x: number; y: number; z: number } };
const cam = (page: import("@playwright/test").Page) =>
  page.evaluate(() => {
    const p = (window as unknown as { __zbCamera: Cam }).__zbCamera.position;
    return { x: p.x, y: p.y, z: p.z };
  });

test.beforeEach(async ({ page }) => {
  const errors: string[] = [];
  page.on("pageerror", (e) => errors.push(e.message));
  page.on("console", (m) => {
    if (m.type() === "error" && !m.location().url.includes("favicon")) errors.push(m.text());
  });
  (page as unknown as { errors: string[] }).errors = errors;
  await page.goto("/story?explore");
  await expect(page.locator(".stage")).toHaveAttribute("data-ready", "true");
});

test("loads the Blender-built boutique and prestige stand", async ({ page }) => {
  await expect(page.getByText(/\d+ product slots/)).toBeVisible();
  const slots = Number((await page.getByText(/product slots/).textContent())!.match(/\d+/)![0]);
  expect(slots).toBeGreaterThan(100); // store displays + stand
  await page.waitForTimeout(1000);
  await page.screenshot({ path: `test-results/entrance-${test.info().project.name}.png` });
  expect((page as unknown as { errors: string[] }).errors).toEqual([]);
});

for (const [id, name] of [
  ["prestige-stand", "Prestige stand"],
  ["counter", "Counter"],
  ["signature-trio", "Signature trio"],
  ["left-wall", "Left wall"],
  ["right-wall", "Right wall"],
] as const) {
  test(`view: ${name}`, async ({ page }) => {
    const before = await cam(page);
    await page.getByRole("button", { name }).click();
    await expect(page.locator(".stage")).toHaveAttribute("data-view", id);
    await page.waitForTimeout(2500);
    const after = await cam(page);
    expect(Math.hypot(after.x - before.x, after.z - before.z)).toBeGreaterThan(0.3);
    await page.screenshot({ path: `test-results/view-${id}-${test.info().project.name}.png` });
  });
}

test("walking forward moves, and the stand blocks the way", async ({ page, isMobile }) => {
  test.skip(isMobile, "keyboard only");
  const start = await cam(page);
  await page.keyboard.down("KeyW");
  await page.waitForTimeout(8000); // long enough to reach the stand if nothing stopped us
  await page.keyboard.up("KeyW");
  const end = await cam(page);
  expect(end.z).toBeLessThan(start.z - 0.5); // moved into the shop (forward is -Z)
  // Stand stump: radius 0.575 at z = -0.3 (Y-up). Body radius 0.3 keeps the eye out of it.
  expect(Math.hypot(end.x - 0, end.z - -0.3)).toBeGreaterThan(0.575 + 0.25);
});

test("performance: bottles are batched, draw calls stay within budget", async ({ page }) => {
  // The high tier compiles the refraction and post shaders: slow on the software GPU used in CI.
  test.setTimeout(180_000);
  await page.goto("/story?explore&perf&tier=high");
  await expect(page.locator(".stage")).toHaveAttribute("data-ready", "true", { timeout: 120_000 });
  const perf = page.locator(".perf");
  await expect(perf).toBeVisible({ timeout: 30000 });
  const draws = Number((await perf.textContent())!.match(/(\d+) draws/)![1]);
  expect(draws).toBeGreaterThan(20);
  expect(draws).toBeLessThan(600); // 2,478 before shared meshes and batching; about 450 after
});

test("low tier (phones) loads without errors", async ({ page }) => {
  const errors = (page as unknown as { errors: string[] }).errors;
  await page.goto("/story?explore&tier=low");
  await expect(page.locator(".stage")).toHaveAttribute("data-ready", "true");
  await expect(page.locator(".stage")).toHaveAttribute("data-tier", "low");
  expect(errors).toEqual([]);
});
