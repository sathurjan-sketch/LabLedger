import { NextRequest } from "next/server";
import type { User } from "@prisma/client";
import { beforeEach, describe, expect, it, vi } from "vitest";
import type {
  ApiErrorResponse,
  ApiSuccessResponse,
} from "@/lib/api-response";
import { ForbiddenError, UnauthorizedError } from "@/lib/errors";

const mockRequireUser = vi.fn();
const mockRequireRole = vi.fn();
const mockUpdateOwnProfile = vi.fn();
const mockListUsers = vi.fn();
const mockUpdateUserByAdmin = vi.fn();

vi.mock("@/lib/auth", () => ({
  requireUser: (...args: unknown[]) => mockRequireUser(...args),
  requireRole: (...args: unknown[]) => mockRequireRole(...args),
}));

vi.mock("@/server/services/user.service", () => ({
  updateOwnProfile: (...args: unknown[]) => mockUpdateOwnProfile(...args),
  listUsers: (...args: unknown[]) => mockListUsers(...args),
  updateUserByAdmin: (...args: unknown[]) => mockUpdateUserByAdmin(...args),
  toPublicUser: (user: User) => ({
    id: user.id,
    email: user.email,
    name: user.name,
    role: user.role,
    isActive: user.isActive,
    createdAt: user.createdAt,
    updatedAt: user.updatedAt,
  }),
}));

import { GET as getMe, PATCH as patchMe } from "@/app/api/users/me/route";
import { GET as getUsers } from "@/app/api/users/route";
import { PATCH as patchUserById } from "@/app/api/users/[id]/route";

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

