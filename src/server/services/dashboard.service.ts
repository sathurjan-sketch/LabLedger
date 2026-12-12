import type {
  BorrowStatus,
  DamageStatus,
  Prisma,
  Role,
} from "@prisma/client";
import { db } from "@/lib/db";
import { isOverdue } from "@/lib/utils";

export interface DashboardEquipmentRef {
  id: string;
  assetCode: string;
  name: string;
  serialNumber?: string | null;
  location?: {
    name: string;
  } | null;
}

export interface DashboardBorrowQueueItem {
  id: string;
  status: BorrowStatus;
  dueDate: Date;
  createdAt: Date;
  purpose: string | null;
  overdue: boolean;
  equipment: DashboardEquipmentRef;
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
  equipment: DashboardEquipmentRef;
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

export type NeedsAttentionIssueType =
  | "Overdue Return"
  | "Pending Borrow Request"
  | "Damage Verification";

export interface NeedsAttentionItem {
  id: string;
  kind: "OVERDUE_RETURN" | "PENDING_BORROW" | "DAMAGE_VERIFICATION";
  issueType: NeedsAttentionIssueType;
  equipment: DashboardEquipmentRef;
  userName: string;
  userEmail: string;
  date: Date;
  dateContext: string;
  detailNote?: string | null;
  borrowStatus?: BorrowStatus;
  dueDate?: Date;
  damageStatus?: DamageStatus;
  actionLabel: string;
  actionHref: string;
}

export interface RecentActivityItem {
  id: string;
  userName: string;
  userRole?: Role;
  activity: string;
  asset?: {
    id: string;
    assetCode: string;
    name: string;
  };
  entityMeta?: string;
  timestamp: Date;
}

interface RawDashboardBorrowRow {
  id: string;
  status: BorrowStatus;
  dueDate: Date;
  createdAt: Date;
  purpose: string | null;
  equipment: DashboardEquipmentRef;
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
  equipment: DashboardEquipmentRef;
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
      serialNumber: true,
      location: {
        select: {
          name: true,
        },
      },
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
      serialNumber: true,
      location: {
        select: {
          name: true,
        },
      },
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

export function buildNeedsAttentionItems(
  summary: DashboardSummary,
  extraStudentPendingDamage: ReadonlyArray<DashboardDamageQueueItem> = []
): NeedsAttentionItem[] {
  const isStaff = summary.roleScope === "STAFF";
  const items: NeedsAttentionItem[] = [];

  for (const loan of summary.queues.overdueLoanItems) {
    items.push({
      id: `overdue-${loan.id}`,
      kind: "OVERDUE_RETURN",
      issueType: "Overdue Return",
      equipment: loan.equipment,
      userName: loan.student.name,
      userEmail: loan.student.email,
      date: loan.dueDate,
      dateContext: "Expected return",
      detailNote: loan.purpose,
      borrowStatus: loan.status,
      dueDate: loan.dueDate,
      actionLabel: isStaff ? "Process Return" : "View Loan",
      actionHref: "/borrowings",
    });
  }

  const pendingBorrows = isStaff
    ? summary.queues.pendingApprovalItems
    : summary.queues.recentBorrowRequests.filter(
        (req) => req.status === "PENDING"
      );

  for (const request of pendingBorrows) {
    items.push({
      id: `borrow-${request.id}`,
      kind: "PENDING_BORROW",
      issueType: "Pending Borrow Request",
      equipment: request.equipment,
      userName: request.student.name,
      userEmail: request.student.email,
      date: request.dueDate,
      dateContext: "Requested return",
      detailNote: request.purpose,
      borrowStatus: request.status,
      dueDate: request.dueDate,
      actionLabel: isStaff ? "Review" : "View Request",
      actionHref: "/borrowings",
    });
  }

  const pendingDamage = isStaff
    ? summary.queues.pendingDamageReports
    : extraStudentPendingDamage;

  for (const report of pendingDamage) {
    items.push({
      id: `damage-${report.id}`,
      kind: "DAMAGE_VERIFICATION",
      issueType: "Damage Verification",
      equipment: report.equipment,
      userName: report.reportedBy.name,
      userEmail: report.reportedBy.email,
      date: report.createdAt,
      dateContext: "Reported",
      detailNote: report.description,
      damageStatus: report.status,
      actionLabel: isStaff ? "Verify" : "View Report",
      actionHref: "/maintenance",
    });
  }

  return items;
}

const AUDIT_ACTION_LABELS: Readonly<Record<string, string>> = {
  BOOTSTRAP_ADMIN: "Bootstrapped administrator account",
  UPDATE_PROFILE: "Updated account profile",
  UPDATE_USER_ADMIN: "Updated user role or access",
  CREATE_CATEGORY: "Created equipment category",
  UPDATE_CATEGORY: "Updated equipment category",
  DELETE_CATEGORY: "Deleted equipment category",
  CREATE_LOCATION: "Created laboratory location",
  UPDATE_LOCATION: "Updated laboratory location",
  DELETE_LOCATION: "Deleted laboratory location",
  CREATE_EQUIPMENT: "Registered new asset",
  UPDATE_EQUIPMENT: "Updated asset specification",
  ARCHIVE_EQUIPMENT: "Archived laboratory asset",
  RESTORE_EQUIPMENT: "Restored laboratory asset",
  DELETE_EQUIPMENT: "Deleted laboratory asset",
  CREATE_BORROW_REQUEST: "Submitted loan request",
  APPROVE_BORROW: "Approved loan request",
  APPROVE_BORROW_REQUEST: "Approved loan request",
  REJECT_BORROW: "Rejected loan request",
  REJECT_BORROW_REQUEST: "Rejected loan request",
  CANCEL_BORROW: "Cancelled loan request",
  CANCEL_BORROW_REQUEST: "Cancelled loan request",
  ISSUE_EQUIPMENT: "Issued equipment to custodian",
  RETURN_EQUIPMENT: "Recorded equipment return",
  CREATE_DAMAGE_REPORT: "Reported equipment damage",
  VERIFY_DAMAGE_REPORT: "Verified damage report",
  RESOLVE_DAMAGE_REPORT: "Resolved maintenance ticket",
};

function formatAuditAction(action: string): string {
  const known = AUDIT_ACTION_LABELS[action];
  if (known) {
    return known;
  }
  const normalized = action.toLowerCase().replace(/_/g, " ");
  return normalized.charAt(0).toUpperCase() + normalized.slice(1);
}

function formatBorrowActivity(status: BorrowStatus): string {
  switch (status) {
    case "PENDING":
      return "Submitted borrow request";
    case "APPROVED":
      return "Borrow request approved";
    case "ISSUED":
      return "Equipment issued to custodian";
    case "RETURNED":
      return "Equipment returned to lab";
    case "REJECTED":
      return "Borrow request rejected";
    case "CANCELLED":
      return "Borrow request cancelled";
  }
}

function formatDamageActivity(status: DamageStatus): string {
  switch (status) {
    case "PENDING_VERIFICATION":
      return "Reported equipment damage";
    case "VERIFIED":
      return "Verified equipment fault";
    case "IN_REPAIR":
      return "Moved equipment into repair";
    case "RESOLVED":
      return "Completed maintenance repair";
  }
}

function readMetadataString(
  metadata: Prisma.JsonValue | null,
  key: string
): string | undefined {
  if (
    typeof metadata === "object" &&
    metadata !== null &&
    !Array.isArray(metadata)
  ) {
    const value = metadata[key];
    if (typeof value === "string" && value.trim().length > 0) {
      return value.trim();
    }
  }
  return undefined;
}

export async function getStudentPendingDamageReports(
  studentId: string
): Promise<DashboardDamageQueueItem[]> {
  return db.damageReport.findMany({
    where: {
      reportedById: studentId,
      status: "PENDING_VERIFICATION",
    },
    select: DAMAGE_QUEUE_SELECT,
    orderBy: { createdAt: "desc" },
    take: QUEUE_LIMIT,
  });
}

export async function getRecentDashboardActivity(
  actor: { id: string; role: Role },
  limit = 8
): Promise<RecentActivityItem[]> {
  if (actor.role === "ADMIN") {
    const logs = await db.auditLog.findMany({
      orderBy: { createdAt: "desc" },
      take: limit,
      select: {
        id: true,
        action: true,
        entityType: true,
        entityId: true,
        metadata: true,
        createdAt: true,
        actor: {
          select: {
            name: true,
            role: true,
          },
        },
      },
    });

    const equipmentIds = new Set<string>();
    for (const log of logs) {
      if (log.entityType === "Equipment") {
        equipmentIds.add(log.entityId);
      } else {
        const metaEqId = readMetadataString(log.metadata, "equipmentId");
        if (metaEqId) {
          equipmentIds.add(metaEqId);
        }
      }
    }

    const equipmentLookup = new Map<
      string,
      { id: string; assetCode: string; name: string }
    >();
    if (equipmentIds.size > 0) {
      const assets = await db.equipment.findMany({
        where: { id: { in: Array.from(equipmentIds) } },
        select: { id: true, assetCode: true, name: true },
      });
      for (const asset of assets) {
        equipmentLookup.set(asset.id, asset);
      }
    }

    return logs.map((log) => {
      const linkedEqId =
        log.entityType === "Equipment"
          ? log.entityId
          : readMetadataString(log.metadata, "equipmentId");
      const asset = linkedEqId ? equipmentLookup.get(linkedEqId) : undefined;
      const metaCode = readMetadataString(log.metadata, "assetCode");
      const metaName = readMetadataString(log.metadata, "name");

      return {
        id: log.id,
        userName: log.actor.name,
        userRole: log.actor.role,
        activity: formatAuditAction(log.action),
        asset,
        entityMeta: !asset
          ? metaCode
            ? `${metaCode}${metaName ? ` · ${metaName}` : ""}`
            : metaName
              ? `${log.entityType} · ${metaName}`
              : `${log.entityType} #${log.entityId.slice(-6)}`
          : undefined,
        timestamp: log.createdAt,
      };
    });
  }

  const isStudent = actor.role === "STUDENT";
  const [borrowEvents, damageEvents] = await Promise.all([
    db.borrowRequest.findMany({
      where: isStudent ? { studentId: actor.id } : undefined,
      orderBy: { updatedAt: "desc" },
      take: limit,
      select: {
        id: true,
        status: true,
        updatedAt: true,
        equipment: {
          select: { id: true, assetCode: true, name: true },
        },
        student: {
          select: { name: true },
        },
      },
    }),
    db.damageReport.findMany({
      where: isStudent ? { reportedById: actor.id } : undefined,
      orderBy: { updatedAt: "desc" },
      take: limit,
      select: {
        id: true,
        status: true,
        updatedAt: true,
        equipment: {
          select: { id: true, assetCode: true, name: true },
        },
        reportedBy: {
          select: { name: true },
        },
      },
    }),
  ]);

  const combined: RecentActivityItem[] = [
    ...borrowEvents.map((row) => ({
      id: `borrow-act-${row.id}`,
      userName: row.student.name,
      activity: formatBorrowActivity(row.status),
      asset: row.equipment,
      timestamp: row.updatedAt,
    })),
    ...damageEvents.map((row) => ({
      id: `damage-act-${row.id}`,
      userName: row.reportedBy.name,
      activity: formatDamageActivity(row.status),
      asset: row.equipment,
      timestamp: row.updatedAt,
    })),
  ];

  combined.sort((a, b) => b.timestamp.getTime() - a.timestamp.getTime());
  return combined.slice(0, limit);
}
