import type {
  AuditLog,
  BorrowRequest,
  BorrowStatus,
  Category,
  Equipment,
  EquipmentStatus,
  Location,
  Prisma,
} from "@prisma/client";
import { describe, expect, it, vi } from "vitest";
import {
  ConflictError,
  ForbiddenError,
  NotFoundError,
  ValidationError,
} from "@/lib/errors";
import {
  approveBorrowRequest,
  cancelBorrowRequest,
  createBorrowRequest,
  issueBorrowRequest,
  listBorrowRequests,
  rejectBorrowRequest,
  returnBorrowRequest,
  type BorrowingDbClient,
  type BorrowingTransactionClient,
  type BorrowRequestWithRelations,
  type UserSummary,
} from "@/server/services/borrowing.service";

const FIXED_NOW = new Date("2026-12-12T12:00:00.000Z");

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

const STUDENT_1: UserSummary = {
  id: "student_1",
  name: "Ada Lovelace",
  email: "ada@university.edu",
  role: "STUDENT",
};

const STAFF_1: UserSummary = {
  id: "staff_1",
  name: "Grace Hopper",
  email: "grace@university.edu",
  role: "LAB_ASSISTANT",
};

function makeEquipment(overrides: Partial<Equipment> = {}): Equipment {
  return {
    id: "clx1234567890abcdef123456",
    assetCode: "OSC-001",
    name: "Tektronix Scope",
    serialNumber: "SN-1",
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

function makeBorrowRequest(
  overrides: Partial<BorrowRequest> = {}
): BorrowRequest {
  return {
    id: "borrow_1",
    equipmentId: "clx1234567890abcdef123456",
    studentId: STUDENT_1.id,
    approvedById: null,
    issuedById: null,
    returnedToId: null,
    status: "PENDING",
    purpose: "Circuit testing",
    dueDate: new Date("2026-12-15T12:00:00.000Z"),
    issuedAt: null,
    returnedAt: null,
    returnCondition: null,
    returnNotes: null,
    rejectionReason: null,
    createdAt: FIXED_NOW,
    updatedAt: FIXED_NOW,
    ...overrides,
  };
}

function createMockBorrowingClient(options?: {
  equipment?: Equipment[];
  requests?: BorrowRequest[];
}) {
  const equipmentList: Equipment[] = (options?.equipment ?? [makeEquipment()]).map(
    (e) => ({ ...e })
  );
  const requests: BorrowRequest[] = (options?.requests ?? []).map((r) => ({
    ...r,
  }));
  const auditLogs: AuditLog[] = [];
  let reqCounter = requests.length + 1;
  let auditCounter = 1;

  const hydrate = (req: BorrowRequest): BorrowRequestWithRelations => {
    const eq =
      equipmentList.find((e) => e.id === req.equipmentId) ?? makeEquipment();
    return {
      ...req,
      equipment: { ...eq, category: CATEGORY, location: LOCATION },
      student: STUDENT_1,
      approvedBy: req.approvedById ? STAFF_1 : null,
      issuedBy: req.issuedById ? STAFF_1 : null,
      returnedTo: req.returnedToId ? STAFF_1 : null,
    };
  };

  const findMany = vi.fn(async () => requests.map(hydrate));
  const count = vi.fn(async () => requests.length);

  const findUniqueEquipment = vi.fn(async (args: { where: { id: string } }) =>
    equipmentList.find((e) => e.id === args.where.id) ?? null
  );

  const updateEquipment = vi.fn(
    async (args: {
      where: { id: string };
      data: { status?: EquipmentStatus };
    }) => {
      const idx = equipmentList.findIndex((e) => e.id === args.where.id);
      const current = equipmentList[idx]!;
      const updated: Equipment = {
        ...current,
        ...(args.data.status !== undefined ? { status: args.data.status } : {}),
      };
      equipmentList[idx] = updated;
      return updated;
    }
  );

  const findUniqueBorrow = vi.fn(
    async (args: { where: { id: string }; include?: { equipment?: boolean } }) => {
      const found = requests.find((r) => r.id === args.where.id);
      if (!found) {
        return null;
      }
      if (args.include?.equipment) {
        const eq =
          equipmentList.find((e) => e.id === found.equipmentId) ??
          makeEquipment();
        return { ...found, equipment: eq };
      }
      return found;
    }
  );

  const findFirstBorrow = vi.fn(
    async (args: {
      where: {
        equipmentId?: string;
        studentId?: string;
        status?: BorrowStatus | { in: BorrowStatus[] };
        NOT?: { id: string };
      };
    }) => {
      return (
        requests.find((r) => {
          if (
            args.where.equipmentId !== undefined &&
            r.equipmentId !== args.where.equipmentId
          ) {
            return false;
          }
          if (
            args.where.studentId !== undefined &&
            r.studentId !== args.where.studentId
          ) {
            return false;
          }
          if (args.where.NOT?.id !== undefined && r.id === args.where.NOT.id) {
            return false;
          }
          if (args.where.status !== undefined) {
            if (typeof args.where.status === "string") {
              if (r.status !== args.where.status) {
                return false;
              }
            } else if (!args.where.status.in.includes(r.status)) {
              return false;
            }
          }
          return true;
        }) ?? null
      );
    }
  );

  const createBorrow = vi.fn(
    async (args: {
      data: {
        equipmentId: string;
        studentId: string;
        status: BorrowStatus;
        purpose: string | null;
        dueDate: Date;
      };
    }): Promise<BorrowRequestWithRelations> => {
      const created: BorrowRequest = {
        id: `borrow_${reqCounter++}`,
        equipmentId: args.data.equipmentId,
        studentId: args.data.studentId,
        approvedById: null,
        issuedById: null,
        returnedToId: null,
        status: args.data.status,
        purpose: args.data.purpose,
        dueDate: args.data.dueDate,
        issuedAt: null,
        returnedAt: null,
        returnCondition: null,
        returnNotes: null,
        rejectionReason: null,
        createdAt: FIXED_NOW,
        updatedAt: FIXED_NOW,
      };
      requests.push(created);
      return hydrate(created);
    }
  );

  const updateBorrow = vi.fn(
    async (args: {
      where: { id: string };
      data: Partial<BorrowRequest>;
    }): Promise<BorrowRequestWithRelations> => {
      const idx = requests.findIndex((r) => r.id === args.where.id);
      const current = requests[idx]!;
      const updated: BorrowRequest = {
        ...current,
        ...args.data,
        updatedAt: FIXED_NOW,
      };
      requests[idx] = updated;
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
    borrowRequest: {
      findUnique: findUniqueBorrow,
      findFirst: findFirstBorrow,
      create: createBorrow,
      update: updateBorrow,
    },
    auditLog: { create: createAuditLog },
  } as unknown as BorrowingTransactionClient;

  const client = {
    borrowRequest: { findMany, count },
    $transaction: vi.fn(
      async <T>(
        callback: (tx: BorrowingTransactionClient) => Promise<T>
      ): Promise<T> => callback(txClient)
    ),
  } as unknown as BorrowingDbClient;

  return {
    client,
    equipmentList,
    requests,
    auditLogs,
    spies: { findMany, updateEquipment },
  };
}

describe("listBorrowRequests RBAC scoping", () => {
  it("forces studentId = actor.id for STUDENT callers regardless of filter", async () => {
    const mock = createMockBorrowingClient();

    await listBorrowRequests(
      { id: "student_1", role: "STUDENT" },
      { studentId: "other_student", page: 1, pageSize: 20 },
      { client: mock.client, now: () => FIXED_NOW }
    );

    expect(mock.spies.findMany).toHaveBeenCalledWith(
      expect.objectContaining({
        where: { studentId: "student_1" },
      })
    );
  });

  it("allows staff to filter by overdueOnly (status ISSUED & dueDate < now)", async () => {
    const mock = createMockBorrowingClient();

    await listBorrowRequests(
      { id: "staff_1", role: "LAB_ASSISTANT" },
      { overdueOnly: true, page: 1, pageSize: 20 },
      { client: mock.client, now: () => FIXED_NOW }
    );

    expect(mock.spies.findMany).toHaveBeenCalledWith(
      expect.objectContaining({
        where: {
          status: "ISSUED",
          dueDate: { lt: FIXED_NOW },
        },
      })
    );
  });
});

describe("createBorrowRequest (BR-02, BR-04, BR-05, BR-09)", () => {
  const validDue = new Date("2026-12-16T12:00:00.000Z");

  it("creates a PENDING request and writes CREATE_BORROW_REQUEST audit log", async () => {
    const mock = createMockBorrowingClient();

    const created = await createBorrowRequest(
      "student_1",
      {
        equipmentId: "clx1234567890abcdef123456",
        dueDate: validDue,
        purpose: "Oscilloscope lab",
      },
      { client: mock.client, now: () => FIXED_NOW }
    );

    expect(created.status).toBe("PENDING");
    expect(mock.auditLogs[0]).toMatchObject({
      actorId: "student_1",
      action: "CREATE_BORROW_REQUEST",
      entityType: "BorrowRequest",
      entityId: created.id,
    });
  });

  it("enforces BR-04 7-day loan window and BR-02 availability/archive guard", async () => {
    const mock = createMockBorrowingClient({
      equipment: [
        makeEquipment({ id: "eq_archived", isArchived: true }),
        makeEquipment({ id: "eq_damaged", status: "DAMAGED" }),
      ],
    });

    await expect(
      createBorrowRequest(
        "student_1",
        {
          equipmentId: "eq_archived",
          dueDate: new Date("2026-12-25T12:00:00.000Z"),
        },
        { client: mock.client, now: () => FIXED_NOW }
      )
    ).rejects.toBeInstanceOf(ValidationError);

    await expect(
      createBorrowRequest(
        "student_1",
        { equipmentId: "eq_archived", dueDate: validDue },
        { client: mock.client, now: () => FIXED_NOW }
      )
    ).rejects.toBeInstanceOf(ConflictError);

    await expect(
      createBorrowRequest(
        "student_1",
        { equipmentId: "eq_damaged", dueDate: validDue },
        { client: mock.client, now: () => FIXED_NOW }
      )
    ).rejects.toBeInstanceOf(ConflictError);
  });

  it("enforces BR-05 duplicate active request guard for the same student and item", async () => {
    const mock = createMockBorrowingClient({
      requests: [makeBorrowRequest({ status: "PENDING" })],
    });

    await expect(
      createBorrowRequest(
        "student_1",
        { equipmentId: "clx1234567890abcdef123456", dueDate: validDue },
        { client: mock.client, now: () => FIXED_NOW }
      )
    ).rejects.toBeInstanceOf(ConflictError);
  });
});

describe("cancelBorrowRequest (BR-05, BR-09)", () => {
  it("allows owner to cancel PENDING request, blocks non-owner (403) and non-PENDING (409)", async () => {
    const mock = createMockBorrowingClient({
      requests: [
        makeBorrowRequest({ id: "b_pending", status: "PENDING" }),
        makeBorrowRequest({ id: "b_approved", status: "APPROVED" }),
      ],
    });

    await expect(
      cancelBorrowRequest("other_student", "b_pending", { client: mock.client })
    ).rejects.toBeInstanceOf(ForbiddenError);

    await expect(
      cancelBorrowRequest("student_1", "b_approved", { client: mock.client })
    ).rejects.toBeInstanceOf(ConflictError);

    const cancelled = await cancelBorrowRequest("student_1", "b_pending", {
      client: mock.client,
    });
    expect(cancelled.status).toBe("CANCELLED");
    expect(mock.auditLogs[0]?.action).toBe("CANCEL_BORROW_REQUEST");
  });
});

describe("approveBorrowRequest & rejectBorrowRequest (BR-02, BR-03, BR-09)", () => {
  it("approves PENDING request and blocks concurrent second approval (BR-03)", async () => {
    const mock = createMockBorrowingClient({
      requests: [
        makeBorrowRequest({ id: "b_1", status: "PENDING" }),
        makeBorrowRequest({
          id: "b_2",
          studentId: "student_2",
          status: "PENDING",
        }),
      ],
    });

    const approved = await approveBorrowRequest("staff_1", "b_1", {
      client: mock.client,
    });
    expect(approved.status).toBe("APPROVED");
    expect(approved.approvedById).toBe("staff_1");
    expect(mock.auditLogs[0]?.action).toBe("APPROVE_BORROW_REQUEST");

    await expect(
      approveBorrowRequest("staff_1", "b_2", { client: mock.client })
    ).rejects.toBeInstanceOf(ConflictError);
  });

  it("rejects PENDING request with reason and audit log", async () => {
    const mock = createMockBorrowingClient({
      requests: [makeBorrowRequest({ id: "b_1", status: "PENDING" })],
    });

    const rejected = await rejectBorrowRequest(
      "staff_1",
      "b_1",
      { rejectionReason: "Reserved for practical exam" },
      { client: mock.client }
    );

    expect(rejected.status).toBe("REJECTED");
    expect(rejected.rejectionReason).toBe("Reserved for practical exam");
    expect(mock.auditLogs[0]?.action).toBe("REJECT_BORROW_REQUEST");
  });
});

describe("issueBorrowRequest & returnBorrowRequest (BR-06, BR-09)", () => {
  it("issues APPROVED request, sets Equipment to BORROWED, and writes ISSUE_EQUIPMENT audit log", async () => {
    const mock = createMockBorrowingClient({
      requests: [makeBorrowRequest({ id: "b_1", status: "APPROVED" })],
    });

    const issued = await issueBorrowRequest("staff_1", "b_1", {
      client: mock.client,
      now: () => FIXED_NOW,
    });

    expect(issued.status).toBe("ISSUED");
    expect(issued.issuedById).toBe("staff_1");
    expect(issued.issuedAt).toEqual(FIXED_NOW);
    expect(mock.equipmentList[0]?.status).toBe("BORROWED");
    expect(mock.auditLogs[0]?.action).toBe("ISSUE_EQUIPMENT");
  });

  it("returns ISSUED item in GOOD condition -> Equipment AVAILABLE", async () => {
    const mock = createMockBorrowingClient({
      equipment: [makeEquipment({ status: "BORROWED" })],
      requests: [makeBorrowRequest({ id: "b_1", status: "ISSUED" })],
    });

    const returned = await returnBorrowRequest(
      "staff_1",
      "b_1",
      { returnCondition: "GOOD", returnNotes: "Returned intact" },
      { client: mock.client, now: () => FIXED_NOW }
    );

    expect(returned.status).toBe("RETURNED");
    expect(returned.returnCondition).toBe("GOOD");
    expect(mock.equipmentList[0]?.status).toBe("AVAILABLE");
    expect(mock.auditLogs[0]?.action).toBe("RETURN_EQUIPMENT");
  });

  it("returns ISSUED item in DAMAGED condition -> Equipment DAMAGED and triggers onDamagedReturn hook", async () => {
    const mock = createMockBorrowingClient({
      equipment: [makeEquipment({ status: "BORROWED" })],
      requests: [makeBorrowRequest({ id: "b_1", status: "ISSUED" })],
    });
    const onDamagedReturn = vi.fn(async () => undefined);

    const returned = await returnBorrowRequest(
      "staff_1",
      "b_1",
      { returnCondition: "DAMAGED", returnNotes: "Cracked LCD display" },
      { client: mock.client, now: () => FIXED_NOW, onDamagedReturn }
    );

    expect(returned.status).toBe("RETURNED");
    expect(returned.returnCondition).toBe("DAMAGED");
    expect(mock.equipmentList[0]?.status).toBe("DAMAGED");
    expect(onDamagedReturn).toHaveBeenCalledTimes(1);
    expect(mock.auditLogs[0]?.action).toBe("RETURN_EQUIPMENT");
  });

  it("throws NotFoundError / ConflictError on invalid issue or return states", async () => {
    const mock = createMockBorrowingClient({
      requests: [makeBorrowRequest({ id: "b_pending", status: "PENDING" })],
    });

    await expect(
      issueBorrowRequest("staff_1", "missing", { client: mock.client })
    ).rejects.toBeInstanceOf(NotFoundError);

    await expect(
      issueBorrowRequest("staff_1", "b_pending", { client: mock.client })
    ).rejects.toBeInstanceOf(ConflictError);

    await expect(
      returnBorrowRequest(
        "staff_1",
        "b_pending",
        { returnCondition: "GOOD" },
        { client: mock.client }
      )
    ).rejects.toBeInstanceOf(ConflictError);
  });
});