describe("User API Route Handlers", () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  describe("GET /api/users/me", () => {
    it("returns HTTP 200 with current user in { data } envelope", async () => {
      const student = makeUser();
      mockRequireUser.mockResolvedValueOnce(student);

      const response = await getMe();
      const body = (await response.json()) as ApiSuccessResponse<{
        id: string;
        email: string;
        role: string;
      }>;

      expect(response.status).toBe(200);
      expect(body.data.id).toBe(student.id);
      expect(body.data.email).toBe(student.email);
      expect(body.data.role).toBe("STUDENT");
      expect("clerkId" in body.data).toBe(false);
    });

    it("returns HTTP 401 when unauthenticated", async () => {
      mockRequireUser.mockRejectedValueOnce(new UnauthorizedError());

      const response = await getMe();
      const body = (await response.json()) as ApiErrorResponse;

      expect(response.status).toBe(401);
      expect(body.error.code).toBe("UNAUTHORIZED");
    });
  });

  describe("PATCH /api/users/me", () => {
    it("returns HTTP 200 with updated profile on valid payload", async () => {
      const student = makeUser();
      const updated = makeUser({ name: "Ada Lovelace" });
      mockRequireUser.mockResolvedValueOnce(student);
      mockUpdateOwnProfile.mockResolvedValueOnce(updated);

      const request = makeJsonRequest("http://localhost:3000/api/users/me", "PATCH", {
        name: "  Ada Lovelace  ",
      });
      const response = await patchMe(request);
      const body = (await response.json()) as ApiSuccessResponse<{
        name: string;
      }>;

      expect(response.status).toBe(200);
      expect(body.data.name).toBe("Ada Lovelace");
      expect(mockUpdateOwnProfile).toHaveBeenCalledWith(student.id, {
        name: "Ada Lovelace",
      });
    });

    it("returns HTTP 401 when unauthenticated", async () => {
      mockRequireUser.mockRejectedValueOnce(new UnauthorizedError());

      const request = makeJsonRequest("http://localhost:3000/api/users/me", "PATCH", {
        name: "Ada Lovelace",
      });
      const response = await patchMe(request);
      const body = (await response.json()) as ApiErrorResponse;

      expect(response.status).toBe(401);
      expect(body.error.code).toBe("UNAUTHORIZED");
      expect(mockUpdateOwnProfile).not.toHaveBeenCalled();
    });

    it("returns HTTP 400 VALIDATION_ERROR for invalid profile name", async () => {
      mockRequireUser.mockResolvedValueOnce(makeUser());

      const request = makeJsonRequest("http://localhost:3000/api/users/me", "PATCH", {
        name: "A",
      });
      const response = await patchMe(request);
      const body = (await response.json()) as ApiErrorResponse;

      expect(response.status).toBe(400);
      expect(body.error.code).toBe("VALIDATION_ERROR");
      expect(mockUpdateOwnProfile).not.toHaveBeenCalled();
    });
  });

  describe("GET /api/users", () => {
    it("returns HTTP 403 for STUDENT and LAB_ASSISTANT", async () => {
      mockRequireRole.mockRejectedValueOnce(
        new ForbiddenError("Insufficient role permissions.")
      );

      const request = new NextRequest("http://localhost:3000/api/users");
      const response = await getUsers(request);
      const body = (await response.json()) as ApiErrorResponse;

      expect(mockRequireRole).toHaveBeenCalledWith("ADMIN");
      expect(response.status).toBe(403);
      expect(body.error.code).toBe("FORBIDDEN");
      expect(mockListUsers).not.toHaveBeenCalled();
    });

    it("returns HTTP 400 for invalid role query parameter", async () => {
      mockRequireRole.mockResolvedValueOnce(makeUser({ role: "ADMIN" }));

      const request = new NextRequest(
        "http://localhost:3000/api/users?role=INVALID_ROLE"
      );
      const response = await getUsers(request);
      const body = (await response.json()) as ApiErrorResponse;

      expect(response.status).toBe(400);
      expect(body.error.code).toBe("VALIDATION_ERROR");
      expect(mockListUsers).not.toHaveBeenCalled();
    });

    it("returns HTTP 200 with filtered user list for ADMIN", async () => {
      const admin = makeUser({ id: "admin_1", role: "ADMIN" });
      const assistant = makeUser({
        id: "staff_1",
        name: "Grace Hopper",
        role: "LAB_ASSISTANT",
        isActive: true,
      });
      mockRequireRole.mockResolvedValueOnce(admin);
      mockListUsers.mockResolvedValueOnce([assistant]);

      const request = new NextRequest(
        "http://localhost:3000/api/users?search=grace&role=LAB_ASSISTANT&isActive=true"
      );
      const response = await getUsers(request);
      const body = (await response.json()) as ApiSuccessResponse<
        Array<{ id: string; role: string }>
      >;

      expect(response.status).toBe(200);
      expect(mockListUsers).toHaveBeenCalledWith({
        search: "grace",
        role: "LAB_ASSISTANT",
        isActive: true,
      });
      expect(body.data).toHaveLength(1);
      expect(body.data[0]?.id).toBe("staff_1");
    });
  });

  describe("PATCH /api/users/[id]", () => {
    it("returns HTTP 403 for non-admin callers", async () => {
      mockRequireRole.mockRejectedValueOnce(
        new ForbiddenError("Insufficient role permissions.")
      );

      const request = makeJsonRequest(
        "http://localhost:3000/api/users/user_2",
        "PATCH",
        { role: "LAB_ASSISTANT" }
      );
      const response = await patchUserById(request, {
        params: Promise.resolve({ id: "user_2" }),
      });
      const body = (await response.json()) as ApiErrorResponse;

      expect(mockRequireRole).toHaveBeenCalledWith("ADMIN");
      expect(response.status).toBe(403);
      expect(body.error.code).toBe("FORBIDDEN");
      expect(mockUpdateUserByAdmin).not.toHaveBeenCalled();
    });

    it("returns HTTP 400 VALIDATION_ERROR on empty payload", async () => {
      mockRequireRole.mockResolvedValueOnce(
        makeUser({ id: "admin_1", role: "ADMIN" })
      );

      const request = makeJsonRequest(
        "http://localhost:3000/api/users/user_2",
        "PATCH",
        {}
      );
      const response = await patchUserById(request, {
        params: Promise.resolve({ id: "user_2" }),
      });
      const body = (await response.json()) as ApiErrorResponse;

      expect(response.status).toBe(400);
      expect(body.error.code).toBe("VALIDATION_ERROR");
      expect(mockUpdateUserByAdmin).not.toHaveBeenCalled();
    });

    it("returns HTTP 403 when admin attempts self-modification (BR-10)", async () => {
      const admin = makeUser({ id: "admin_1", role: "ADMIN" });
      mockRequireRole.mockResolvedValueOnce(admin);
      mockUpdateUserByAdmin.mockRejectedValueOnce(
        new ForbiddenError(
          "Administrators cannot modify their own role or account status."
        )
      );

      const request = makeJsonRequest(
        "http://localhost:3000/api/users/admin_1",
        "PATCH",
        { isActive: false }
      );
      const response = await patchUserById(request, {
        params: Promise.resolve({ id: "admin_1" }),
      });
      const body = (await response.json()) as ApiErrorResponse;

      expect(response.status).toBe(403);
      expect(body.error.code).toBe("FORBIDDEN");
      expect(mockUpdateUserByAdmin).toHaveBeenCalledWith("admin_1", "admin_1", {
        isActive: false,
      });
    });

    it("returns HTTP 200 with updated user on valid admin update", async () => {
      const admin = makeUser({ id: "admin_1", role: "ADMIN" });
      const promoted = makeUser({
        id: "user_2",
        role: "LAB_ASSISTANT",
        isActive: true,
      });
      mockRequireRole.mockResolvedValueOnce(admin);
      mockUpdateUserByAdmin.mockResolvedValueOnce(promoted);

      const request = makeJsonRequest(
        "http://localhost:3000/api/users/user_2",
        "PATCH",
        { role: "LAB_ASSISTANT" }
      );
      const response = await patchUserById(request, {
        params: Promise.resolve({ id: "user_2" }),
      });
      const body = (await response.json()) as ApiSuccessResponse<{
        id: string;
        role: string;
      }>;

      expect(response.status).toBe(200);
      expect(mockUpdateUserByAdmin).toHaveBeenCalledWith("admin_1", "user_2", {
        role: "LAB_ASSISTANT",
      });
      expect(body.data.id).toBe("user_2");
      expect(body.data.role).toBe("LAB_ASSISTANT");
    });
  });
});
