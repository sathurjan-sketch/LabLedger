import type { AuditLog, Prisma, Role, User } from "@prisma/client";
import { describe, expect, it, vi } from "vitest";
import { ForbiddenError, NotFoundError } from "@/lib/errors";
import {
  PUBLIC_USER_SELECT,
  listUsers,
  updateOwnProfile,
  updateUserByAdmin,
  type UserServiceDbClient,
  type UserSyncTransactionClient,
} from "@/server/services/user.service";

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

function createMockUserServiceClient(initialUsers: User[] = []) {
  const users: User[] = initialUsers.map((u) => ({ ...u }));
  const auditLogs: AuditLog[] = [];
  let auditCounter = 1;

  const findUnique = vi.fn(
    async (args: { where: { id?: string; clerkId?: string } }) => {
      if (args.where.id !== undefined) {
        return users.find((u) => u.id === args.where.id) ?? null;
      }
      if (args.where.clerkId !== undefined) {
        return users.find((u) => u.clerkId === args.where.clerkId) ?? null;
      }
      return null;
    }
  );

  const findMany = vi.fn(async () => [...users]);

  const update = vi.fn(
    async (args: {
      where: { id: string };
      data: { name?: string; role?: Role; isActive?: boolean };
    }): Promise<User> => {
      const idx = users.findIndex((u) => u.id === args.where.id);
      if (idx === -1) {
        throw new Error("Record not found");
      }
      const current = users[idx]!;
      const updated: User = {
        ...current,
        ...(args.data.name !== undefined ? { name: args.data.name } : {}),
        ...(args.data.role !== undefined ? { role: args.data.role } : {}),
        ...(args.data.isActive !== undefined
          ? { isActive: args.data.isActive }
          : {}),
        updatedAt: new Date("2026-12-12T12:00:00.000Z"),
      };
      users[idx] = updated;
      return updated;
    }
  );

  const createAuditLog = vi.fn(
    async (args: {
      data: {
        actorId: string;
        action: string;
        entityType: string;
        entityId: string;
        metadata?: Prisma.InputJsonValue;
      };
    }): Promise<AuditLog> => {
      const log: AuditLog = {
        id: `audit_${auditCounter++}`,
        actorId: args.data.actorId,
        action: args.data.action,
        entityType: args.data.entityType,
        entityId: args.data.entityId,
        metadata: (args.data.metadata ?? null) as Prisma.JsonValue,
        createdAt: new Date("2026-12-12T12:00:00.000Z"),
      };
      auditLogs.push(log);
      return log;
    }
  );

  const txClient = {
    user: {
      findUnique,
      update,
    },
    auditLog: {
      create: createAuditLog,
    },
  } as unknown as UserSyncTransactionClient;

  const transaction = vi.fn(
    async <T>(
      callback: (tx: UserSyncTransactionClient) => Promise<T>
    ): Promise<T> => callback(txClient)
  );

  const client = {
    user: {
      findUnique,
      findMany,
    },
    $transaction: transaction,
  } as unknown as UserServiceDbClient;

  return {
    client,
    users,
    auditLogs,
    spies: {
      findUnique,
      findMany,
      update,
      createAuditLog,
      transaction,
    },
  };
}

describe("updateOwnProfile (BR-09)", () => {
  it("updates name and writes UPDATE_PROFILE audit log in the same transaction", async () => {
    const student = makeUser({ id: "user_student", name: "Old Name" });
    const mock = createMockUserServiceClient([student]);

    const updated = await updateOwnProfile(
      "user_student",
      { name: "  Grace Hopper  " },
      mock.client
    );

    expect(updated.name).toBe("Grace Hopper");
    expect(mock.spies.transaction).toHaveBeenCalledTimes(1);
    expect(mock.spies.update).toHaveBeenCalledWith({
      where: { id: "user_student" },
      data: { name: "Grace Hopper" },
    });
    expect(mock.auditLogs).toHaveLength(1);
    expect(mock.auditLogs[0]).toMatchObject({
      actorId: "user_student",
      action: "UPDATE_PROFILE",
      entityType: "User",
      entityId: "user_student",
      metadata: { name: "Grace Hopper" },
    });
  });

  it("throws NotFoundError when actor user does not exist", async () => {
    const mock = createMockUserServiceClient([]);

    await expect(
      updateOwnProfile("missing_user", { name: "Valid Name" }, mock.client)
    ).rejects.toBeInstanceOf(NotFoundError);
    expect(mock.spies.update).not.toHaveBeenCalled();
    expect(mock.auditLogs).toHaveLength(0);
  });
});

