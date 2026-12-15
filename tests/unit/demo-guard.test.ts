import type {
  AuditLog,
  Category,
  Equipment,
  EquipmentStatus,
  Location,
  Prisma,
  Role,
  User,
} from "@prisma/client";
import { afterEach, describe, expect, it, vi } from "vitest";
import {
  CORE_DEMO_ASSET_PROTECTED_MESSAGE,
  DEMO_ACCOUNT_PROTECTED_MESSAGE,
  isCoreSeededAssetCode,
  isCoreSeededCategoryName,
  isCoreSeededLocationName,
  isDemoAccountEmail,
  isProtectedAccountEmail,
} from "@/lib/demo-guards";
import { ForbiddenError } from "@/lib/errors";
import {
  DEMO_ACCOUNTS,
  DEMO_CATEGORIES,
  DEMO_EQUIPMENT_UNITS,
  DEMO_LOCATIONS,
  resetDemoDatabase,
  type DemoResetDbClient,
} from "@/server/services/demo-reset.service";
import {
  archiveEquipment,
  deleteEquipment,
  type EquipmentDbClient,
  type EquipmentTransactionClient,
  type EquipmentWithRelations,
} from "@/server/services/equipment.service";
import {
  deleteCategory,
  deleteLocation,
  type TaxonomyDbClient,
  type TaxonomyTransactionClient,
} from "@/server/services/taxonomy.service";
import {
  updateOwnProfile,
  updateUserByAdmin,
  type UserServiceDbClient,
  type UserSyncTransactionClient,
} from "@/server/services/user.service";

const ORIGINAL_INITIAL_ADMIN_EMAIL = process.env.INITIAL_ADMIN_EMAIL;

afterEach(() => {
  if (ORIGINAL_INITIAL_ADMIN_EMAIL === undefined) {
    delete process.env.INITIAL_ADMIN_EMAIL;
  } else {
    process.env.INITIAL_ADMIN_EMAIL = ORIGINAL_INITIAL_ADMIN_EMAIL;
  }
  vi.restoreAllMocks();
});

function makeUser(overrides: Partial<User> = {}): User {
  const now = new Date("2026-12-12T00:00:00.000Z");
  return {
    id: "user_1",
    clerkId: "clerk_1",
    email: "visitor@university.edu",
    name: "Visitor User",
    role: "STUDENT",
    isActive: true,
    createdAt: now,
    updatedAt: now,
    ...overrides,
  };
}

function createMockUserClient(initialUsers: User[]) {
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

  const update = vi.fn(
    async (args: {
      where: { id: string };
      data: { name?: string; role?: Role; isActive?: boolean };
    }): Promise<User> => {
      const idx = users.findIndex((u) => u.id === args.where.id);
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
    user: { findUnique, update },
    auditLog: { create: createAuditLog },
  } as unknown as UserSyncTransactionClient;

  const client = {
    user: { findUnique, findMany: vi.fn(async () => [...users]) },
    $transaction: vi.fn(
      async <T>(
        callback: (tx: UserSyncTransactionClient) => Promise<T>
      ): Promise<T> => callback(txClient)
    ),
  } as unknown as UserServiceDbClient;

  return { client, users, auditLogs, spies: { update, createAuditLog } };
}

function createMockEquipmentClient(initialItems: Equipment[]) {
  const now = new Date("2026-12-12T00:00:00.000Z");
  const category: Category = {
    id: "cat_1",
    name: "Oscilloscopes & Signal Analyzers",
    description: null,
    createdAt: now,
    updatedAt: now,
  };
  const location: Location = {
    id: "loc_1",
    name: "Main Electronics Lab",
    building: "Block A",
    room: "402",
    createdAt: now,
    updatedAt: now,
  };
  const items: Equipment[] = initialItems.map((item) => ({ ...item }));
  const auditLogs: AuditLog[] = [];
  let auditCounter = 1;

  const hydrate = (item: Equipment): EquipmentWithRelations => ({
    ...item,
    category,
    location,
  });

  const findUnique = vi.fn(async (args: { where: { id: string } }) => {
    return items.find((item) => item.id === args.where.id) ?? null;
  });

  const update = vi.fn(
    async (args: {
      where: { id: string };
      data: Partial<Equipment>;
    }): Promise<EquipmentWithRelations> => {
      const idx = items.findIndex((item) => item.id === args.where.id);
      const updated: Equipment = { ...items[idx]!, ...args.data };
      items[idx] = updated;
      return hydrate(updated);
    }
  );

  const deleteFn = vi.fn(async (args: { where: { id: string } }) => {
    const idx = items.findIndex((item) => item.id === args.where.id);
    const [removed] = items.splice(idx, 1);
    return removed!;
  });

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
        createdAt: now,
      };
      auditLogs.push(log);
      return log;
    }
  );

  const txClient = {
    equipment: { findUnique, update, delete: deleteFn },
    category: { findUnique: vi.fn(async () => category) },
    location: { findUnique: vi.fn(async () => location) },
    auditLog: { create: createAuditLog },
  } as unknown as EquipmentTransactionClient;

  const client = {
    equipment: {
      findMany: vi.fn(async () => items.map(hydrate)),
      count: vi.fn(async () => items.length),
      findUnique,
    },
    $transaction: vi.fn(
      async <T>(
        callback: (tx: EquipmentTransactionClient) => Promise<T>
      ): Promise<T> => callback(txClient)
    ),
  } as unknown as EquipmentDbClient;

  return { client, items, auditLogs, spies: { update, deleteFn } };
}

