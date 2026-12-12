import type { User } from "@prisma/client";
import { beforeEach, describe, expect, it, vi } from "vitest";
import type { ApiSuccessResponse } from "@/lib/api-response";
import { UnauthorizedError } from "@/lib/errors";
import type { DashboardSummary } from "@/server/services/dashboard.service";

const mockRequireUser = vi.fn();
const mockGetDashboardSummary = vi.fn();

vi.mock("@/lib/auth", () => ({
  requireUser: (...args: unknown[]) => mockRequireUser(...args),
}));

vi.mock("@/server/services/dashboard.service", () => ({
  getDashboardSummary: (...args: unknown[]) => mockGetDashboardSummary(...args),
}));

import { GET as getDashboard } from "@/app/api/dashboard/route";

function makeUser(overrides: Partial<User> = {}): User {
  const now = new Date("2026-12-12T00:00:00.000Z");
  return {
    id: "user_1",
    clerkId: "clerk_1",
    email: "student@university.edu",
    name: "Test Student",
    role: "STUDENT",
    isActive: true,
    createdAt: now,
    updatedAt: now,
    ...overrides,
  };
}

describe("GET /api/dashboard (F-07)", () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it("returns HTTP 200 with dashboard summary for authenticated users and 401 when unauthenticated", async () => {
    const user = makeUser({ id: "staff_1", role: "LAB_ASSISTANT" });
    const summary: DashboardSummary = {
      roleScope: "STAFF",
      inventory: {
        totalEquipment: 12,
        availableEquipment: 8,
        borrowedEquipment: 2,
        damagedOrMaintenanceEquipment: 2,
      },
      metrics: {
        overdueLoans: 1,
        activeLoans: 2,
        pendingApprovals: 3,
        openDamageReports: 2,
        pendingVerificationReports: 1,
      },
      queues: {
        overdueLoanItems: [],
        recentBorrowRequests: [],
        pendingApprovalItems: [],
        pendingDamageReports: [],
      },
    };

    mockRequireUser.mockResolvedValueOnce(user);
    mockGetDashboardSummary.mockResolvedValueOnce(summary);

    const okRes = await getDashboard();
    const okBody = (await okRes.json()) as ApiSuccessResponse<DashboardSummary>;

    expect(okRes.status).toBe(200);
    expect(okBody.data.inventory.totalEquipment).toBe(12);
    expect(mockGetDashboardSummary).toHaveBeenCalledWith({
      id: "staff_1",
      role: "LAB_ASSISTANT",
    });

    mockRequireUser.mockRejectedValueOnce(new UnauthorizedError());
    const unauthRes = await getDashboard();
    expect(unauthRes.status).toBe(401);
  });
});
