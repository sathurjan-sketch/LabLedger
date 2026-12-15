import type {
  Category,
  DamageReport,
  DamageStatus,
  Equipment,
  EquipmentStatus,
  Location,
  Prisma,
  Role,
} from "@prisma/client";
import { db } from "@/lib/db";
import { ConflictError, NotFoundError } from "@/lib/errors";
import type {
  CreateDamageReportInput,
  DamageReportFilterInput,
  ResolveDamageReportInput,
  VerifyDamageReportInput,
} from "@/lib/validations/maintenance.schema";
import {
  recordAuditLog,
  type AuditDbClient,
} from "@/server/services/audit.service";

export interface DamageReportUserSummary {
  id: string;
  name: string;
  email: string;
  role: Role;
}

export type DamageReportWithRelations = DamageReport & {
  equipment: Equipment & {
    category: Category;
    location: Location;
  };
  reportedBy: DamageReportUserSummary;
  verifiedBy: DamageReportUserSummary | null;
};

export interface ListDamageReportsResult {
  items: DamageReportWithRelations[];
  total: number;
  page: number;
  pageSize: number;
}

export type MaintenanceTransactionClient = Pick<
  Prisma.TransactionClient,
  "damageReport" | "equipment"
> &
  Partial<Pick<Prisma.TransactionClient, "$queryRaw">> &
  AuditDbClient;

async function lockEquipmentRow(
  tx: MaintenanceTransactionClient,
  equipmentId: string
): Promise<void> {
  if (typeof tx.$queryRaw === "function") {
    await tx.$queryRaw`SELECT id FROM "Equipment" WHERE id = ${equipmentId} FOR UPDATE`;
  }
}

export interface MaintenanceDbClient {
  damageReport: Pick<
    Prisma.TransactionClient["damageReport"],
    "findMany" | "count"
  >;
  $transaction: <T>(
    callback: (tx: MaintenanceTransactionClient) => Promise<T>
  ) => Promise<T>;
}

export interface MaintenanceServiceOptions {
  client?: MaintenanceDbClient;
  now?: () => Date;
}

const USER_SUMMARY_SELECT = {
  id: true,
  name: true,
  email: true,
  role: true,
} as const;

const DAMAGE_REPORT_INCLUDE = {
  equipment: {
    include: {
      category: true,
      location: true,
    },
  },
  reportedBy: { select: USER_SUMMARY_SELECT },
  verifiedBy: { select: USER_SUMMARY_SELECT },
} as const;

const OPEN_DAMAGE_STATUSES: DamageStatus[] = [
  "PENDING_VERIFICATION",
  "VERIFIED",
  "IN_REPAIR",
];

function isLabStaff(role: Role): boolean {
  return role === "LAB_ASSISTANT" || role === "ADMIN";
}

export async function listDamageReports(
  actor: { id: string; role: Role },
  filters: DamageReportFilterInput,
  options: Pick<MaintenanceServiceOptions, "client"> = {}
): Promise<ListDamageReportsResult> {
  const client: MaintenanceDbClient = options.client ?? db;
  const page = filters.page ?? 1;
  const pageSize = filters.pageSize ?? 20;

  const where: Prisma.DamageReportWhereInput = {};

  if (actor.role === "STUDENT") {
    where.reportedById = actor.id;
  } else if (filters.reportedById !== undefined) {
    where.reportedById = filters.reportedById;
  }

  if (filters.status !== undefined) {
    where.status = filters.status;
  }

  if (filters.equipmentId !== undefined) {
    where.equipmentId = filters.equipmentId;
  }

  const [items, total] = await Promise.all([
    client.damageReport.findMany({
      where,
      include: DAMAGE_REPORT_INCLUDE,
      orderBy: { createdAt: "desc" },
      skip: (page - 1) * pageSize,
      take: pageSize,
    }),
    client.damageReport.count({ where }),
  ]);

  return {
    items,
    total,
    page,
    pageSize,
  };
}

export async function createDamageReport(
  actor: { id: string; role: Role },
  input: CreateDamageReportInput,
  options: Pick<MaintenanceServiceOptions, "client"> = {}
): Promise<DamageReportWithRelations> {
  const client: MaintenanceDbClient = options.client ?? db;
  const normalizedDescription = input.description.trim();
  const staffSubmission = isLabStaff(actor.role);

  const createdReport = await client.$transaction(async (tx) => {
    await lockEquipmentRow(tx, input.equipmentId);
    const equipment = await tx.equipment.findUnique({
      where: { id: input.equipmentId },
    });
    if (!equipment) {
      throw new NotFoundError("Equipment not found.");
    }

    if (equipment.isArchived) {
      throw new ConflictError("Cannot report damage on archived equipment.");
    }

    const reportStatus: DamageStatus = staffSubmission
      ? "VERIFIED"
      : "PENDING_VERIFICATION";

    const shouldMarkDamaged = staffSubmission && equipment.status !== "BORROWED";

    if (shouldMarkDamaged) {
      await tx.equipment.update({
        where: { id: equipment.id },
        data: { status: "DAMAGED" },
      });
    }

    const created = await tx.damageReport.create({
      data: {
        equipmentId: equipment.id,
        reportedById: actor.id,
        verifiedById: staffSubmission ? actor.id : null,
        description: normalizedDescription,
        status: reportStatus,
      },
      include: DAMAGE_REPORT_INCLUDE,
    });

    await recordAuditLog(tx, {
      actorId: actor.id,
      action: "REPORT_DAMAGE",
      entityType: "DamageReport",
      entityId: created.id,
      metadata: {
        equipmentId: created.equipmentId,
        status: created.status,
        equipmentStatusUpdated: shouldMarkDamaged,
      },
    });

    return created;
  });

  return createdReport;
}

