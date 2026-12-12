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
import type { BorrowRequestWithRelations } from "@/server/services/borrowing.service";

const mockRequireUser = vi.fn();
const mockRequireRole = vi.fn();
const mockListBorrowRequests = vi.fn();
const mockCreateBorrowRequest = vi.fn();
const mockCancelBorrowRequest = vi.fn();
const mockApproveBorrowRequest = vi.fn();
const mockRejectBorrowRequest = vi.fn();
const mockIssueBorrowRequest = vi.fn();
const mockReturnBorrowRequest = vi.fn();

vi.mock("@/lib/auth", () => ({
  requireUser: (...args: unknown[]) => mockRequireUser(...args),
  requireRole: (...args: unknown[]) => mockRequireRole(...args),
}));

vi.mock("@/server/services/borrowing.service", () => ({
  listBorrowRequests: (...args: unknown[]) => mockListBorrowRequests(...args),
  createBorrowRequest: (...args: unknown[]) => mockCreateBorrowRequest(...args),
  cancelBorrowRequest: (...args: unknown[]) => mockCancelBorrowRequest(...args),
  approveBorrowRequest: (...args: unknown[]) =>
    mockApproveBorrowRequest(...args),
  rejectBorrowRequest: (...args: unknown[]) => mockRejectBorrowRequest(...args),
  issueBorrowRequest: (...args: unknown[]) => mockIssueBorrowRequest(...args),
  returnBorrowRequest: (...args: unknown[]) => mockReturnBorrowRequest(...args),
}));

import {
  GET as getBorrowings,
  POST as postBorrowing,
} from "@/app/api/borrowings/route";
import { PATCH as patchApprove } from "@/app/api/borrowings/[id]/approve/route";
import { PATCH as patchCancel } from "@/app/api/borrowings/[id]/cancel/route";
import { PATCH as patchIssue } from "@/app/api/borrowings/[id]/issue/route";
import { PATCH as patchReject } from "@/app/api/borrowings/[id]/reject/route";
import { PATCH as patchReturn } from "@/app/api/borrowings/[id]/return/route";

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

