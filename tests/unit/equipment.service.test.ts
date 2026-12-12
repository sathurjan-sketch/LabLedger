import type {
  AuditLog,
  Category,
  Equipment,
  EquipmentStatus,
  Location,
  Prisma,
} from "@prisma/client";
import { describe, expect, it, vi } from "vitest";
import { ConflictError, NotFoundError } from "@/lib/errors";
import {
  archiveEquipment,
  createEquipment,
  deleteEquipment,
  getEquipmentById,
  listEquipment,
  updateEquipment,
  type EquipmentDbClient,
  type EquipmentTransactionClient,
  type EquipmentWithRelations,
} from "@/server/services/equipment.service";

const CATEGORY_1: Category = {
  id: "clx1234567890abcdef123456",
  name: "Oscilloscopes",
  description: "Benchtop oscilloscopes",
  createdAt: new Date("2026-12-12T00:00:00.000Z"),
  updatedAt: new Date("2026-12-12T00:00:00.000Z"),
};

const LOCATION_1: Location = {
  id: "clxabcdef1234567890abcdef",
  name: "Electronics Lab A",
  building: "Engineering Hall",
  room: "201",
  createdAt: new Date("2026-12-12T00:00:00.000Z"),
  updatedAt: new Date("2026-12-12T00:00:00.000Z"),
};

function makeEquipment(overrides: Partial<Equipment> = {}): Equipment {
  const now = new Date("2026-12-12T00:00:00.000Z");
  return {
    id: "eq_1",
    assetCode: "OSC-001",
    name: "Tektronix TBS1052C",
    serialNumber: "SN-1001",
    description: "50 MHz digital storage oscilloscope",
    status: "AVAILABLE",
    isArchived: false,
    categoryId: CATEGORY_1.id,
    locationId: LOCATION_1.id,
    createdAt: now,
    updatedAt: now,
    ...overrides,
  };
}

function createMockEquipmentClient(options?: {
  items?: Equipment[];
  categories?: Category[];
  locations?: Location[];
}) {
  const items: Equipment[] = (options?.items ?? []).map((item) => ({
    ...item,
  }));
  const categories: Category[] = options?.categories ?? [CATEGORY_1];
  const locations: Location[] = options?.locations ?? [LOCATION_1];
  const auditLogs: AuditLog[] = [];
  let eqId = items.length + 1;
  let auditId = 1;

  const hydrate = (item: Equipment): EquipmentWithRelations => ({
    ...item,
    category:
      categories.find((c) => c.id === item.categoryId) ?? CATEGORY_1,
    location:
      locations.find((l) => l.id === item.locationId) ?? LOCATION_1,
  });

  const findMany = vi.fn(async () => items.map(hydrate));
  const count = vi.fn(async () => items.length);

  const findUniqueEquipment = vi.fn(
    async (args: {
      where: { id: string };
      include?: { category?: boolean; location?: boolean };
    }) => {
      const found = items.find((item) => item.id === args.where.id);
      if (!found) {
        return null;
      }
      return args.include ? hydrate(found) : found;
    }
  );

  const findFirstEquipment = vi.fn(
    async (args: {
      where: {
        assetCode?: { equals: string; mode?: string };
        NOT?: { id: string };
      };
    }) => {
      const target = args.where.assetCode?.equals.toLowerCase();
      const excludeId = args.where.NOT?.id;
      return (
        items.find(
          (item) =>
            item.assetCode.toLowerCase() === target &&
            (excludeId === undefined || item.id !== excludeId)
        ) ?? null
      );
    }
  );

  const createEquipmentFn = vi.fn(
    async (args: {
      data: {
        assetCode: string;
        name: string;
        serialNumber: string | null;
        description: string | null;
        status: EquipmentStatus;
        isArchived: boolean;
        categoryId: string;
        locationId: string;
      };
    }): Promise<EquipmentWithRelations> => {
      const now = new Date("2026-12-12T12:00:00.000Z");
      const created: Equipment = {
        id: `eq_${eqId++}`,
        ...args.data,
        createdAt: now,
        updatedAt: now,
      };
      items.push(created);
      return hydrate(created);
    }
  );

  const updateEquipmentFn = vi.fn(
    async (args: {
      where: { id: string };
      data: Partial<Equipment>;
    }): Promise<EquipmentWithRelations> => {
      const idx = items.findIndex((item) => item.id === args.where.id);
      const current = items[idx]!;
      const updated: Equipment = {
        ...current,
        ...args.data,
        updatedAt: new Date("2026-12-12T12:30:00.000Z"),
      };
      items[idx] = updated;
      return hydrate(updated);
    }
  );

  const deleteEquipmentFn = vi.fn(async (args: { where: { id: string } }) => {
    const idx = items.findIndex((item) => item.id === args.where.id);
    const [removed] = items.splice(idx, 1);
    return removed!;
  });

  const findUniqueCategory = vi.fn(async (args: { where: { id: string } }) =>
    categories.find((c) => c.id === args.where.id) ?? null
  );

  const findUniqueLocation = vi.fn(async (args: { where: { id: string } }) =>
    locations.find((l) => l.id === args.where.id) ?? null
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
        id: `audit_${auditId++}`,
        actorId: args.data.actorId,
        action: args.data.action,
        entityType: args.data.entityType,
        entityId: args.data.entityId,
        metadata: (args.data.metadata ?? null) as Prisma.JsonValue,
        createdAt: new Date("2026-12-12T12:30:00.000Z"),
      };
      auditLogs.push(log);
      return log;
    }
  );

  const txClient = {
    equipment: {
      findUnique: findUniqueEquipment,
      findFirst: findFirstEquipment,
      create: createEquipmentFn,
      update: updateEquipmentFn,
      delete: deleteEquipmentFn,
    },
    category: { findUnique: findUniqueCategory },
    location: { findUnique: findUniqueLocation },
    auditLog: { create: createAuditLog },
  } as unknown as EquipmentTransactionClient;

  const client = {
    equipment: {
      findMany,
      count,
      findUnique: findUniqueEquipment,
    },
    $transaction: vi.fn(
      async <T>(
        callback: (tx: EquipmentTransactionClient) => Promise<T>
      ): Promise<T> => callback(txClient)
    ),
  } as unknown as EquipmentDbClient;

  return {
    client,
    items,
    auditLogs,
    spies: {
      findMany,
      count,
      updateEquipmentFn,
      deleteEquipmentFn,
    },
  };
}

