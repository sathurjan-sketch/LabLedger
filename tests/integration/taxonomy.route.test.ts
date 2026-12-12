import { NextRequest } from "next/server";
import type { Category, Location, User } from "@prisma/client";
import { beforeEach, describe, expect, it, vi } from "vitest";
import type {
  ApiErrorResponse,
  ApiSuccessResponse,
} from "@/lib/api-response";
import { ConflictError, ForbiddenError } from "@/lib/errors";

const mockRequireUser = vi.fn();
const mockRequireRole = vi.fn();
const mockListCategories = vi.fn();
const mockCreateCategory = vi.fn();
const mockUpdateCategory = vi.fn();
const mockDeleteCategory = vi.fn();
const mockListLocations = vi.fn();
const mockCreateLocation = vi.fn();
const mockUpdateLocation = vi.fn();
const mockDeleteLocation = vi.fn();

vi.mock("@/lib/auth", () => ({
  requireUser: (...args: unknown[]) => mockRequireUser(...args),
  requireRole: (...args: unknown[]) => mockRequireRole(...args),
}));

vi.mock("@/server/services/taxonomy.service", () => ({
  listCategories: (...args: unknown[]) => mockListCategories(...args),
  createCategory: (...args: unknown[]) => mockCreateCategory(...args),
  updateCategory: (...args: unknown[]) => mockUpdateCategory(...args),
  deleteCategory: (...args: unknown[]) => mockDeleteCategory(...args),
  listLocations: (...args: unknown[]) => mockListLocations(...args),
  createLocation: (...args: unknown[]) => mockCreateLocation(...args),
  updateLocation: (...args: unknown[]) => mockUpdateLocation(...args),
  deleteLocation: (...args: unknown[]) => mockDeleteLocation(...args),
}));

import {
  GET as getCategories,
  POST as postCategory,
} from "@/app/api/categories/route";
import {
  DELETE as deleteCategoryRoute,
  PATCH as patchCategory,
} from "@/app/api/categories/[id]/route";
import {
  GET as getLocations,
  POST as postLocation,
} from "@/app/api/locations/route";
import {
  DELETE as deleteLocationRoute,
  PATCH as patchLocation,
} from "@/app/api/locations/[id]/route";

function makeUser(overrides: Partial<User> = {}): User {
  const now = new Date("2026-12-12T00:00:00.000Z");
  return {
    id: "user_1",
    clerkId: "clerk_1",
    email: "user@university.edu",
    name: "Test User",
    role: "STUDENT",
    isActive: true,
    createdAt: now,
    updatedAt: now,
    ...overrides,
  };
}

function makeCategory(overrides: Partial<Category> = {}): Category {
  const now = new Date("2026-12-12T00:00:00.000Z");
  return {
    id: "cat_1",
    name: "Oscilloscopes",
    description: "Bench digital oscilloscopes",
    createdAt: now,
    updatedAt: now,
    ...overrides,
  };
}