function createMockTaxonomyClient(options: {
  categories?: Category[];
  locations?: Location[];
}) {
  const now = new Date("2026-12-12T00:00:00.000Z");
  const categories = (options.categories ?? []).map((c) => ({ ...c }));
  const locations = (options.locations ?? []).map((l) => ({ ...l }));
  const auditLogs: AuditLog[] = [];
  let auditCounter = 1;

  const deleteCategoryFn = vi.fn(async (args: { where: { id: string } }) => {
    const idx = categories.findIndex((c) => c.id === args.where.id);
    const [removed] = categories.splice(idx, 1);
    return removed!;
  });

  const deleteLocationFn = vi.fn(async (args: { where: { id: string } }) => {
    const idx = locations.findIndex((l) => l.id === args.where.id);
    const [removed] = locations.splice(idx, 1);
    return removed!;
  });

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
        createdAt: now,
      };
      auditLogs.push(log);
      return log;
    }
  );

  const txClient = {
    category: {
      findUnique: vi.fn(
        async (args: { where: { id: string } }) =>
          categories.find((c) => c.id === args.where.id) ?? null
      ),
      delete: deleteCategoryFn,
    },
    location: {
      findUnique: vi.fn(
        async (args: { where: { id: string } }) =>
          locations.find((l) => l.id === args.where.id) ?? null
      ),
      delete: deleteLocationFn,
    },
    auditLog: { create: createAuditLog },
  } as unknown as TaxonomyTransactionClient;

  const client = {
    category: { findMany: vi.fn(async () => [...categories]) },
    location: { findMany: vi.fn(async () => [...locations]) },
    $transaction: vi.fn(
      async <T>(
        callback: (tx: TaxonomyTransactionClient) => Promise<T>
      ): Promise<T> => callback(txClient)
    ),
  } as unknown as TaxonomyDbClient;

  return {
    client,
    categories,
    locations,
    auditLogs,
    spies: { deleteCategoryFn, deleteLocationFn },
  };
}

