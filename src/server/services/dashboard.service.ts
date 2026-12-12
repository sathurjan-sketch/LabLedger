import type {
  BorrowStatus,
  DamageStatus,
  Prisma,
  Role,
} from "@prisma/client";
import { db } from "@/lib/db";
import { isOverdue } from "@/lib/utils";

export interface DashboardBorrowQueueItem {
  id: string;
  status: BorrowStatus;
  dueDate: Date;
  createdAt: Date;
  purpose: string | null;
  overdue: boolean;
  equipment: {
    id: string;
    assetCode: string;
    name: string;
  };
  student: {
    id: string;
    name: string;
    email: string;
  };
}

export interface DashboardDamageQueueItem {
  id: string;
  status: DamageStatus;
  description: string;
  createdAt: Date;
  equipment: {
    id: string;
    assetCode: string;
    name: string;
  };
  reportedBy: {
    id: string;
    name: string;
    email: string;
  };
}

export interface DashboardSummary {
  roleScope: "STUDENT" | "STAFF";
  inventory: {
    totalEquipment: number;
    availableEquipment: number;
    borrowedEquipment: number;
    damagedOrMaintenanceEquipment: number;
  };
  metrics: {
    overdueLoans: number;
    activeLoans: number;
    pendingApprovals: number;
    openDamageReports: number;
    pendingVerificationReports: number;
  };
  queues: {
    overdueLoanItems: DashboardBorrowQueueItem[];
    recentBorrowRequests: DashboardBorrowQueueItem[];
    pendingApprovalItems: DashboardBorrowQueueItem[];
    pendingDamageReports: DashboardDamageQueueItem[];
  };
}

interface RawDashboardBorrowRow {
  id: string;
  status: BorrowStatus;
  dueDate: Date;
  createdAt: Date;
  purpose: string | null;
  equipment: {
    id: string;
    assetCode: string;
    name: string;
  };
  student: {
    id: string;
    name: string;
    email: string;
  };
}

interface RawDashboardDamageRow {
  id: string;
  status: DamageStatus;
  description: string;
  createdAt: Date;
  equipment: {
    id: string;
    assetCode: string;
    name: string;
  };
  reportedBy: {
    id: string;
    name: string;
    email: string;
  };
}

export interface DashboardDbClient {
  equipment: {
    count: (args?: { where?: Prisma.EquipmentWhereInput }) => Promise<number>;
  };
  borrowRequest: {
    count: (args?: {
      where?: Prisma.BorrowRequestWhereInput;
    }) => Promise<number>;
    findMany: (args: {
      where?: Prisma.BorrowRequestWhereInput;
      select: typeof BORROW_QUEUE_SELECT;
      orderBy: Prisma.BorrowRequestOrderByWithRelationInput;
      take: number;
    }) => Promise<RawDashboardBorrowRow[]>;
  };
  damageReport: {
    count: (args?: {
      where?: Prisma.DamageReportWhereInput;
    }) => Promise<number>;
    findMany: (args: {
      where?: Prisma.DamageReportWhereInput;
      select: typeof DAMAGE_QUEUE_SELECT;
      orderBy: Prisma.DamageReportOrderByWithRelationInput;
      take: number;
    }) => Promise<RawDashboardDamageRow[]>;
  };
}

export interface DashboardServiceOptions {
  client?: DashboardDbClient;
  now?: () => Date;
}

const BORROW_QUEUE_SELECT = {
  id: true,
  status: true,
  dueDate: true,
  createdAt: true,
  purpose: true,
  equipment: {
    select: {
      id: true,
      assetCode: true,
      name: true,
    },
  },
  student: {
    select: {
      id: true,
      name: true,
      email: true,
    },
  },
} as const;

const DAMAGE_QUEUE_SELECT = {
  id: true,
  status: true,
  description: true,
  createdAt: true,
  equipment: {
    select: {
      id: true,
      assetCode: true,
      name: true,
    },
  },
  reportedBy: {
    select: {
      id: true,
      name: true,
      email: true,
    },
  },
} as const;

const OPEN_DAMAGE_STATUSES: DamageStatus[] = [
  "PENDING_VERIFICATION",
  "VERIFIED",
  "IN_REPAIR",
];

const QUEUE_LIMIT = 5;

function mapBorrowRow(
  row: RawDashboardBorrowRow,
  now: Date
): DashboardBorrowQueueItem {
  return {
    id: row.id,
    status: row.status,
    dueDate: row.dueDate,
    createdAt: row.createdAt,
    purpose: row.purpose,
    overdue: isOverdue(row.status, row.dueDate, now),
    equipment: row.equipment,
    student: row.student,
  };
}

