import { NextRequest } from "next/server";
import type { User } from "@prisma/client";
import { beforeEach, describe, expect, it, vi } from "vitest";
import type {
  ApiErrorResponse,
  ApiSuccessResponse,
} from "@/lib/api-response";
import {
  ConflictError,
  ForbiddenError,
  UnauthorizedError,
} from "@/lib/errors";
import type { DamageReportWithRelations } from "@/server/services/maintenance.service";

const mockRequireUser = vi.fn();
const mockRequireRole = vi.fn();
const mockListDamageReports = vi.fn();
const mockCreateDamageReport = vi.fn();
const mockVerifyDamageReport = vi.fn();
const mockResolveDamageReport = vi.fn();

vi.mock("@/lib/auth", () => ({
  requireUser: (...args: unknown[]) => mockRequireUser(...args),
  requireRole: (...args: unknown[]) => mockRequireRole(...args),
}));

vi.mock("@/server/services/maintenance.service", () => ({
  listDamageReports: (...args: unknown[]) => mockListDamageReports(...args),
  createDamageReport: (...args: unknown[]) => mockCreateDamageReport(...args),
  verifyDamageReport: (...args: unknown[]) => mockVerifyDamageReport(...args),
  resolveDamageReport: (...args: unknown[]) => mockResolveDamageReport(...args),
}));

import {
  GET as getDamageReports,
  POST as postDamageReport,
} from "@/app/api/damage-reports/route";
import {
  PATCH as patchResolve,
  POST as postResolve,
} from "@/app/api/damage-reports/[id]/resolve/route";
import {
  PATCH as patchVerify,
  POST as postVerify,
} from "@/app/api/damage-reports/[id]/verify/route";

const VALID_EQUIPMENT_ID = "clx1234567890abcdef123456";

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

function makeReport(
  overrides: Partial<DamageReportWithRelations> = {}
): DamageReportWithRelations {
  const now = new Date("2026-12-12T00:00:00.000Z");
  return {
    id: "rep_1",
    equipmentId: VALID_EQUIPMENT_ID,
    reportedById: "user_1",
    verifiedById: null,
    description: "Display screen flickers intermittently.",
    status: "PENDING_VERIFICATION",
    repairNotes: null,
    resolvedAt: null,
    createdAt: now,
    updatedAt: now,
    equipment: {
      id: VALID_EQUIPMENT_ID,
      assetCode: "OSC-001",
      name: "Tektronix Scope",
      serialNumber: null,
      description: null,
      status: "AVAILABLE",
      isArchived: false,
      categoryId: "cat_1",
      locationId: "loc_1",
      createdAt: now,
      updatedAt: now,
      category: {
        id: "cat_1",
        name: "Oscilloscopes",
        description: null,
        createdAt: now,
        updatedAt: now,
      },
      location: {
        id: "loc_1",
        name: "Lab A",
        building: "Engineering Hall",
        room: "201",
        createdAt: now,
        updatedAt: now,
      },
    },
    reportedBy: {
      id: "user_1",
      name: "Test Student",
      email: "student@university.edu",
      role: "STUDENT",
    },
    verifiedBy: null,
    ...overrides,
  };
}

function makeJsonRequest(
  url: string,
  method: string,
  body: unknown
): NextRequest {
  return new NextRequest(url, {
    method,
    headers: { "content-type": "application/json" },
    body: JSON.stringify(body),
  });
}

