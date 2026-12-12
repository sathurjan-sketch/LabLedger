import type {
  AuditLog,
  BorrowRequest,
  Category,
  DamageReport,
  DamageStatus,
  Equipment,
  Location,
  Prisma,
} from "@prisma/client";
import { describe, expect, it, vi } from "vitest";
import { ConflictError, NotFoundError } from "@/lib/errors";
import {
  returnBorrowRequest,
  type BorrowingDbClient,
  type BorrowingTransactionClient,
  type BorrowRequestWithRelations,
} from "@/server/services/borrowing.service";
import {
  createDamageReport,
  listDamageReports,
  resolveDamageReport,
  verifyDamageReport,
  type DamageReportUserSummary,
  type DamageReportWithRelations,
  type MaintenanceDbClient,
  type MaintenanceTransactionClient,
} from "@/server/services/maintenance.service";

const FIXED_NOW = new Date("2026-12-12T10:00:00.000Z");
const EQUIPMENT_ID = "clx1234567890abcdef123456";

const CATEGORY: Category = {
  id: "cat_1",
  name: "Oscilloscopes",
  description: null,
  createdAt: FIXED_NOW,
  updatedAt: FIXED_NOW,
};

const LOCATION: Location = {
  id: "loc_1",
  name: "Lab A",
  building: "Engineering Hall",
  room: "201",
  createdAt: FIXED_NOW,
  updatedAt: FIXED_NOW,
};

const STUDENT_USER: DamageReportUserSummary = {
  id: "student_1",
  name: "Ada Student",
  email: "ada@university.edu",
  role: "STUDENT",
};

const STAFF_USER: DamageReportUserSummary = {
  id: "staff_1",
  name: "Bob Assistant",
  email: "bob@university.edu",
  role: "LAB_ASSISTANT",
};

function makeEquipment(overrides: Partial<Equipment> = {}): Equipment {
  return {
    id: EQUIPMENT_ID,
    assetCode: "OSC-001",
    name: "Tektronix Scope",
    serialNumber: "SN-100",
    description: null,
    status: "AVAILABLE",
    isArchived: false,
    categoryId: CATEGORY.id,
    locationId: LOCATION.id,
    createdAt: FIXED_NOW,
    updatedAt: FIXED_NOW,
    ...overrides,
  };
}

function makeReport(overrides: Partial<DamageReport> = {}): DamageReport {
  return {
    id: "rep_1",
    equipmentId: EQUIPMENT_ID,
    reportedById: STUDENT_USER.id,
    verifiedById: null,
    description: "Channel 1 BNC connector is loose.",
    status: "PENDING_VERIFICATION",
    repairNotes: null,
    resolvedAt: null,
    createdAt: FIXED_NOW,
    updatedAt: FIXED_NOW,
    ...overrides,
  };
}