export async function getDashboardSummary(
  actor: { id: string; role: Role },
  options: DashboardServiceOptions = {}
): Promise<DashboardSummary> {
  const client: DashboardDbClient =
    options.client ?? (db as unknown as DashboardDbClient);
  const now = (options.now ?? (() => new Date()))();
  const isStudent = actor.role === "STUDENT";

  if (isStudent) {
    const [
      totalEquipment,
      availableEquipment,
      borrowedEquipment,
      damagedOrMaintenanceEquipment,
      activeLoans,
      pendingApprovals,
      overdueLoans,
      openDamageReports,
      pendingVerificationReports,
      overdueRows,
      recentRows,
    ] = await Promise.all([
      client.equipment.count({ where: { isArchived: false } }),
      client.equipment.count({
        where: { isArchived: false, status: "AVAILABLE" },
      }),
      client.equipment.count({
        where: { isArchived: false, status: "BORROWED" },
      }),
      client.equipment.count({
        where: {
          isArchived: false,
          status: { in: ["DAMAGED", "IN_MAINTENANCE"] },
        },
      }),
      client.borrowRequest.count({
        where: { studentId: actor.id, status: "ISSUED" },
      }),
      client.borrowRequest.count({
        where: { studentId: actor.id, status: "PENDING" },
      }),
      client.borrowRequest.count({
        where: {
          studentId: actor.id,
          status: "ISSUED",
          dueDate: { lt: now },
        },
      }),
      client.damageReport.count({
        where: {
          reportedById: actor.id,
          status: { in: OPEN_DAMAGE_STATUSES },
        },
      }),
      client.damageReport.count({
        where: {
          reportedById: actor.id,
          status: "PENDING_VERIFICATION",
        },
      }),
      client.borrowRequest.findMany({
        where: {
          studentId: actor.id,
          status: "ISSUED",
          dueDate: { lt: now },
        },
        select: BORROW_QUEUE_SELECT,
        orderBy: { dueDate: "asc" },
        take: QUEUE_LIMIT,
      }),
      client.borrowRequest.findMany({
        where: { studentId: actor.id },
        select: BORROW_QUEUE_SELECT,
        orderBy: { createdAt: "desc" },
        take: QUEUE_LIMIT,
      }),
    ]);

    return {
      roleScope: "STUDENT",
      inventory: {
        totalEquipment,
        availableEquipment,
        borrowedEquipment,
        damagedOrMaintenanceEquipment,
      },
      metrics: {
        overdueLoans,
        activeLoans,
        pendingApprovals,
        openDamageReports,
        pendingVerificationReports,
      },
      queues: {
        overdueLoanItems: overdueRows.map((row) => mapBorrowRow(row, now)),
        recentBorrowRequests: recentRows.map((row) => mapBorrowRow(row, now)),
        pendingApprovalItems: [],
        pendingDamageReports: [],
      },
    };
  }

  const [
    totalEquipment,
    availableEquipment,
    borrowedEquipment,
    damagedOrMaintenanceEquipment,
    activeLoans,
    pendingApprovals,
    overdueLoans,
    openDamageReports,
    pendingVerificationReports,
    overdueRows,
    pendingApprovalRows,
    pendingDamageRows,
  ] = await Promise.all([
    client.equipment.count({ where: { isArchived: false } }),
    client.equipment.count({
      where: { isArchived: false, status: "AVAILABLE" },
    }),
    client.equipment.count({
      where: { isArchived: false, status: "BORROWED" },
    }),
    client.equipment.count({
      where: {
        isArchived: false,
        status: { in: ["DAMAGED", "IN_MAINTENANCE"] },
      },
    }),
    client.borrowRequest.count({ where: { status: "ISSUED" } }),
    client.borrowRequest.count({ where: { status: "PENDING" } }),
    client.borrowRequest.count({
      where: { status: "ISSUED", dueDate: { lt: now } },
    }),
    client.damageReport.count({
      where: { status: { in: OPEN_DAMAGE_STATUSES } },
    }),
    client.damageReport.count({
      where: { status: "PENDING_VERIFICATION" },
    }),
    client.borrowRequest.findMany({
      where: { status: "ISSUED", dueDate: { lt: now } },
      select: BORROW_QUEUE_SELECT,
      orderBy: { dueDate: "asc" },
      take: QUEUE_LIMIT,
    }),
    client.borrowRequest.findMany({
      where: { status: "PENDING" },
      select: BORROW_QUEUE_SELECT,
      orderBy: { createdAt: "asc" },
      take: QUEUE_LIMIT,
    }),
    client.damageReport.findMany({
      where: { status: "PENDING_VERIFICATION" },
      select: DAMAGE_QUEUE_SELECT,
      orderBy: { createdAt: "asc" },
      take: QUEUE_LIMIT,
    }),
  ]);

  return {
    roleScope: "STAFF",
    inventory: {
      totalEquipment,
      availableEquipment,
      borrowedEquipment,
      damagedOrMaintenanceEquipment,
    },
    metrics: {
      overdueLoans,
      activeLoans,
      pendingApprovals,
      openDamageReports,
      pendingVerificationReports,
    },
    queues: {
      overdueLoanItems: overdueRows.map((row) => mapBorrowRow(row, now)),
      recentBorrowRequests: [],
      pendingApprovalItems: pendingApprovalRows.map((row) =>
        mapBorrowRow(row, now)
      ),
      pendingDamageReports: pendingDamageRows,
    },
  };
}
