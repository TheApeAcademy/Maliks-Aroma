import { expect, test } from "@playwright/test";

const seed = { "malik-gold": 2, "aurora-mist": 1 };

test.describe("bag and checkout", () => {
  test.beforeEach(async ({ page }) => {
    await page.addInitScript((s) => {
      if (!sessionStorage.getItem("seeded")) {
        localStorage.setItem("ma-bag", JSON.stringify(s));
        sessionStorage.setItem("seeded", "1");
      }
    }, seed);
  });

  test("the bag keeps focus inside, and the gift note reaches checkout", async ({ page }) => {
    await page.goto("/");
    await page.locator(".v-menu").click();
    await page.locator(".v-bagbtn").click();
    const dialog = page.getByRole("dialog");
    await expect(dialog).toBeVisible();
    await expect(dialog).toContainText("£90");

    // Tab from the last live control wraps back inside the dialog.
    await page.locator(".bg-checkout").focus();
    await page.keyboard.press("Tab");
    expect(await page.evaluate(() => !!document.activeElement?.closest("[role=dialog]"))).toBe(true);

    await dialog.getByRole("checkbox").check();
    await dialog.getByLabel("Gift note").fill("Happy birthday");
    await page.keyboard.press("Escape");
    await expect(dialog).toBeHidden();

    await page.goto("/checkout");
    await expect(page.getByText("Happy birthday")).toBeVisible();
  });

  test("checkout sends nothing and says so", async ({ page }) => {
    await page.goto("/checkout");
    await expect(page.getByRole("note")).toContainText("nothing on this page is sent or charged");
    const inputs = page.locator("fieldset input");
    expect(await inputs.count()).toBeGreaterThan(5);
    for (const i of await inputs.all()) await expect(i).toBeDisabled();
    await expect(page.getByRole("link", { name: /maliksaroma\.com/ }).first()).toHaveAttribute("href", /maliksaroma\.com/);
    const res = await page.goto("/checkout/confirmed");
    expect(res?.status()).toBe(404);
  });

  test("the newsletter does not claim a sign-up", async ({ page }) => {
    await page.goto("/");
    await page.locator("#ft-email").fill("someone@example.com");
    await page.locator(".ft-news button[type=submit]").click();
    await expect(page.locator(".ft-thanks")).toContainText("not saved");
  });

  test("three answers give three real oils", async ({ page }) => {
    await page.goto("/");
    for (let i = 0; i < 3; i++) await page.locator(".fd-opts button").first().click();
    await expect(page.locator(".fd-res li")).toHaveCount(3);
    await expect(page.getByRole("button", { name: "Add all three · £90" })).toBeVisible();
  });
});