function createMockMaintenanceClient(initial?: {
  equipment?: Equipment[];
  reports?: DamageReport[];
}) {
  const equipmentList: Equipment[] = initial?.equipment
    ? [...initial.equipment]
    : [makeEquipment()];
  const reports: DamageReport[] = initial?.reports ? [...initial.reports] : [];
  const auditLogs: AuditLog[] = [];
  let reportCounter = 1;
  let auditCounter = 1;

  function hydrate(report: DamageReport): DamageReportWithRelations {
    const eq =
      equipmentList.find((e) => e.id === report.equipmentId) ?? makeEquipment();
    return {
      ...report,
      equipment: {
        ...eq,
        category: CATEGORY,
        location: LOCATION,
      },
      reportedBy:
        report.reportedById === STAFF_USER.id ? STAFF_USER : STUDENT_USER,
      verifiedBy: report.verifiedById ? STAFF_USER : null,
    };
  }

  const findMany = vi.fn(
    async (args: {
      where?: Prisma.DamageReportWhereInput;
      skip?: number;
      take?: number;
    }): Promise<DamageReportWithRelations[]> => {
      const filtered = reports.filter((r) => {
        const w = args.where;
        if (!w) return true;
        if (typeof w.reportedById === "string" && r.reportedById !== w.reportedById) {
          return false;
        }
        if (typeof w.equipmentId === "string" && r.equipmentId !== w.equipmentId) {
          return false;
        }
        if (typeof w.status === "string" && r.status !== w.status) {
          return false;
        }
        return true;
      });
      const start = args.skip ?? 0;
      const end = args.take !== undefined ? start + args.take : undefined;
      return filtered.slice(start, end).map(hydrate);
    }
  );

  const count = vi.fn(
    async (args?: { where?: Prisma.DamageReportWhereInput }): Promise<number> => {
      const w = args?.where;
      return reports.filter((r) => {
        if (!w) return true;
        if (typeof w.equipmentId === "string" && r.equipmentId !== w.equipmentId) {
          return false;
        }
        if (typeof w.reportedById === "string" && r.reportedById !== w.reportedById) {
          return false;
        }
        if (
          w.id &&
          typeof w.id === "object" &&
          "not" in w.id &&
          r.id === w.id.not
        ) {
          return false;
        }
        if (typeof w.status === "string" && r.status !== w.status) {
          return false;
        }
        if (
          w.status &&
          typeof w.status === "object" &&
          "in" in w.status &&
          Array.isArray(w.status.in) &&
          !w.status.in.includes(r.status)
        ) {
          return false;
        }
        return true;
      }).length;
    }
  );

  const findUniqueEquipment = vi.fn(
    async (args: { where: { id: string } }): Promise<Equipment | null> =>
      equipmentList.find((e) => e.id === args.where.id) ?? null
  );

  const updateEquipment = vi.fn(
    async (args: {
      where: { id: string };
      data: Partial<Equipment>;
    }): Promise<Equipment> => {
      const idx = equipmentList.findIndex((e) => e.id === args.where.id);
      const updated: Equipment = {
        ...equipmentList[idx]!,
        ...args.data,
        updatedAt: FIXED_NOW,
      };
      equipmentList[idx] = updated;
      return updated;
    }
  );

  const findUniqueReport = vi.fn(
    async (args: {
      where: { id: string };
      include?: { equipment?: boolean };
    }) => {
      const found = reports.find((r) => r.id === args.where.id);
      if (!found) return null;
      if (args.include?.equipment) {
        const eq =
          equipmentList.find((e) => e.id === found.equipmentId) ??
          makeEquipment();
        return { ...found, equipment: eq };
      }
      return found;
    }
  );

  const createReport = vi.fn(
    async (args: {
      data: {
        equipmentId: string;
        reportedById: string;
        verifiedById: string | null;
        description: string;
        status: DamageStatus;
      };
    }): Promise<DamageReportWithRelations> => {
      const created: DamageReport = {
        id: `rep_new_${reportCounter++}`,
        equipmentId: args.data.equipmentId,
        reportedById: args.data.reportedById,
        verifiedById: args.data.verifiedById,
        description: args.data.description,
        status: args.data.status,
        repairNotes: null,
        resolvedAt: null,
        createdAt: FIXED_NOW,
        updatedAt: FIXED_NOW,
      };
      reports.push(created);
      return hydrate(created);
    }
  );

  const updateReport = vi.fn(
    async (args: {
      where: { id: string };
      data: Partial<DamageReport>;
    }): Promise<DamageReportWithRelations> => {
      const idx = reports.findIndex((r) => r.id === args.where.id);
      const updated: DamageReport = {
        ...reports[idx]!,
        ...args.data,
        updatedAt: FIXED_NOW,
      };
      reports[idx] = updated;
      return hydrate(updated);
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
        createdAt: FIXED_NOW,
      };
      auditLogs.push(log);
      return log;
    }
  );

  const txClient = {
    equipment: {
      findUnique: findUniqueEquipment,
      update: updateEquipment,
    },
    damageReport: {
      findUnique: findUniqueReport,
      create: createReport,
      update: updateReport,
      count,
    },
    auditLog: { create: createAuditLog },
  } as unknown as MaintenanceTransactionClient;

  const client = {
    damageReport: { findMany, count },
    $transaction: vi.fn(
      async <T>(
        callback: (tx: MaintenanceTransactionClient) => Promise<T>
      ): Promise<T> => callback(txClient)
    ),
  } as unknown as MaintenanceDbClient;

  return {
    client,
    equipmentList,
    reports,
    auditLogs,
    spies: { findMany, updateEquipment },
  };
}

