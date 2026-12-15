import { describe, expect, it, vi } from "vitest";
import { ConflictError } from "@/lib/errors";
import {
  getPrismaErrorCode,
  isForeignKeyError,
  isUniqueConstraintError,
} from "@/lib/prisma-errors";
import {
  approveBorrowRequest,
  createBorrowRequest,
  issueBorrowRequest,
  type BorrowingDbClient,
  type BorrowingTransactionClient,
} from "@/server/services/borrowing.service";

describe("Phase C concurrency & Prisma error guards", () => {
  it("classifies Prisma P2002 and P2003 error codes safely", () => {
    expect(getPrismaErrorCode({ code: "P2002" })).toBe("P2002");
    expect(getPrismaErrorCode({ code: "P2003" })).toBe("P2003");
    expect(getPrismaErrorCode(new Error("generic"))).toBeNull();
    expect(getPrismaErrorCode(null)).toBeNull();

    expect(isUniqueConstraintError({ code: "P2002" })).toBe(true);
    expect(isUniqueConstraintError({ code: "P2003" })).toBe(false);
    expect(isForeignKeyError({ code: "P2003" })).toBe(true);
    expect(isForeignKeyError({ code: "P2002" })).toBe(false);
  });

  it("acquires FOR UPDATE lock and maps P2002 to ConflictError in createBorrowRequest", async () => {
    const queryRawSpy = vi.fn(async () => [{ id: "eq_1" }]);
    const mockTx = {
      $queryRaw: queryRawSpy,
      equipment: {
        findUnique: vi.fn(async () => ({
          id: "eq_1",
          status: "AVAILABLE",
          isArchived: false,
        })),
      },
      borrowRequest: {
        findFirst: vi.fn(async () => null),
        create: vi.fn(async () => {
          throw { code: "P2002" };
        }),
      },
      auditLog: { create: vi.fn() },
    } as unknown as BorrowingTransactionClient;

    const client: BorrowingDbClient = {
      borrowRequest: {
        findMany: vi.fn(),
        count: vi.fn(),
      },
      $transaction: async <T>(
        cb: (tx: BorrowingTransactionClient) => Promise<T>
      ): Promise<T> => cb(mockTx),
    };

    await expect(
      createBorrowRequest(
        "student_1",
        {
          equipmentId: "eq_1",
          dueDate: new Date(Date.now() + 2 * 24 * 60 * 60 * 1000),
        },
        { client }
      )
    ).rejects.toBeInstanceOf(ConflictError);

    expect(queryRawSpy).toHaveBeenCalledTimes(1);
  });

  it("acquires FOR UPDATE lock and maps P2002 to ConflictError in approveBorrowRequest & issueBorrowRequest", async () => {
    const queryRawSpy = vi.fn(async () => [{ id: "eq_1" }]);
    const makeTx = (status: "PENDING" | "APPROVED") =>
      ({
        $queryRaw: queryRawSpy,
        equipment: {
          update: vi.fn(async () => ({})),
        },
        borrowRequest: {
          findUnique: vi.fn(async () => ({
            id: "req_1",
            equipmentId: "eq_1",
            studentId: "student_1",
            status,
            equipment: {
              id: "eq_1",
              status: "AVAILABLE",
              isArchived: false,
            },
          })),
          findFirst: vi.fn(async () => null),
          update: vi.fn(async () => {
            throw { code: "P2002" };
          }),
        },
        auditLog: { create: vi.fn() },
      }) as unknown as BorrowingTransactionClient;

    const makeClient = (status: "PENDING" | "APPROVED"): BorrowingDbClient => ({
      borrowRequest: { findMany: vi.fn(), count: vi.fn() },
      $transaction: async <T>(
        cb: (tx: BorrowingTransactionClient) => Promise<T>
      ): Promise<T> => cb(makeTx(status)),
    });

    await expect(
      approveBorrowRequest("staff_1", "req_1", { client: makeClient("PENDING") })
    ).rejects.toBeInstanceOf(ConflictError);
    await expect(
      issueBorrowRequest("staff_1", "req_1", { client: makeClient("APPROVED") })
    ).rejects.toBeInstanceOf(ConflictError);

    expect(queryRawSpy).toHaveBeenCalledTimes(2);
  });
});
