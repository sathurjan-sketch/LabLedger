import type { BorrowStatus, DamageStatus, Prisma } from "@prisma/client";
import { describe, expect, it, vi } from "vitest";
import {
  buildNeedsAttentionItems,
  computeOperationalBreakdown,
  getDashboardSummary,
  type DashboardDbClient,
} from "@/server/services/dashboard.service";

const FIXED_NOW = new Date("2026-12-12T12:00:00.000Z");

function makeBorrowRow(overrides?: {
  id?: string;
  status?: BorrowStatus;
  dueDate?: Date;
}) {
  return {
    id: overrides?.id ?? "b_1",
    status: overrides?.status ?? ("ISSUED" as BorrowStatus),
    dueDate: overrides?.dueDate ?? new Date("2026-12-10T12:00:00.000Z"),
    createdAt: new Date("2026-12-08T12:00:00.000Z"),
    purpose: "Circuit analysis",
    equipment: { id: "eq_1", assetCode: "OSC-001", name: "Tektronix Scope" },
    student: { id: "student_1", name: "Ada Student", email: "ada@uni.edu" },
  };
}

function makeDamageRow() {
  return {
    id: "rep_1",
    status: "PENDING_VERIFICATION" as DamageStatus,
    description: "Loose BNC connector",
    createdAt: new Date("2026-12-11T09:00:00.000Z"),
    equipment: { id: "eq_2", assetCode: "DMM-002", name: "Fluke Multimeter" },
    reportedBy: { id: "student_1", name: "Ada Student", email: "ada@uni.edu" },
  };
}