describe("Equipment service (F-03, BR-02, BR-08, BR-09)", () => {
  it("lists active equipment with search, filters, and pagination (excludes archived by default)", async () => {
    const mock = createMockEquipmentClient({ items: [makeEquipment()] });

    const result = await listEquipment(
      {
        search: "  tektronix ",
        status: "AVAILABLE",
        categoryId: CATEGORY_1.id,
        locationId: LOCATION_1.id,
        page: 2,
        pageSize: 10,
      },
      { client: mock.client }
    );

    expect(result.page).toBe(2);
    expect(result.pageSize).toBe(10);
    expect(result.total).toBe(1);
    expect(mock.spies.findMany).toHaveBeenCalledWith({
      where: {
        isArchived: false,
        OR: [
          { assetCode: { contains: "tektronix", mode: "insensitive" } },
          { name: { contains: "tektronix", mode: "insensitive" } },
          { serialNumber: { contains: "tektronix", mode: "insensitive" } },
        ],
        status: "AVAILABLE",
        categoryId: CATEGORY_1.id,
        locationId: LOCATION_1.id,
      },
      include: {
        category: { select: { id: true, name: true, description: true } },
        location: { select: { id: true, name: true, building: true, room: true } },
      },
      orderBy: { createdAt: "desc" },
      skip: 10,
      take: 10,
    });
  });

  it("includes archived items when includeArchived is true", async () => {
    const mock = createMockEquipmentClient();

    await listEquipment(
      { includeArchived: true, page: 1, pageSize: 20 },
      { client: mock.client }
    );

    expect(mock.spies.findMany).toHaveBeenCalledWith(
      expect.objectContaining({ where: {} })
    );
  });

  it("getEquipmentById returns hydrated equipment or throws NotFoundError", async () => {
    const mock = createMockEquipmentClient({ items: [makeEquipment()] });

    const found = await getEquipmentById("eq_1", { client: mock.client });
    expect(found.assetCode).toBe("OSC-001");
    expect(found.category.name).toBe("Oscilloscopes");

    await expect(
      getEquipmentById("missing", { client: mock.client })
    ).rejects.toBeInstanceOf(NotFoundError);
  });

  it("creates equipment with AVAILABLE status, isArchived false, and CREATE_EQUIPMENT audit log", async () => {
    const mock = createMockEquipmentClient();

    const created = await createEquipment(
      "staff_1",
      {
        assetCode: "osc-100",
        name: "Rigol DS1054Z",
        serialNumber: "SN-900",
        description: "4-channel scope",
        categoryId: CATEGORY_1.id,
        locationId: LOCATION_1.id,
      },
      { client: mock.client }
    );

    expect(created.assetCode).toBe("OSC-100");
    expect(created.status).toBe("AVAILABLE");
    expect(created.isArchived).toBe(false);
    expect(mock.auditLogs).toHaveLength(1);
    expect(mock.auditLogs[0]).toMatchObject({
      actorId: "staff_1",
      action: "CREATE_EQUIPMENT",
      entityType: "Equipment",
      entityId: created.id,
    });
  });

  it("throws ConflictError (409) on duplicate assetCode and NotFoundError (404) on invalid category/location", async () => {
    const mock = createMockEquipmentClient({
      items: [makeEquipment({ assetCode: "OSC-001" })],
    });

    await expect(
      createEquipment(
        "staff_1",
        {
          assetCode: "osc-001",
          name: "Duplicate",
          categoryId: CATEGORY_1.id,
          locationId: LOCATION_1.id,
        },
        { client: mock.client }
      )
    ).rejects.toBeInstanceOf(ConflictError);

    await expect(
      createEquipment(
        "staff_1",
        {
          assetCode: "OSC-002",
          name: "Bad Category",
          categoryId: "clxmissingcategory123456",
          locationId: LOCATION_1.id,
        },
        { client: mock.client }
      )
    ).rejects.toBeInstanceOf(NotFoundError);

    await expect(
      createEquipment(
        "staff_1",
        {
          assetCode: "OSC-003",
          name: "Bad Location",
          categoryId: CATEGORY_1.id,
          locationId: "clxmissinglocation123456",
        },
        { client: mock.client }
      )
    ).rejects.toBeInstanceOf(NotFoundError);
  });

  it("updates equipment, writes UPDATE_EQUIPMENT audit log, and blocks status changes while BORROWED", async () => {
    const mock = createMockEquipmentClient({
      items: [
        makeEquipment({ id: "eq_1", status: "AVAILABLE" }),
        makeEquipment({ id: "eq_2", assetCode: "OSC-002", status: "BORROWED" }),
      ],
    });

    const updated = await updateEquipment(
      "staff_1",
      "eq_1",
      { status: "IN_MAINTENANCE", description: "Calibrating probes" },
      { client: mock.client }
    );

    expect(updated.status).toBe("IN_MAINTENANCE");
    expect(mock.auditLogs[0]).toMatchObject({
      actorId: "staff_1",
      action: "UPDATE_EQUIPMENT",
      entityType: "Equipment",
      entityId: "eq_1",
    });

    await expect(
      updateEquipment(
        "staff_1",
        "eq_2",
        { status: "AVAILABLE" },
        { client: mock.client }
      )
    ).rejects.toBeInstanceOf(ConflictError);
  });

  it("blocks archiving BORROWED equipment (BR-02/BR-08) and allows archiving/restoring non-borrowed items with audit logs", async () => {
    const mock = createMockEquipmentClient({
      items: [
        makeEquipment({ id: "eq_borrowed", status: "BORROWED" }),
        makeEquipment({
          id: "eq_avail",
          assetCode: "OSC-002",
          status: "DAMAGED",
        }),
      ],
    });

    await expect(
      archiveEquipment(
        "admin_1",
        "eq_borrowed",
        { isArchived: true },
        { client: mock.client }
      )
    ).rejects.toBeInstanceOf(ConflictError);
    expect(mock.auditLogs).toHaveLength(0);

    const archived = await archiveEquipment(
      "admin_1",
      "eq_avail",
      { isArchived: true },
      { client: mock.client }
    );
    expect(archived.isArchived).toBe(true);
    expect(mock.auditLogs[0]?.action).toBe("ARCHIVE_EQUIPMENT");

    const restored = await archiveEquipment(
      "admin_1",
      "eq_avail",
      { isArchived: false },
      { client: mock.client }
    );
    expect(restored.isArchived).toBe(false);
    expect(mock.auditLogs[1]?.action).toBe("UNARCHIVE_EQUIPMENT");
  });

  it("enforces BR-08 conditional hard-delete (blocks with history, allows with zero history)", async () => {
    const mock = createMockEquipmentClient({
      items: [makeEquipment({ id: "eq_1" })],
    });

    await expect(
      deleteEquipment("admin_1", "eq_1", {
        client: mock.client,
        countBorrowRequestsByEquipment: async () => 1,
        countDamageReportsByEquipment: async () => 0,
      })
    ).rejects.toBeInstanceOf(ConflictError);
    expect(mock.spies.deleteEquipmentFn).not.toHaveBeenCalled();

    const deleted = await deleteEquipment("admin_1", "eq_1", {
      client: mock.client,
      countBorrowRequestsByEquipment: async () => 0,
      countDamageReportsByEquipment: async () => 0,
    });
    expect(deleted.id).toBe("eq_1");
    expect(mock.auditLogs[0]?.action).toBe("DELETE_EQUIPMENT");
  });
});
