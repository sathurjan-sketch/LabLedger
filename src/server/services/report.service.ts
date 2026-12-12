import type {
  BorrowStatus,
  EquipmentStatus,
  Prisma,
  ReturnCondition,
  Role,
} from "@prisma/client";
import { toCsvString, type CsvCellValue } from "@/lib/csv";
import { db } from "@/lib/db";
import { isOverdue } from "@/lib/utils";

export interface InventoryReportFilters {
  includeArchived?: boolean;
  status?: EquipmentStatus;
  categoryId?: string;
  locationId?: string;
}

export interface BorrowingsReportFilters {
  status?: BorrowStatus;
  overdueOnly?: boolean;
}

export interface AuditLogsReportFilters {
  entityType?: string;
  action?: string;
  actorId?: string;
  search?: string;
}

interface AuditLogReportRow {
  createdAt: Date;
  action: string;
  entityType: string;
  entityId: string;
  metadata: Prisma.JsonValue | null;
  actor: {
    name: string;
    email: string;
    role: Role;
  };
}

export interface AuditLogReportDbClient {
  auditLog: {
    findMany: (args: {
      where: Prisma.AuditLogWhereInput;
      orderBy: { createdAt: "desc" };
      include: {
        actor: {
          select: {
            name: true;
            email: true;
            role: true;
          };
        };
      };
    }) => Promise<AuditLogReportRow[]>;
  };
}

interface InventoryReportRow {
  assetCode: string;
  name: string;
  serialNumber: string | null;
  status: EquipmentStatus;
  isArchived: boolean;
  createdAt: Date;
  category: { name: string };
  location: { name: string };
}

interface BorrowingReportRow {
  id: string;
  status: BorrowStatus;
  dueDate: Date;
  issuedAt: Date | null;
  returnedAt: Date | null;
  returnCondition: ReturnCondition | null;
  createdAt: Date;
  equipment: {
    assetCode: string;
    name: string;
  };
  student: {
    name: string;
    email: string;
  };
  approvedBy: { name: string } | null;
  issuedBy: { name: string } | null;
  returnedTo: { name: string } | null;
}

export interface ReportDbClient {
  equipment: {
    findMany: (args: {
      where: Prisma.EquipmentWhereInput;
      orderBy: Prisma.EquipmentOrderByWithRelationInput;
      include: { category: true; location: true };
    }) => Promise<InventoryReportRow[]>;
  };
  borrowRequest: {
    findMany: (args: {
      where: Prisma.BorrowRequestWhereInput;
      orderBy: Prisma.BorrowRequestOrderByWithRelationInput;
      include: {
        equipment: true;
        student: true;
        approvedBy: true;
        issuedBy: true;
        returnedTo: true;
      };
    }) => Promise<BorrowingReportRow[]>;
  };
}

export interface ReportServiceOptions {
  client?: ReportDbClient;
  now?: () => Date;
}

export const INVENTORY_CSV_HEADERS = [
  "Asset Code",
  "Name",
  "Serial Number",
  "Category",
  "Location",
  "Status",
  "Archived",
  "Created At",
] as const;

export const BORROWINGS_CSV_HEADERS = [
  "Request ID",
  "Asset Code",
  "Equipment Name",
  "Student Name",
  "Student Email",
  "Status",
  "Overdue",
  "Due Date",
  "Approved By",
  "Issued At",
  "Returned At",
  "Return Condition",
  "Created At",
] as const;

export const AUDIT_LOGS_CSV_HEADERS = [
  "Timestamp",
  "Actor Name",
  "Actor Email",
  "Actor Role",
  "Action",
  "Entity Type",
  "Entity ID",
  "Metadata",
] as const;

