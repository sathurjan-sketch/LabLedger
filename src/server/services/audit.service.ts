import type { AuditLog, Prisma, Role } from "@prisma/client";
import { db } from "@/lib/db";

export type AuditDbClient = Pick<Prisma.TransactionClient, "auditLog">;

export interface RecordAuditLogInput {
  actorId: string;
  action: string;
  entityType: string;
  entityId: string;
  metadata?: Prisma.InputJsonValue;
}

export interface AuditActorSummary {
  id: string;
  name: string;
  email: string;
  role: Role;
}

export type AuditLogWithActor = AuditLog & {
  actor: AuditActorSummary;
};

export interface ListAuditLogsFilters {
  entityType?: string;
  action?: string;
  actorId?: string;
  search?: string;
  page?: number;
  pageSize?: number;
}

export interface ListAuditLogsResult {
  items: AuditLogWithActor[];
  total: number;
  page: number;
  pageSize: number;
}

export interface AuditQueryDbClient {
  auditLog: {
    findMany: (args: {
      where: Prisma.AuditLogWhereInput;
      include: { actor: { select: typeof ACTOR_SELECT } };
      orderBy: { createdAt: "desc" };
      skip: number;
      take: number;
    }) => Promise<AuditLogWithActor[]>;
    count: (args: { where: Prisma.AuditLogWhereInput }) => Promise<number>;
  };
}

const ACTOR_SELECT = {
  id: true,
  name: true,
  email: true,
  role: true,
} as const;

export async function recordAuditLog(
  client: AuditDbClient,
  input: RecordAuditLogInput
): Promise<AuditLog> {
  const { actorId, action, entityType, entityId, metadata } = input;

  return client.auditLog.create({
    data: {
      actorId,
      action,
      entityType,
      entityId,
      ...(metadata !== undefined ? { metadata } : {}),
    },
  });
}

export async function listAuditLogs(
  filters: ListAuditLogsFilters = {},
  options: { client?: AuditQueryDbClient } = {}
): Promise<ListAuditLogsResult> {
  const client: AuditQueryDbClient =
    options.client ?? (db as unknown as AuditQueryDbClient);

  const page = Math.max(1, filters.page ?? 1);
  const pageSize = Math.min(100, Math.max(1, filters.pageSize ?? 25));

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

  const [items, total] = await Promise.all([
    client.auditLog.findMany({
      where,
      include: { actor: { select: ACTOR_SELECT } },
      orderBy: { createdAt: "desc" },
      skip: (page - 1) * pageSize,
      take: pageSize,
    }),
    client.auditLog.count({ where }),
  ]);

  return {
    items,
    total,
    page,
    pageSize,
  };
}
