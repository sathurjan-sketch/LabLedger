import { NextRequest } from "next/server";
import type { Role, User } from "@prisma/client";
import { beforeEach, describe, expect, it, vi } from "vitest";
import type {
  ApiErrorResponse,
  ApiSuccessResponse,
} from "@/lib/api-response";
import { ConflictError, ForbiddenError, NotFoundError } from "@/lib/errors";
import type { EquipmentWithRelations } from "@/server/services/equipment.service";

const mockRequireUser = vi.fn();
const mockRequireRole = vi.fn();
const mockListEquipment = vi.fn();
const mockGetEquipmentById = vi.fn();
const mockCreateEquipment = vi.fn();
const mockUpdateEquipment = vi.fn();
const mockArchiveEquipment = vi.fn();
const mockDeleteEquipment = vi.fn();
const mockGenerateEquipmentQr = vi.fn();

const ROLE_LEVEL: Readonly<Record<Role, number>> = {
  STUDENT: 1,
  LAB_ASSISTANT: 2,
  ADMIN: 3,
};

vi.mock("@/lib/auth", () => ({
  hasRequiredRole: (userRole: Role, minRole: Role) =>
    ROLE_LEVEL[userRole] >= ROLE_LEVEL[minRole],
  requireUser: (...args: unknown[]) => mockRequireUser(...args),
  requireRole: (...args: unknown[]) => mockRequireRole(...args),
}));

vi.mock("@/server/services/equipment.service", () => ({
  listEquipment: (...args: unknown[]) => mockListEquipment(...args),
  getEquipmentById: (...args: unknown[]) => mockGetEquipmentById(...args),
  createEquipment: (...args: unknown[]) => mockCreateEquipment(...args),
  updateEquipment: (...args: unknown[]) => mockUpdateEquipment(...args),
  archiveEquipment: (...args: unknown[]) => mockArchiveEquipment(...args),
  deleteEquipment: (...args: unknown[]) => mockDeleteEquipment(...args),
}));

vi.mock("@/lib/qr", () => ({
  generateEquipmentQr: (...args: unknown[]) => mockGenerateEquipmentQr(...args),
}));

import {
  GET as getEquipmentList,
  POST as postEquipment,
} from "@/app/api/equipment/route";
import {
  DELETE as deleteEquipmentRoute,
  GET as getEquipmentDetail,
  PATCH as patchEquipment,
} from "@/app/api/equipment/[id]/route";
import {
  PATCH as patchArchiveEquipment,
  POST as postArchiveEquipment,
} from "@/app/api/equipment/[id]/archive/route";
import { GET as getEquipmentQr } from "@/app/api/equipment/[id]/qr/route";

const VALID_CATEGORY_ID = "clx1234567890abcdef123456";
const VALID_LOCATION_ID = "clxabcdef1234567890abcdef";

function makeUser(overrides: Partial<User> = {}): User {
  const now = new Date("2026-12-12T00:00:00.000Z");
  return {
    id: "user_1",
    clerkId: "clerk_1",
    email: "student@university.edu",
    name: "Test User",
    role: "STUDENT",
    isActive: true,
    createdAt: now,
    updatedAt: now,
    ...overrides,
  };
}

