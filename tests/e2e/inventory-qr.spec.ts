import { expect, test } from "@playwright/test";

test.describe("Inventory & QR Code E2E flow", () => {
  test("protects equipment inventory, detail, and print QR views while preserving deep-link redirect_url", async ({
    page,
  }) => {
    await page.goto("/equipment", { waitUntil: "domcontentloaded" });
    await expect(page).toHaveURL(/\/sign-in/);
    expect(
      new URL(page.url()).searchParams.get("redirect_url") ?? ""
    ).toContain("/equipment");

    await page.goto("/equipment/clxtestitem0000000000001", {
      waitUntil: "domcontentloaded",
    });
    await expect(page).toHaveURL(/\/sign-in/);
    expect(
      new URL(page.url()).searchParams.get("redirect_url") ?? ""
    ).toContain("/equipment/clxtestitem0000000000001");

    await page.goto("/equipment/clxtestitem0000000000001/print", {
      waitUntil: "domcontentloaded",
    });
    await expect(page).toHaveURL(/\/sign-in/);
    expect(
      new URL(page.url()).searchParams.get("redirect_url") ?? ""
    ).toContain("/equipment/clxtestitem0000000000001/print");
  });

  test("blocks unauthenticated API access to equipment CRUD and QR generation endpoints", async ({
    request,
  }) => {
    const listRes = await request.get("/api/equipment", { maxRedirects: 0 });
    expect([307, 401, 404]).toContain(listRes.status());

    const createRes = await request.post("/api/equipment", {
      maxRedirects: 0,
      data: {
        assetCode: "E2E-001",
        name: "Unauthorized Scope",
        categoryId: "clx1234567890abcdef123456",
        locationId: "clx1234567890abcdef123456",
      },
    });
    expect([307, 401, 404]).toContain(createRes.status());

    const qrRes = await request.get("/api/equipment/clxtestitem0000000000001/qr", {
      maxRedirects: 0,
    });
    expect([307, 401, 404]).toContain(qrRes.status());
  });

  test("renders public landing page cleanly on mobile viewport without horizontal overflow", async ({
    page,
  }) => {
    await page.setViewportSize({ width: 390, height: 844 });
    const response = await page.goto("/", { waitUntil: "domcontentloaded" });
    expect(response?.status()).toBe(200);

    const hasHorizontalOverflow = await page.evaluate(
      () => document.documentElement.scrollWidth > window.innerWidth + 1
    );
    expect(hasHorizontalOverflow).toBe(false);
  });
});
