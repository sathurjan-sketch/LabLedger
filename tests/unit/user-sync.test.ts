import type { AuditLog, Prisma, Role, User } from "@prisma/client";
import { describe, expect, it, vi } from "vitest";

vi.mock("@clerk/nextjs/server", () => ({
  auth: vi.fn(async () => ({ userId: null })),
}));

import {
  createAuthHelpers,
  extractSyncInputFromClerkUser,
  ForbiddenError,
} from "@/lib/auth";
import { NotFoundError } from "@/lib/errors";
import {
  promoteUserToAdminByEmail,
  syncClerkUser,
  type UserSyncDbClient,
  type UserSyncTransactionClient,
} from "@/server/services/user.service";

interface InMemoryStore {
  users: User[];
  auditLogs: AuditLog[];
  transactionCalls: number;
  client: UserSyncDbClient;
}

function createInMemorySyncClient(initialUsers: User[] = []): InMemoryStore {
  const users: User[] = [...initialUsers];
  const auditLogs: AuditLog[] = [];
  let idCounter = users.length + 1;
  let auditCounter = 1;

  const store: InMemoryStore = {
    users,
    auditLogs,
    transactionCalls: 0,
    client: null as unknown as UserSyncDbClient,
  };

  const findUnique = async (args: {
    where: { clerkId?: string; id?: string; email?: string };
  }): Promise<User | null> => {
    if (args.where.clerkId !== undefined) {
      return users.find((u) => u.clerkId === args.where.clerkId) ?? null;
    }
    if (args.where.id !== undefined) {
      return users.find((u) => u.id === args.where.id) ?? null;
    }
    if (args.where.email !== undefined) {
      return users.find((u) => u.email === args.where.email) ?? null;
    }
    return null;
  };

  const count = async (args?: { where?: { role?: Role } }): Promise<number> => {
    const roleFilter = args?.where?.role;
    if (roleFilter) {
      return users.filter((u) => u.role === roleFilter).length;
    }
    return users.length;
  };

  const createUser = async (args: {
    data: {
      clerkId: string;
      email: string;
      name: string;
      role?: Role;
      isActive?: boolean;
    };
  }): Promise<User> => {
    const now = new Date("2026-12-12T00:00:00.000Z");
    const created: User = {
      id: `user_${idCounter++}`,
      clerkId: args.data.clerkId,
      email: args.data.email,
      name: args.data.name,
      role: args.data.role ?? "STUDENT",
      isActive: args.data.isActive ?? true,
      createdAt: now,
      updatedAt: now,
    };
    users.push(created);
    return created;
  };

  const createAuditLog = async (args: {
    data: {
      actorId: string;
      action: string;
      entityType: string;
      entityId: string;
      metadata?: Prisma.InputJsonValue;
    };
  }): Promise<AuditLog> => {
    const created: AuditLog = {
      id: `audit_${auditCounter++}`,
      actorId: args.data.actorId,
      action: args.data.action,
      entityType: args.data.entityType,
      entityId: args.data.entityId,
      metadata: (args.data.metadata ?? null) as Prisma.JsonValue,
      createdAt: new Date("2026-12-12T00:00:00.000Z"),
    };
    auditLogs.push(created);
    return created;
  };

  const findFirst = async (args: {
    where?: { email?: string | { equals: string; mode?: string } };
  }): Promise<User | null> => {
    const emailFilter = args.where?.email;
    if (typeof emailFilter === "string") {
      return users.find((u) => u.email === emailFilter) ?? null;
    }
    if (emailFilter && typeof emailFilter === "object") {
      const target = emailFilter.equals.toLowerCase();
      return users.find((u) => u.email.toLowerCase() === target) ?? null;
    }
    return null;
  };

  const updateUser = async (args: {
    where: { id: string };
    data: Partial<Pick<User, "role" | "isActive" | "name">>;
  }): Promise<User> => {
    const idx = users.findIndex((u) => u.id === args.where.id);
    const updated: User = {
      ...users[idx]!,
      ...args.data,
      updatedAt: new Date("2026-12-12T01:00:00.000Z"),
    };
    users[idx] = updated;
    return updated;
  };

  const txClient = {
    user: {
      findUnique,
      findFirst,
      count,
      create: createUser,
      update: updateUser,
    },
    auditLog: {
      create: createAuditLog,
    },
  } as unknown as UserSyncTransactionClient;

  store.client = {
    user: {
      findUnique: findUnique as unknown as UserSyncDbClient["user"]["findUnique"],
    },
    $transaction: async <T>(
      callback: (tx: UserSyncTransactionClient) => Promise<T>
    ): Promise<T> => {
      store.transactionCalls += 1;
      return callback(txClient);
    },
  };

  return store;
}