export async function verifyDamageReport(
  staffId: string,
  reportId: string,
  input: VerifyDamageReportInput,
  options: Pick<MaintenanceServiceOptions, "client"> = {}
): Promise<DamageReportWithRelations> {
  const client: MaintenanceDbClient = options.client ?? db;

  const verified = await client.$transaction(async (tx) => {
    const existing = await tx.damageReport.findUnique({
      where: { id: reportId },
      include: { equipment: true },
    });
    if (!existing) {
      throw new NotFoundError("Damage report not found.");
    }

    await lockEquipmentRow(tx, existing.equipmentId);

    if (existing.status === "RESOLVED") {
      throw new ConflictError("Resolved damage reports cannot be re-verified.");
    }

    if (existing.equipment.status === "BORROWED") {
      throw new ConflictError(
        "Cannot change equipment status while it is currently borrowed."
      );
    }

    const nextReportStatus: DamageStatus =
      input.targetStatus === "IN_MAINTENANCE" ? "IN_REPAIR" : "VERIFIED";
    const nextEquipmentStatus: EquipmentStatus = input.targetStatus;

    await tx.equipment.update({
      where: { id: existing.equipmentId },
      data: { status: nextEquipmentStatus },
    });

    const updateData: Prisma.DamageReportUncheckedUpdateInput = {
      status: nextReportStatus,
      verifiedById: staffId,
    };
    if (input.repairNotes !== undefined) {
      updateData.repairNotes = input.repairNotes.trim() || null;
    }

    const updated = await tx.damageReport.update({
      where: { id: reportId },
      data: updateData,
      include: DAMAGE_REPORT_INCLUDE,
    });

    await recordAuditLog(tx, {
      actorId: staffId,
      action: "VERIFY_DAMAGE_REPORT",
      entityType: "DamageReport",
      entityId: updated.id,
      metadata: {
        equipmentId: updated.equipmentId,
        previousStatus: existing.status,
        newStatus: nextReportStatus,
        targetEquipmentStatus: nextEquipmentStatus,
      },
    });

    return updated;
  });

  return verified;
}

export async function resolveDamageReport(
  staffId: string,
  reportId: string,
  input: ResolveDamageReportInput,
  options: MaintenanceServiceOptions = {}
): Promise<DamageReportWithRelations> {
  const client: MaintenanceDbClient = options.client ?? db;
  const now = (options.now ?? (() => new Date()))();
  const normalizedRepairNotes = input.repairNotes.trim();

  const resolved = await client.$transaction(async (tx) => {
    const existing = await tx.damageReport.findUnique({
      where: { id: reportId },
      include: { equipment: true },
    });
    if (!existing) {
      throw new NotFoundError("Damage report not found.");
    }

    await lockEquipmentRow(tx, existing.equipmentId);

    if (existing.status === "RESOLVED") {
      throw new ConflictError("Damage report is already resolved.");
    }

    const remainingOpenReports = await tx.damageReport.count({
      where: {
        equipmentId: existing.equipmentId,
        id: { not: reportId },
        status: { in: OPEN_DAMAGE_STATUSES },
      },
    });

    const restoredToAvailable =
      remainingOpenReports === 0 && existing.equipment.status !== "BORROWED";

    if (restoredToAvailable) {
      await tx.equipment.update({
        where: { id: existing.equipmentId },
        data: { status: "AVAILABLE" },
      });
    }

    const updated = await tx.damageReport.update({
      where: { id: reportId },
      data: {
        status: "RESOLVED",
        verifiedById: existing.verifiedById ?? staffId,
        repairNotes: normalizedRepairNotes,
        resolvedAt: now,
      },
      include: DAMAGE_REPORT_INCLUDE,
    });

    await recordAuditLog(tx, {
      actorId: staffId,
      action: "RESOLVE_DAMAGE_REPORT",
      entityType: "DamageReport",
      entityId: updated.id,
      metadata: {
        equipmentId: updated.equipmentId,
        resolvedAt: now.toISOString(),
        restoredToAvailable,
        remainingOpenReports,
      },
    });

    return updated;
  });

  return resolved;
}
