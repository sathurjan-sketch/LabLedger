import type {
  BorrowRequest,
  Category,
  Equipment,
  EquipmentStatus,
  Location,
  Prisma,
  Role,
} from "@prisma/client";
import { db } from "@/lib/db";
import {
  ConflictError,
  ForbiddenError,
  NotFoundError,
  ValidationError,
} from "@/lib/errors";
import { isUniqueConstraintError } from "@/lib/prisma-errors";
import {
  MAX_BORROW_WINDOW_MS,
  type BorrowFilterInput,
  type CreateBorrowRequestInput,
  type RejectBorrowRequestInput,
  type ReturnBorrowRequestInput,
} from "@/lib/validations/borrowing.schema";
import {
  recordAuditLog,
  type AuditDbClient,
} from "@/server/services/audit.service";

export interface UserSummary {
  id: string;
  name: string;
  email: string;
  role: Role;
}

export type BorrowEquipmentSummary = Pick<
  Equipment,
  | "id"
  | "assetCode"
  | "name"
  | "status"
  | "isArchived"
  | "categoryId"
  | "locationId"
> & {
  category: Pick<Category, "id" | "name">;
  location: Pick<Location, "id" | "name" | "building" | "room">;
};

export type BorrowRequestWithRelations = BorrowRequest & {
  equipment: BorrowEquipmentSummary;
  student: UserSummary;
  approvedBy: UserSummary | null;
  issuedBy: UserSummary | null;
  returnedTo: UserSummary | null;
};

export interface ListBorrowRequestsResult {
  items: BorrowRequestWithRelations[];
  total: number;
  page: number;
  pageSize: number;
}

export type BorrowingTransactionClient = Pick<
  Prisma.TransactionClient,
  "borrowRequest" | "equipment"
> &
  Partial<Pick<Prisma.TransactionClient, "damageReport" | "$queryRaw">> &
  AuditDbClient;

async function lockEquipmentRow(
  tx: BorrowingTransactionClient,
  equipmentId: string
): Promise<void> {
  if (typeof tx.$queryRaw === "function") {
    await tx.$queryRaw`SELECT id FROM "Equipment" WHERE id = ${equipmentId} FOR UPDATE`;
  }
}

export interface BorrowingDbClient {
  borrowRequest: Pick<
    Prisma.TransactionClient["borrowRequest"],
    "findMany" | "count"
  >;
  $transaction: <T>(
    callback: (tx: BorrowingTransactionClient) => Promise<T>
  ) => Promise<T>;
}

export interface BorrowingServiceOptions {
  client?: BorrowingDbClient;
  now?: () => Date;
  onDamagedReturn?: (
    tx: BorrowingTransactionClient,
    params: {
      equipmentId: string;
      reportedById: string;
      verifiedById: string;
      description: string;
    }
  ) => Promise<void>;
}

const USER_SUMMARY_SELECT = {
  id: true,
  name: true,
  email: true,
  role: true,
} as const;

const BORROW_INCLUDE = {
  equipment: {
    select: {
      id: true,
      assetCode: true,
      name: true,
      status: true,
      isArchived: true,
      categoryId: true,
      locationId: true,
      category: {
        select: {
          id: true,
          name: true,
        },
      },
      location: {
        select: {
          id: true,
          name: true,
          building: true,
          room: true,
        },
      },
    },
  },
  student: { select: USER_SUMMARY_SELECT },
  approvedBy: { select: USER_SUMMARY_SELECT },
  issuedBy: { select: USER_SUMMARY_SELECT },
  returnedTo: { select: USER_SUMMARY_SELECT },
} as const;