describe("listUsers", () => {
  it("queries all users ordered by createdAt desc when no filters provided", async () => {
    const mock = createMockUserServiceClient([makeUser()]);

    const result = await listUsers({}, mock.client);

    expect(result).toHaveLength(1);
    expect("clerkId" in (result[0] as Record<string, unknown>)).toBe(false);
    expect(mock.spies.findMany).toHaveBeenCalledWith({
      where: {},
      select: PUBLIC_USER_SELECT,
      orderBy: { createdAt: "desc" },
      skip: 0,
      take: 100,
    });
  });

  it("builds case-insensitive search, role, and isActive filters cleanly", async () => {
    const mock = createMockUserServiceClient([]);

    await listUsers(
      {
        search: "  hopper ",
        role: "LAB_ASSISTANT",
        isActive: true,
      },
      mock.client
    );

    expect(mock.spies.findMany).toHaveBeenCalledWith({
      where: {
        OR: [
          { name: { contains: "hopper", mode: "insensitive" } },
          { email: { contains: "hopper", mode: "insensitive" } },
        ],
        role: "LAB_ASSISTANT",
        isActive: true,
      },
      select: PUBLIC_USER_SELECT,
      orderBy: { createdAt: "desc" },
      skip: 0,
      take: 100,
    });
  });

  it("omits search clause when search is blank whitespace", async () => {
    const mock = createMockUserServiceClient([]);

    await listUsers({ search: "   ", isActive: false }, mock.client);

    expect(mock.spies.findMany).toHaveBeenCalledWith({
      where: {
        isActive: false,
      },
      select: PUBLIC_USER_SELECT,
      orderBy: { createdAt: "desc" },
      skip: 0,
      take: 100,
    });
  });
});

describe("updateUserByAdmin (BR-09 & BR-10)", () => {
  it("updates target user role and/or isActive and records UPDATE_USER_ADMIN audit log", async () => {
    const admin = makeUser({ id: "user_admin", role: "ADMIN" });
    const student = makeUser({
      id: "user_target",
      role: "STUDENT",
      isActive: true,
    });
    const mock = createMockUserServiceClient([admin, student]);

    const updated = await updateUserByAdmin(
      admin.id,
      student.id,
      { role: "LAB_ASSISTANT", isActive: false },
      mock.client
    );

    expect(updated.role).toBe("LAB_ASSISTANT");
    expect(updated.isActive).toBe(false);
    expect(mock.spies.transaction).toHaveBeenCalledTimes(1);
    expect(mock.auditLogs).toHaveLength(1);
    expect(mock.auditLogs[0]).toMatchObject({
      actorId: admin.id,
      action: "UPDATE_USER_ADMIN",
      entityType: "User",
      entityId: student.id,
      metadata: {
        previousRole: "STUDENT",
        newRole: "LAB_ASSISTANT",
        previousIsActive: true,
        newIsActive: false,
      },
    });
  });

  it("supports partial updates (role-only) while preserving isActive in audit metadata", async () => {
    const admin = makeUser({ id: "user_admin", role: "ADMIN" });
    const student = makeUser({
      id: "user_target",
      role: "STUDENT",
      isActive: true,
    });
    const mock = createMockUserServiceClient([admin, student]);

    const updated = await updateUserByAdmin(
      admin.id,
      student.id,
      { role: "ADMIN" },
      mock.client
    );

    expect(updated.role).toBe("ADMIN");
    expect(updated.isActive).toBe(true);
    expect(mock.auditLogs[0]?.metadata).toEqual({
      previousRole: "STUDENT",
      newRole: "ADMIN",
      previousIsActive: true,
      newIsActive: true,
    });
  });

  it("throws ForbiddenError when admin tries to modify own account (BR-10) without mutating or logging", async () => {
    const admin = makeUser({ id: "user_admin", role: "ADMIN", isActive: true });
    const mock = createMockUserServiceClient([admin]);

    await expect(
      updateUserByAdmin(
        admin.id,
        admin.id,
        { role: "STUDENT", isActive: false },
        mock.client
      )
    ).rejects.toBeInstanceOf(ForbiddenError);

    expect(mock.spies.transaction).not.toHaveBeenCalled();
    expect(mock.spies.update).not.toHaveBeenCalled();
    expect(mock.auditLogs).toHaveLength(0);
  });

  it("throws NotFoundError when targetUserId does not exist", async () => {
    const admin = makeUser({ id: "user_admin", role: "ADMIN" });
    const mock = createMockUserServiceClient([admin]);

    await expect(
      updateUserByAdmin(
        admin.id,
        "nonexistent_user",
        { isActive: false },
        mock.client
      )
    ).rejects.toBeInstanceOf(NotFoundError);

    expect(mock.spies.update).not.toHaveBeenCalled();
    expect(mock.auditLogs).toHaveLength(0);
  });
});
