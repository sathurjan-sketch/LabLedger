import type { AuditLog, Prisma, PrismaClient } from "@prisma/client";
import { describe, expect, it, vi } from "vitest";
import * as auditService from "@/server/services/audit.service";
import {
  recordAuditLog,
  type AuditDbClient,
  type RecordAuditLogInput,
} from "@/server/services/audit.service";

function createMockAuditClient(overrides: Partial<AuditLog> = {}) {
  const create = vi.fn(
    async (args: {
      data: {
        actorId: string;
        action: string;
        entityType: string;
        entityId: string;
        metadata?: Prisma.InputJsonValue;
      };
    }): Promise<AuditLog> => ({
      id: "audit_1",
      actorId: args.data.actorId,
      action: args.data.action,
      entityType: args.data.entityType,
      entityId: args.data.entityId,
      metadata: (args.data.metadata ?? null) as Prisma.JsonValue,
      createdAt: new Date("2026-12-12T00:00:00.000Z"),
      ...overrides,
    })
  );

  const client = {
    auditLog: {
      create,
    },
  } as unknown as AuditDbClient;

  return { client, create };
}

describe("recordAuditLog", () => {
  it("persists actorId, action, entityType, entityId, and JSON metadata", async () => {
    const { client, create } = createMockAuditClient();
    const input: RecordAuditLogInput = {
      actorId: "user_admin_1",
      action: "BOOTSTRAP_ADMIN",
      entityType: "User",
      entityId: "user_admin_1",
      metadata: {
        email: "labledger.admin@gmail.com",
        role: "ADMIN",
      },
    };

    const result = await recordAuditLog(client, input);

    expect(create).toHaveBeenCalledTimes(1);
    expect(create).toHaveBeenCalledWith({
      data: {
        actorId: "user_admin_1",
        action: "BOOTSTRAP_ADMIN",
        entityType: "User",
        entityId: "user_admin_1",
        metadata: {
          email: "labledger.admin@gmail.com",
          role: "ADMIN",
        },
      },
    });
    expect(result).toEqual({
      id: "audit_1",
      actorId: "user_admin_1",
      action: "BOOTSTRAP_ADMIN",
      entityType: "User",
      entityId: "user_admin_1",
      metadata: {
        email: "labledger.admin@gmail.com",
        role: "ADMIN",
      },
      createdAt: new Date("2026-12-12T00:00:00.000Z"),
    });
  });

  it("omits metadata from the create payload when metadata is not provided", async () => {
    const { client, create } = createMockAuditClient();

    const result = await recordAuditLog(client, {
      actorId: "user_staff_1",
      action: "APPROVE_BORROW_REQUEST",
      entityType: "BorrowRequest",
      entityId: "borrow_42",
    });

    expect(create).toHaveBeenCalledTimes(1);
    const callArg = create.mock.calls[0]?.[0];
    expect(callArg).toEqual({
      data: {
        actorId: "user_staff_1",
        action: "APPROVE_BORROW_REQUEST",
        entityType: "BorrowRequest",
        entityId: "borrow_42",
      },
    });
    expect(callArg && "metadata" in callArg.data).toBe(false);
    expect(result.metadata).toBeNull();
  });

  it("works inside a simulated Prisma $transaction callback", async () => {
    const { client: txClient, create } = createMockAuditClient({
      id: "audit_tx_99",
    });

    const mockDb = {
      $transaction: vi.fn(
        async <T>(callback: (tx: AuditDbClient) => Promise<T>): Promise<T> =>
          callback(txClient)
      ),
    };

    const createdLog = await mockDb.$transaction(async (tx) =>
      recordAuditLog(tx, {
        actorId: "user_admin_1",
        action: "ARCHIVE_EQUIPMENT",
        entityType: "Equipment",
        entityId: "eq_10",
        metadata: { isArchived: true },
      })
    );

    expect(mockDb.$transaction).toHaveBeenCalledTimes(1);
    expect(create).toHaveBeenCalledTimes(1);
    expect(createdLog.id).toBe("audit_tx_99");
    expect(createdLog.action).toBe("ARCHIVE_EQUIPMENT");
  });

  it("exposes append-only operations with no update or delete helpers", () => {
    const exportedNames = Object.keys(auditService);

    expect(exportedNames).toEqual(["recordAuditLog"]);
    expect(exportedNames.some((name) => /update|delete|remove/i.test(name))).toBe(
      false
    );
  });

  it("accepts both PrismaClient and Prisma.TransactionClient types", () => {
    const assertClientAssignable = (
      _rootClient?: PrismaClient,
      _txClient?: Prisma.TransactionClient
    ): AuditDbClient | undefined => _rootClient ?? _txClient;

    expect(assertClientAssignable()).toBeUndefined();
  });
});
