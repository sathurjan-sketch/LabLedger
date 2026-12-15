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
import { generateEquipmentQr } from "@/lib/qr";
import {
  approveBorrowRequest,
  createBorrowRequest,
  issueBorrowRequest,
  returnBorrowRequest,
  type BorrowingDbClient,
  type BorrowingTransactionClient,
  type BorrowRequestWithRelations,
} from "@/server/services/borrowing.service";
import {
  createEquipment,
  type EquipmentDbClient,
  type EquipmentTransactionClient,
  type EquipmentWithRelations,
} from "@/server/services/equipment.service";
import {
  createDamageReport,
  resolveDamageReport,
  verifyDamageReport,
  type DamageReportWithRelations,
  type MaintenanceDbClient,
  type MaintenanceTransactionClient,
} from "@/server/services/maintenance.service";

const FIXED_NOW = new Date("2026-12-12T10:00:00.000Z");

describe("Core LabLedger end-to-end stateful workflows (T-041)", () => {
  it("runs Flow 1 (equipment creation + QR), Flow 2 (borrow -> approve -> issue -> return), and Flow 3 (student damage report -> staff verify -> resolve) with full AuditLog trail", async () => {
    const category: Category = {
      id: "clxcat000000000000000001",
      name: "Oscilloscopes",
      description: "Digital storage scopes",
      createdAt: FIXED_NOW,
      updatedAt: FIXED_NOW,
    };
    const location: Location = {
      id: "clxloc000000000000000001",
      name: "Lab A",
      building: "Engineering Hall",
      room: "201",
      createdAt: FIXED_NOW,
      updatedAt: FIXED_NOW,
    };
    const studentUser = {
      id: "user_student_1",
      name: "Ada Student",
      email: "ada@uni.edu",
      role: "STUDENT" as const,
    };
    const staffUser = {
      id: "user_staff_1",
      name: "Bob Assistant",
      email: "bob@uni.edu",
      role: "LAB_ASSISTANT" as const,
    };

    const equipmentStore: Equipment[] = [];
    const borrowStore: BorrowRequest[] = [];
    const damageStore: DamageReport[] = [];
    const auditStore: AuditLog[] = [];
    let idSeq = 1;

    const hydrateEquipment = (eq: Equipment): EquipmentWithRelations => ({
      ...eq,
      category,
      location,
    });

    const hydrateBorrow = (b: BorrowRequest): BorrowRequestWithRelations => {
      const eq = equipmentStore.find((e) => e.id === b.equipmentId)!;
      return {
        ...b,
        equipment: hydrateEquipment(eq),
        student: studentUser,
        approvedBy: b.approvedById ? staffUser : null,
        issuedBy: b.issuedById ? staffUser : null,
        returnedTo: b.returnedToId ? staffUser : null,
      };
    };

    const hydrateDamage = (d: DamageReport): DamageReportWithRelations => {
      const eq = equipmentStore.find((e) => e.id === d.equipmentId)!;
      return {
        ...d,
        equipment: {
          ...eq,
          category,
          location,
        },
        reportedBy: d.reportedById === staffUser.id ? staffUser : studentUser,
        verifiedBy: d.verifiedById ? staffUser : null,
      };
    };

    const sharedTx = {
      category: {
        findUnique: vi.fn(async (args: { where: { id: string } }) =>
          args.where.id === category.id ? category : null
        ),
      },
      location: {
        findUnique: vi.fn(async (args: { where: { id: string } }) =>
          args.where.id === location.id ? location : null
        ),
      },
      equipment: {
        findUnique: vi.fn(
          async (args: { where: { id?: string; assetCode?: string } }) =>
            equipmentStore.find(
              (e) =>
                (args.where.id && e.id === args.where.id) ||
                (args.where.assetCode && e.assetCode === args.where.assetCode)
            ) ?? null
        ),
        findFirst: vi.fn(
          async (args: {
            where?: {
              assetCode?: { equals: string };
            };
          }) =>
            equipmentStore.find(
              (e) =>
                args.where?.assetCode &&
                e.assetCode.toLowerCase() ===
                  args.where.assetCode.equals.toLowerCase()
            ) ?? null
        ),
        create: vi.fn(
          async (args: {
            data: {
              assetCode: string;
              name: string;
              serialNumber: string | null;
              description: string | null;
              status: Equipment["status"];
              isArchived: boolean;
              categoryId: string;
              locationId: string;
            };
          }) => {
            const created: Equipment = {
              id: `clxeq000000000000000000${idSeq++}`,
              ...args.data,
              createdAt: FIXED_NOW,
              updatedAt: FIXED_NOW,
            };
            equipmentStore.push(created);
            return hydrateEquipment(created);
          }
        ),
        update: vi.fn(
          async (args: { where: { id: string }; data: Partial<Equipment> }) => {
            const idx = equipmentStore.findIndex((e) => e.id === args.where.id);
            equipmentStore[idx] = {
              ...equipmentStore[idx]!,
              ...args.data,
              updatedAt: FIXED_NOW,
            };
            return hydrateEquipment(equipmentStore[idx]!);
          }
        ),
      },
      borrowRequest: {
        findUnique: vi.fn(
          async (args: {
            where: { id: string };
            include?: { equipment?: boolean };
          }) => {
            const found = borrowStore.find((b) => b.id === args.where.id);
            if (!found) return null;
            if (args.include?.equipment) {
              const eq = equipmentStore.find((e) => e.id === found.equipmentId)!;
              return { ...found, equipment: eq };
            }
            return found;
          }
        ),
        findFirst: vi.fn(
          async (args: {
            where: {
              equipmentId?: string;
              studentId?: string;
              status?: BorrowRequest["status"] | { in: BorrowRequest["status"][] };
              NOT?: { id: string };
            };
          }) =>
            borrowStore.find((b) => {
              if (args.where.equipmentId && b.equipmentId !== args.where.equipmentId) {
                return false;
              }
              if (args.where.studentId && b.studentId !== args.where.studentId) {
                return false;
              }
              if (args.where.NOT?.id && b.id === args.where.NOT.id) {
                return false;
              }
              if (typeof args.where.status === "string" && b.status !== args.where.status) {
                return false;
              }
              if (
                args.where.status &&
                typeof args.where.status === "object" &&
                !args.where.status.in.includes(b.status)
              ) {
                return false;
              }
              return true;
            }) ?? null
        ),
        create: vi.fn(
          async (args: {
            data: {
              equipmentId: string;
              studentId: string;
              status: BorrowRequest["status"];
              purpose: string | null;
              dueDate: Date;
            };
          }) => {
            const created: BorrowRequest = {
              id: `clxbr000000000000000000${idSeq++}`,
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
            borrowStore.push(created);
            return hydrateBorrow(created);
          }
        ),
        update: vi.fn(
          async (args: {
            where: { id: string };
            data: Partial<BorrowRequest>;
          }) => {
            const idx = borrowStore.findIndex((b) => b.id === args.where.id);
            borrowStore[idx] = {
              ...borrowStore[idx]!,
              ...args.data,
              updatedAt: FIXED_NOW,
            };
            return hydrateBorrow(borrowStore[idx]!);
          }
        ),
      },
      damageReport: {
        findUnique: vi.fn(
          async (args: {
            where: { id: string };
            include?: { equipment?: boolean };
          }) => {
            const found = damageStore.find((d) => d.id === args.where.id);
            if (!found) return null;
            if (args.include?.equipment) {
              const eq = equipmentStore.find((e) => e.id === found.equipmentId)!;
              return { ...found, equipment: eq };
            }
            return found;
          }
        ),
        create: vi.fn(
          async (args: {
            data: {
              equipmentId: string;
              reportedById: string;
              verifiedById: string | null;
              description: string;
              status: DamageStatus;
            };
          }) => {
            const created: DamageReport = {
              id: `clxdm000000000000000000${idSeq++}`,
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
            damageStore.push(created);
            return hydrateDamage(created);
          }
        ),
        update: vi.fn(
          async (args: {
            where: { id: string };
            data: Partial<DamageReport>;
          }) => {
            const idx = damageStore.findIndex((d) => d.id === args.where.id);
            damageStore[idx] = {
              ...damageStore[idx]!,
              ...args.data,
              updatedAt: FIXED_NOW,
            };
            return hydrateDamage(damageStore[idx]!);
          }
        ),
        count: vi.fn(
          async (args?: {
            where?: {
              equipmentId?: string;
              id?: { not: string };
              status?: { in: DamageStatus[] };
            };
          }) =>
            damageStore.filter((d) => {
              if (args?.where?.equipmentId && d.equipmentId !== args.where.equipmentId) {
                return false;
              }
              if (args?.where?.id?.not && d.id === args.where.id.not) {
                return false;
              }
              if (
                args?.where?.status?.in &&
                !args.where.status.in.includes(d.status)
              ) {
                return false;
              }
              return true;
            }).length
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
          }) => {
            const log: AuditLog = {
              id: `audit_${idSeq++}`,
              actorId: args.data.actorId,
              action: args.data.action,
              entityType: args.data.entityType,
              entityId: args.data.entityId,
              metadata: (args.data.metadata ?? null) as Prisma.JsonValue,
              createdAt: FIXED_NOW,
            };
            auditStore.push(log);
            return log;
          }
        ),
      },
    };

    const equipmentClient = {
      equipment: { findMany: vi.fn(), count: vi.fn(), findUnique: vi.fn() },
      $transaction: vi.fn(async <T>(cb: (tx: EquipmentTransactionClient) => Promise<T>) =>
        cb(sharedTx as unknown as EquipmentTransactionClient)
      ),
    } as unknown as EquipmentDbClient;

    const borrowingClient = {
      borrowRequest: { findMany: vi.fn(), count: vi.fn() },
      $transaction: vi.fn(async <T>(cb: (tx: BorrowingTransactionClient) => Promise<T>) =>
        cb(sharedTx as unknown as BorrowingTransactionClient)
      ),
    } as unknown as BorrowingDbClient;

    const maintenanceClient = {
      damageReport: { findMany: vi.fn(), count: vi.fn() },
      $transaction: vi.fn(async <T>(cb: (tx: MaintenanceTransactionClient) => Promise<T>) =>
        cb(sharedTx as unknown as MaintenanceTransactionClient)
      ),
    } as unknown as MaintenanceDbClient;

    // 1. Staff creates equipment & generates QR code
    const equipment = await createEquipment(
      staffUser.id,
      {
        assetCode: "OSC-E2E-01",
        name: "Tektronix TBS1052C",
        categoryId: category.id,
        locationId: location.id,
        serialNumber: "SN-9001",
        description: "50MHz 2-channel scope",
      },
      { client: equipmentClient }
    );
    expect(equipment.status).toBe("AVAILABLE");

    const qr = await generateEquipmentQr(equipment.id, "https://lab-ledger-jet.vercel.app");
    expect(qr.url).toBe(`https://lab-ledger-jet.vercel.app/equipment/${equipment.id}`);
    expect(qr.qrDataUrl).toMatch(/^data:image\/png;base64,/);
    expect(qr.qrSvg).toContain("<svg");

    // 2. Student requests -> Staff approves -> Staff issues -> Staff returns GOOD
    const req = await createBorrowRequest(
      studentUser.id,
      {
        equipmentId: equipment.id,
        dueDate: new Date("2026-12-16T10:00:00.000Z"),
        purpose: "Signals lab",
      },
      { client: borrowingClient, now: () => FIXED_NOW }
    );
    expect(req.status).toBe("PENDING");

    const approved = await approveBorrowRequest(staffUser.id, req.id, {
      client: borrowingClient,
    });
    expect(approved.status).toBe("APPROVED");

    const issued = await issueBorrowRequest(staffUser.id, req.id, {
      client: borrowingClient,
      now: () => FIXED_NOW,
    });
    expect(issued.status).toBe("ISSUED");
    expect(equipmentStore[0]?.status).toBe("BORROWED");

    const returned = await returnBorrowRequest(
      staffUser.id,
      req.id,
      { returnCondition: "GOOD", returnNotes: "Clean return" },
      { client: borrowingClient, now: () => FIXED_NOW }
    );
    expect(returned.status).toBe("RETURNED");
    expect(equipmentStore[0]?.status).toBe("AVAILABLE");

    // 3. Student submits damage report (BR-07: equipment stays AVAILABLE) -> Staff verifies -> Staff resolves
    const report = await createDamageReport(
      studentUser,
      {
        equipmentId: equipment.id,
        description: "Channel 2 probe clip broken.",
      },
      { client: maintenanceClient }
    );
    expect(report.status).toBe("PENDING_VERIFICATION");
    expect(equipmentStore[0]?.status).toBe("AVAILABLE");

    const verified = await verifyDamageReport(
      staffUser.id,
      report.id,
      { targetStatus: "IN_MAINTENANCE", repairNotes: "Replacing probe kit" },
      { client: maintenanceClient }
    );
    expect(verified.status).toBe("IN_REPAIR");
    expect(equipmentStore[0]?.status).toBe("IN_MAINTENANCE");

    const resolved = await resolveDamageReport(
      staffUser.id,
      report.id,
      { repairNotes: "Installed new probe and calibrated" },
      { client: maintenanceClient, now: () => FIXED_NOW }
    );
    expect(resolved.status).toBe("RESOLVED");
    expect(equipmentStore[0]?.status).toBe("AVAILABLE");

    // Verify complete BR-09 audit log trail
    expect(auditStore.map((entry) => entry.action)).toEqual([
      "CREATE_EQUIPMENT",
      "CREATE_BORROW_REQUEST",
      "APPROVE_BORROW_REQUEST",
      "ISSUE_EQUIPMENT",
      "RETURN_EQUIPMENT",
      "REPORT_DAMAGE",
      "VERIFY_DAMAGE_REPORT",
      "RESOLVE_DAMAGE_REPORT",
    ]);
  });
});
