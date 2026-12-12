import type { Role, User } from "@prisma/client";
import { describe, expect, it, vi } from "vitest";

vi.mock("@clerk/nextjs/server", () => ({
  auth: vi.fn(async () => ({ userId: null })),
}));

import {
  createAuthHelpers,
  ForbiddenError,
  hasRequiredRole,
  UnauthorizedError,
} from "@/lib/auth";
import { resolveSafePostAuthRedirect } from "@/lib/auth-redirect";

function makeUser(overrides: Partial<User> = {}): User {
  const now = new Date("2026-12-12T00:00:00.000Z");
  return {
    id: "user_1",
    clerkId: "clerk_user_1",
    email: "student@university.edu",
    name: "Test Student",
    role: "STUDENT",
    isActive: true,
    createdAt: now,
    updatedAt: now,
    ...overrides,
  };
}

describe("hasRequiredRole", () => {
  const matrix: Array<{ userRole: Role; minRole: Role; expected: boolean }> = [
    { userRole: "STUDENT", minRole: "STUDENT", expected: true },
    { userRole: "STUDENT", minRole: "LAB_ASSISTANT", expected: false },
    { userRole: "STUDENT", minRole: "ADMIN", expected: false },
    { userRole: "LAB_ASSISTANT", minRole: "STUDENT", expected: true },
    { userRole: "LAB_ASSISTANT", minRole: "LAB_ASSISTANT", expected: true },
    { userRole: "LAB_ASSISTANT", minRole: "ADMIN", expected: false },
    { userRole: "ADMIN", minRole: "STUDENT", expected: true },
    { userRole: "ADMIN", minRole: "LAB_ASSISTANT", expected: true },
    { userRole: "ADMIN", minRole: "ADMIN", expected: true },
  ];

  for (const { userRole, minRole, expected } of matrix) {
    it(`returns ${String(expected)} when ${userRole} requires ${minRole}`, () => {
      expect(hasRequiredRole(userRole, minRole)).toBe(expected);
    });
  }
});

describe("getCurrentUser", () => {
  it("returns null without querying database when signed out", async () => {
    const findUserByClerkId = vi.fn(async () => makeUser());
    const { getCurrentUser } = createAuthHelpers({
      getClerkUserId: async () => null,
      findUserByClerkId,
    });

    const user = await getCurrentUser();
    expect(user).toBeNull();
    expect(findUserByClerkId).not.toHaveBeenCalled();
  });

  it("returns matching database user when signed in", async () => {
    const expected = makeUser({ clerkId: "clerk_abc", role: "LAB_ASSISTANT" });
    const { getCurrentUser } = createAuthHelpers({
      getClerkUserId: async () => "clerk_abc",
      findUserByClerkId: async (clerkId) =>
        clerkId === "clerk_abc" ? expected : null,
    });

    const user = await getCurrentUser();
    expect(user).toEqual(expected);
  });
});

describe("requireUser", () => {
  it("throws UnauthorizedError (401) when unauthenticated", async () => {
    const { requireUser } = createAuthHelpers({
      getClerkUserId: async () => null,
      findUserByClerkId: async () => null,
    });

    await expect(requireUser()).rejects.toBeInstanceOf(UnauthorizedError);
    await expect(requireUser()).rejects.toMatchObject({ statusCode: 401 });
  });

  it("throws UnauthorizedError (401) when Clerk user has no database record", async () => {
    const { requireUser } = createAuthHelpers({
      getClerkUserId: async () => "clerk_unsynced",
      findUserByClerkId: async () => null,
    });

    await expect(requireUser()).rejects.toBeInstanceOf(UnauthorizedError);
    await expect(requireUser()).rejects.toMatchObject({ statusCode: 401 });
  });

  it("throws ForbiddenError (403) when user account is deactivated (BR-01)", async () => {
    const inactiveUser = makeUser({ isActive: false });
    const { requireUser } = createAuthHelpers({
      getClerkUserId: async () => inactiveUser.clerkId,
      findUserByClerkId: async () => inactiveUser,
    });

    await expect(requireUser()).rejects.toBeInstanceOf(ForbiddenError);
    await expect(requireUser()).rejects.toMatchObject({
      statusCode: 403,
      message: expect.stringContaining("deactivated"),
    });
  });

  it("returns active user when authenticated", async () => {
    const activeUser = makeUser({ isActive: true });
    const { requireUser } = createAuthHelpers({
      getClerkUserId: async () => activeUser.clerkId,
      findUserByClerkId: async () => activeUser,
    });

    await expect(requireUser()).resolves.toEqual(activeUser);
  });
});