describe("syncClerkUser (BR-01 & BR-09)", () => {
  it("creates a new user with role STUDENT and isActive true on first sign-in", async () => {
    const store = createInMemorySyncClient();

    const user = await syncClerkUser(
      {
        clerkId: "clerk_student_1",
        email: "Jane.Doe@University.edu",
        name: "Jane Doe",
      },
      { client: store.client, initialAdminEmail: "" }
    );

    expect(user.clerkId).toBe("clerk_student_1");
    expect(user.email).toBe("jane.doe@university.edu");
    expect(user.name).toBe("Jane Doe");
    expect(user.role).toBe("STUDENT");
    expect(user.isActive).toBe(true);
    expect(store.users).toHaveLength(1);
    expect(store.auditLogs).toHaveLength(0);
    expect(store.transactionCalls).toBe(1);
  });

  it("returns existing user on repeated sign-in without duplicates or overwriting role/isActive", async () => {
    const existingStaff: User = {
      id: "user_existing_1",
      clerkId: "clerk_staff_1",
      email: "assistant@university.edu",
      name: "Lab Assistant",
      role: "LAB_ASSISTANT",
      isActive: false,
      createdAt: new Date("2026-12-10T00:00:00.000Z"),
      updatedAt: new Date("2026-12-11T00:00:00.000Z"),
    };
    const store = createInMemorySyncClient([existingStaff]);

    const result = await syncClerkUser(
      {
        clerkId: "clerk_staff_1",
        email: "assistant@university.edu",
        name: "Different Name Attempt",
      },
      {
        client: store.client,
        initialAdminEmail: "assistant@university.edu",
      }
    );

    expect(result).toEqual(existingStaff);
    expect(result.role).toBe("LAB_ASSISTANT");
    expect(result.isActive).toBe(false);
    expect(store.users).toHaveLength(1);
    expect(store.transactionCalls).toBe(0);
    expect(store.auditLogs).toHaveLength(0);
  });

  it("promotes first matching INITIAL_ADMIN_EMAIL (case-insensitive, trimmed) to ADMIN and writes BOOTSTRAP_ADMIN audit log in same transaction", async () => {
    const store = createInMemorySyncClient();

    const admin = await syncClerkUser(
      {
        clerkId: "clerk_admin_1",
        email: "  LabLedger.Admin@Gmail.com ",
        name: "Lab Admin",
      },
      {
        client: store.client,
        initialAdminEmail: "  labledger.admin@gmail.com  ",
      }
    );

    expect(admin.role).toBe("ADMIN");
    expect(admin.isActive).toBe(true);
    expect(admin.email).toBe("labledger.admin@gmail.com");
    expect(store.transactionCalls).toBe(1);
    expect(store.auditLogs).toHaveLength(1);
    expect(store.auditLogs[0]).toMatchObject({
      actorId: admin.id,
      action: "BOOTSTRAP_ADMIN",
      entityType: "User",
      entityId: admin.id,
      metadata: {
        email: "labledger.admin@gmail.com",
      },
    });
  });

  it("does NOT promote to ADMIN when an ADMIN already exists", async () => {
    const existingAdmin: User = {
      id: "user_admin_existing",
      clerkId: "clerk_admin_existing",
      email: "first.admin@university.edu",
      name: "First Admin",
      role: "ADMIN",
      isActive: true,
      createdAt: new Date("2026-12-10T00:00:00.000Z"),
      updatedAt: new Date("2026-12-10T00:00:00.000Z"),
    };
    const store = createInMemorySyncClient([existingAdmin]);

    const secondUser = await syncClerkUser(
      {
        clerkId: "clerk_second_user",
        email: "labledger.admin@gmail.com",
        name: "Late Arrival",
      },
      {
        client: store.client,
        initialAdminEmail: "labledger.admin@gmail.com",
      }
    );

    expect(secondUser.role).toBe("STUDENT");
    expect(secondUser.isActive).toBe(true);
    expect(store.users).toHaveLength(2);
    expect(store.auditLogs).toHaveLength(0);
  });

  it("does NOT promote to ADMIN when email is not verified", async () => {
    const store = createInMemorySyncClient();

    const user = await syncClerkUser(
      {
        clerkId: "clerk_unverified",
        email: "labledger.admin@gmail.com",
        name: "Unverified User",
        emailVerified: false,
      },
      {
        client: store.client,
        initialAdminEmail: "labledger.admin@gmail.com",
      }
    );

    expect(user.role).toBe("STUDENT");
    expect(store.auditLogs).toHaveLength(0);
  });

  it("promotes an existing active STUDENT to ADMIN on sign-in when 0 admins exist and email matches INITIAL_ADMIN_EMAIL", async () => {
    const existingStudent: User = {
      id: "user_existing_student",
      clerkId: "clerk_existing_student",
      email: "owner@gmail.com",
      name: "Lab Owner",
      role: "STUDENT",
      isActive: true,
      createdAt: new Date("2026-12-10T00:00:00.000Z"),
      updatedAt: new Date("2026-12-10T00:00:00.000Z"),
    };
    const store = createInMemorySyncClient([existingStudent]);

    const promoted = await syncClerkUser(
      {
        clerkId: "clerk_existing_student",
        email: "Owner@Gmail.com",
        name: "Lab Owner",
        emailVerified: true,
      },
      {
        client: store.client,
        initialAdminEmail: "  owner@gmail.com ",
      }
    );

    expect(promoted.role).toBe("ADMIN");
    expect(promoted.isActive).toBe(true);
    expect(store.users).toHaveLength(1);
    expect(store.users[0]?.role).toBe("ADMIN");
    expect(store.auditLogs).toHaveLength(1);
    expect(store.auditLogs[0]).toMatchObject({
      actorId: existingStudent.id,
      action: "BOOTSTRAP_ADMIN",
      entityType: "User",
      entityId: existingStudent.id,
      metadata: {
        email: "owner@gmail.com",
        promotedExisting: true,
      },
    });
  });

  it("does NOT promote an existing STUDENT when another ADMIN already exists", async () => {
    const existingAdmin: User = {
      id: "user_admin_1",
      clerkId: "clerk_admin_1",
      email: "first@uni.edu",
      name: "First Admin",
      role: "ADMIN",
      isActive: true,
      createdAt: new Date("2026-12-10T00:00:00.000Z"),
      updatedAt: new Date("2026-12-10T00:00:00.000Z"),
    };
    const existingStudent: User = {
      id: "user_student_2",
      clerkId: "clerk_student_2",
      email: "owner@gmail.com",
      name: "Student Two",
      role: "STUDENT",
      isActive: true,
      createdAt: new Date("2026-12-11T00:00:00.000Z"),
      updatedAt: new Date("2026-12-11T00:00:00.000Z"),
    };
    const store = createInMemorySyncClient([existingAdmin, existingStudent]);

    const result = await syncClerkUser(
      {
        clerkId: "clerk_student_2",
        email: "owner@gmail.com",
        name: "Student Two",
        emailVerified: true,
      },
      {
        client: store.client,
        initialAdminEmail: "owner@gmail.com",
      }
    );

    expect(result.role).toBe("STUDENT");
    expect(store.auditLogs).toHaveLength(0);
  });
});