export async function generateInventoryCsv(
  filters: InventoryReportFilters = {},
  options: Pick<ReportServiceOptions, "client"> = {}
): Promise<string> {
  const client: ReportDbClient =
    options.client ?? (db as unknown as ReportDbClient);

  const where: Prisma.EquipmentWhereInput = {};
  if (!filters.includeArchived) {
    where.isArchived = false;
  }
  if (filters.status !== undefined) {
    where.status = filters.status;
  }
  if (filters.categoryId !== undefined) {
    where.categoryId = filters.categoryId;
  }
  if (filters.locationId !== undefined) {
    where.locationId = filters.locationId;
  }

  const items = await client.equipment.findMany({
    where,
    orderBy: { assetCode: "asc" },
    include: {
      category: true,
      location: true,
    },
  });

  const rows: CsvCellValue[][] = items.map((item) => [
    item.assetCode,
    item.name,
    item.serialNumber,
    item.category.name,
    item.location.name,
    item.status,
    item.isArchived ? "Yes" : "No",
    item.createdAt,
  ]);

  return toCsvString(INVENTORY_CSV_HEADERS, rows);
}

export async function generateBorrowingsCsv(
  filters: BorrowingsReportFilters = {},
  options: ReportServiceOptions = {}
): Promise<string> {
  const client: ReportDbClient =
    options.client ?? (db as unknown as ReportDbClient);
  const now = (options.now ?? (() => new Date()))();

  const where: Prisma.BorrowRequestWhereInput = {};
  if (filters.overdueOnly) {
    where.status = "ISSUED";
    where.dueDate = { lt: now };
  } else if (filters.status !== undefined) {
    where.status = filters.status;
  }

  const items = await client.borrowRequest.findMany({
    where,
    orderBy: { createdAt: "desc" },
    include: {
      equipment: true,
      student: true,
      approvedBy: true,
      issuedBy: true,
      returnedTo: true,
    },
  });

  const rows: CsvCellValue[][] = items.map((item) => [
    item.id,
    item.equipment.assetCode,
    item.equipment.name,
    item.student.name,
    item.student.email,
    item.status,
    isOverdue(item.status, item.dueDate, now) ? "Yes" : "No",
    item.dueDate,
    item.approvedBy?.name ?? "",
    item.issuedAt,
    item.returnedAt,
    item.returnCondition,
    item.createdAt,
  ]);

  return toCsvString(BORROWINGS_CSV_HEADERS, rows);
}

export async function generateAuditLogsCsv(
  filters: AuditLogsReportFilters = {},
  options: { client?: AuditLogReportDbClient } = {}
): Promise<string> {
  const client: AuditLogReportDbClient =
    options.client ?? (db as unknown as AuditLogReportDbClient);

  const where: Prisma.AuditLogWhereInput = {};
  const entityType = filters.entityType?.trim();
  if (entityType) {
    where.entityType = entityType;
  }

  const action = filters.action?.trim();
  if (action) {
    where.action = action;
  }

  const actorId = filters.actorId?.trim();
  if (actorId) {
    where.actorId = actorId;
  }

  const search = filters.search?.trim();
  if (search) {
    where.OR = [
      { entityId: { contains: search, mode: "insensitive" } },
      { action: { contains: search, mode: "insensitive" } },
      { entityType: { contains: search, mode: "insensitive" } },
      { actor: { name: { contains: search, mode: "insensitive" } } },
      { actor: { email: { contains: search, mode: "insensitive" } } },
    ];
  }

  const items = await client.auditLog.findMany({
    where,
    orderBy: { createdAt: "desc" },
    include: {
      actor: {
        select: {
          name: true,
          email: true,
          role: true,
        },
      },
    },
  });

  const rows: CsvCellValue[][] = items.map((item) => [
    item.createdAt,
    item.actor.name,
    item.actor.email,
    item.actor.role,
    item.action,
    item.entityType,
    item.entityId,
    item.metadata !== null && item.metadata !== undefined
      ? JSON.stringify(item.metadata)
      : "",
  ]);

  return toCsvString(AUDIT_LOGS_CSV_HEADERS, rows);
}
