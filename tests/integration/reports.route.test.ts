import { NextRequest } from "next/server";
import type { User } from "@prisma/client";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { ForbiddenError } from "@/lib/errors";

const mockRequireRole = vi.fn();
const mockGenerateInventoryCsv = vi.fn();
const mockGenerateBorrowingsCsv = vi.fn();
const mockGenerateAuditLogsCsv = vi.fn();

vi.mock("@/lib/auth", () => ({
  requireRole: (...args: unknown[]) => mockRequireRole(...args),
}));

vi.mock("@/server/services/report.service", () => ({
  generateInventoryCsv: (...args: unknown[]) =>
    mockGenerateInventoryCsv(...args),
  generateBorrowingsCsv: (...args: unknown[]) =>
    mockGenerateBorrowingsCsv(...args),
  generateAuditLogsCsv: (...args: unknown[]) =>
    mockGenerateAuditLogsCsv(...args),
}));

import { GET as getAuditLogsReport } from "@/app/api/reports/audit-logs/route";
import { GET as getBorrowingsReport } from "@/app/api/reports/borrowings/route";
import { GET as getInventoryReport } from "@/app/api/reports/inventory/route";

function makeStaff(): User {
  const now = new Date("2026-12-12T00:00:00.000Z");
  return {
    id: "staff_1",
    clerkId: "clerk_staff",
    email: "staff@uni.edu",
    name: "Lab Staff",
    role: "LAB_ASSISTANT",
    isActive: true,
    createdAt: now,
    updatedAt: now,
  };
}

describe("CSV Reports API Route Handlers (F-08)", () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it("rejects STUDENT with 403 and serves text/csv attachment for LAB_ASSISTANT on /api/reports/inventory", async () => {
    mockRequireRole.mockRejectedValueOnce(new ForbiddenError());
    const forbiddenRes = await getInventoryReport(
      new NextRequest("http://localhost:3000/api/reports/inventory")
    );
    expect(forbiddenRes.status).toBe(403);

    mockRequireRole.mockResolvedValueOnce(makeStaff());
    mockGenerateInventoryCsv.mockResolvedValueOnce("Asset Code,Name\r\nOSC-1,Scope");
    const okRes = await getInventoryReport(
      new NextRequest(
        "http://localhost:3000/api/reports/inventory?status=AVAILABLE&includeArchived=true"
      )
    );

    expect(okRes.status).toBe(200);
    expect(okRes.headers.get("content-type")).toBe("text/csv; charset=utf-8");
    expect(okRes.headers.get("content-disposition")).toBe(
      'attachment; filename="labledger-inventory.csv"'
    );
    expect(await okRes.text()).toBe("Asset Code,Name\r\nOSC-1,Scope");
    expect(mockGenerateInventoryCsv).toHaveBeenCalledWith({
      status: "AVAILABLE",
      includeArchived: true,
    });
  });

  it("rejects STUDENT with 403 and serves text/csv attachment for LAB_ASSISTANT on /api/reports/borrowings", async () => {
    mockRequireRole.mockRejectedValueOnce(new ForbiddenError());
    const forbiddenRes = await getBorrowingsReport(
      new NextRequest("http://localhost:3000/api/reports/borrowings")
    );
    expect(forbiddenRes.status).toBe(403);

    mockRequireRole.mockResolvedValueOnce(makeStaff());
    mockGenerateBorrowingsCsv.mockResolvedValueOnce(
      "Request ID,Status\r\nreq_1,ISSUED"
    );
    const okRes = await getBorrowingsReport(
      new NextRequest(
        "http://localhost:3000/api/reports/borrowings?overdueOnly=true"
      )
    );

    expect(okRes.status).toBe(200);
    expect(okRes.headers.get("content-type")).toBe("text/csv; charset=utf-8");
    expect(okRes.headers.get("content-disposition")).toBe(
      'attachment; filename="labledger-borrowings.csv"'
    );
    expect(await okRes.text()).toBe("Request ID,Status\r\nreq_1,ISSUED");
    expect(mockGenerateBorrowingsCsv).toHaveBeenCalledWith({
      overdueOnly: true,
    });
  });

  it("returns 400 on invalid query parameters", async () => {
    mockRequireRole.mockResolvedValueOnce(makeStaff());
    const badInv = await getInventoryReport(
      new NextRequest(
        "http://localhost:3000/api/reports/inventory?status=INVALID"
      )
    );
    expect(badInv.status).toBe(400);

    mockRequireRole.mockResolvedValueOnce(makeStaff());
    const badBor = await getBorrowingsReport(
      new NextRequest(
        "http://localhost:3000/api/reports/borrowings?overdueOnly=maybe"
      )
    );
    expect(badBor.status).toBe(400);
  });

  it("enforces ADMIN role and serves text/csv attachment on /api/reports/audit-logs", async () => {
    mockRequireRole.mockRejectedValueOnce(new ForbiddenError());
    const forbiddenRes = await getAuditLogsReport(
      new NextRequest("http://localhost:3000/api/reports/audit-logs")
    );
    expect(forbiddenRes.status).toBe(403);
    expect(mockRequireRole).toHaveBeenCalledWith("ADMIN");

    mockRequireRole.mockResolvedValueOnce({ ...makeStaff(), role: "ADMIN" });
    mockGenerateAuditLogsCsv.mockResolvedValueOnce(
      "Timestamp,Action\r\n2026-12-12T12:00:00.000Z,ISSUE_EQUIPMENT"
    );

    const okRes = await getAuditLogsReport(
      new NextRequest(
        "http://localhost:3000/api/reports/audit-logs?entityType=Equipment&action=CREATE_EQUIPMENT&search=LL-OSC"
      )
    );

    expect(okRes.status).toBe(200);
    expect(okRes.headers.get("content-type")).toBe("text/csv; charset=utf-8");
    expect(okRes.headers.get("content-disposition")).toBe(
      'attachment; filename="labledger-audit-logs.csv"'
    );
    expect(await okRes.text()).toBe(
      "Timestamp,Action\r\n2026-12-12T12:00:00.000Z,ISSUE_EQUIPMENT"
    );
    expect(mockGenerateAuditLogsCsv).toHaveBeenCalledWith({
      entityType: "Equipment",
      action: "CREATE_EQUIPMENT",
      actorId: undefined,
      search: "LL-OSC",
    });
  });
});