export async function listBorrowRequests(
  actor: { id: string; role: Role },
  filters: BorrowFilterInput,
  options: Pick<BorrowingServiceOptions, "client" | "now"> = {}
): Promise<ListBorrowRequestsResult> {
  const client: BorrowingDbClient = options.client ?? db;
  const now = (options.now ?? (() => new Date()))();
  const page = filters.page ?? 1;
  const pageSize = filters.pageSize ?? 20;

  const where: Prisma.BorrowRequestWhereInput = {};

  if (actor.role === "STUDENT") {
    where.studentId = actor.id;
  } else if (filters.studentId !== undefined) {
    where.studentId = filters.studentId;
  }

  if (filters.equipmentId !== undefined) {
    where.equipmentId = filters.equipmentId;
  }

  if (filters.overdueOnly) {
    where.status = "ISSUED";
    where.dueDate = { lt: now };
  } else if (filters.status !== undefined) {
    where.status = filters.status;
  }

  const [items, total] = await Promise.all([
    client.borrowRequest.findMany({
      where,
      include: BORROW_INCLUDE,
      orderBy: { createdAt: "desc" },
      skip: (page - 1) * pageSize,
      take: pageSize,
    }),
    client.borrowRequest.count({ where }),
  ]);

  return {
    items,
    total,
    page,
    pageSize,
  };
}

export async function createBorrowRequest(
  studentId: string,
  input: CreateBorrowRequestInput,
  options: Pick<BorrowingServiceOptions, "client" | "now"> = {}
): Promise<BorrowRequestWithRelations> {
  const client: BorrowingDbClient = options.client ?? db;
  const now = (options.now ?? (() => new Date()))();

  if (input.dueDate.getTime() <= now.getTime()) {
    throw new ValidationError("Due date must be in the future.");
  }
  if (input.dueDate.getTime() > now.getTime() + MAX_BORROW_WINDOW_MS) {
    throw new ValidationError("Due date cannot be more than 7 days from now.");
  }

  const normalizedPurpose = input.purpose?.trim() || null;

  let createdRequest: BorrowRequestWithRelations;
  try {
    createdRequest = await client.$transaction(async (tx) => {
      await lockEquipmentRow(tx, input.equipmentId);
      const equipment = await tx.equipment.findUnique({
        where: { id: input.equipmentId },
      });
      if (!equipment) {
        throw new NotFoundError("Equipment not found.");
      }

      if (equipment.isArchived || equipment.status !== "AVAILABLE") {
        throw new ConflictError("Equipment is not available for borrowing.");
      }

      const existingActiveRequest = await tx.borrowRequest.findFirst({
        where: {
          equipmentId: input.equipmentId,
          studentId,
          status: { in: ["PENDING", "APPROVED", "ISSUED"] },
        },
      });
      if (existingActiveRequest) {
        throw new ConflictError(
          "You already have an active borrow request for this equipment."
        );
      }

      const created = await tx.borrowRequest.create({
        data: {
          equipmentId: input.equipmentId,
          studentId,
          status: "PENDING",
          purpose: normalizedPurpose,
          dueDate: input.dueDate,
        },
        include: BORROW_INCLUDE,
      });

      await recordAuditLog(tx, {
        actorId: studentId,
        action: "CREATE_BORROW_REQUEST",
        entityType: "BorrowRequest",
        entityId: created.id,
        metadata: {
          equipmentId: created.equipmentId,
          dueDate: created.dueDate.toISOString(),
        },
      });

      return created;
    });
  } catch (error: unknown) {
    if (isUniqueConstraintError(error)) {
      throw new ConflictError(
        "You already have an active borrow request for this equipment."
      );
    }
    throw error;
  }

  return createdRequest;
}

export async function cancelBorrowRequest(
  studentId: string,
  requestId: string,
  options: Pick<BorrowingServiceOptions, "client"> = {}
): Promise<BorrowRequestWithRelations> {
  const client: BorrowingDbClient = options.client ?? db;

  const cancelled = await client.$transaction(async (tx) => {
    const existing = await tx.borrowRequest.findUnique({
      where: { id: requestId },
    });
    if (!existing) {
      throw new NotFoundError("Borrow request not found.");
    }

    if (existing.studentId !== studentId) {
      throw new ForbiddenError("You can only cancel your own borrow requests.");
    }

    if (existing.status !== "PENDING") {
      throw new ConflictError("Only pending borrow requests can be cancelled.");
    }

    const updated = await tx.borrowRequest.update({
      where: { id: requestId },
      data: { status: "CANCELLED" },
      include: BORROW_INCLUDE,
    });

    await recordAuditLog(tx, {
      actorId: studentId,
      action: "CANCEL_BORROW_REQUEST",
      entityType: "BorrowRequest",
      entityId: updated.id,
      metadata: {
        equipmentId: updated.equipmentId,
      },
    });

    return updated;
  });

  return cancelled;
}