describe("getDashboardSummary (F-07)", () => {
  it("excludes archived equipment and scopes STUDENT metrics & queues to actor.id", async () => {
    const equipmentCount = vi.fn(
      async (args?: { where?: Prisma.EquipmentWhereInput }) => {
        expect(args?.where?.isArchived).toBe(false);
        if (!args?.where?.status) return 10;
        if (args.where.status === "AVAILABLE") return 6;
        if (args.where.status === "BORROWED") return 3;
        return 1;
      }
    );

    const borrowCount = vi.fn(
      async (args?: { where?: Prisma.BorrowRequestWhereInput }) => {
        expect(args?.where?.studentId).toBe("student_1");
        if (args?.where?.dueDate) return 1;
        if (args?.where?.status === "ISSUED") return 2;
        if (args?.where?.status === "PENDING") return 1;
        return 0;
      }
    );

    const damageCount = vi.fn(
      async (args?: { where?: Prisma.DamageReportWhereInput }) => {
        expect(args?.where?.reportedById).toBe("student_1");
        if (args?.where?.status === "PENDING_VERIFICATION") return 1;
        return 2;
      }
    );

    const borrowFindMany = vi.fn(async (args: { where?: Prisma.BorrowRequestWhereInput }) => {
      expect(args.where?.studentId).toBe("student_1");
      if (args.where?.dueDate) {
        return [makeBorrowRow({ id: "b_overdue", status: "ISSUED" })];
      }
      return [
        makeBorrowRow({
          id: "b_recent",
          status: "PENDING",
          dueDate: new Date("2026-12-15T12:00:00.000Z"),
        }),
      ];
    });

    const damageFindMany = vi.fn(async () => []);

    const client: DashboardDbClient = {
      equipment: { count: equipmentCount },
      borrowRequest: { count: borrowCount, findMany: borrowFindMany },
      damageReport: { count: damageCount, findMany: damageFindMany },
    };

    const summary = await getDashboardSummary(
      { id: "student_1", role: "STUDENT" },
      { client, now: () => FIXED_NOW }
    );

    expect(summary.roleScope).toBe("STUDENT");
    expect(summary.inventory).toEqual({
      totalEquipment: 10,
      availableEquipment: 6,
      borrowedEquipment: 3,
      damagedOrMaintenanceEquipment: 1,
    });
    expect(summary.metrics).toEqual({
      overdueLoans: 1,
      activeLoans: 2,
      pendingApprovals: 1,
      openDamageReports: 2,
      pendingVerificationReports: 1,
    });
    expect(summary.queues.overdueLoanItems).toHaveLength(1);
    expect(summary.queues.overdueLoanItems[0]?.overdue).toBe(true);
    expect(summary.queues.recentBorrowRequests).toHaveLength(1);
    expect(summary.queues.recentBorrowRequests[0]?.overdue).toBe(false);
    expect(summary.queues.pendingApprovalItems).toEqual([]);
    expect(summary.queues.pendingDamageReports).toEqual([]);
    expect(damageFindMany).not.toHaveBeenCalled();
  });

  it("returns lab-wide counts and staff queues for LAB_ASSISTANT and ADMIN", async () => {
    const equipmentCount = vi.fn(
      async (args?: { where?: Prisma.EquipmentWhereInput }) => {
        expect(args?.where?.isArchived).toBe(false);
        if (!args?.where?.status) return 25;
        if (args.where.status === "AVAILABLE") return 15;
        if (args.where.status === "BORROWED") return 6;
        return 4;
      }
    );

    const borrowCount = vi.fn(
      async (args?: { where?: Prisma.BorrowRequestWhereInput }) => {
        expect(args?.where?.studentId).toBeUndefined();
        if (args?.where?.dueDate) return 2;
        if (args?.where?.status === "ISSUED") return 6;
        if (args?.where?.status === "PENDING") return 3;
        return 0;
      }
    );

    const damageCount = vi.fn(
      async (args?: { where?: Prisma.DamageReportWhereInput }) => {
        expect(args?.where?.reportedById).toBeUndefined();
        if (args?.where?.status === "PENDING_VERIFICATION") return 2;
        return 5;
      }
    );

    const borrowFindMany = vi.fn(
      async (args: { where?: Prisma.BorrowRequestWhereInput }) => {
        if (args.where?.dueDate) {
          return [makeBorrowRow({ id: "b_overdue", status: "ISSUED" })];
        }
        return [
          makeBorrowRow({
            id: "b_pending",
            status: "PENDING",
            dueDate: new Date("2026-12-16T12:00:00.000Z"),
          }),
        ];
      }
    );

    const damageFindMany = vi.fn(async () => [makeDamageRow()]);

    const client: DashboardDbClient = {
      equipment: { count: equipmentCount },
      borrowRequest: { count: borrowCount, findMany: borrowFindMany },
      damageReport: { count: damageCount, findMany: damageFindMany },
    };

    const summary = await getDashboardSummary(
      { id: "staff_1", role: "LAB_ASSISTANT" },
      { client, now: () => FIXED_NOW }
    );

    expect(summary.roleScope).toBe("STAFF");
    expect(summary.inventory.totalEquipment).toBe(25);
    expect(summary.metrics).toEqual({
      overdueLoans: 2,
      activeLoans: 6,
      pendingApprovals: 3,
      openDamageReports: 5,
      pendingVerificationReports: 2,
    });
    expect(summary.queues.overdueLoanItems).toHaveLength(1);
    expect(summary.queues.pendingApprovalItems).toHaveLength(1);
    expect(summary.queues.pendingDamageReports).toHaveLength(1);
    expect(summary.queues.recentBorrowRequests).toEqual([]);

    const attentionItems = buildNeedsAttentionItems(summary);
    expect(attentionItems).toHaveLength(3);
    expect(attentionItems.map((item) => item.issueType)).toEqual([
      "Overdue Return",
      "Pending Borrow Request",
      "Damage Verification",
    ]);
    expect(attentionItems.map((item) => item.actionLabel)).toEqual([
      "Process Return",
      "Review",
      "Verify",
    ]);
    expect(attentionItems.map((item) => item.actionHref)).toEqual([
      "/borrowings",
      "/borrowings",
      "/maintenance",
    ]);
  });

  it("builds scoped Needs Attention items for STUDENT including pending requests and damage reports", () => {
    const studentSummary = {
      roleScope: "STUDENT" as const,
      inventory: {
        totalEquipment: 10,
        availableEquipment: 6,
        borrowedEquipment: 3,
        damagedOrMaintenanceEquipment: 1,
      },
      metrics: {
        overdueLoans: 1,
        activeLoans: 1,
        pendingApprovals: 1,
        openDamageReports: 1,
        pendingVerificationReports: 1,
      },
      queues: {
        overdueLoanItems: [
          { ...makeBorrowRow({ id: "b_ov", status: "ISSUED" }), overdue: true },
        ],
        recentBorrowRequests: [
          {
            ...makeBorrowRow({
              id: "b_pend",
              status: "PENDING",
              dueDate: new Date("2026-12-16T12:00:00.000Z"),
            }),
            overdue: false,
          },
          {
            ...makeBorrowRow({
              id: "b_ret",
              status: "RETURNED",
              dueDate: new Date("2026-12-11T12:00:00.000Z"),
            }),
            overdue: false,
          },
        ],
        pendingApprovalItems: [],
        pendingDamageReports: [],
      },
    };

    const items = buildNeedsAttentionItems(studentSummary, [makeDamageRow()]);
    expect(items).toHaveLength(3);
    expect(items.map((item) => item.issueType)).toEqual([
      "Overdue Return",
      "Pending Borrow Request",
      "Damage Verification",
    ]);
    expect(items.map((item) => item.actionLabel)).toEqual([
      "View Loan",
      "View Request",
      "View Report",
    ]);
  });

  it("computes category availability percentages and top recently added assets", () => {
    const breakdown = computeOperationalBreakdown(
      [
        {
          id: "eq_1",
          assetCode: "LL-OSC-204",
          name: "Tektronix MDO3024",
          status: "AVAILABLE",
          createdAt: new Date("2026-12-01T10:00:00.000Z"),
          category: { id: "cat_osc", name: "Oscilloscopes" },
          location: { name: "Main Electronics Lab" },
        },
        {
          id: "eq_2",
          assetCode: "LL-OSC-108",
          name: "Rigol DS1054Z",
          status: "DAMAGED",
          createdAt: new Date("2026-12-05T10:00:00.000Z"),
          category: { id: "cat_osc", name: "Oscilloscopes" },
          location: { name: "Tool Crib" },
        },
        {
          id: "eq_3",
          assetCode: "LL-PWR-042",
          name: "Rigol DP832",
          status: "AVAILABLE",
          createdAt: new Date("2026-12-11T10:00:00.000Z"),
          category: { id: "cat_pwr", name: "Power Supplies" },
          location: { name: "Tool Crib" },
        },
      ],
      2
    );

    expect(breakdown.categoryAvailability).toEqual([
      {
        categoryId: "cat_osc",
        categoryName: "Oscilloscopes",
        total: 2,
        available: 1,
        borrowed: 0,
        maintenance: 1,
        availabilityPercent: 50,
      },
      {
        categoryId: "cat_pwr",
        categoryName: "Power Supplies",
        total: 1,
        available: 1,
        borrowed: 0,
        maintenance: 0,
        availabilityPercent: 100,
      },
    ]);
    expect(breakdown.recentlyAddedAssets.map((a) => a.assetCode)).toEqual([
      "LL-PWR-042",
      "LL-OSC-108",
    ]);
  });
});