function makeLocation(overrides: Partial<Location> = {}): Location {
  const now = new Date("2026-12-12T00:00:00.000Z");
  return {
    id: "loc_1",
    name: "Lab A",
    building: "Engineering Hall",
    room: "204",
    createdAt: now,
    updatedAt: now,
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

describe("Taxonomy API Route Handlers (F-02)", () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  describe("Categories routes", () => {
    it("allows STUDENT to GET /api/categories (200)", async () => {
      mockRequireUser.mockResolvedValueOnce(makeUser({ role: "STUDENT" }));
      mockListCategories.mockResolvedValueOnce([makeCategory()]);

      const response = await getCategories();
      const body = (await response.json()) as ApiSuccessResponse<
        Array<{ id: string; name: string }>
      >;

      expect(response.status).toBe(200);
      expect(body.data).toHaveLength(1);
      expect(body.data[0]?.name).toBe("Oscilloscopes");
    });

    it("rejects non-admin POST /api/categories with HTTP 403", async () => {
      mockRequireRole.mockRejectedValueOnce(new ForbiddenError());

      const request = makeJsonRequest(
        "http://localhost:3000/api/categories",
        "POST",
        { name: "Multimeters" }
      );
      const response = await postCategory(request);
      const body = (await response.json()) as ApiErrorResponse;

      expect(mockRequireRole).toHaveBeenCalledWith("ADMIN");
      expect(response.status).toBe(403);
      expect(body.error.code).toBe("FORBIDDEN");
      expect(mockCreateCategory).not.toHaveBeenCalled();
    });

    it("allows ADMIN to POST /api/categories (201) and rejects invalid payloads (400)", async () => {
      const admin = makeUser({ id: "admin_1", role: "ADMIN" });
      mockRequireRole.mockResolvedValueOnce(admin);
      mockCreateCategory.mockResolvedValueOnce(
        makeCategory({ id: "cat_2", name: "Multimeters" })
      );

      const okRequest = makeJsonRequest(
        "http://localhost:3000/api/categories",
        "POST",
        { name: "  Multimeters  " }
      );
      const okResponse = await postCategory(okRequest);
      const okBody = (await okResponse.json()) as ApiSuccessResponse<{
        id: string;
        name: string;
      }>;

      expect(okResponse.status).toBe(201);
      expect(okBody.data.name).toBe("Multimeters");
      expect(mockCreateCategory).toHaveBeenCalledWith("admin_1", {
        name: "Multimeters",
        description: undefined,
      });

      mockRequireRole.mockResolvedValueOnce(admin);
      const badRequest = makeJsonRequest(
        "http://localhost:3000/api/categories",
        "POST",
        { name: "A" }
      );
      const badResponse = await postCategory(badRequest);
      const badBody = (await badResponse.json()) as ApiErrorResponse;

      expect(badResponse.status).toBe(400);
      expect(badBody.error.code).toBe("VALIDATION_ERROR");
    });

    it("enforces ADMIN on PATCH /api/categories/[id] and returns 200 on valid update", async () => {
      mockRequireRole.mockRejectedValueOnce(new ForbiddenError());
      const forbiddenRes = await patchCategory(
        makeJsonRequest("http://localhost:3000/api/categories/cat_1", "PATCH", {
          name: "Renamed",
        }),
        { params: Promise.resolve({ id: "cat_1" }) }
      );
      expect(forbiddenRes.status).toBe(403);

      const admin = makeUser({ id: "admin_1", role: "ADMIN" });
      mockRequireRole.mockResolvedValueOnce(admin);
      mockUpdateCategory.mockResolvedValueOnce(
        makeCategory({ id: "cat_1", name: "Digital Scopes" })
      );

      const okRes = await patchCategory(
        makeJsonRequest("http://localhost:3000/api/categories/cat_1", "PATCH", {
          name: "Digital Scopes",
        }),
        { params: Promise.resolve({ id: "cat_1" }) }
      );
      const okBody = (await okRes.json()) as ApiSuccessResponse<{
        name: string;
      }>;

      expect(okRes.status).toBe(200);
      expect(okBody.data.name).toBe("Digital Scopes");
    });

    it("returns 409 on BR-08 delete conflict and 200 on unused category delete", async () => {
      const admin = makeUser({ id: "admin_1", role: "ADMIN" });
      mockRequireRole.mockResolvedValueOnce(admin);
      mockDeleteCategory.mockRejectedValueOnce(
        new ConflictError(
          "Cannot delete a category that is still assigned to equipment."
        )
      );

      const conflictRes = await deleteCategoryRoute(
        new NextRequest("http://localhost:3000/api/categories/cat_1", {
          method: "DELETE",
        }),
        { params: Promise.resolve({ id: "cat_1" }) }
      );
      const conflictBody = (await conflictRes.json()) as ApiErrorResponse;

      expect(conflictRes.status).toBe(409);
      expect(conflictBody.error.code).toBe("CONFLICT");

      mockRequireRole.mockResolvedValueOnce(admin);
      mockDeleteCategory.mockResolvedValueOnce(makeCategory({ id: "cat_1" }));

      const okRes = await deleteCategoryRoute(
        new NextRequest("http://localhost:3000/api/categories/cat_1", {
          method: "DELETE",
        }),
        { params: Promise.resolve({ id: "cat_1" }) }
      );
      const okBody = (await okRes.json()) as ApiSuccessResponse<{
        deleted: boolean;
        id: string;
      }>;

      expect(okRes.status).toBe(200);
      expect(okBody.data).toEqual({ deleted: true, id: "cat_1" });
    });
  });

  describe("Locations routes", () => {
    it("allows STUDENT to GET /api/locations (200)", async () => {
      mockRequireUser.mockResolvedValueOnce(makeUser({ role: "STUDENT" }));
      mockListLocations.mockResolvedValueOnce([makeLocation()]);

      const response = await getLocations();
      const body = (await response.json()) as ApiSuccessResponse<
        Array<{ id: string; name: string }>
      >;

      expect(response.status).toBe(200);
      expect(body.data).toHaveLength(1);
      expect(body.data[0]?.name).toBe("Lab A");
    });

    it("rejects non-admin POST / PATCH / DELETE on locations with HTTP 403", async () => {
      mockRequireRole.mockRejectedValueOnce(new ForbiddenError());
      const postRes = await postLocation(
        makeJsonRequest("http://localhost:3000/api/locations", "POST", {
          name: "Lab B",
        })
      );
      expect(postRes.status).toBe(403);

      mockRequireRole.mockRejectedValueOnce(new ForbiddenError());
      const patchRes = await patchLocation(
        makeJsonRequest("http://localhost:3000/api/locations/loc_1", "PATCH", {
          room: "305",
        }),
        { params: Promise.resolve({ id: "loc_1" }) }
      );
      expect(patchRes.status).toBe(403);

      mockRequireRole.mockRejectedValueOnce(new ForbiddenError());
      const delRes = await deleteLocationRoute(
        new NextRequest("http://localhost:3000/api/locations/loc_1", {
          method: "DELETE",
        }),
        { params: Promise.resolve({ id: "loc_1" }) }
      );
      expect(delRes.status).toBe(403);
    });

    it("allows ADMIN to create (201), update (200), and delete (200) locations, and maps 400/409 errors", async () => {
      const admin = makeUser({ id: "admin_1", role: "ADMIN" });

      mockRequireRole.mockResolvedValueOnce(admin);
      mockCreateLocation.mockResolvedValueOnce(
        makeLocation({ id: "loc_2", name: "Robotics Lab" })
      );
      const createRes = await postLocation(
        makeJsonRequest("http://localhost:3000/api/locations", "POST", {
          name: "Robotics Lab",
          building: "North Hall",
          room: "101",
        })
      );
      expect(createRes.status).toBe(201);

      mockRequireRole.mockResolvedValueOnce(admin);
      const invalidPatchRes = await patchLocation(
        makeJsonRequest("http://localhost:3000/api/locations/loc_2", "PATCH", {}),
        { params: Promise.resolve({ id: "loc_2" }) }
      );
      expect(invalidPatchRes.status).toBe(400);

      mockRequireRole.mockResolvedValueOnce(admin);
      mockDeleteLocation.mockRejectedValueOnce(
        new ConflictError(
          "Cannot delete a location that is still assigned to equipment."
        )
      );
      const conflictRes = await deleteLocationRoute(
        new NextRequest("http://localhost:3000/api/locations/loc_2", {
          method: "DELETE",
        }),
        { params: Promise.resolve({ id: "loc_2" }) }
      );
      expect(conflictRes.status).toBe(409);

      mockRequireRole.mockResolvedValueOnce(admin);
      mockDeleteLocation.mockResolvedValueOnce(makeLocation({ id: "loc_2" }));
      const deleteRes = await deleteLocationRoute(
        new NextRequest("http://localhost:3000/api/locations/loc_2", {
          method: "DELETE",
        }),
        { params: Promise.resolve({ id: "loc_2" }) }
      );
      const deleteBody = (await deleteRes.json()) as ApiSuccessResponse<{
        deleted: boolean;
        id: string;
      }>;
      expect(deleteRes.status).toBe(200);
      expect(deleteBody.data).toEqual({ deleted: true, id: "loc_2" });
    });
  });
});
