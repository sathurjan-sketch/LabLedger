import type { AuditLog, Category, Location, Prisma } from "@prisma/client";
import { describe, expect, it, vi } from "vitest";
import { ConflictError, NotFoundError } from "@/lib/errors";
import {
  createCategory,
  createLocation,
  deleteCategory,
  deleteLocation,
  listCategories,
  listLocations,
  updateCategory,
  updateLocation,
  type TaxonomyDbClient,
  type TaxonomyTransactionClient,
} from "@/server/services/taxonomy.service";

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
    name: "Electronics Lab A",
    building: "Engineering Hall",
    room: "204",
    createdAt: now,
    updatedAt: now,
    ...overrides,
  };
}

function createMockTaxonomyClient(options?: {
  categories?: Category[];
  locations?: Location[];
  deleteError?: Error;
}) {
  const categories: Category[] = (options?.categories ?? []).map((c) => ({
    ...c,
  }));
  const locations: Location[] = (options?.locations ?? []).map((l) => ({
    ...l,
  }));
  const auditLogs: AuditLog[] = [];
  let catId = categories.length + 1;
  let locId = locations.length + 1;
  let auditId = 1;

  const findManyCategories = vi.fn(async () =>
    [...categories].sort((a, b) => a.name.localeCompare(b.name))
  );
  const findUniqueCategory = vi.fn(async (args: { where: { id: string } }) =>
    categories.find((c) => c.id === args.where.id) ?? null
  );
  const findFirstCategory = vi.fn(
    async (args: {
      where: {
        name?: { equals: string; mode?: string };
        NOT?: { id: string };
      };
    }) => {
      const target = args.where.name?.equals.toLowerCase();
      const excludeId = args.where.NOT?.id;
      return (
        categories.find(
          (c) =>
            c.name.toLowerCase() === target &&
            (excludeId === undefined || c.id !== excludeId)
        ) ?? null
      );
    }
  );
  const createCategoryFn = vi.fn(
    async (args: {
      data: { name: string; description: string | null };
    }): Promise<Category> => {
      const now = new Date("2026-12-12T10:00:00.000Z");
      const created: Category = {
        id: `cat_${catId++}`,
        name: args.data.name,
        description: args.data.description,
        createdAt: now,
        updatedAt: now,
      };
      categories.push(created);
      return created;
    }
  );
  const updateCategoryFn = vi.fn(
    async (args: {
      where: { id: string };
      data: { name?: string; description?: string | null };
    }): Promise<Category> => {
      const idx = categories.findIndex((c) => c.id === args.where.id);
      const current = categories[idx]!;
      const updated: Category = {
        ...current,
        ...(args.data.name !== undefined ? { name: args.data.name } : {}),
        ...(args.data.description !== undefined
          ? { description: args.data.description }
          : {}),
        updatedAt: new Date("2026-12-12T11:00:00.000Z"),
      };
      categories[idx] = updated;
      return updated;
    }
  );
  const deleteCategoryFn = vi.fn(async (args: { where: { id: string } }) => {
    if (options?.deleteError) {
      throw options.deleteError;
    }
    const idx = categories.findIndex((c) => c.id === args.where.id);
    const [removed] = categories.splice(idx, 1);
    return removed!;
  });

  const findManyLocations = vi.fn(async () =>
    [...locations].sort((a, b) => a.name.localeCompare(b.name))
  );
  const findUniqueLocation = vi.fn(async (args: { where: { id: string } }) =>
    locations.find((l) => l.id === args.where.id) ?? null
  );
  const findFirstLocation = vi.fn(
    async (args: {
      where: {
        name?: { equals: string; mode?: string };
        NOT?: { id: string };
      };
    }) => {
      const target = args.where.name?.equals.toLowerCase();
      const excludeId = args.where.NOT?.id;
      return (
        locations.find(
          (l) =>
            l.name.toLowerCase() === target &&
            (excludeId === undefined || l.id !== excludeId)
        ) ?? null
      );
    }
  );
  const createLocationFn = vi.fn(
    async (args: {
      data: { name: string; building: string | null; room: string | null };
    }): Promise<Location> => {
      const now = new Date("2026-12-12T10:00:00.000Z");
      const created: Location = {
        id: `loc_${locId++}`,
        name: args.data.name,
        building: args.data.building,
        room: args.data.room,
        createdAt: now,
        updatedAt: now,
      };
      locations.push(created);
      return created;
    }
  );
  const updateLocationFn = vi.fn(
    async (args: {
      where: { id: string };
      data: { name?: string; building?: string | null; room?: string | null };
    }): Promise<Location> => {
      const idx = locations.findIndex((l) => l.id === args.where.id);
      const current = locations[idx]!;
      const updated: Location = {
        ...current,
        ...(args.data.name !== undefined ? { name: args.data.name } : {}),
        ...(args.data.building !== undefined
          ? { building: args.data.building }
          : {}),
        ...(args.data.room !== undefined ? { room: args.data.room } : {}),
        updatedAt: new Date("2026-12-12T11:00:00.000Z"),
      };
      locations[idx] = updated;
      return updated;
    }
  );
  const deleteLocationFn = vi.fn(async (args: { where: { id: string } }) => {
    if (options?.deleteError) {
      throw options.deleteError;
    }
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
        id: `audit_${auditId++}`,
        actorId: args.data.actorId,
        action: args.data.action,
        entityType: args.data.entityType,
        entityId: args.data.entityId,
        metadata: (args.data.metadata ?? null) as Prisma.JsonValue,
        createdAt: new Date("2026-12-12T11:00:00.000Z"),
      };
      auditLogs.push(log);
      return log;
    }
  );

  const txClient = {
    category: {
      findUnique: findUniqueCategory,
      findFirst: findFirstCategory,
      create: createCategoryFn,
      update: updateCategoryFn,
      delete: deleteCategoryFn,
    },
    location: {
      findUnique: findUniqueLocation,
      findFirst: findFirstLocation,
      create: createLocationFn,
      update: updateLocationFn,
      delete: deleteLocationFn,
    },
    auditLog: {
      create: createAuditLog,
    },
  } as unknown as TaxonomyTransactionClient;

  const client = {
    category: { findMany: findManyCategories },
    location: { findMany: findManyLocations },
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
    spies: {
      findManyCategories,
      findManyLocations,
      deleteCategoryFn,
      deleteLocationFn,
    },
  };
}

