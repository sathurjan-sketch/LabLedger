import assert from "node:assert/strict";
import { describe, it } from "node:test";
import type { Role, User } from "@prisma/client";
import {
  createAuthHelpers,
  ForbiddenError,
  hasRequiredRole,
  UnauthorizedError,
} from "@/lib/auth";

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
      assert.equal(hasRequiredRole(userRole, minRole), expected);
    });
  }
});

describe("getCurrentUser", () => {
  it("returns null without querying database when signed out", async () => {
    let queried = false;
    const { getCurrentUser } = createAuthHelpers({
      getClerkUserId: async () => null,
      findUserByClerkId: async () => {
        queried = true;
        return makeUser();
      },
    });

    const user = await getCurrentUser();
    assert.equal(user, null);
    assert.equal(queried, false);
  });

  it("returns matching database user when signed in", async () => {
    const expected = makeUser({ clerkId: "clerk_abc", role: "LAB_ASSISTANT" });
    const { getCurrentUser } = createAuthHelpers({
      getClerkUserId: async () => "clerk_abc",
      findUserByClerkId: async (clerkId) =>
        clerkId === "clerk_abc" ? expected : null,
    });

    const user = await getCurrentUser();
    assert.deepEqual(user, expected);
  });
});

describe("requireUser", () => {
  it("throws UnauthorizedError (401) when unauthenticated", async () => {
    const { requireUser } = createAuthHelpers({
      getClerkUserId: async () => null,
      findUserByClerkId: async () => null,
    });

    await assert.rejects(
      () => requireUser(),
      (err: unknown) =>
        err instanceof UnauthorizedError && err.statusCode === 401
    );
  });

  it("throws UnauthorizedError (401) when Clerk user has no database record", async () => {
    const { requireUser } = createAuthHelpers({
      getClerkUserId: async () => "clerk_unsynced",
      findUserByClerkId: async () => null,
    });

    await assert.rejects(
      () => requireUser(),
      (err: unknown) =>
        err instanceof UnauthorizedError && err.statusCode === 401
    );
  });

  it("throws ForbiddenError (403) when user account is deactivated (BR-01)", async () => {
    const inactiveUser = makeUser({ isActive: false });
    const { requireUser } = createAuthHelpers({
      getClerkUserId: async () => inactiveUser.clerkId,
      findUserByClerkId: async () => inactiveUser,
    });

    await assert.rejects(
      () => requireUser(),
      (err: unknown) =>
        err instanceof ForbiddenError &&
        err.statusCode === 403 &&
        err.message.includes("deactivated")
    );
  });

  it("returns active user when authenticated", async () => {
    const activeUser = makeUser({ isActive: true });
    const { requireUser } = createAuthHelpers({
      getClerkUserId: async () => activeUser.clerkId,
      findUserByClerkId: async () => activeUser,
    });

    const user = await requireUser();
    assert.deepEqual(user, activeUser);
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
    assert.deepEqual(await studentAuth.requireRole("STUDENT"), student);
    await assert.rejects(
      () => studentAuth.requireRole("LAB_ASSISTANT"),
      (err: unknown) => err instanceof ForbiddenError && err.statusCode === 403
    );

    const assistantAuth = createAuthHelpers({
      getClerkUserId: async () => assistant.clerkId,
      findUserByClerkId: async () => assistant,
    });
    assert.deepEqual(await assistantAuth.requireRole("STUDENT"), assistant);
    assert.deepEqual(
      await assistantAuth.requireRole("LAB_ASSISTANT"),
      assistant
    );
    await assert.rejects(
      () => assistantAuth.requireRole("ADMIN"),
      (err: unknown) => err instanceof ForbiddenError && err.statusCode === 403
    );

    const adminAuth = createAuthHelpers({
      getClerkUserId: async () => admin.clerkId,
      findUserByClerkId: async () => admin,
    });
    assert.deepEqual(await adminAuth.requireRole("STUDENT"), admin);
    assert.deepEqual(await adminAuth.requireRole("LAB_ASSISTANT"), admin);
    assert.deepEqual(await adminAuth.requireRole("ADMIN"), admin);
  });

  it("rejects deactivated admin with ForbiddenError (403)", async () => {
    const inactiveAdmin = makeUser({ role: "ADMIN", isActive: false });
    const { requireRole } = createAuthHelpers({
      getClerkUserId: async () => inactiveAdmin.clerkId,
      findUserByClerkId: async () => inactiveAdmin,
    });

    await assert.rejects(
      () => requireRole("STUDENT"),
      (err: unknown) => err instanceof ForbiddenError && err.statusCode === 403
    );
  });

  it("rejects unauthenticated requests with UnauthorizedError (401)", async () => {
    const { requireRole } = createAuthHelpers({
      getClerkUserId: async () => null,
      findUserByClerkId: async () => null,
    });

    await assert.rejects(
      () => requireRole("STUDENT"),
      (err: unknown) =>
        err instanceof UnauthorizedError && err.statusCode === 401
    );
  });
});
