import { expect, test } from "@playwright/test";

test.describe("Public landing page and auth protection", () => {
  test("renders the LabLedger landing page with HTTP 200 and primary action button", async ({
    page,
  }) => {
    const response = await page.goto("/", { waitUntil: "domcontentloaded" });

    expect(response?.status()).toBe(200);
    await expect(page.getByText("LabLedger", { exact: true }).first()).toBeVisible();
    await expect(
      page.getByRole("heading", {
        level: 1,
        name: /every lab instrument accounted for/i,
      })
    ).toBeVisible();
    await expect(
      page.getByRole("link", { name: "Open LabLedger" })
    ).toBeVisible();
  });

  test("redirects signed-out visitors from /dashboard to /sign-in", async ({
    page,
  }) => {
    await page.goto("/dashboard", { waitUntil: "domcontentloaded" });

    await expect(page).toHaveURL(/\/sign-in/);
  });
});