describe("Category service (F-02, BR-08, BR-09)", () => {
  it("lists categories ordered alphabetically by name", async () => {
    const mock = createMockTaxonomyClient({
      categories: [
        makeCategory({ id: "cat_2", name: "Soldering Stations" }),
        makeCategory({ id: "cat_1", name: "Multimeters" }),
      ],
    });

    const result = await listCategories({ client: mock.client });

    expect(mock.spies.findManyCategories).toHaveBeenCalledWith({
      orderBy: { name: "asc" },
    });
    expect(result.map((c) => c.name)).toEqual([
      "Multimeters",
      "Soldering Stations",
    ]);
  });

  it("creates a category and records CREATE_CATEGORY audit log", async () => {
    const mock = createMockTaxonomyClient();

    const created = await createCategory(
      "admin_1",
      { name: "  Power Supplies ", description: "Bench DC supplies" },
      { client: mock.client }
    );

    expect(created.name).toBe("Power Supplies");
    expect(created.description).toBe("Bench DC supplies");
    expect(mock.auditLogs).toHaveLength(1);
    expect(mock.auditLogs[0]).toMatchObject({
      actorId: "admin_1",
      action: "CREATE_CATEGORY",
      entityType: "Category",
      entityId: created.id,
    });
  });

  it("throws ConflictError (409) when creating a duplicate category name", async () => {
    const mock = createMockTaxonomyClient({
      categories: [makeCategory({ name: "Oscilloscopes" })],
    });

    await expect(
      createCategory(
        "admin_1",
        { name: "oscilloscopes" },
        { client: mock.client }
      )
    ).rejects.toBeInstanceOf(ConflictError);
    expect(mock.auditLogs).toHaveLength(0);
  });

  it("updates a category and records UPDATE_CATEGORY audit log", async () => {
    const mock = createMockTaxonomyClient({
      categories: [makeCategory({ id: "cat_1", name: "Oscilloscopes" })],
    });

    const updated = await updateCategory(
      "admin_1",
      "cat_1",
      { name: "Digital Oscilloscopes", description: null },
      { client: mock.client }
    );

    expect(updated.name).toBe("Digital Oscilloscopes");
    expect(updated.description).toBeNull();
    expect(mock.auditLogs[0]).toMatchObject({
      actorId: "admin_1",
      action: "UPDATE_CATEGORY",
      entityType: "Category",
      entityId: "cat_1",
    });
  });

  it("throws NotFoundError (404) when updating a missing category", async () => {
    const mock = createMockTaxonomyClient();

    await expect(
      updateCategory("admin_1", "missing", { name: "Sensors" }, { client: mock.client })
    ).rejects.toBeInstanceOf(NotFoundError);
  });

  it("throws ConflictError (409) when updating category to another category's name", async () => {
    const mock = createMockTaxonomyClient({
      categories: [
        makeCategory({ id: "cat_1", name: "Oscilloscopes" }),
        makeCategory({ id: "cat_2", name: "Multimeters" }),
      ],
    });

    await expect(
      updateCategory(
        "admin_1",
        "cat_1",
        { name: "multimeters" },
        { client: mock.client }
      )
    ).rejects.toBeInstanceOf(ConflictError);
  });

  it("blocks deleting a category referenced by equipment (BR-08)", async () => {
    const mock = createMockTaxonomyClient({
      categories: [makeCategory({ id: "cat_1" })],
    });

    await expect(
      deleteCategory("admin_1", "cat_1", {
        client: mock.client,
        countEquipmentByCategory: async () => 3,
      })
    ).rejects.toBeInstanceOf(ConflictError);

    expect(mock.spies.deleteCategoryFn).not.toHaveBeenCalled();
    expect(mock.auditLogs).toHaveLength(0);
  });

  it("maps Prisma P2003 foreign-key violation on category delete to ConflictError (BR-08)", async () => {
    const fkError = Object.assign(new Error("Foreign key constraint failed"), {
      code: "P2003",
    });
    const mock = createMockTaxonomyClient({
      categories: [makeCategory({ id: "cat_1" })],
      deleteError: fkError,
    });

    await expect(
      deleteCategory("admin_1", "cat_1", { client: mock.client })
    ).rejects.toBeInstanceOf(ConflictError);
  });

  it("deletes an unused category and writes DELETE_CATEGORY audit log (BR-08, BR-09)", async () => {
    const mock = createMockTaxonomyClient({
      categories: [makeCategory({ id: "cat_1", name: "Unused Category" })],
    });

    const deleted = await deleteCategory("admin_1", "cat_1", {
      client: mock.client,
      countEquipmentByCategory: async () => 0,
    });

    expect(deleted.id).toBe("cat_1");
    expect(mock.categories).toHaveLength(0);
    expect(mock.auditLogs).toHaveLength(1);
    expect(mock.auditLogs[0]).toMatchObject({
      actorId: "admin_1",
      action: "DELETE_CATEGORY",
      entityType: "Category",
      entityId: "cat_1",
    });
  });
});

