import type { User } from "@prisma/client";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import type {
  ApiErrorResponse,
  ApiSuccessResponse,
} from "@/lib/api-response";
import { ForbiddenError, UnauthorizedError } from "@/lib/errors";

const mockRequireRole = vi.fn();
const mockResetDemoDatabase = vi.fn();

vi.mock("@/lib/auth", () => ({
  requireRole: (...args: unknown[]) => mockRequireRole(...args),
}));

vi.mock("@/server/services/demo-reset.service", () => ({
  resetDemoDatabase: (...args: unknown[]) => mockResetDemoDatabase(...args),
}));

import { POST as postDemoReset } from "@/app/api/demo/reset/route";

function makeAdminUser(): User {
  const now = new Date("2026-12-12T00:00:00.000Z");
  return {
    id: "admin_demo_1",
    clerkId: "clerk_admin_1",
    email: "admin.demo+clerk_test@example.com",
    name: "Dr. Elena Vance",
    role: "ADMIN",
    isActive: true,
    createdAt: now,
    updatedAt: now,
  };
}

describe("POST /api/demo/reset", () => {
  const originalDemoFlag = process.env.ENABLE_DEMO_MODE;

  beforeEach(() => {
    vi.clearAllMocks();
    process.env.ENABLE_DEMO_MODE = "true";
  });

  afterEach(() => {
    if (originalDemoFlag === undefined) {
      delete process.env.ENABLE_DEMO_MODE;
    } else {
      process.env.ENABLE_DEMO_MODE = originalDemoFlag;
    }
  });

  it("returns HTTP 401 when unauthenticated", async () => {
    mockRequireRole.mockRejectedValueOnce(new UnauthorizedError());

    const response = await postDemoReset();
    const body = (await response.json()) as ApiErrorResponse;

    expect(mockRequireRole).toHaveBeenCalledWith("ADMIN");
    expect(response.status).toBe(401);
    expect(body.error.code).toBe("UNAUTHORIZED");
    expect(mockResetDemoDatabase).not.toHaveBeenCalled();
  });

  it("returns HTTP 403 for STUDENT and LAB_ASSISTANT callers", async () => {
    mockRequireRole.mockRejectedValueOnce(
      new ForbiddenError("Insufficient role permissions.")
    );

    const response = await postDemoReset();
    const body = (await response.json()) as ApiErrorResponse;

    expect(mockRequireRole).toHaveBeenCalledWith("ADMIN");
    expect(response.status).toBe(403);
    expect(body.error.code).toBe("FORBIDDEN");
    expect(mockResetDemoDatabase).not.toHaveBeenCalled();
  });

  it("returns HTTP 404 when ENABLE_DEMO_MODE is disabled", async () => {
    process.env.ENABLE_DEMO_MODE = "false";
    mockRequireRole.mockResolvedValueOnce(makeAdminUser());

    const response = await postDemoReset();
    const body = (await response.json()) as ApiErrorResponse;

    expect(response.status).toBe(404);
    expect(body.error.code).toBe("NOT_FOUND");
    expect(mockResetDemoDatabase).not.toHaveBeenCalled();
  });

  it("resets demo dataset and returns HTTP 200 { data: { reset: true } } for ADMIN when enabled", async () => {
    const admin = makeAdminUser();
    mockRequireRole.mockResolvedValueOnce(admin);
    mockResetDemoDatabase.mockResolvedValueOnce({
      usersRestored: 3,
      categoriesRestored: 5,
      locationsRestored: 4,
      equipmentRestored: 10,
      borrowRequestsRestored: 5,
      damageReportsRestored: 3,
      auditLogsRestored: 10,
    });

    const response = await postDemoReset();
    const body = (await response.json()) as ApiSuccessResponse<{
      reset: boolean;
    }>;

    expect(mockRequireRole).toHaveBeenCalledWith("ADMIN");
    expect(mockResetDemoDatabase).toHaveBeenCalledWith(admin.id);
    expect(response.status).toBe(200);
    expect(body.data).toEqual({ reset: true });
  });
});