describe("listDamageReports RBAC scoping", () => {
  it("forces reportedById = actor.id for STUDENT callers regardless of filter", async () => {
    const mock = createMockMaintenanceClient({
      reports: [
        makeReport({ id: "rep_1", reportedById: "student_1" }),
        makeReport({ id: "rep_2", reportedById: "other_student" }),
      ],
    });

    const result = await listDamageReports(
      { id: "student_1", role: "STUDENT" },
      { reportedById: "other_student", page: 1, pageSize: 20 },
      { client: mock.client }
    );

    expect(mock.spies.findMany).toHaveBeenCalledWith(
      expect.objectContaining({
        where: { reportedById: "student_1" },
      })
    );
    expect(result.items).toHaveLength(1);
    expect(result.total).toBe(1);
  });

  it("allows staff to query all reports with status, equipmentId, and reportedById filters", async () => {
    const mock = createMockMaintenanceClient({
      reports: [
        makeReport({ id: "rep_1", status: "PENDING_VERIFICATION" }),
        makeReport({ id: "rep_2", status: "VERIFIED", reportedById: "staff_1" }),
      ],
    });

    const result = await listDamageReports(
      { id: "staff_1", role: "LAB_ASSISTANT" },
      {
        status: "VERIFIED",
        equipmentId: EQUIPMENT_ID,
        reportedById: "staff_1",
        page: 1,
        pageSize: 20,
      },
      { client: mock.client }
    );

    expect(mock.spies.findMany).toHaveBeenCalledWith(
      expect.objectContaining({
        where: {
          status: "VERIFIED",
          equipmentId: EQUIPMENT_ID,
          reportedById: "staff_1",
        },
      })
    );
    expect(result.items).toHaveLength(1);
    expect(result.items[0]?.id).toBe("rep_2");
  });
});

describe("createDamageReport (BR-07, BR-09)", () => {
  it("creates PENDING_VERIFICATION report for STUDENT without changing Equipment status", async () => {
    const mock = createMockMaintenanceClient();

    const created = await createDamageReport(
      { id: "student_1", role: "STUDENT" },
      { equipmentId: EQUIPMENT_ID, description: "Screen flickers on startup." },
      { client: mock.client }
    );

    expect(created.status).toBe("PENDING_VERIFICATION");
    expect(created.verifiedById).toBeNull();
    expect(mock.equipmentList[0]?.status).toBe("AVAILABLE");
    expect(mock.spies.updateEquipment).not.toHaveBeenCalled();
    expect(mock.auditLogs[0]).toMatchObject({
      actorId: "student_1",
      action: "REPORT_DAMAGE",
      entityType: "DamageReport",
      entityId: created.id,
    });
  });

  it("creates VERIFIED report for LAB_ASSISTANT and marks AVAILABLE equipment as DAMAGED", async () => {
    const mock = createMockMaintenanceClient();

    const created = await createDamageReport(
      { id: "staff_1", role: "LAB_ASSISTANT" },
      { equipmentId: EQUIPMENT_ID, description: "Power supply fuse blown." },
      { client: mock.client }
    );

    expect(created.status).toBe("VERIFIED");
    expect(created.verifiedById).toBe("staff_1");
    expect(mock.equipmentList[0]?.status).toBe("DAMAGED");
    expect(mock.auditLogs[0]).toMatchObject({
      actorId: "staff_1",
      action: "REPORT_DAMAGE",
      entityType: "DamageReport",
      entityId: created.id,
    });
  });

  it("does not overwrite BORROWED equipment status when staff submits a report", async () => {
    const mock = createMockMaintenanceClient({
      equipment: [makeEquipment({ status: "BORROWED" })],
    });

    const created = await createDamageReport(
      { id: "staff_1", role: "ADMIN" },
      { equipmentId: EQUIPMENT_ID, description: "Reported probe damage." },
      { client: mock.client }
    );

    expect(created.status).toBe("VERIFIED");
    expect(mock.equipmentList[0]?.status).toBe("BORROWED");
    expect(mock.spies.updateEquipment).not.toHaveBeenCalled();
  });

  it("throws NotFoundError for missing equipment and ConflictError for archived equipment", async () => {
    const mock = createMockMaintenanceClient({
      equipment: [makeEquipment({ id: "eq_archived", isArchived: true })],
    });

    await expect(
      createDamageReport(
        { id: "student_1", role: "STUDENT" },
        { equipmentId: "eq_missing", description: "Cracked chassis." },
        { client: mock.client }
      )
    ).rejects.toBeInstanceOf(NotFoundError);

    await expect(
      createDamageReport(
        { id: "student_1", role: "STUDENT" },
        { equipmentId: "eq_archived", description: "Cracked chassis." },
        { client: mock.client }
      )
    ).rejects.toBeInstanceOf(ConflictError);
  });
});

