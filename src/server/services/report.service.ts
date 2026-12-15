import type {
  BorrowStatus,
  EquipmentStatus,
  Prisma,
  ReturnCondition,
  Role,
} from "@prisma/client";
import { toCsvString, type CsvCellValue } from "@/lib/csv";
import { db } from "@/lib/db";
import { getServerEnv } from "@/lib/env";
import { isOverdue } from "@/lib/utils";

const EXPORT_BATCH_SIZE = 500;
const MAX_METADATA_CSV_LENGTH = 500;
const SENSITIVE_METADATA_KEY_PATTERN =
  /(password|secret|token|cookie|authorization|clerkid|database_url|apikey|api_key)/i;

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
  id?: string;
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

const INVENTORY_SELECT = {
  id: true,
  assetCode: true,
  name: true,
  serialNumber: true,
  status: true,
  isArchived: true,
  createdAt: true,
  category: { select: { name: true } },
  location: { select: { name: true } },
} as const satisfies Prisma.EquipmentSelect;

const BORROWINGS_SELECT = {
  id: true,
  status: true,
  dueDate: true,
  issuedAt: true,
  returnedAt: true,
  returnCondition: true,
  createdAt: true,
  equipment: { select: { assetCode: true, name: true } },
  student: { select: { name: true, email: true } },
  approvedBy: { select: { name: true } },
  issuedBy: { select: { name: true } },
  returnedTo: { select: { name: true } },
} as const satisfies Prisma.BorrowRequestSelect;

const AUDIT_LOGS_SELECT = {
  id: true,
  createdAt: true,
  action: true,
  entityType: true,
  entityId: true,
  metadata: true,
  actor: {
    select: {
      name: true,
      email: true,
      role: true,
    },
  },
} as const satisfies Prisma.AuditLogSelect;

export interface AuditLogReportDbClient {
  auditLog: {
    findMany: (args: {
      where: Prisma.AuditLogWhereInput;
      orderBy:
        | { createdAt: "desc" }
        | Array<{ createdAt: "desc" } | { id: "desc" }>;
      select: typeof AUDIT_LOGS_SELECT;
      take?: number;
      skip?: number;
      cursor?: { id: string };
    }) => Promise<AuditLogReportRow[]>;
  };
}

interface InventoryReportRow {
  id?: string;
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
      orderBy:
        | Prisma.EquipmentOrderByWithRelationInput
        | Prisma.EquipmentOrderByWithRelationInput[];
      select: typeof INVENTORY_SELECT;
      take?: number;
      skip?: number;
      cursor?: { id: string };
    }) => Promise<InventoryReportRow[]>;
  };
  borrowRequest: {
    findMany: (args: {
      where: Prisma.BorrowRequestWhereInput;
      orderBy:
        | Prisma.BorrowRequestOrderByWithRelationInput
        | Prisma.BorrowRequestOrderByWithRelationInput[];
      select: typeof BORROWINGS_SELECT;
      take?: number;
      skip?: number;
      cursor?: { id: string };
    }) => Promise<BorrowingReportRow[]>;
  };
}