describe("Demo guard helper predicates", () => {
  it("identifies demo and protected emails accurately", () => {
    expect(isDemoAccountEmail("admin.demo+clerk_test@example.com")).toBe(true);
    expect(isDemoAccountEmail("student.demo@labledger.test")).toBe(true);
    expect(isDemoAccountEmail("  ASSISTANT.DEMO@LABLEDGER.TEST ")).toBe(true);
    expect(isDemoAccountEmail("owner@university.edu")).toBe(false);
    expect(isDemoAccountEmail(undefined)).toBe(false);

    expect(
      isProtectedAccountEmail("owner@university.edu", "OWNER@university.edu")
    ).toBe(true);
    expect(
      isProtectedAccountEmail(
        "student.demo+clerk_test@example.com",
        "owner@university.edu"
      )
    ).toBe(true);
    expect(
      isProtectedAccountEmail("visitor@gmail.com", "owner@university.edu")
    ).toBe(false);
  });

  it("identifies core seeded LL-* equipment, categories, and locations", () => {
    expect(isCoreSeededAssetCode("LL-OSC-204")).toBe(true);
    expect(isCoreSeededAssetCode("ll-pwr-042")).toBe(true);
    expect(isCoreSeededAssetCode("CUSTOM-001")).toBe(false);

    expect(isCoreSeededCategoryName("Oscilloscopes & Signal Analyzers")).toBe(
      true
    );
    expect(isCoreSeededCategoryName("Custom Visitor Category")).toBe(false);

    expect(isCoreSeededLocationName("Main Electronics Lab")).toBe(true);
    expect(isCoreSeededLocationName("Temporary Bench 9")).toBe(false);
  });
});

describe("Demo & primary administrator account protection (user.service)", () => {
  it("blocks demo accounts from editing their own profile", async () => {
    const demoStudent = makeUser({
      id: "demo_student",
      email: "student.demo+clerk_test@example.com",
      role: "STUDENT",
    });
    const mock = createMockUserClient([demoStudent]);

    await expect(
      updateOwnProfile("demo_student", { name: "Hacked Name" }, mock.client)
    ).rejects.toThrow(DEMO_ACCOUNT_PROTECTED_MESSAGE);
    await expect(
      updateOwnProfile("demo_student", { name: "Hacked Name" }, mock.client)
    ).rejects.toBeInstanceOf(ForbiddenError);

    expect(mock.spies.update).not.toHaveBeenCalled();
    expect(mock.auditLogs).toHaveLength(0);
  });

  it("blocks demo admin from modifying demo accounts or INITIAL_ADMIN_EMAIL", async () => {
    process.env.INITIAL_ADMIN_EMAIL = "owner@university.edu";

    const demoAdmin = makeUser({
      id: "demo_admin",
      email: "admin.demo+clerk_test@example.com",
      role: "ADMIN",
    });
    const demoAssistant = makeUser({
      id: "demo_staff",
      email: "assistant.demo@labledger.test",
      role: "LAB_ASSISTANT",
    });
    const ownerAdmin = makeUser({
      id: "owner_admin",
      email: "owner@university.edu",
      role: "ADMIN",
    });
    const visitor = makeUser({
      id: "visitor_1",
      email: "linkedin.visitor@gmail.com",
      role: "STUDENT",
    });

    const mock = createMockUserClient([
      demoAdmin,
      demoAssistant,
      ownerAdmin,
      visitor,
    ]);

    await expect(
      updateUserByAdmin(
        demoAdmin.id,
        demoAssistant.id,
        { isActive: false },
        mock.client
      )
    ).rejects.toThrow(DEMO_ACCOUNT_PROTECTED_MESSAGE);

    await expect(
      updateUserByAdmin(
        demoAdmin.id,
        ownerAdmin.id,
        { role: "STUDENT", isActive: false },
        mock.client
      )
    ).rejects.toThrow(DEMO_ACCOUNT_PROTECTED_MESSAGE);

    expect(mock.spies.update).not.toHaveBeenCalled();

    // Demo admin can still manage non-protected visitor accounts
    const updatedVisitor = await updateUserByAdmin(
      demoAdmin.id,
      visitor.id,
      { role: "LAB_ASSISTANT" },
      mock.client
    );
    expect(updatedVisitor.role).toBe("LAB_ASSISTANT");

    // Primary owner admin (non-demo caller) can still manage accounts freely
    const updatedOwnerProfile = await updateOwnProfile(
      ownerAdmin.id,
      { name: "Dr. Lab Owner" },
      mock.client
    );
    expect(updatedOwnerProfile.name).toBe("Dr. Lab Owner");
  });
});