describe("verifyDamageReport (BR-07, BR-09)", () => {
  it("transitions report to VERIFIED and equipment to DAMAGED with VERIFY_DAMAGE_REPORT audit log", async () => {
    const mock = createMockMaintenanceClient({
      reports: [makeReport({ id: "rep_1", status: "PENDING_VERIFICATION" })],
    });

    const updated = await verifyDamageReport(
      "staff_1",
      "rep_1",
      { targetStatus: "DAMAGED", repairNotes: "Confirmed cracked probe." },
      { client: mock.client }
    );

    expect(updated.status).toBe("VERIFIED");
    expect(updated.verifiedById).toBe("staff_1");
    expect(updated.repairNotes).toBe("Confirmed cracked probe.");
    expect(mock.equipmentList[0]?.status).toBe("DAMAGED");
    expect(mock.auditLogs[0]).toMatchObject({
      actorId: "staff_1",
      action: "VERIFY_DAMAGE_REPORT",
      entityType: "DamageReport",
      entityId: "rep_1",
    });
  });

  it("transitions report to IN_REPAIR and equipment to IN_MAINTENANCE", async () => {
    const mock = createMockMaintenanceClient({
      equipment: [makeEquipment({ status: "DAMAGED" })],
      reports: [makeReport({ id: "rep_1", status: "VERIFIED" })],
    });

    const updated = await verifyDamageReport(
      "staff_1",
      "rep_1",
      { targetStatus: "IN_MAINTENANCE", repairNotes: "Sent to electronics bench." },
      { client: mock.client }
    );

    expect(updated.status).toBe("IN_REPAIR");
    expect(mock.equipmentList[0]?.status).toBe("IN_MAINTENANCE");
  });

  it("rejects missing, already RESOLVED, or BORROWED equipment reports", async () => {
    const mock = createMockMaintenanceClient({
      equipment: [
        makeEquipment({ id: EQUIPMENT_ID, status: "AVAILABLE" }),
        makeEquipment({ id: "eq_borrowed", status: "BORROWED" }),
      ],
      reports: [
        makeReport({ id: "rep_resolved", status: "RESOLVED" }),
        makeReport({
          id: "rep_borrowed",
          equipmentId: "eq_borrowed",
          status: "PENDING_VERIFICATION",
        }),
      ],
    });

    await expect(
      verifyDamageReport(
        "staff_1",
        "rep_missing",
        { targetStatus: "DAMAGED" },
        { client: mock.client }
      )
    ).rejects.toBeInstanceOf(NotFoundError);

    await expect(
      verifyDamageReport(
        "staff_1",
        "rep_resolved",
        { targetStatus: "DAMAGED" },
        { client: mock.client }
      )
    ).rejects.toBeInstanceOf(ConflictError);

    await expect(
      verifyDamageReport(
        "staff_1",
        "rep_borrowed",
        { targetStatus: "IN_MAINTENANCE" },
        { client: mock.client }
      )
    ).rejects.toBeInstanceOf(ConflictError);
  });
});

describe("resolveDamageReport (BR-07, BR-09)", () => {
  it("marks report RESOLVED, sets resolvedAt, restores Equipment to AVAILABLE when no other open reports exist", async () => {
    const mock = createMockMaintenanceClient({
      equipment: [makeEquipment({ status: "IN_MAINTENANCE" })],
      reports: [
        makeReport({
          id: "rep_1",
          status: "IN_REPAIR",
          verifiedById: "staff_1",
        }),
      ],
    });

    const resolved = await resolveDamageReport(
      "staff_1",
      "rep_1",
      { repairNotes: "Replaced BNC connector and recalibrated." },
      { client: mock.client, now: () => FIXED_NOW }
    );

    expect(resolved.status).toBe("RESOLVED");
    expect(resolved.resolvedAt).toEqual(FIXED_NOW);
    expect(resolved.repairNotes).toBe(
      "Replaced BNC connector and recalibrated."
    );
    expect(mock.equipmentList[0]?.status).toBe("AVAILABLE");
    expect(mock.auditLogs[0]).toMatchObject({
      actorId: "staff_1",
      action: "RESOLVE_DAMAGE_REPORT",
      entityType: "DamageReport",
      entityId: "rep_1",
    });
  });

  it("keeps Equipment status unchanged when another open damage report remains", async () => {
    const mock = createMockMaintenanceClient({
      equipment: [makeEquipment({ status: "DAMAGED" })],
      reports: [
        makeReport({ id: "rep_1", status: "IN_REPAIR", verifiedById: "staff_1" }),
        makeReport({ id: "rep_2", status: "VERIFIED", verifiedById: "staff_1" }),
      ],
    });

    const resolved = await resolveDamageReport(
      "staff_1",
      "rep_1",
      { repairNotes: "Fixed probe cable." },
      { client: mock.client, now: () => FIXED_NOW }
    );

    expect(resolved.status).toBe("RESOLVED");
    expect(mock.equipmentList[0]?.status).toBe("DAMAGED");
    expect(mock.spies.updateEquipment).not.toHaveBeenCalled();
  });

  it("throws NotFoundError when missing and ConflictError when already RESOLVED", async () => {
    const mock = createMockMaintenanceClient({
      reports: [makeReport({ id: "rep_done", status: "RESOLVED" })],
    });

    await expect(
      resolveDamageReport(
        "staff_1",
        "rep_missing",
        { repairNotes: "Fixed" },
        { client: mock.client }
      )
    ).rejects.toBeInstanceOf(NotFoundError);

    await expect(
      resolveDamageReport(
        "staff_1",
        "rep_done",
        { repairNotes: "Fixed again" },
        { client: mock.client }
      )
    ).rejects.toBeInstanceOf(ConflictError);
  });
});