describe("promoteUserToAdminByEmail", () => {
  it("promotes an existing user by case-insensitive email, activates them, and records BOOTSTRAP_ADMIN audit log", async () => {
    const existingStudent: User = {
      id: "user_cli_1",
      clerkId: "clerk_cli_1",
      email: "lab.owner@gmail.com",
      name: "Lab Owner",
      role: "STUDENT",
      isActive: false,
      createdAt: new Date("2026-12-10T00:00:00.000Z"),
      updatedAt: new Date("2026-12-10T00:00:00.000Z"),
    };
    const store = createInMemorySyncClient([existingStudent]);

    const promoted = await promoteUserToAdminByEmail(
      "  LAB.OWNER@gmail.com ",
      store.client
    );

    expect(promoted.role).toBe("ADMIN");
    expect(promoted.isActive).toBe(true);
    expect(store.auditLogs).toHaveLength(1);
    expect(store.auditLogs[0]).toMatchObject({
      actorId: existingStudent.id,
      action: "BOOTSTRAP_ADMIN",
      entityType: "User",
      entityId: existingStudent.id,
      metadata: {
        email: "lab.owner@gmail.com",
        promotedExisting: true,
      },
    });
  });

  it("throws NotFoundError when no user matches the provided email", async () => {
    const store = createInMemorySyncClient();

    await expect(
      promoteUserToAdminByEmail("missing@gmail.com", store.client)
    ).rejects.toBeInstanceOf(NotFoundError);
  });
});