function makeBorrow(
  overrides: Partial<BorrowRequestWithRelations> = {}
): BorrowRequestWithRelations {
  const now = new Date("2026-12-12T00:00:00.000Z");
  return {
    id: "borrow_1",
    equipmentId: VALID_EQUIPMENT_ID,
    studentId: "user_1",
    approvedById: null,
    issuedById: null,
    returnedToId: null,
    status: "PENDING",
    purpose: "Circuit lab",
    dueDate: new Date(Date.now() + 2 * 24 * 60 * 60 * 1000),
    issuedAt: null,
    returnedAt: null,
    returnCondition: null,
    returnNotes: null,
    rejectionReason: null,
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
    student: {
      id: "user_1",
      name: "Test Student",
      email: "student@university.edu",
      role: "STUDENT",
    },
    approvedBy: null,
    issuedBy: null,
    returnedTo: null,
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

describe("Borrowing API Route Handlers (F-05)", () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  describe("GET & POST /api/borrowings", () => {
    it("returns HTTP 200 on GET /api/borrowings and 401 when unauthenticated", async () => {
      const student = makeUser({ id: "user_1", role: "STUDENT" });
      mockRequireUser.mockResolvedValueOnce(student);
      mockListBorrowRequests.mockResolvedValueOnce({
        items: [makeBorrow()],
        total: 1,
        page: 1,
        pageSize: 20,
      });

      const okRes = await getBorrowings(
        new NextRequest("http://localhost:3000/api/borrowings?status=PENDING")
      );
      const okBody = (await okRes.json()) as ApiSuccessResponse<{
        total: number;
      }>;
      expect(okRes.status).toBe(200);
      expect(okBody.data.total).toBe(1);
      expect(mockListBorrowRequests).toHaveBeenCalledWith(
        { id: "user_1", role: "STUDENT" },
        expect.objectContaining({ status: "PENDING", page: 1, pageSize: 20 })
      );

      mockRequireUser.mockRejectedValueOnce(new UnauthorizedError());
      const unauthRes = await getBorrowings(
        new NextRequest("http://localhost:3000/api/borrowings")
      );
      expect(unauthRes.status).toBe(401);
    });

    it("returns HTTP 201 on valid POST /api/borrowings and 400 on invalid dueDate (>7 days)", async () => {
      const student = makeUser();
      const validDue = new Date(Date.now() + 2 * 24 * 60 * 60 * 1000);
      mockRequireUser.mockResolvedValueOnce(student);
      mockCreateBorrowRequest.mockResolvedValueOnce(makeBorrow());

      const okRes = await postBorrowing(
        makeJsonRequest("http://localhost:3000/api/borrowings", "POST", {
          equipmentId: VALID_EQUIPMENT_ID,
          dueDate: validDue.toISOString(),
          purpose: "Lab exercise",
        })
      );
      expect(okRes.status).toBe(201);

      mockRequireUser.mockResolvedValueOnce(student);
      const badDue = new Date(Date.now() + 10 * 24 * 60 * 60 * 1000);
      const badRes = await postBorrowing(
        makeJsonRequest("http://localhost:3000/api/borrowings", "POST", {
          equipmentId: VALID_EQUIPMENT_ID,
          dueDate: badDue.toISOString(),
        })
      );
      const badBody = (await badRes.json()) as ApiErrorResponse;
      expect(badRes.status).toBe(400);
      expect(badBody.error.code).toBe("VALIDATION_ERROR");
    });
  });

  describe("PATCH /api/borrowings/[id]/cancel", () => {
    it("allows owner to cancel (200) and propagates ForbiddenError (403) and ConflictError (409)", async () => {
      const student = makeUser();
      mockRequireUser.mockResolvedValueOnce(student);
      mockCancelBorrowRequest.mockResolvedValueOnce(
        makeBorrow({ status: "CANCELLED" })
      );

      const okRes = await patchCancel(
        new NextRequest("http://localhost:3000/api/borrowings/borrow_1/cancel", {
          method: "PATCH",
        }),
        { params: Promise.resolve({ id: "borrow_1" }) }
      );
      expect(okRes.status).toBe(200);

      mockRequireUser.mockResolvedValueOnce(student);
      mockCancelBorrowRequest.mockRejectedValueOnce(
        new ForbiddenError("You can only cancel your own borrow requests.")
      );
      const forbiddenRes = await patchCancel(
        new NextRequest("http://localhost:3000/api/borrowings/borrow_1/cancel", {
          method: "PATCH",
        }),
        { params: Promise.resolve({ id: "borrow_1" }) }
      );
      expect(forbiddenRes.status).toBe(403);

      mockRequireUser.mockResolvedValueOnce(student);
      mockCancelBorrowRequest.mockRejectedValueOnce(
        new ConflictError("Only pending borrow requests can be cancelled.")
      );
      const conflictRes = await patchCancel(
        new NextRequest("http://localhost:3000/api/borrowings/borrow_1/cancel", {
          method: "PATCH",
        }),
        { params: Promise.resolve({ id: "borrow_1" }) }
      );
      expect(conflictRes.status).toBe(409);
    });
  });

  describe("Staff lifecycle transitions (approve, reject, issue, return)", () => {
    it("enforces LAB_ASSISTANT+ (403 for STUDENT) across approve, reject, issue, and return", async () => {
      mockRequireRole.mockRejectedValueOnce(new ForbiddenError());
      expect(
        (
          await patchApprove(
            new NextRequest(
              "http://localhost:3000/api/borrowings/borrow_1/approve",
              { method: "PATCH" }
            ),
            { params: Promise.resolve({ id: "borrow_1" }) }
          )
        ).status
      ).toBe(403);

      mockRequireRole.mockRejectedValueOnce(new ForbiddenError());
      expect(
        (
          await patchReject(
            makeJsonRequest(
              "http://localhost:3000/api/borrowings/borrow_1/reject",
              "PATCH",
              { rejectionReason: "No availability" }
            ),
            { params: Promise.resolve({ id: "borrow_1" }) }
          )
        ).status
      ).toBe(403);

      mockRequireRole.mockRejectedValueOnce(new ForbiddenError());
      expect(
        (
          await patchIssue(
            new NextRequest(
              "http://localhost:3000/api/borrowings/borrow_1/issue",
              { method: "PATCH" }
            ),
            { params: Promise.resolve({ id: "borrow_1" }) }
          )
        ).status
      ).toBe(403);

      mockRequireRole.mockRejectedValueOnce(new ForbiddenError());
      expect(
        (
          await patchReturn(
            makeJsonRequest(
              "http://localhost:3000/api/borrowings/borrow_1/return",
              "PATCH",
              { returnCondition: "GOOD" }
            ),
            { params: Promise.resolve({ id: "borrow_1" }) }
          )
        ).status
      ).toBe(403);
    });

    it("returns 400 on invalid reject/return payloads and 200 on valid staff transitions", async () => {
      const staff = makeUser({ id: "staff_1", role: "LAB_ASSISTANT" });

      mockRequireRole.mockResolvedValueOnce(staff);
      mockApproveBorrowRequest.mockResolvedValueOnce(
        makeBorrow({ status: "APPROVED", approvedById: "staff_1" })
      );
      expect(
        (
          await patchApprove(
            new NextRequest(
              "http://localhost:3000/api/borrowings/borrow_1/approve",
              { method: "PATCH" }
            ),
            { params: Promise.resolve({ id: "borrow_1" }) }
          )
        ).status
      ).toBe(200);

      mockRequireRole.mockResolvedValueOnce(staff);
      expect(
        (
          await patchReject(
            makeJsonRequest(
              "http://localhost:3000/api/borrowings/borrow_1/reject",
              "PATCH",
              { rejectionReason: "" }
            ),
            { params: Promise.resolve({ id: "borrow_1" }) }
          )
        ).status
      ).toBe(400);

      mockRequireRole.mockResolvedValueOnce(staff);
      mockRejectBorrowRequest.mockResolvedValueOnce(
        makeBorrow({ status: "REJECTED", rejectionReason: "Class exam" })
      );
      expect(
        (
          await patchReject(
            makeJsonRequest(
              "http://localhost:3000/api/borrowings/borrow_1/reject",
              "PATCH",
              { rejectionReason: "Class exam" }
            ),
            { params: Promise.resolve({ id: "borrow_1" }) }
          )
        ).status
      ).toBe(200);

      mockRequireRole.mockResolvedValueOnce(staff);
      mockIssueBorrowRequest.mockResolvedValueOnce(
        makeBorrow({ status: "ISSUED", issuedById: "staff_1" })
      );
      expect(
        (
          await patchIssue(
            new NextRequest(
              "http://localhost:3000/api/borrowings/borrow_1/issue",
              { method: "PATCH" }
            ),
            { params: Promise.resolve({ id: "borrow_1" }) }
          )
        ).status
      ).toBe(200);

      mockRequireRole.mockResolvedValueOnce(staff);
      expect(
        (
          await patchReturn(
            makeJsonRequest(
              "http://localhost:3000/api/borrowings/borrow_1/return",
              "PATCH",
              { returnCondition: "DAMAGED", returnNotes: "" }
            ),
            { params: Promise.resolve({ id: "borrow_1" }) }
          )
        ).status
      ).toBe(400);

      mockRequireRole.mockResolvedValueOnce(staff);
      mockReturnBorrowRequest.mockResolvedValueOnce(
        makeBorrow({
          status: "RETURNED",
          returnCondition: "DAMAGED",
          returnNotes: "Broken probe",
        })
      );
      expect(
        (
          await patchReturn(
            makeJsonRequest(
              "http://localhost:3000/api/borrowings/borrow_1/return",
              "PATCH",
              { returnCondition: "DAMAGED", returnNotes: "Broken probe" }
            ),
            { params: Promise.resolve({ id: "borrow_1" }) }
          )
        ).status
      ).toBe(200);
    });
  });
});
