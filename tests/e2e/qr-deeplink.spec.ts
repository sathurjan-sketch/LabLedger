import { expect, test } from "@playwright/test";

test.describe("QR scan deep-link flow", () => {
  test("redirects signed-out QR scan of /equipment/[id] to /sign-in while preserving redirect_url", async ({
    page,
  }) => {
    await page.goto("/equipment/clxsampleequipment12345", {
      waitUntil: "domcontentloaded",
    });

    await expect(page).toHaveURL(/\/sign-in/);
    const currentUrl = new URL(page.url());
    const redirectParam = currentUrl.searchParams.get("redirect_url") ?? "";
    expect(redirectParam).toContain("/equipment/clxsampleequipment12345");
  });

  test("redirects signed-out visit to /equipment/[id]/print to /sign-in", async ({
    page,
  }) => {
    await page.goto("/equipment/clxsampleequipment12345/print", {
      waitUntil: "domcontentloaded",
    });

    await expect(page).toHaveURL(/\/sign-in/);
  });
});