export async function approveBorrowRequest(
  staffId: string,
  requestId: string,
  options: Pick<BorrowingServiceOptions, "client"> = {}
): Promise<BorrowRequestWithRelations> {
  const client: BorrowingDbClient = options.client ?? db;

  let approved: BorrowRequestWithRelations;
  try {
    approved = await client.$transaction(async (tx) => {
      const existing = await tx.borrowRequest.findUnique({
        where: { id: requestId },
        include: { equipment: true },
      });
      if (!existing) {
        throw new NotFoundError("Borrow request not found.");
      }

      await lockEquipmentRow(tx, existing.equipmentId);

      if (existing.status !== "PENDING") {
        throw new ConflictError("Only pending borrow requests can be approved.");
      }

      if (
        existing.equipment.isArchived ||
        existing.equipment.status !== "AVAILABLE"
      ) {
        throw new ConflictError("Equipment is not available for borrowing.");
      }

      const conflictingActive = await tx.borrowRequest.findFirst({
        where: {
          equipmentId: existing.equipmentId,
          status: { in: ["APPROVED", "ISSUED"] },
          NOT: { id: requestId },
        },
      });
      if (conflictingActive) {
        throw new ConflictError(
          "Another active approval or loan already exists for this equipment."
        );
      }

      const updated = await tx.borrowRequest.update({
        where: { id: requestId },
        data: {
          status: "APPROVED",
          approvedById: staffId,
        },
        include: BORROW_INCLUDE,
      });

      await recordAuditLog(tx, {
        actorId: staffId,
        action: "APPROVE_BORROW_REQUEST",
        entityType: "BorrowRequest",
        entityId: updated.id,
        metadata: {
          equipmentId: updated.equipmentId,
          studentId: updated.studentId,
        },
      });

      return updated;
    });
  } catch (error: unknown) {
    if (isUniqueConstraintError(error)) {
      throw new ConflictError(
        "Another active approval or loan already exists for this equipment."
      );
    }
    throw error;
  }

  return approved;
}

export async function rejectBorrowRequest(
  staffId: string,
  requestId: string,
  input: RejectBorrowRequestInput,
  options: Pick<BorrowingServiceOptions, "client"> = {}
): Promise<BorrowRequestWithRelations> {
  const client: BorrowingDbClient = options.client ?? db;
  const reason = input.rejectionReason.trim();

  const rejected = await client.$transaction(async (tx) => {
    const existing = await tx.borrowRequest.findUnique({
      where: { id: requestId },
    });
    if (!existing) {
      throw new NotFoundError("Borrow request not found.");
    }

    if (existing.status !== "PENDING") {
      throw new ConflictError("Only pending borrow requests can be rejected.");
    }

    const updated = await tx.borrowRequest.update({
      where: { id: requestId },
      data: {
        status: "REJECTED",
        approvedById: staffId,
        rejectionReason: reason,
      },
      include: BORROW_INCLUDE,
    });

    await recordAuditLog(tx, {
      actorId: staffId,
      action: "REJECT_BORROW_REQUEST",
      entityType: "BorrowRequest",
      entityId: updated.id,
      metadata: {
        equipmentId: updated.equipmentId,
        studentId: updated.studentId,
        rejectionReason: reason,
      },
    });

    return updated;
  });

  return rejected;
}

