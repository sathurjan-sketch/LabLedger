import { NextRequest } from "next/server";
import type { User } from "@prisma/client";
import { beforeEach, describe, expect, it, vi } from "vitest";
import type { ApiSuccessResponse } from "@/lib/api-response";
import { ForbiddenError } from "@/lib/errors";
import type { ListAuditLogsResult } from "@/server/services/audit.service";

const mockRequireRole = vi.fn();
const mockListAuditLogs = vi.fn();

vi.mock("@/lib/auth", () => ({
  requireRole: (...args: unknown[]) => mockRequireRole(...args),
}));

vi.mock("@/server/services/audit.service", () => ({
  listAuditLogs: (...args: unknown[]) => mockListAuditLogs(...args),
}));

import { GET as getAuditLogs } from "@/app/api/audit-logs/route";

function makeAdmin(): User {
  const now = new Date("2026-12-12T00:00:00.000Z");
  return {
    id: "admin_1",
    clerkId: "clerk_admin",
    email: "admin@uni.edu",
    name: "Lab Admin",
    role: "ADMIN",
    isActive: true,
    createdAt: now,
    updatedAt: now,
  };
}

describe("GET /api/audit-logs (F-09)", () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it("returns 403 for STUDENT and LAB_ASSISTANT callers", async () => {
    mockRequireRole.mockRejectedValueOnce(new ForbiddenError());
    const studentRes = await getAuditLogs(
      new NextRequest("http://localhost:3000/api/audit-logs")
    );
    expect(studentRes.status).toBe(403);
    expect(mockRequireRole).toHaveBeenCalledWith("ADMIN");

    mockRequireRole.mockRejectedValueOnce(new ForbiddenError());
    const staffRes = await getAuditLogs(
      new NextRequest("http://localhost:3000/api/audit-logs")
    );
    expect(staffRes.status).toBe(403);
  });

  it("returns 200 with filtered paginated audit logs for ADMIN and 400 on invalid pageSize", async () => {
    mockRequireRole.mockResolvedValueOnce(makeAdmin());
    const mockResult: ListAuditLogsResult = {
      items: [],
      total: 0,
      page: 2,
      pageSize: 25,
    };
    mockListAuditLogs.mockResolvedValueOnce(mockResult);

    const okRes = await getAuditLogs(
      new NextRequest(
        "http://localhost:3000/api/audit-logs?entityType=Equipment&action=CREATE_EQUIPMENT&search=OSC&page=2&pageSize=25"
      )
    );
    const body = (await okRes.json()) as ApiSuccessResponse<ListAuditLogsResult>;

    expect(okRes.status).toBe(200);
    expect(body.data.page).toBe(2);
    expect(mockListAuditLogs).toHaveBeenCalledWith({
      entityType: "Equipment",
      action: "CREATE_EQUIPMENT",
      actorId: undefined,
      search: "OSC",
      page: 2,
      pageSize: 25,
    });

    mockRequireRole.mockResolvedValueOnce(makeAdmin());
    const badRes = await getAuditLogs(
      new NextRequest("http://localhost:3000/api/audit-logs?pageSize=999")
    );
    expect(badRes.status).toBe(400);
  });
});