describe("auth first-login sync and deactivation guard (BR-01)", () => {
  it("syncs missing Clerk user on first sign-in via getCurrentUser()", async () => {
    const store = createInMemorySyncClient();

    const { getCurrentUser } = createAuthHelpers({
      getClerkUserId: async () => "clerk_first_time",
      findUserByClerkId: (clerkId) =>
        store.client.user.findUnique({ where: { clerkId } }),
      syncMissingUser: (clerkId) =>
        syncClerkUser(
          {
            clerkId,
            email: "new.student@university.edu",
            name: "New Student",
          },
          { client: store.client, initialAdminEmail: "" }
        ),
    });

    const first = await getCurrentUser();
    const second = await getCurrentUser();

    expect(first).not.toBeNull();
    expect(first?.role).toBe("STUDENT");
    expect(second).toEqual(first);
    expect(store.users).toHaveLength(1);
    expect(store.transactionCalls).toBe(1);
  });

  it("blocks deactivated user (isActive: false) in requireUser() with ForbiddenError (403)", async () => {
    const deactivatedUser: User = {
      id: "user_deactivated_1",
      clerkId: "clerk_deactivated_1",
      email: "blocked@university.edu",
      name: "Blocked User",
      role: "STUDENT",
      isActive: false,
      createdAt: new Date("2026-12-10T00:00:00.000Z"),
      updatedAt: new Date("2026-12-11T00:00:00.000Z"),
    };
    const store = createInMemorySyncClient([deactivatedUser]);

    const { requireUser } = createAuthHelpers({
      getClerkUserId: async () => deactivatedUser.clerkId,
      findUserByClerkId: (clerkId) =>
        store.client.user.findUnique({ where: { clerkId } }),
      syncMissingUser: (clerkId) =>
        syncClerkUser(
          {
            clerkId,
            email: deactivatedUser.email,
            name: deactivatedUser.name,
          },
          { client: store.client }
        ),
    });

    await expect(requireUser()).rejects.toBeInstanceOf(ForbiddenError);
    await expect(requireUser()).rejects.toMatchObject({
      statusCode: 403,
      message: "Your account has been deactivated.",
    });
  });

  it("extracts verified primary email and display name from Clerk user profile", () => {
    const input = extractSyncInputFromClerkUser({
      id: "clerk_profile_1",
      primaryEmailAddressId: "email_primary",
      emailAddresses: [
        {
          id: "email_primary",
          emailAddress: "ada@university.edu",
          verification: { status: "verified" },
        },
      ],
      firstName: "Ada",
      lastName: "Lovelace",
      username: null,
    });

    expect(input).toEqual({
      clerkId: "clerk_profile_1",
      email: "ada@university.edu",
      name: "Ada Lovelace",
      emailVerified: true,
    });
  });
});