function makeEquipment(
  overrides: Partial<EquipmentWithRelations> = {}
): EquipmentWithRelations {
  const now = new Date("2026-12-12T00:00:00.000Z");
  return {
    id: "eq_1",
    assetCode: "OSC-001",
    name: "Tektronix TBS1052C",
    serialNumber: "SN-1001",
    description: "50 MHz oscilloscope",
    status: "AVAILABLE",
    isArchived: false,
    categoryId: VALID_CATEGORY_ID,
    locationId: VALID_LOCATION_ID,
    createdAt: now,
    updatedAt: now,
    category: {
      id: VALID_CATEGORY_ID,
      name: "Oscilloscopes",
      description: null,
      createdAt: now,
      updatedAt: now,
    },
    location: {
      id: VALID_LOCATION_ID,
      name: "Electronics Lab A",
      building: "Engineering Hall",
      room: "201",
      createdAt: now,
      updatedAt: now,
    },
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

describe("Equipment & QR API Route Handlers (F-03)", () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  describe("GET /api/equipment", () => {
    it("allows STUDENT to list active equipment and forces includeArchived=false", async () => {
      mockRequireUser.mockResolvedValueOnce(makeUser({ role: "STUDENT" }));
      mockListEquipment.mockResolvedValueOnce({
        items: [makeEquipment()],
        total: 1,
        page: 1,
        pageSize: 20,
      });

      const request = new NextRequest(
        "http://localhost:3000/api/equipment?search=tek&includeArchived=true"
      );
      const response = await getEquipmentList(request);
      const body = (await response.json()) as ApiSuccessResponse<{
        total: number;
      }>;

      expect(response.status).toBe(200);
      expect(body.data.total).toBe(1);
      expect(mockListEquipment).toHaveBeenCalledWith(
        expect.objectContaining({
          search: "tek",
          includeArchived: false,
          page: 1,
          pageSize: 20,
        })
      );
    });

    it("returns HTTP 400 on invalid status filter", async () => {
      mockRequireUser.mockResolvedValueOnce(makeUser({ role: "STUDENT" }));

      const request = new NextRequest(
        "http://localhost:3000/api/equipment?status=RETIRED"
      );
      const response = await getEquipmentList(request);
      const body = (await response.json()) as ApiErrorResponse;

      expect(response.status).toBe(400);
      expect(body.error.code).toBe("VALIDATION_ERROR");
      expect(mockListEquipment).not.toHaveBeenCalled();
    });
  });

  describe("POST /api/equipment", () => {
    it("rejects STUDENT with HTTP 403", async () => {
      mockRequireRole.mockRejectedValueOnce(new ForbiddenError());

      const response = await postEquipment(
        makeJsonRequest("http://localhost:3000/api/equipment", "POST", {
          assetCode: "OSC-002",
          name: "Rigol Scope",
          categoryId: VALID_CATEGORY_ID,
          locationId: VALID_LOCATION_ID,
        })
      );

      expect(mockRequireRole).toHaveBeenCalledWith("LAB_ASSISTANT");
      expect(response.status).toBe(403);
    });

    it("allows LAB_ASSISTANT to create equipment (201) and rejects invalid body (400)", async () => {
      const assistant = makeUser({ id: "staff_1", role: "LAB_ASSISTANT" });
      mockRequireRole.mockResolvedValueOnce(assistant);
      mockCreateEquipment.mockResolvedValueOnce(
        makeEquipment({ id: "eq_2", assetCode: "OSC-002" })
      );

      const okRes = await postEquipment(
        makeJsonRequest("http://localhost:3000/api/equipment", "POST", {
          assetCode: "osc-002",
          name: "Rigol Scope",
          categoryId: VALID_CATEGORY_ID,
          locationId: VALID_LOCATION_ID,
        })
      );
      expect(okRes.status).toBe(201);
      expect(mockCreateEquipment).toHaveBeenCalledWith(
        "staff_1",
        expect.objectContaining({ assetCode: "OSC-002" })
      );

      mockRequireRole.mockResolvedValueOnce(assistant);
      const badRes = await postEquipment(
        makeJsonRequest("http://localhost:3000/api/equipment", "POST", {
          assetCode: "X",
          name: "R",
          categoryId: "bad",
          locationId: "bad",
        })
      );
      expect(badRes.status).toBe(400);
    });
  });

  describe("GET / PATCH / DELETE /api/equipment/[id]", () => {
    it("allows STUDENT to GET equipment detail (200) and returns 404 when missing", async () => {
      mockRequireUser.mockResolvedValueOnce(makeUser({ role: "STUDENT" }));
      mockGetEquipmentById.mockResolvedValueOnce(makeEquipment());

      const okRes = await getEquipmentDetail(
        new NextRequest("http://localhost:3000/api/equipment/eq_1"),
        { params: Promise.resolve({ id: "eq_1" }) }
      );
      expect(okRes.status).toBe(200);

      mockRequireUser.mockResolvedValueOnce(makeUser({ role: "STUDENT" }));
      mockGetEquipmentById.mockRejectedValueOnce(
        new NotFoundError("Equipment not found.")
      );
      const missingRes = await getEquipmentDetail(
        new NextRequest("http://localhost:3000/api/equipment/missing"),
        { params: Promise.resolve({ id: "missing" }) }
      );
      expect(missingRes.status).toBe(404);
    });

    it("enforces LAB_ASSISTANT+ on PATCH, rejects manual BORROWED status (400), and returns 200 on valid edit", async () => {
      mockRequireRole.mockRejectedValueOnce(new ForbiddenError());
      const forbiddenRes = await patchEquipment(
        makeJsonRequest("http://localhost:3000/api/equipment/eq_1", "PATCH", {
          name: "Updated Name",
        }),
        { params: Promise.resolve({ id: "eq_1" }) }
      );
      expect(forbiddenRes.status).toBe(403);

      const assistant = makeUser({ id: "staff_1", role: "LAB_ASSISTANT" });
      mockRequireRole.mockResolvedValueOnce(assistant);
      const borrowedRes = await patchEquipment(
        makeJsonRequest("http://localhost:3000/api/equipment/eq_1", "PATCH", {
          status: "BORROWED",
        }),
        { params: Promise.resolve({ id: "eq_1" }) }
      );
      expect(borrowedRes.status).toBe(400);

      mockRequireRole.mockResolvedValueOnce(assistant);
      mockUpdateEquipment.mockResolvedValueOnce(
        makeEquipment({ status: "IN_MAINTENANCE" })
      );
      const okRes = await patchEquipment(
        makeJsonRequest("http://localhost:3000/api/equipment/eq_1", "PATCH", {
          status: "IN_MAINTENANCE",
        }),
        { params: Promise.resolve({ id: "eq_1" }) }
      );
      expect(okRes.status).toBe(200);
    });

    it("enforces ADMIN on DELETE /api/equipment/[id]", async () => {
      mockRequireRole.mockRejectedValueOnce(new ForbiddenError());
      const forbiddenRes = await deleteEquipmentRoute(
        new NextRequest("http://localhost:3000/api/equipment/eq_1", {
          method: "DELETE",
        }),
        { params: Promise.resolve({ id: "eq_1" }) }
      );
      expect(mockRequireRole).toHaveBeenCalledWith("ADMIN");
      expect(forbiddenRes.status).toBe(403);

      mockRequireRole.mockResolvedValueOnce(
        makeUser({ id: "admin_1", role: "ADMIN" })
      );
      mockDeleteEquipment.mockResolvedValueOnce(makeEquipment());
      const okRes = await deleteEquipmentRoute(
        new NextRequest("http://localhost:3000/api/equipment/eq_1", {
          method: "DELETE",
        }),
        { params: Promise.resolve({ id: "eq_1" }) }
      );
      expect(okRes.status).toBe(200);
    });
  });

  describe("PATCH / POST /api/equipment/[id]/archive", () => {
    it("rejects LAB_ASSISTANT and STUDENT with HTTP 403", async () => {
      mockRequireRole.mockRejectedValueOnce(new ForbiddenError());

      const response = await patchArchiveEquipment(
        makeJsonRequest(
          "http://localhost:3000/api/equipment/eq_1/archive",
          "PATCH",
          { isArchived: true }
        ),
        { params: Promise.resolve({ id: "eq_1" }) }
      );

      expect(mockRequireRole).toHaveBeenCalledWith("ADMIN");
      expect(response.status).toBe(403);
    });

    it("allows ADMIN to archive (200) and returns 409 on BR-02 borrowed conflict", async () => {
      const admin = makeUser({ id: "admin_1", role: "ADMIN" });

      mockRequireRole.mockResolvedValueOnce(admin);
      mockArchiveEquipment.mockRejectedValueOnce(
        new ConflictError("Cannot archive equipment that is currently borrowed.")
      );
      const conflictRes = await patchArchiveEquipment(
        makeJsonRequest(
          "http://localhost:3000/api/equipment/eq_1/archive",
          "PATCH",
          { isArchived: true }
        ),
        { params: Promise.resolve({ id: "eq_1" }) }
      );
      expect(conflictRes.status).toBe(409);

      mockRequireRole.mockResolvedValueOnce(admin);
      mockArchiveEquipment.mockResolvedValueOnce(
        makeEquipment({ isArchived: true })
      );
      const okRes = await postArchiveEquipment(
        makeJsonRequest(
          "http://localhost:3000/api/equipment/eq_1/archive",
          "POST",
          { isArchived: true }
        ),
        { params: Promise.resolve({ id: "eq_1" }) }
      );
      expect(okRes.status).toBe(200);
    });
  });

  describe("GET /api/equipment/[id]/qr", () => {
    it("allows STUDENT to generate on-demand QR code (200) and returns 404 when equipment missing", async () => {
      mockRequireUser.mockResolvedValueOnce(makeUser({ role: "STUDENT" }));
      mockGetEquipmentById.mockResolvedValueOnce(makeEquipment());
      mockGenerateEquipmentQr.mockResolvedValueOnce({
        url: "http://localhost:3000/equipment/eq_1",
        qrDataUrl: "data:image/png;base64,iVBORw0KGgo=",
        qrSvg: "<svg></svg>",
      });

      const okRes = await getEquipmentQr(
        new NextRequest("http://localhost:3000/api/equipment/eq_1/qr"),
        { params: Promise.resolve({ id: "eq_1" }) }
      );
      const body = (await okRes.json()) as ApiSuccessResponse<{
        equipmentId: string;
        assetCode: string;
        name: string;
        url: string;
        qrDataUrl: string;
        qrSvg: string;
      }>;

      expect(okRes.status).toBe(200);
      expect(body.data).toEqual({
        equipmentId: "eq_1",
        assetCode: "OSC-001",
        name: "Tektronix TBS1052C",
        url: "http://localhost:3000/equipment/eq_1",
        qrDataUrl: "data:image/png;base64,iVBORw0KGgo=",
        qrSvg: "<svg></svg>",
      });

      mockRequireUser.mockResolvedValueOnce(makeUser({ role: "STUDENT" }));
      mockGetEquipmentById.mockRejectedValueOnce(
        new NotFoundError("Equipment not found.")
      );
      const missingRes = await getEquipmentQr(
        new NextRequest("http://localhost:3000/api/equipment/missing/qr"),
        { params: Promise.resolve({ id: "missing" }) }
      );
      expect(missingRes.status).toBe(404);
      expect(mockGenerateEquipmentQr).toHaveBeenCalledTimes(1);
    });
  });
});