export interface ReportServiceOptions {
  client?: ReportDbClient;
  now?: () => Date;
  maxRows?: number;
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

function sanitizeJsonValue(value: unknown, depth = 0): unknown {
  if (depth > 4) {
    return "[Truncated]";
  }
  if (Array.isArray(value)) {
    return value.slice(0, 20).map((entry) => sanitizeJsonValue(entry, depth + 1));
  }
  if (typeof value === "object" && value !== null) {
    const clean: Record<string, unknown> = {};
    for (const [key, entry] of Object.entries(value)) {
      if (SENSITIVE_METADATA_KEY_PATTERN.test(key)) {
        clean[key] = "[REDACTED]";
      } else {
        clean[key] = sanitizeJsonValue(entry, depth + 1);
      }
    }
    return clean;
  }
  return value;
}

export function sanitizeAuditMetadataForCsv(
  metadata: Prisma.JsonValue | null | undefined
): string {
  if (metadata === null || metadata === undefined) {
    return "";
  }
  const serialized = JSON.stringify(sanitizeJsonValue(metadata));
  if (serialized.length <= MAX_METADATA_CSV_LENGTH) {
    return serialized;
  }
  return `${serialized.slice(0, MAX_METADATA_CSV_LENGTH)}...[truncated]`;
}

function buildInventoryWhere(
  filters: InventoryReportFilters
): Prisma.EquipmentWhereInput {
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
  return where;
}

function mapInventoryRow(item: InventoryReportRow): CsvCellValue[] {
  return [
    item.assetCode,
    item.name,
    item.serialNumber,
    item.category.name,
    item.location.name,
    item.status,
    item.isArchived ? "Yes" : "No",
    item.createdAt,
  ];
}

function buildBorrowingsWhere(
  filters: BorrowingsReportFilters,
  now: Date
): Prisma.BorrowRequestWhereInput {
  const where: Prisma.BorrowRequestWhereInput = {};
  if (filters.overdueOnly) {
    where.status = "ISSUED";
    where.dueDate = { lt: now };
  } else if (filters.status !== undefined) {
    where.status = filters.status;
  }
  return where;
}

function mapBorrowingRow(
  item: BorrowingReportRow,
  now: Date
): CsvCellValue[] {
  return [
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
  ];
}

function buildAuditLogsWhere(
  filters: AuditLogsReportFilters
): Prisma.AuditLogWhereInput {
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
  return where;
}

function mapAuditLogRow(item: AuditLogReportRow): CsvCellValue[] {
  return [
    item.createdAt,
    item.actor.name,
    item.actor.email,
    item.actor.role,
    item.action,
    item.entityType,
    item.entityId,
    sanitizeAuditMetadataForCsv(item.metadata),
  ];
}

function resolveMaxRows(override?: number): number {
  if (override !== undefined && Number.isFinite(override) && override > 0) {
    return Math.trunc(override);
  }
  return getServerEnv().MAX_EXPORT_ROWS;
}

function createBatchedCsvStream<TRow extends { id?: string }>(
  headers: readonly string[],
  fetchBatch: (
    cursorId: string | undefined,
    take: number
  ) => Promise<TRow[]>,
  mapRow: (row: TRow) => CsvCellValue[],
  maxRows: number
): ReadableStream<Uint8Array> {
  const encoder = new TextEncoder();

  return new ReadableStream<Uint8Array>({
    async start(controller) {
      try {
        controller.enqueue(encoder.encode(toCsvString(headers, [])));

        let emitted = 0;
        let cursorId: string | undefined;

        while (emitted < maxRows) {
          const take = Math.min(EXPORT_BATCH_SIZE, maxRows - emitted);
          const batch = await fetchBatch(cursorId, take);
          if (batch.length === 0) {
            break;
          }

          const bodyChunk = batch
            .map((row) => toCsvString([], [mapRow(row)]).replace(/^\r\n/, ""))
            .join("\r\n");

          controller.enqueue(encoder.encode(`\r\n${bodyChunk}`));
          emitted += batch.length;

          const lastRow = batch[batch.length - 1];
          if (batch.length < take || !lastRow?.id) {
            break;
          }
          cursorId = lastRow.id;
        }

        controller.close();
      } catch (error: unknown) {
        controller.error(error);
      }
    },
  });
}

export function streamInventoryCsv(
  filters: InventoryReportFilters = {},
  options: Pick<ReportServiceOptions, "client" | "maxRows"> = {}
): ReadableStream<Uint8Array> {
  const client: ReportDbClient =
    options.client ?? (db as unknown as ReportDbClient);
  const where = buildInventoryWhere(filters);
  const maxRows = resolveMaxRows(options.maxRows);

  return createBatchedCsvStream(
    INVENTORY_CSV_HEADERS,
    (cursorId, take) =>
      client.equipment.findMany({
        where,
        orderBy: [{ assetCode: "asc" }, { id: "asc" }],
        select: INVENTORY_SELECT,
        take,
        ...(cursorId ? { cursor: { id: cursorId }, skip: 1 } : {}),
      }),
    mapInventoryRow,
    maxRows
  );
}

export function streamBorrowingsCsv(
  filters: BorrowingsReportFilters = {},
  options: ReportServiceOptions = {}
): ReadableStream<Uint8Array> {
  const client: ReportDbClient =
    options.client ?? (db as unknown as ReportDbClient);
  const now = (options.now ?? (() => new Date()))();
  const where = buildBorrowingsWhere(filters, now);
  const maxRows = resolveMaxRows(options.maxRows);

  return createBatchedCsvStream(
    BORROWINGS_CSV_HEADERS,
    (cursorId, take) =>
      client.borrowRequest.findMany({
        where,
        orderBy: [{ createdAt: "desc" }, { id: "desc" }],
        select: BORROWINGS_SELECT,
        take,
        ...(cursorId ? { cursor: { id: cursorId }, skip: 1 } : {}),
      }),
    (item) => mapBorrowingRow(item, now),
    maxRows
  );
}

export function streamAuditLogsCsv(
  filters: AuditLogsReportFilters = {},
  options: { client?: AuditLogReportDbClient; maxRows?: number } = {}
): ReadableStream<Uint8Array> {
  const client: AuditLogReportDbClient =
    options.client ?? (db as unknown as AuditLogReportDbClient);
  const where = buildAuditLogsWhere(filters);
  const maxRows = resolveMaxRows(options.maxRows);

  return createBatchedCsvStream(
    AUDIT_LOGS_CSV_HEADERS,
    (cursorId, take) =>
      client.auditLog.findMany({
        where,
        orderBy: [{ createdAt: "desc" }, { id: "desc" }],
        select: AUDIT_LOGS_SELECT,
        take,
        ...(cursorId ? { cursor: { id: cursorId }, skip: 1 } : {}),
      }),
    mapAuditLogRow,
    maxRows
  );
}

export async function generateInventoryCsv(
  filters: InventoryReportFilters = {},
  options: Pick<ReportServiceOptions, "client" | "maxRows"> = {}
): Promise<string> {
  const client: ReportDbClient =
    options.client ?? (db as unknown as ReportDbClient);
  const where = buildInventoryWhere(filters);
  const items = await client.equipment.findMany({
    where,
    orderBy: { assetCode: "asc" },
    select: INVENTORY_SELECT,
    take: resolveMaxRows(options.maxRows),
  });

  return toCsvString(INVENTORY_CSV_HEADERS, items.map(mapInventoryRow));
}

export async function generateBorrowingsCsv(
  filters: BorrowingsReportFilters = {},
  options: ReportServiceOptions = {}
): Promise<string> {
  const client: ReportDbClient =
    options.client ?? (db as unknown as ReportDbClient);
  const now = (options.now ?? (() => new Date()))();
  const where = buildBorrowingsWhere(filters, now);
  const items = await client.borrowRequest.findMany({
    where,
    orderBy: { createdAt: "desc" },
    select: BORROWINGS_SELECT,
    take: resolveMaxRows(options.maxRows),
  });

  return toCsvString(
    BORROWINGS_CSV_HEADERS,
    items.map((item) => mapBorrowingRow(item, now))
  );
}

export async function generateAuditLogsCsv(
  filters: AuditLogsReportFilters = {},
  options: { client?: AuditLogReportDbClient; maxRows?: number } = {}
): Promise<string> {
  const client: AuditLogReportDbClient =
    options.client ?? (db as unknown as AuditLogReportDbClient);
  const where = buildAuditLogsWhere(filters);
  const items = await client.auditLog.findMany({
    where,
    orderBy: { createdAt: "desc" },
    select: AUDIT_LOGS_SELECT,
    take: resolveMaxRows(options.maxRows),
  });

  return toCsvString(AUDIT_LOGS_CSV_HEADERS, items.map(mapAuditLogRow));
}