describe("requireRole", () => {
  it("enforces STUDENT < LAB_ASSISTANT < ADMIN hierarchy", async () => {
    const student = makeUser({ role: "STUDENT" });
    const assistant = makeUser({ role: "LAB_ASSISTANT" });
    const admin = makeUser({ role: "ADMIN" });

    const studentAuth = createAuthHelpers({
      getClerkUserId: async () => student.clerkId,
      findUserByClerkId: async () => student,
    });
    await expect(studentAuth.requireRole("STUDENT")).resolves.toEqual(student);
    await expect(
      studentAuth.requireRole("LAB_ASSISTANT")
    ).rejects.toBeInstanceOf(ForbiddenError);

    const assistantAuth = createAuthHelpers({
      getClerkUserId: async () => assistant.clerkId,
      findUserByClerkId: async () => assistant,
    });
    await expect(assistantAuth.requireRole("STUDENT")).resolves.toEqual(
      assistant
    );
    await expect(assistantAuth.requireRole("LAB_ASSISTANT")).resolves.toEqual(
      assistant
    );
    await expect(assistantAuth.requireRole("ADMIN")).rejects.toBeInstanceOf(
      ForbiddenError
    );

    const adminAuth = createAuthHelpers({
      getClerkUserId: async () => admin.clerkId,
      findUserByClerkId: async () => admin,
    });
    await expect(adminAuth.requireRole("STUDENT")).resolves.toEqual(admin);
    await expect(adminAuth.requireRole("LAB_ASSISTANT")).resolves.toEqual(
      admin
    );
    await expect(adminAuth.requireRole("ADMIN")).resolves.toEqual(admin);
  });

  it("rejects deactivated admin with ForbiddenError (403)", async () => {
    const inactiveAdmin = makeUser({ role: "ADMIN", isActive: false });
    const { requireRole } = createAuthHelpers({
      getClerkUserId: async () => inactiveAdmin.clerkId,
      findUserByClerkId: async () => inactiveAdmin,
    });

    await expect(requireRole("STUDENT")).rejects.toBeInstanceOf(ForbiddenError);
  });

  it("rejects unauthenticated requests with UnauthorizedError (401)", async () => {
    const { requireRole } = createAuthHelpers({
      getClerkUserId: async () => null,
      findUserByClerkId: async () => null,
    });

    await expect(requireRole("STUDENT")).rejects.toBeInstanceOf(
      UnauthorizedError
    );
  });
});

describe("resolveSafePostAuthRedirect", () => {
  it("defaults to /dashboard when redirect_url is absent, root, or an auth route", () => {
    expect(resolveSafePostAuthRedirect(null)).toBe("/dashboard");
    expect(resolveSafePostAuthRedirect(undefined)).toBe("/dashboard");
    expect(resolveSafePostAuthRedirect("")).toBe("/dashboard");
    expect(resolveSafePostAuthRedirect("/")).toBe("/dashboard");
    expect(resolveSafePostAuthRedirect("/sign-in")).toBe("/dashboard");
    expect(resolveSafePostAuthRedirect("/sign-in/factor-one")).toBe("/dashboard");
    expect(resolveSafePostAuthRedirect("/sign-up")).toBe("/dashboard");
  });

  it("preserves safe internal deep-links such as QR equipment scans", () => {
    expect(resolveSafePostAuthRedirect("/equipment/clx123")).toBe(
      "/equipment/clx123"
    );
    expect(
      resolveSafePostAuthRedirect("/borrowings?equipmentId=clx123")
    ).toBe("/borrowings?equipmentId=clx123");
    expect(
      resolveSafePostAuthRedirect(
        "https://lab-ledger-jet.vercel.app/equipment/clx123",
        "https://lab-ledger-jet.vercel.app"
      )
    ).toBe("/equipment/clx123");
  });

  it("blocks protocol-relative and external open-redirect URLs", () => {
    expect(resolveSafePostAuthRedirect("//evil.example/phish")).toBe(
      "/dashboard"
    );
    expect(
      resolveSafePostAuthRedirect(
        "https://evil.example/equipment/1",
        "https://lab-ledger-jet.vercel.app"
      )
    ).toBe("/dashboard");
    expect(resolveSafePostAuthRedirect("javascript:alert(1)")).toBe(
      "/dashboard"
    );
  });
});
