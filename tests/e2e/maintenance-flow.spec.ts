import { expect, test } from "@playwright/test";

test.describe("Maintenance, Reports, Audit Logs & 404 E2E flow", () => {
  test("protects /maintenance and preserves equipmentId query param from QR damage link", async ({
    page,
  }) => {
    await page.goto("/maintenance?equipmentId=clxtestitem0000000000001", {
      waitUntil: "domcontentloaded",
    });

    await expect(page).toHaveURL(/\/sign-in/);
    const redirectParam =
      new URL(page.url()).searchParams.get("redirect_url") ?? "";
    expect(redirectParam).toContain("/maintenance");
    expect(redirectParam).toContain("equipmentId=clxtestitem0000000000001");
  });

  test("blocks unauthenticated calls to damage report, CSV export, dashboard, and audit log APIs", async ({
    request,
  }) => {
    const protectedRequests: Array<{
      method: "GET" | "POST" | "PATCH";
      path: string;
    }> = [
      { method: "GET", path: "/api/damage-reports" },
      { method: "POST", path: "/api/damage-reports" },
      { method: "POST", path: "/api/damage-reports/rep_1/verify" },
      { method: "POST", path: "/api/damage-reports/rep_1/resolve" },
      { method: "GET", path: "/api/dashboard" },
      { method: "GET", path: "/api/reports/inventory" },
      { method: "GET", path: "/api/reports/borrowings" },
      { method: "GET", path: "/api/reports/audit-logs" },
      { method: "GET", path: "/api/audit-logs" },
    ];

    for (const item of protectedRequests) {
      const response = await request.fetch(item.path, {
        method: item.method,
        maxRedirects: 0,
      });
      expect([307, 401, 404]).toContain(response.status());
    }

    const healthRes = await request.get("/api/health");
    expect(healthRes.status()).toBe(200);
    expect(await healthRes.json()).toEqual({ data: { status: "ok" } });
  });

  test("protects admin pages (/admin/users, /admin/taxonomy, /admin/audit-logs) for signed-out visitors", async ({
    page,
  }) => {
    for (const path of ["/admin/users", "/admin/taxonomy", "/admin/audit-logs"]) {
      await page.goto(path, { waitUntil: "domcontentloaded" });
      await expect(page).toHaveURL(/\/sign-in/);
    }
  });
});