describe("Damage Reports API Route Handlers (F-06)", () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  describe("GET & POST /api/damage-reports", () => {
    it("returns HTTP 200 on GET, 400 on invalid filter, and 401 when unauthenticated", async () => {
      const student = makeUser({ id: "user_1", role: "STUDENT" });
      mockRequireUser.mockResolvedValueOnce(student);
      mockListDamageReports.mockResolvedValueOnce({
        items: [makeReport()],
        total: 1,
        page: 1,
        pageSize: 20,
      });

      const okRes = await getDamageReports(
        new NextRequest(
          "http://localhost:3000/api/damage-reports?status=PENDING_VERIFICATION"
        )
      );
      const okBody = (await okRes.json()) as ApiSuccessResponse<{
        total: number;
      }>;
      expect(okRes.status).toBe(200);
      expect(okBody.data.total).toBe(1);
      expect(mockListDamageReports).toHaveBeenCalledWith(
        { id: "user_1", role: "STUDENT" },
        expect.objectContaining({
          status: "PENDING_VERIFICATION",
          page: 1,
          pageSize: 20,
        })
      );

      mockRequireUser.mockResolvedValueOnce(student);
      const badFilterRes = await getDamageReports(
        new NextRequest(
          "http://localhost:3000/api/damage-reports?status=NOT_VALID"
        )
      );
      expect(badFilterRes.status).toBe(400);

      mockRequireUser.mockRejectedValueOnce(new UnauthorizedError());
      const unauthRes = await getDamageReports(
        new NextRequest("http://localhost:3000/api/damage-reports")
      );
      expect(unauthRes.status).toBe(401);
    });

    it("returns HTTP 201 on valid POST and 400 on invalid payload", async () => {
      const student = makeUser();
      mockRequireUser.mockResolvedValueOnce(student);
      mockCreateDamageReport.mockResolvedValueOnce(makeReport());

      const okRes = await postDamageReport(
        makeJsonRequest("http://localhost:3000/api/damage-reports", "POST", {
          equipmentId: VALID_EQUIPMENT_ID,
          description: "Display screen flickers intermittently.",
        })
      );
      expect(okRes.status).toBe(201);
      expect(mockCreateDamageReport).toHaveBeenCalledWith(
        { id: "user_1", role: "STUDENT" },
        {
          equipmentId: VALID_EQUIPMENT_ID,
          description: "Display screen flickers intermittently.",
        }
      );

      mockRequireUser.mockResolvedValueOnce(student);
      const badRes = await postDamageReport(
        makeJsonRequest("http://localhost:3000/api/damage-reports", "POST", {
          equipmentId: "not-a-cuid",
          description: "bad",
        })
      );
      const badBody = (await badRes.json()) as ApiErrorResponse;
      expect(badRes.status).toBe(400);
      expect(badBody.error.code).toBe("VALIDATION_ERROR");
    });
  });

  describe("PATCH & POST /api/damage-reports/[id]/verify", () => {
    it("enforces LAB_ASSISTANT+ (403 for STUDENT), validates body (400), and succeeds (200) on PATCH & POST", async () => {
      mockRequireRole.mockRejectedValueOnce(new ForbiddenError());
      const forbiddenRes = await patchVerify(
        makeJsonRequest(
          "http://localhost:3000/api/damage-reports/rep_1/verify",
          "PATCH",
          { targetStatus: "DAMAGED" }
        ),
        { params: Promise.resolve({ id: "rep_1" }) }
      );
      expect(forbiddenRes.status).toBe(403);

      const staff = makeUser({ id: "staff_1", role: "LAB_ASSISTANT" });
      mockRequireRole.mockResolvedValueOnce(staff);
      const invalidRes = await patchVerify(
        makeJsonRequest(
          "http://localhost:3000/api/damage-reports/rep_1/verify",
          "PATCH",
          { targetStatus: "AVAILABLE" }
        ),
        { params: Promise.resolve({ id: "rep_1" }) }
      );
      expect(invalidRes.status).toBe(400);

      mockRequireRole.mockResolvedValueOnce(staff);
      mockVerifyDamageReport.mockResolvedValueOnce(
        makeReport({ status: "VERIFIED", verifiedById: "staff_1" })
      );
      const patchOk = await patchVerify(
        makeJsonRequest(
          "http://localhost:3000/api/damage-reports/rep_1/verify",
          "PATCH",
          { targetStatus: "DAMAGED", repairNotes: "Confirmed fault" }
        ),
        { params: Promise.resolve({ id: "rep_1" }) }
      );
      expect(patchOk.status).toBe(200);
      expect(mockVerifyDamageReport).toHaveBeenCalledWith("staff_1", "rep_1", {
        targetStatus: "DAMAGED",
        repairNotes: "Confirmed fault",
      });

      mockRequireRole.mockResolvedValueOnce(staff);
      mockVerifyDamageReport.mockResolvedValueOnce(
        makeReport({ status: "IN_REPAIR", verifiedById: "staff_1" })
      );
      const postOk = await postVerify(
        makeJsonRequest(
          "http://localhost:3000/api/damage-reports/rep_1/verify",
          "POST",
          { targetStatus: "IN_MAINTENANCE" }
        ),
        { params: Promise.resolve({ id: "rep_1" }) }
      );
      expect(postOk.status).toBe(200);
    });
  });

  describe("PATCH & POST /api/damage-reports/[id]/resolve", () => {
    it("enforces LAB_ASSISTANT+ (403), validates repairNotes (400), propagates 409, and succeeds (200) on PATCH & POST", async () => {
      mockRequireRole.mockRejectedValueOnce(new ForbiddenError());
      const forbiddenRes = await patchResolve(
        makeJsonRequest(
          "http://localhost:3000/api/damage-reports/rep_1/resolve",
          "PATCH",
          { repairNotes: "Repaired" }
        ),
        { params: Promise.resolve({ id: "rep_1" }) }
      );
      expect(forbiddenRes.status).toBe(403);

      const staff = makeUser({ id: "staff_1", role: "LAB_ASSISTANT" });
      mockRequireRole.mockResolvedValueOnce(staff);
      const invalidRes = await patchResolve(
        makeJsonRequest(
          "http://localhost:3000/api/damage-reports/rep_1/resolve",
          "PATCH",
          { repairNotes: " " }
        ),
        { params: Promise.resolve({ id: "rep_1" }) }
      );
      expect(invalidRes.status).toBe(400);

      mockRequireRole.mockResolvedValueOnce(staff);
      mockResolveDamageReport.mockRejectedValueOnce(
        new ConflictError("Damage report is already resolved.")
      );
      const conflictRes = await patchResolve(
        makeJsonRequest(
          "http://localhost:3000/api/damage-reports/rep_1/resolve",
          "PATCH",
          { repairNotes: "Already fixed" }
        ),
        { params: Promise.resolve({ id: "rep_1" }) }
      );
      expect(conflictRes.status).toBe(409);

      mockRequireRole.mockResolvedValueOnce(staff);
      mockResolveDamageReport.mockResolvedValueOnce(
        makeReport({
          status: "RESOLVED",
          verifiedById: "staff_1",
          repairNotes: "Replaced fuse",
          resolvedAt: new Date("2026-12-12T12:00:00.000Z"),
        })
      );
      const postOk = await postResolve(
        makeJsonRequest(
          "http://localhost:3000/api/damage-reports/rep_1/resolve",
          "POST",
          { repairNotes: "Replaced fuse" }
        ),
        { params: Promise.resolve({ id: "rep_1" }) }
      );
      expect(postOk.status).toBe(200);
      expect(mockResolveDamageReport).toHaveBeenCalledWith("staff_1", "rep_1", {
        repairNotes: "Replaced fuse",
      });
    });
  });
});
