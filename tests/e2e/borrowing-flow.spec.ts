import { expect, test } from "@playwright/test";

test.describe("Borrowing & Return Workflow E2E flow", () => {
  test("protects /borrowings and preserves equipmentId query param from QR borrow link", async ({
    page,
  }) => {
    await page.goto("/borrowings?equipmentId=clxtestitem0000000000001", {
      waitUntil: "domcontentloaded",
    });

    await expect(page).toHaveURL(/\/sign-in/);
    const redirectParam =
      new URL(page.url()).searchParams.get("redirect_url") ?? "";
    expect(redirectParam).toContain("/borrowings");
    expect(redirectParam).toContain("equipmentId=clxtestitem0000000000001");
  });

  test("blocks unauthenticated calls to borrowing creation and lifecycle transition APIs", async ({
    request,
  }) => {
    const endpoints: Array<{ method: "GET" | "POST" | "PATCH"; path: string }> = [
      { method: "GET", path: "/api/borrowings" },
      { method: "POST", path: "/api/borrowings" },
      { method: "PATCH", path: "/api/borrowings/b_1/cancel" },
      { method: "PATCH", path: "/api/borrowings/b_1/approve" },
      { method: "PATCH", path: "/api/borrowings/b_1/reject" },
      { method: "PATCH", path: "/api/borrowings/b_1/issue" },
      { method: "PATCH", path: "/api/borrowings/b_1/return" },
    ];

    for (const endpoint of endpoints) {
      const response = await request.fetch(endpoint.path, {
        method: endpoint.method,
        maxRedirects: 0,
      });
      expect([307, 401, 404]).toContain(response.status());
    }
  });
});