export async function issueBorrowRequest(
  staffId: string,
  requestId: string,
  options: Pick<BorrowingServiceOptions, "client" | "now"> = {}
): Promise<BorrowRequestWithRelations> {
  const client: BorrowingDbClient = options.client ?? db;
  const now = (options.now ?? (() => new Date()))();

  let issued: BorrowRequestWithRelations;
  try {
    issued = await client.$transaction(async (tx) => {
      const existing = await tx.borrowRequest.findUnique({
        where: { id: requestId },
        include: { equipment: true },
      });
      if (!existing) {
        throw new NotFoundError("Borrow request not found.");
      }

      await lockEquipmentRow(tx, existing.equipmentId);

      if (existing.status !== "APPROVED") {
        throw new ConflictError("Only approved borrow requests can be issued.");
      }

      if (
        existing.equipment.isArchived ||
        existing.equipment.status !== "AVAILABLE"
      ) {
        throw new ConflictError("Equipment is not available to be issued.");
      }

      const conflictingIssued = await tx.borrowRequest.findFirst({
        where: {
          equipmentId: existing.equipmentId,
          status: "ISSUED",
          NOT: { id: requestId },
        },
      });
      if (conflictingIssued) {
        throw new ConflictError("Equipment is already issued on another loan.");
      }

      await tx.equipment.update({
        where: { id: existing.equipmentId },
        data: { status: "BORROWED" },
      });

      const updated = await tx.borrowRequest.update({
        where: { id: requestId },
        data: {
          status: "ISSUED",
          issuedById: staffId,
          issuedAt: now,
        },
        include: BORROW_INCLUDE,
      });

      await recordAuditLog(tx, {
        actorId: staffId,
        action: "ISSUE_EQUIPMENT",
        entityType: "BorrowRequest",
        entityId: updated.id,
        metadata: {
          equipmentId: updated.equipmentId,
          studentId: updated.studentId,
          issuedAt: now.toISOString(),
        },
      });

      return updated;
    });
  } catch (error: unknown) {
    if (isUniqueConstraintError(error)) {
      throw new ConflictError("Equipment is already issued on another loan.");
    }
    throw error;
  }

  return issued;
}

async function defaultOnDamagedReturn(
  tx: BorrowingTransactionClient,
  params: {
    equipmentId: string;
    reportedById: string;
    verifiedById: string;
    description: string;
  }
): Promise<void> {
  if (!tx.damageReport) {
    return;
  }

  const report = await tx.damageReport.create({
    data: {
      equipmentId: params.equipmentId,
      reportedById: params.reportedById,
      verifiedById: params.verifiedById,
      description: params.description,
      status: "VERIFIED",
    },
  });

  await recordAuditLog(tx, {
    actorId: params.verifiedById,
    action: "REPORT_DAMAGE",
    entityType: "DamageReport",
    entityId: report.id,
    metadata: {
      equipmentId: params.equipmentId,
      status: report.status,
      source: "DAMAGED_RETURN",
    },
  });
}

export async function returnBorrowRequest(
  staffId: string,
  requestId: string,
  input: ReturnBorrowRequestInput,
  options: BorrowingServiceOptions = {}
): Promise<BorrowRequestWithRelations> {
  const client: BorrowingDbClient = options.client ?? db;
  const now = (options.now ?? (() => new Date()))();
  const normalizedNotes = input.returnNotes?.trim() || null;

  const returned = await client.$transaction(async (tx) => {
    const existing = await tx.borrowRequest.findUnique({
      where: { id: requestId },
      include: { equipment: true },
    });
    if (!existing) {
      throw new NotFoundError("Borrow request not found.");
    }

    await lockEquipmentRow(tx, existing.equipmentId);

    if (existing.status !== "ISSUED") {
      throw new ConflictError("Only issued equipment can be returned.");
    }

    const nextEquipmentStatus: EquipmentStatus =
      input.returnCondition === "DAMAGED" ? "DAMAGED" : "AVAILABLE";

    await tx.equipment.update({
      where: { id: existing.equipmentId },
      data: { status: nextEquipmentStatus },
    });

    const updated = await tx.borrowRequest.update({
      where: { id: requestId },
      data: {
        status: "RETURNED",
        returnedToId: staffId,
        returnedAt: now,
        returnCondition: input.returnCondition,
        returnNotes: normalizedNotes,
      },
      include: BORROW_INCLUDE,
    });

    if (input.returnCondition === "DAMAGED" && normalizedNotes) {
      const handleDamagedReturn =
        options.onDamagedReturn ?? defaultOnDamagedReturn;
      await handleDamagedReturn(tx, {
        equipmentId: existing.equipmentId,
        reportedById: existing.studentId,
        verifiedById: staffId,
        description: normalizedNotes,
      });
    }

    await recordAuditLog(tx, {
      actorId: staffId,
      action: "RETURN_EQUIPMENT",
      entityType: "BorrowRequest",
      entityId: updated.id,
      metadata: {
        equipmentId: updated.equipmentId,
        studentId: updated.studentId,
        returnCondition: input.returnCondition,
        nextEquipmentStatus,
      },
    });

    return updated;
  });

  return returned;
}