describe("Core seeded asset and taxonomy protection (equipment & taxonomy services)", () => {
  const now = new Date("2026-12-12T00:00:00.000Z");

  function makeEquipment(overrides: Partial<Equipment> = {}): Equipment {
    return {
      id: "eq_core",
      assetCode: "LL-OSC-204",
      name: "Tektronix MDO3024",
      serialNumber: "C023419",
      description: "Scope",
      status: "AVAILABLE",
      isArchived: false,
      categoryId: "cat_1",
      locationId: "loc_1",
      createdAt: now,
      updatedAt: now,
      ...overrides,
    };
  }

  it("blocks demo admin from archiving or deleting core LL-* assets, while allowing actions on new non-core items", async () => {
    const coreAsset = makeEquipment({ id: "eq_core", assetCode: "LL-OSC-204" });
    const visitorAsset = makeEquipment({
      id: "eq_new",
      assetCode: "TEST-001",
      name: "Visitor Test Meter",
    });
    const mock = createMockEquipmentClient([coreAsset, visitorAsset]);
    const demoEmail = "admin.demo+clerk_test@example.com";

    await expect(
      archiveEquipment(
        "demo_admin",
        coreAsset.id,
        { isArchived: true },
        { client: mock.client, actorEmail: demoEmail }
      )
    ).rejects.toThrow(CORE_DEMO_ASSET_PROTECTED_MESSAGE);

    await expect(
      deleteEquipment("demo_admin", coreAsset.id, {
        client: mock.client,
        actorEmail: demoEmail,
        countBorrowRequestsByEquipment: async () => 0,
        countDamageReportsByEquipment: async () => 0,
      })
    ).rejects.toThrow(CORE_DEMO_ASSET_PROTECTED_MESSAGE);

    expect(mock.spies.update).not.toHaveBeenCalled();
    expect(mock.spies.deleteFn).not.toHaveBeenCalled();

    // Demo admin can archive & delete newly created non-core items
    const archivedNew = await archiveEquipment(
      "demo_admin",
      visitorAsset.id,
      { isArchived: true },
      { client: mock.client, actorEmail: demoEmail }
    );
    expect(archivedNew.isArchived).toBe(true);

    const deletedNew = await deleteEquipment("demo_admin", visitorAsset.id, {
      client: mock.client,
      actorEmail: demoEmail,
      countBorrowRequestsByEquipment: async () => 0,
      countDamageReportsByEquipment: async () => 0,
    });
    expect(deletedNew.id).toBe(visitorAsset.id);

    // Non-demo real owner can still archive core LL-* assets
    const archivedByOwner = await archiveEquipment(
      "owner_admin",
      coreAsset.id,
      { isArchived: true },
      { client: mock.client, actorEmail: "owner@university.edu" }
    );
    expect(archivedByOwner.isArchived).toBe(true);
  });

  it("blocks demo admin from deleting core seeded categories and locations while allowing custom ones", async () => {
    const coreCategory: Category = {
      id: "cat_core",
      name: "Oscilloscopes & Signal Analyzers",
      description: null,
      createdAt: now,
      updatedAt: now,
    };
    const customCategory: Category = {
      id: "cat_custom",
      name: "Visitor Test Category",
      description: null,
      createdAt: now,
      updatedAt: now,
    };
    const coreLocation: Location = {
      id: "loc_core",
      name: "Main Electronics Lab",
      building: "Engineering Block A",
      room: "Room 402",
      createdAt: now,
      updatedAt: now,
    };
    const customLocation: Location = {
      id: "loc_custom",
      name: "Visitor Test Bench",
      building: "Temp Wing",
      room: "Room 9",
      createdAt: now,
      updatedAt: now,
    };

    const mock = createMockTaxonomyClient({
      categories: [coreCategory, customCategory],
      locations: [coreLocation, customLocation],
    });
    const demoEmail = "admin.demo@labledger.test";

    await expect(
      deleteCategory("demo_admin", coreCategory.id, {
        client: mock.client,
        actorEmail: demoEmail,
        countEquipmentByCategory: async () => 0,
      })
    ).rejects.toThrow(CORE_DEMO_ASSET_PROTECTED_MESSAGE);

    await expect(
      deleteLocation("demo_admin", coreLocation.id, {
        client: mock.client,
        actorEmail: demoEmail,
        countEquipmentByLocation: async () => 0,
      })
    ).rejects.toThrow(CORE_DEMO_ASSET_PROTECTED_MESSAGE);

    const deletedCustomCat = await deleteCategory(
      "demo_admin",
      customCategory.id,
      {
        client: mock.client,
        actorEmail: demoEmail,
        countEquipmentByCategory: async () => 0,
      }
    );
    expect(deletedCustomCat.id).toBe(customCategory.id);

    const deletedCustomLoc = await deleteLocation(
      "demo_admin",
      customLocation.id,
      {
        client: mock.client,
        actorEmail: demoEmail,
        countEquipmentByLocation: async () => 0,
      }
    );
    expect(deletedCustomLoc.id).toBe(customLocation.id);
  });
});