describe("borrowing.service default damaged-return DamageReport creation", () => {
  it("automatically creates a VERIFIED DamageReport and audit logs inside returnBorrowRequest transaction", async () => {
    const equipment = makeEquipment({ status: "BORROWED" });
    const borrow: BorrowRequest = {
      id: "borrow_1",
      equipmentId: EQUIPMENT_ID,
      studentId: STUDENT_USER.id,
      approvedById: STAFF_USER.id,
      issuedById: STAFF_USER.id,
      returnedToId: null,
      status: "ISSUED",
      purpose: "Lab 3",
      dueDate: new Date("2026-12-15T10:00:00.000Z"),
      issuedAt: FIXED_NOW,
      returnedAt: null,
      returnCondition: null,
      returnNotes: null,
      rejectionReason: null,
      createdAt: FIXED_NOW,
      updatedAt: FIXED_NOW,
    };

    const createdReports: DamageReport[] = [];
    const auditLogs: AuditLog[] = [];
    let auditCounter = 1;

    const txClient = {
      equipment: {
        findUnique: vi.fn(async () => equipment),
        update: vi.fn(async (args: { data: Partial<Equipment> }) => {
          Object.assign(equipment, args.data);
          return equipment;
        }),
      },
      borrowRequest: {
        findUnique: vi.fn(async () => ({ ...borrow, equipment })),
        update: vi.fn(
          async (args: {
            data: Partial<BorrowRequest>;
          }): Promise<BorrowRequestWithRelations> => {
            Object.assign(borrow, args.data);
            return {
              ...borrow,
              equipment: { ...equipment, category: CATEGORY, location: LOCATION },
              student: STUDENT_USER,
              approvedBy: STAFF_USER,
              issuedBy: STAFF_USER,
              returnedTo: STAFF_USER,
            };
          }
        ),
      },
      damageReport: {
        create: vi.fn(
          async (args: {
            data: {
              equipmentId: string;
              reportedById: string;
              verifiedById: string | null;
              description: string;
              status: DamageStatus;
            };
          }): Promise<DamageReport> => {
            const report: DamageReport = {
              id: "rep_from_return_1",
              equipmentId: args.data.equipmentId,
              reportedById: args.data.reportedById,
              verifiedById: args.data.verifiedById,
              description: args.data.description,
              status: args.data.status,
              repairNotes: null,
              resolvedAt: null,
              createdAt: FIXED_NOW,
              updatedAt: FIXED_NOW,
            };
            createdReports.push(report);
            return report;
          }
        ),
      },
      auditLog: {
        create: vi.fn(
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
              createdAt: FIXED_NOW,
            };
            auditLogs.push(log);
            return log;
          }
        ),
      },
    } as unknown as BorrowingTransactionClient;

    const client = {
      borrowRequest: { findMany: vi.fn(), count: vi.fn() },
      $transaction: vi.fn(
        async <T>(
          callback: (tx: BorrowingTransactionClient) => Promise<T>
        ): Promise<T> => callback(txClient)
      ),
    } as unknown as BorrowingDbClient;

    const returned = await returnBorrowRequest(
      STAFF_USER.id,
      borrow.id,
      {
        returnCondition: "DAMAGED",
        returnNotes: "Probe tip snapped during lab test.",
      },
      { client, now: () => FIXED_NOW }
    );

    expect(returned.status).toBe("RETURNED");
    expect(equipment.status).toBe("DAMAGED");
    expect(createdReports).toHaveLength(1);
    expect(createdReports[0]).toMatchObject({
      equipmentId: EQUIPMENT_ID,
      reportedById: STUDENT_USER.id,
      verifiedById: STAFF_USER.id,
      description: "Probe tip snapped during lab test.",
      status: "VERIFIED",
    });
    expect(auditLogs.map((l) => l.action)).toEqual([
      "REPORT_DAMAGE",
      "RETURN_EQUIPMENT",
    ]);
  });
});
