import type {
  BorrowStatus,
  DamageStatus,
  EquipmentStatus,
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
  category?: {
    name: string;
  } | null;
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

export type ActivityEventType =
  | "ASSET_REGISTERED"
  | "BORROW_APPROVED"
  | "EQUIPMENT_ISSUED"
  | "EQUIPMENT_RETURNED"
  | "DAMAGE_REPORTED"
  | "MAINTENANCE_RESOLVED"
  | "SYSTEM_EVENT";

export interface RecentActivityItem {
  id: string;
  eventType: ActivityEventType;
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

export interface CategoryAvailabilityRow {
  categoryId: string;
  categoryName: string;
  total: number;
  available: number;
  borrowed: number;
  maintenance: number;
  availabilityPercent: number;
}

export interface RecentlyAddedAssetItem {
  id: string;
  assetCode: string;
  name: string;
  status: EquipmentStatus;
  categoryName: string;
  locationName: string;
  createdAt: Date;
}

export interface OperationalBreakdownEquipmentRow {
  id: string;
  assetCode: string;
  name: string;
  status: EquipmentStatus;
  createdAt: Date;
  category: {
    id: string;
    name: string;
  };
  location: {
    name: string;
  };
}

export interface DashboardOperationalBreakdown {
  categoryAvailability: CategoryAvailabilityRow[];
  recentlyAddedAssets: RecentlyAddedAssetItem[];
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
      category: {
        select: {
          name: true,
        },
      },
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
      category: {
        select: {
          name: true,
        },
      },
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

interface DashboardAggregateCountsRow {
  totalEquipment: bigint;
  availableEquipment: bigint;
  borrowedEquipment: bigint;
  damagedOrMaintenanceEquipment: bigint;
  activeLoans: bigint;
  pendingApprovals: bigint;
  overdueLoans: bigint;
  openDamageReports: bigint;
  pendingVerificationReports: bigint;
}

async function fetchDashboardCountsViaRawSql(
  actor: { id: string; role: Role },
  now: Date
): Promise<{
  inventory: DashboardSummary["inventory"];
  metrics: DashboardSummary["metrics"];
}> {
  const isStudent = actor.role === "STUDENT";
  const rows = isStudent
    ? await db.$queryRaw<DashboardAggregateCountsRow[]>`
        SELECT
          e.total_equipment AS "totalEquipment",
          e.available_equipment AS "availableEquipment",
          e.borrowed_equipment AS "borrowedEquipment",
          e.damaged_or_maintenance_equipment AS "damagedOrMaintenanceEquipment",
          b.active_loans AS "activeLoans",
          b.pending_approvals AS "pendingApprovals",
          b.overdue_loans AS "overdueLoans",
          d.open_damage_reports AS "openDamageReports",
          d.pending_verification_reports AS "pendingVerificationReports"
        FROM (
          SELECT
            COUNT(*) FILTER (WHERE "isArchived" = false) AS total_equipment,
            COUNT(*) FILTER (WHERE "isArchived" = false AND "status" = 'AVAILABLE') AS available_equipment,
            COUNT(*) FILTER (WHERE "isArchived" = false AND "status" = 'BORROWED') AS borrowed_equipment,
            COUNT(*) FILTER (WHERE "isArchived" = false AND "status" IN ('DAMAGED', 'IN_MAINTENANCE')) AS damaged_or_maintenance_equipment
          FROM "Equipment"
        ) e,
        (
          SELECT
            COUNT(*) FILTER (WHERE "status" = 'ISSUED') AS active_loans,
            COUNT(*) FILTER (WHERE "status" = 'PENDING') AS pending_approvals,
            COUNT(*) FILTER (WHERE "status" = 'ISSUED' AND "dueDate" < ${now}) AS overdue_loans
          FROM "BorrowRequest"
          WHERE "studentId" = ${actor.id}
        ) b,
        (
          SELECT
            COUNT(*) FILTER (WHERE "status" IN ('PENDING_VERIFICATION', 'VERIFIED', 'IN_REPAIR')) AS open_damage_reports,
            COUNT(*) FILTER (WHERE "status" = 'PENDING_VERIFICATION') AS pending_verification_reports
          FROM "DamageReport"
          WHERE "reportedById" = ${actor.id}
        ) d
      `
    : await db.$queryRaw<DashboardAggregateCountsRow[]>`
        SELECT
          e.total_equipment AS "totalEquipment",
          e.available_equipment AS "availableEquipment",
          e.borrowed_equipment AS "borrowedEquipment",
          e.damaged_or_maintenance_equipment AS "damagedOrMaintenanceEquipment",
          b.active_loans AS "activeLoans",
          b.pending_approvals AS "pendingApprovals",
          b.overdue_loans AS "overdueLoans",
          d.open_damage_reports AS "openDamageReports",
          d.pending_verification_reports AS "pendingVerificationReports"
        FROM (
          SELECT
            COUNT(*) FILTER (WHERE "isArchived" = false) AS total_equipment,
            COUNT(*) FILTER (WHERE "isArchived" = false AND "status" = 'AVAILABLE') AS available_equipment,
            COUNT(*) FILTER (WHERE "isArchived" = false AND "status" = 'BORROWED') AS borrowed_equipment,
            COUNT(*) FILTER (WHERE "isArchived" = false AND "status" IN ('DAMAGED', 'IN_MAINTENANCE')) AS damaged_or_maintenance_equipment
          FROM "Equipment"
        ) e,
        (
          SELECT
            COUNT(*) FILTER (WHERE "status" = 'ISSUED') AS active_loans,
            COUNT(*) FILTER (WHERE "status" = 'PENDING') AS pending_approvals,
            COUNT(*) FILTER (WHERE "status" = 'ISSUED' AND "dueDate" < ${now}) AS overdue_loans
          FROM "BorrowRequest"
        ) b,
        (
          SELECT
            COUNT(*) FILTER (WHERE "status" IN ('PENDING_VERIFICATION', 'VERIFIED', 'IN_REPAIR')) AS open_damage_reports,
            COUNT(*) FILTER (WHERE "status" = 'PENDING_VERIFICATION') AS pending_verification_reports
          FROM "DamageReport"
        ) d
      `;

  const row = rows[0];
  return {
    inventory: {
      totalEquipment: row ? Number(row.totalEquipment) : 0,
      availableEquipment: row ? Number(row.availableEquipment) : 0,
      borrowedEquipment: row ? Number(row.borrowedEquipment) : 0,
      damagedOrMaintenanceEquipment: row
        ? Number(row.damagedOrMaintenanceEquipment)
        : 0,
    },
    metrics: {
      overdueLoans: row ? Number(row.overdueLoans) : 0,
      activeLoans: row ? Number(row.activeLoans) : 0,
      pendingApprovals: row ? Number(row.pendingApprovals) : 0,
      openDamageReports: row ? Number(row.openDamageReports) : 0,
      pendingVerificationReports: row
        ? Number(row.pendingVerificationReports)
        : 0,
    },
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

  if (!options.client) {
    if (isStudent) {
      const [aggregates, overdueRows, recentRows] = await Promise.all([
        fetchDashboardCountsViaRawSql(actor, now),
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
        inventory: aggregates.inventory,
        metrics: aggregates.metrics,
        queues: {
          overdueLoanItems: overdueRows.map((row) => mapBorrowRow(row, now)),
          recentBorrowRequests: recentRows.map((row) => mapBorrowRow(row, now)),
          pendingApprovalItems: [],
          pendingDamageReports: [],
        },
      };
    }

    const [aggregates, overdueRows, pendingApprovalRows, pendingDamageRows] =
      await Promise.all([
        fetchDashboardCountsViaRawSql(actor, now),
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
      inventory: aggregates.inventory,
      metrics: aggregates.metrics,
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

export function computeOperationalBreakdown(
  rows: ReadonlyArray<OperationalBreakdownEquipmentRow>,
  recentLimit = 5
): DashboardOperationalBreakdown {
  const byCategory = new Map<
    string,
    {
      categoryId: string;
      categoryName: string;
      total: number;
      available: number;
      borrowed: number;
      maintenance: number;
    }
  >();

  for (const item of rows) {
    const existing = byCategory.get(item.category.id) ?? {
      categoryId: item.category.id,
      categoryName: item.category.name,
      total: 0,
      available: 0,
      borrowed: 0,
      maintenance: 0,
    };

    existing.total += 1;
    if (item.status === "AVAILABLE") {
      existing.available += 1;
    } else if (item.status === "BORROWED") {
      existing.borrowed += 1;
    } else {
      existing.maintenance += 1;
    }
    byCategory.set(item.category.id, existing);
  }

  const categoryAvailability: CategoryAvailabilityRow[] = Array.from(
    byCategory.values()
  )
    .map((entry) => ({
      ...entry,
      availabilityPercent:
        entry.total > 0 ? Math.round((entry.available / entry.total) * 100) : 0,
    }))
    .sort((a, b) => a.categoryName.localeCompare(b.categoryName));

  const recentlyAddedAssets: RecentlyAddedAssetItem[] = [...rows]
    .sort((a, b) => b.createdAt.getTime() - a.createdAt.getTime())
    .slice(0, recentLimit)
    .map((item) => ({
      id: item.id,
      assetCode: item.assetCode,
      name: item.name,
      status: item.status,
      categoryName: item.category.name,
      locationName: item.location.name,
      createdAt: item.createdAt,
    }));

  return {
    categoryAvailability,
    recentlyAddedAssets,
  };
}

interface CategoryBreakdownSqlRow {
  categoryId: string;
  categoryName: string;
  total: bigint | number;
  available: bigint | number;
  borrowed: bigint | number;
  maintenance: bigint | number;
}

export async function getDashboardOperationalBreakdown(): Promise<DashboardOperationalBreakdown> {
  const [categoryRows, recentRows] = await Promise.all([
    db.$queryRaw<CategoryBreakdownSqlRow[]>`
      SELECT
        c."id" AS "categoryId",
        c."name" AS "categoryName",
        COUNT(e."id") AS total,
        COUNT(e."id") FILTER (WHERE e."status" = 'AVAILABLE') AS available,
        COUNT(e."id") FILTER (WHERE e."status" = 'BORROWED') AS borrowed,
        COUNT(e."id") FILTER (WHERE e."status" NOT IN ('AVAILABLE', 'BORROWED')) AS maintenance
      FROM "Category" c
      INNER JOIN "Equipment" e
        ON e."categoryId" = c."id" AND e."isArchived" = false
      GROUP BY c."id", c."name"
      ORDER BY c."name" ASC
    `,
    db.equipment.findMany({
      where: { isArchived: false },
      orderBy: { createdAt: "desc" },
      take: 5,
      select: {
        id: true,
        assetCode: true,
        name: true,
        status: true,
        createdAt: true,
        category: {
          select: {
            name: true,
          },
        },
        location: {
          select: {
            name: true,
          },
        },
      },
    }),
  ]);

  const categoryAvailability: CategoryAvailabilityRow[] = categoryRows.map(
    (row) => {
      const total = Number(row.total);
      const available = Number(row.available);
      return {
        categoryId: row.categoryId,
        categoryName: row.categoryName,
        total,
        available,
        borrowed: Number(row.borrowed),
        maintenance: Number(row.maintenance),
        availabilityPercent:
          total > 0 ? Math.round((available / total) * 100) : 0,
      };
    }
  );

  const recentlyAddedAssets: RecentlyAddedAssetItem[] = recentRows.map(
    (item) => ({
      id: item.id,
      assetCode: item.assetCode,
      name: item.name,
      status: item.status,
      categoryName: item.category.name,
      locationName: item.location.name,
      createdAt: item.createdAt,
    })
  );

  return {
    categoryAvailability,
    recentlyAddedAssets,
  };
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

function mapAuditActionToEventType(action: string): ActivityEventType {
  switch (action) {
    case "CREATE_EQUIPMENT":
      return "ASSET_REGISTERED";
    case "APPROVE_BORROW":
    case "APPROVE_BORROW_REQUEST":
      return "BORROW_APPROVED";
    case "ISSUE_EQUIPMENT":
      return "EQUIPMENT_ISSUED";
    case "RETURN_EQUIPMENT":
      return "EQUIPMENT_RETURNED";
    case "CREATE_DAMAGE_REPORT":
    case "VERIFY_DAMAGE_REPORT":
      return "DAMAGE_REPORTED";
    case "RESOLVE_DAMAGE_REPORT":
      return "MAINTENANCE_RESOLVED";
    default:
      return "SYSTEM_EVENT";
  }
}

function formatAuditAction(action: string): string {
  const known = AUDIT_ACTION_LABELS[action];
  if (known) {
    return known;
  }
  const normalized = action.toLowerCase().replace(/_/g, " ");
  return normalized.charAt(0).toUpperCase() + normalized.slice(1);
}

function mapBorrowStatusToEventType(status: BorrowStatus): ActivityEventType {
  switch (status) {
    case "APPROVED":
      return "BORROW_APPROVED";
    case "ISSUED":
      return "EQUIPMENT_ISSUED";
    case "RETURNED":
      return "EQUIPMENT_RETURNED";
    default:
      return "SYSTEM_EVENT";
  }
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

function mapDamageStatusToEventType(status: DamageStatus): ActivityEventType {
  if (status === "RESOLVED") {
    return "MAINTENANCE_RESOLVED";
  }
  return "DAMAGE_REPORTED";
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
    const assetCodes = new Set<string>();
    for (const log of logs) {
      if (log.entityType === "Equipment") {
        equipmentIds.add(log.entityId);
      } else {
        const metaEqId = readMetadataString(log.metadata, "equipmentId");
        if (metaEqId) {
          equipmentIds.add(metaEqId);
        }
        const metaCode = readMetadataString(log.metadata, "assetCode");
        if (metaCode) {
          assetCodes.add(metaCode);
        }
      }
    }

    const equipmentById = new Map<
      string,
      { id: string; assetCode: string; name: string }
    >();
    const equipmentByCode = new Map<
      string,
      { id: string; assetCode: string; name: string }
    >();

    if (equipmentIds.size > 0 || assetCodes.size > 0) {
      const assets = await db.equipment.findMany({
        where: {
          OR: [
            ...(equipmentIds.size > 0
              ? [{ id: { in: Array.from(equipmentIds) } }]
              : []),
            ...(assetCodes.size > 0
              ? [{ assetCode: { in: Array.from(assetCodes) } }]
              : []),
          ],
        },
        select: { id: true, assetCode: true, name: true },
      });
      for (const asset of assets) {
        equipmentById.set(asset.id, asset);
        equipmentByCode.set(asset.assetCode, asset);
      }
    }

    return logs.map((log) => {
      const linkedEqId =
        log.entityType === "Equipment"
          ? log.entityId
          : readMetadataString(log.metadata, "equipmentId");
      const metaCode = readMetadataString(log.metadata, "assetCode");
      const metaName = readMetadataString(log.metadata, "name");
      const asset =
        (linkedEqId ? equipmentById.get(linkedEqId) : undefined) ??
        (metaCode ? equipmentByCode.get(metaCode) : undefined);

      return {
        id: log.id,
        eventType: mapAuditActionToEventType(log.action),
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
          select: { name: true, role: true },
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
          select: { name: true, role: true },
        },
      },
    }),
  ]);

  const combined: RecentActivityItem[] = [
    ...borrowEvents.map((row) => ({
      id: `borrow-act-${row.id}`,
      eventType: mapBorrowStatusToEventType(row.status),
      userName: row.student.name,
      userRole: row.student.role,
      activity: formatBorrowActivity(row.status),
      asset: row.equipment,
      timestamp: row.updatedAt,
    })),
    ...damageEvents.map((row) => ({
      id: `damage-act-${row.id}`,
      eventType: mapDamageStatusToEventType(row.status),
      userName: row.reportedBy.name,
      userRole: row.reportedBy.role,
      activity: formatDamageActivity(row.status),
      asset: row.equipment,
      timestamp: row.updatedAt,
    })),
  ];

  combined.sort((a, b) => b.timestamp.getTime() - a.timestamp.getTime());
  return combined.slice(0, limit);
}
