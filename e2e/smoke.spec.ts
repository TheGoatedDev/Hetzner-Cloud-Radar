import { expect, test } from "@playwright/test";

test("home page renders the radar", async ({ page }) => {
    const response = await page.goto("/");
    expect(response?.ok()).toBe(true);
    await expect(page.locator("h1")).toBeVisible();
});

test("sign-in page renders", async ({ page }) => {
    const response = await page.goto("/sign-in");
    expect(response?.ok()).toBe(true);
    await expect(page.getByRole("button").first()).toBeVisible();
});