describe("Location service (F-02, BR-08, BR-09)", () => {
  it("lists locations ordered alphabetically by name", async () => {
    const mock = createMockTaxonomyClient({
      locations: [
        makeLocation({ id: "loc_2", name: "Robotics Bench 2" }),
        makeLocation({ id: "loc_1", name: "Circuits Lab A" }),
      ],
    });

    const result = await listLocations({ client: mock.client });

    expect(mock.spies.findManyLocations).toHaveBeenCalledWith({
      orderBy: { name: "asc" },
    });
    expect(result.map((l) => l.name)).toEqual([
      "Circuits Lab A",
      "Robotics Bench 2",
    ]);
  });

  it("creates a location and records CREATE_LOCATION audit log", async () => {
    const mock = createMockTaxonomyClient();

    const created = await createLocation(
      "admin_1",
      { name: "Lab B", building: "West Wing", room: "102" },
      { client: mock.client }
    );

    expect(created.name).toBe("Lab B");
    expect(created.building).toBe("West Wing");
    expect(created.room).toBe("102");
    expect(mock.auditLogs[0]).toMatchObject({
      actorId: "admin_1",
      action: "CREATE_LOCATION",
      entityType: "Location",
      entityId: created.id,
    });
  });

  it("throws ConflictError (409) when creating a duplicate location name", async () => {
    const mock = createMockTaxonomyClient({
      locations: [makeLocation({ name: "Lab A" })],
    });

    await expect(
      createLocation("admin_1", { name: "lab a" }, { client: mock.client })
    ).rejects.toBeInstanceOf(ConflictError);
    expect(mock.auditLogs).toHaveLength(0);
  });

  it("updates a location and records UPDATE_LOCATION audit log", async () => {
    const mock = createMockTaxonomyClient({
      locations: [makeLocation({ id: "loc_1", name: "Lab A", room: "101" })],
    });

    const updated = await updateLocation(
      "admin_1",
      "loc_1",
      { name: "Lab A - Bench 1", room: "105" },
      { client: mock.client }
    );

    expect(updated.name).toBe("Lab A - Bench 1");
    expect(updated.room).toBe("105");
    expect(mock.auditLogs[0]).toMatchObject({
      actorId: "admin_1",
      action: "UPDATE_LOCATION",
      entityType: "Location",
      entityId: "loc_1",
    });
  });

  it("throws NotFoundError (404) when deleting or updating a missing location", async () => {
    const mock = createMockTaxonomyClient();

    await expect(
      updateLocation("admin_1", "missing", { room: "300" }, { client: mock.client })
    ).rejects.toBeInstanceOf(NotFoundError);
    await expect(
      deleteLocation("admin_1", "missing", { client: mock.client })
    ).rejects.toBeInstanceOf(NotFoundError);
  });

  it("blocks deleting a location referenced by equipment (BR-08)", async () => {
    const mock = createMockTaxonomyClient({
      locations: [makeLocation({ id: "loc_1" })],
    });

    await expect(
      deleteLocation("admin_1", "loc_1", {
        client: mock.client,
        countEquipmentByLocation: async () => 2,
      })
    ).rejects.toBeInstanceOf(ConflictError);

    expect(mock.spies.deleteLocationFn).not.toHaveBeenCalled();
    expect(mock.auditLogs).toHaveLength(0);
  });

  it("deletes an unused location and writes DELETE_LOCATION audit log (BR-08, BR-09)", async () => {
    const mock = createMockTaxonomyClient({
      locations: [makeLocation({ id: "loc_1", name: "Storage Shelf 4" })],
    });

    const deleted = await deleteLocation("admin_1", "loc_1", {
      client: mock.client,
      countEquipmentByLocation: async () => 0,
    });

    expect(deleted.id).toBe("loc_1");
    expect(mock.locations).toHaveLength(0);
    expect(mock.auditLogs).toHaveLength(1);
    expect(mock.auditLogs[0]).toMatchObject({
      actorId: "admin_1",
      action: "DELETE_LOCATION",
      entityType: "Location",
      entityId: "loc_1",
    });
  });
});
