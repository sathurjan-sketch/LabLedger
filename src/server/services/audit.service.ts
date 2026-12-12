import type { AuditLog, Prisma } from "@prisma/client";

export type AuditDbClient = Pick<Prisma.TransactionClient, "auditLog">;

export interface RecordAuditLogInput {
  actorId: string;
  action: string;
  entityType: string;
  entityId: string;
  metadata?: Prisma.InputJsonValue;
}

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