describe("resetDemoDatabase idempotent restore", () => {
  it("restores all 10 LL-* equipment units, demo users, seeded borrows/damages, and writes RESET_DEMO_DATA without calling Clerk", async () => {
    const fetchSpy = vi.spyOn(globalThis, "fetch");

    const userStore = new Map<
      string,
      { id: string; clerkId: string; email: string; role: Role; isActive: boolean }
    >([
      [
        "admin.demo+clerk_test@example.com",
        {
          id: "u_admin_real",
          clerkId: "user_real_clerk_admin_id",
          email: "admin.demo+clerk_test@example.com",
          role: "STUDENT",
          isActive: false,
        },
      ],
    ]);

    const categoryStore = new Map<string, { id: string; name: string }>();
    const locationStore = new Map<string, { id: string; name: string }>();
    const equipmentStore = new Map<
      string,
      {
        id: string;
        assetCode: string;
        status: EquipmentStatus;
        isArchived: boolean;
      }
    >([
      [
        "LL-OSC-204",
        {
          id: "eq_ll_osc_204",
          assetCode: "LL-OSC-204",
          status: "DAMAGED",
          isArchived: true,
        },
      ],
    ]);
    const borrowUpserts: Array<{ id: string; status: string }> = [];
    const damageUpserts: Array<{ id: string; status: string }> = [];
    const auditUpserts: string[] = [];
    const auditCreates: Array<{
      actorId: string;
      action: string;
      entityType: string;
      entityId: string;
    }> = [];

    let idSeq = 1;

    const borrowUpdateMany = vi.fn(async () => ({ count: 1 }));
    const damageUpdateMany = vi.fn(async () => ({ count: 1 }));

    const mockClient: DemoResetDbClient = {
      user: {
        upsert: vi.fn(async (args) => {
          const existing = userStore.get(args.where.email);
          if (existing) {
            const updated = {
              ...existing,
              ...(args.update.clerkId !== undefined
                ? { clerkId: args.update.clerkId }
                : {}),
              role: args.update.role,
              isActive: args.update.isActive,
            };
            userStore.set(args.where.email, updated);
            return { id: updated.id, email: updated.email };
          }
          const created = {
            id: `u_${idSeq++}`,
            clerkId: args.create.clerkId,
            email: args.create.email,
            role: args.create.role,
            isActive: args.create.isActive,
          };
          userStore.set(args.create.email, created);
          return { id: created.id, email: created.email };
        }),
      },
      category: {
        upsert: vi.fn(async (args) => {
          const existing = categoryStore.get(args.where.name);
          if (existing) return existing;
          const created = { id: `cat_${idSeq++}`, name: args.create.name };
          categoryStore.set(created.name, created);
          return created;
        }),
      },
      location: {
        upsert: vi.fn(async (args) => {
          const existing = locationStore.get(args.where.name);
          if (existing) return existing;
          const created = { id: `loc_${idSeq++}`, name: args.create.name };
          locationStore.set(created.name, created);
          return created;
        }),
      },
      equipment: {
        upsert: vi.fn(async (args) => {
          const existing = equipmentStore.get(args.where.assetCode);
          const saved = {
            id: existing?.id ?? `eq_${idSeq++}`,
            assetCode: args.where.assetCode,
            status: args.update.status,
            isArchived: args.update.isArchived,
          };
          equipmentStore.set(saved.assetCode, saved);
          return { id: saved.id, assetCode: saved.assetCode };
        }),
      },
      borrowRequest: {
        upsert: vi.fn(async (args) => {
          borrowUpserts.push({ id: args.where.id, status: args.update.status });
          return args.create;
        }),
        updateMany: borrowUpdateMany,
      },
      damageReport: {
        upsert: vi.fn(async (args) => {
          damageUpserts.push({ id: args.where.id, status: args.update.status });
          return args.create;
        }),
        updateMany: damageUpdateMany,
      },
      auditLog: {
        createMany: vi.fn(async (args) => {
          for (const row of args.data) {
            auditUpserts.push(row.id);
          }
          return { count: args.data.length };
        }),
        create: vi.fn(async (args) => {
          auditCreates.push({
            actorId: args.data.actorId,
            action: args.data.action,
            entityType: args.data.entityType,
            entityId: args.data.entityId,
          });
          return args.data;
        }),
      },
    };

    const result = await resetDemoDatabase("u_admin_real", {
      client: mockClient,
      nowMs: new Date("2026-12-12T18:00:00.000Z").getTime(),
    });

    // Must never make external Clerk network calls during runtime reset
    expect(fetchSpy).not.toHaveBeenCalled();

    // Preserves existing real Clerk ID while restoring ADMIN role and isActive: true
    const restoredAdmin = userStore.get("admin.demo+clerk_test@example.com");
    expect(restoredAdmin?.clerkId).toBe("user_real_clerk_admin_id");
    expect(restoredAdmin?.role).toBe("ADMIN");
    expect(restoredAdmin?.isActive).toBe(true);

    // Restores all 10 LL-* assets including status & isArchived: false
    expect(result.usersRestored).toBe(DEMO_ACCOUNTS.length);
    expect(result.categoriesRestored).toBe(DEMO_CATEGORIES.length);
    expect(result.locationsRestored).toBe(DEMO_LOCATIONS.length);
    expect(result.equipmentRestored).toBe(DEMO_EQUIPMENT_UNITS.length);
    expect(equipmentStore.get("LL-OSC-204")).toMatchObject({
      status: "AVAILABLE",
      isArchived: false,
    });
    expect(equipmentStore.get("LL-3DP-005")).toMatchObject({
      status: "BORROWED",
      isArchived: false,
    });
    expect(equipmentStore.get("LL-VNA-012")).toMatchObject({
      status: "IN_MAINTENANCE",
      isArchived: false,
    });
    expect(equipmentStore.get("LL-OSC-108")).toMatchObject({
      status: "DAMAGED",
      isArchived: false,
    });

    // Restores deterministic seed_borrow_* and seed_damage_* records
    expect(borrowUpserts.map((b) => b.id)).toEqual([
      "seed_borrow_05",
      "seed_borrow_02",
      "seed_borrow_01",
      "seed_borrow_04",
      "seed_borrow_03",
    ]);
    expect(damageUpserts.map((d) => d.id)).toEqual([
      "seed_damage_01",
      "seed_damage_02",
      "seed_damage_03",
    ]);
    expect(borrowUpdateMany).toHaveBeenCalledTimes(1);
    expect(damageUpdateMany).toHaveBeenCalledTimes(1);

    // Restores baseline audit logs and appends RESET_DEMO_DATA audit record
    expect(auditUpserts).toHaveLength(10);
    expect(auditCreates).toEqual([
      {
        actorId: "u_admin_real",
        action: "RESET_DEMO_DATA",
        entityType: "System",
        entityId: "demo-dataset",
      },
    ]);
  });
});
