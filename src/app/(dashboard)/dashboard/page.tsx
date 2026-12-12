import Link from "next/link";
import { redirect } from "next/navigation";
import {
  AlertTriangle,
  ArrowLeftRight,
  CheckCircle2,
  ClipboardList,
  Clock,
  FolderTree,
  Package,
  ScrollText,
  Users,
  Wrench,
} from "lucide-react";
import { BorrowStatusBadge } from "@/components/features/borrowings/BorrowStatusBadge";
import {
  QuickscanRail,
  type RailActionItem,
  type RailActivityItem,
} from "@/components/features/dashboard/QuickscanRail";
import { EmptyState } from "@/components/features/layout/EmptyState";
import { RoleBadge } from "@/components/features/layout/RoleBadge";
import { DamageStatusBadge } from "@/components/features/maintenance/DamageStatusBadge";
import { Button } from "@/components/ui/button";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { requireUser } from "@/lib/auth";
import { UnauthorizedError } from "@/lib/errors";
import { listAuditLogs } from "@/server/services/audit.service";
import { getDashboardSummary } from "@/server/services/dashboard.service";

export const dynamic = "force-dynamic";

function formatDate(date: Date): string {
  return date.toLocaleDateString(undefined, {
    year: "numeric",
    month: "short",
    day: "numeric",
  });
}

function formatTime(date: Date): string {
  return date.toLocaleTimeString(undefined, {
    hour: "2-digit",
    minute: "2-digit",
  });
}

function getAuditTone(action: string): RailActivityItem["tone"] {
  if (/DAMAGE|REJECT|DEACTIVATE/i.test(action)) return "rose";
  if (/VERIFY|REPAIR|ARCHIVE/i.test(action)) return "amber";
  if (/RESOLVE|RETURN|APPROVE|CREATE/i.test(action)) return "emerald";
  if (/ISSUE|BORROW/i.test(action)) return "sky";
  return "slate";
}

export default async function DashboardPage() {
  let user;
  try {
    user = await requireUser();
  } catch (error: unknown) {
    if (error instanceof UnauthorizedError) {
      redirect("/sign-in");
    }
    throw error;
  }

  const isAdmin = user.role === "ADMIN";

  const [summary, recentAuditResult] = await Promise.all([
    getDashboardSummary({
      id: user.id,
      role: user.role,
    }),
    isAdmin ? listAuditLogs({ page: 1, pageSize: 5 }) : Promise.resolve(null),
  ]);

  const isStaff = summary.roleScope === "STAFF";

  const overdueRatio =
    summary.metrics.activeLoans > 0
      ? Math.min(
          100,
          Math.round(
            (summary.metrics.overdueLoans / summary.metrics.activeLoans) * 100
          )
        )
      : 0;

  const availabilityRatio =
    summary.inventory.totalEquipment > 0
      ? Math.round(
          (summary.inventory.availableEquipment /
            summary.inventory.totalEquipment) *
            100
        )
      : 0;

  const railActivities: RailActivityItem[] =
    isAdmin && recentAuditResult
      ? recentAuditResult.items.map((log) => ({
          id: log.id,
          timestamp: `${formatDate(log.createdAt)} · ${formatTime(log.createdAt)}`,
          headline: `${log.actor.name} · ${log.action.replace(/_/g, " ")}`,
          detail: `${log.entityType} (${log.entityId})`,
          tone: getAuditTone(log.action),
        }))
      : isStaff
        ? [
            ...summary.queues.overdueLoanItems.slice(0, 2).map((item) => ({
              id: `ov-${item.id}`,
              timestamp: `Due ${formatDate(item.dueDate)}`,
              headline: `Overdue: ${item.equipment.assetCode}`,
              detail: `${item.student.name} · ${item.equipment.name}`,
              tone: "rose" as const,
            })),
            ...summary.queues.pendingDamageReports.slice(0, 2).map((rep) => ({
              id: `dmg-${rep.id}`,
              timestamp: formatDate(rep.createdAt),
              headline: `Fault reported on ${rep.equipment.assetCode}`,
              detail: `${rep.reportedBy.name} · ${rep.description}`,
              tone: "amber" as const,
            })),
            ...summary.queues.pendingApprovalItems.slice(0, 2).map((item) => ({
              id: `req-${item.id}`,
              timestamp: formatDate(item.createdAt),
              headline: `Borrow request: ${item.equipment.assetCode}`,
              detail: `${item.student.name} · Due ${formatDate(item.dueDate)}`,
              tone: "sky" as const,
            })),
          ].slice(0, 5)
        : summary.queues.recentBorrowRequests.slice(0, 5).map((item) => ({
            id: `stu-${item.id}`,
            timestamp: `Due ${formatDate(item.dueDate)}`,
            headline: `${item.equipment.assetCode} — ${item.status}`,
            detail: item.equipment.name,
            tone: item.overdue
              ? "rose"
              : item.status === "ISSUED"
                ? "sky"
                : item.status === "RETURNED"
                  ? "emerald"
                  : "amber",
          }));

  const railActionItems: RailActionItem[] = isStaff
    ? [
        ...summary.queues.pendingApprovalItems.slice(0, 2).map((item) => ({
          id: `act-b-${item.id}`,
          title: `${item.student.name} · ${item.equipment.assetCode}`,
          subtitle: `${item.equipment.name} · Due ${formatDate(item.dueDate)}`,
          href: "/borrowings",
          badgeText: "Approve",
          kind: "borrow" as const,
        })),
        ...summary.queues.pendingDamageReports.slice(0, 2).map((rep) => ({
          id: `act-d-${rep.id}`,
          title: `${rep.equipment.assetCode} — ${rep.equipment.name}`,
          subtitle: rep.description,
          href: "/maintenance",
          badgeText: "Verify",
          kind: "damage" as const,
        })),
      ]
    : summary.queues.overdueLoanItems.slice(0, 3).map((item) => ({
        id: `act-ov-${item.id}`,
        title: `${item.equipment.assetCode} — ${item.equipment.name}`,
        subtitle: `Past due since ${formatDate(item.dueDate)}`,
        href: "/borrowings",
        badgeText: "Return",
        kind: "borrow" as const,
      }));

  return (
    <div className="mx-auto max-w-[1400px]">
      <div className="grid gap-6 xl:grid-cols-[minmax(0,1fr)_20rem]">
        {/* Primary Column */}
        <div className="min-w-0 space-y-6">
          <section className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
            <div>
              <div className="flex flex-wrap items-center gap-2.5">
                <h1 className="text-2xl font-bold tracking-tight text-slate-900 sm:text-[26px]">
                  Welcome back, {user.name}
                </h1>
                <RoleBadge role={user.role} />
              </div>
              <p className="mt-1 text-sm text-slate-500">
                {isStaff
                  ? "Live laboratory equipment ledger, active loan approvals, overdue alerts, and maintenance verification."
                  : "Track laboratory equipment availability, manage your 7-day borrowing requests, and report faults."}
              </p>
            </div>

            <div className="flex flex-wrap gap-2">
              <Button
                className="rounded-xl bg-[#4f8ff7] text-white shadow-sm hover:bg-[#3b7ef2]"
                asChild
              >
                <Link href="/equipment">Browse Equipment</Link>
              </Button>
              <Button
                variant="outline"
                className="rounded-xl border-slate-200/90 bg-white"
                asChild
              >
                <Link href="/borrowings">Borrowings</Link>
              </Button>
              <Button
                variant="outline"
                className="rounded-xl border-slate-200/90 bg-white"
                asChild
              >
                <Link href="/maintenance">Maintenance</Link>
              </Button>
            </div>
          </section>

          {/* Image 2 Style 4-Column KPI Stat Cards */}
          <section
            aria-label="Laboratory summary metrics"
            className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4"
          >
            {/* Card 1: Total Assets */}
            <Card className="bg-white">
              <CardContent className="p-5">
                <div className="flex items-center justify-between">
                  <span className="flex items-center gap-1.5 text-xs font-medium text-slate-500">
                    <Package className="h-3.5 w-3.5 text-slate-400" aria-hidden="true" />
                    <span>Total Assets</span>
                  </span>
                  <span className="rounded-full bg-[#e6f7ef] px-2 py-0.5 text-[10px] font-semibold text-[#0f7a53]">
                    {availabilityRatio}% ready
                  </span>
                </div>
                <div className="mt-2.5 flex items-end justify-between gap-2">
                  <div>
                    <p className="text-3xl font-bold tabular-nums tracking-tight text-slate-900">
                      {summary.inventory.totalEquipment}
                    </p>
                    <p className="mt-1 text-xs text-slate-500">
                      {summary.inventory.availableEquipment} available now
                    </p>
                  </div>
                  <svg
                    aria-hidden="true"
                    viewBox="0 0 64 28"
                    className="h-7 w-16 shrink-0"
                    fill="none"
                  >
                    <path
                      d="M2 24 C 12 23, 18 16, 28 17 C 38 18, 46 8, 62 4"
                      stroke="#60a5fa"
                      strokeWidth="2"
                      strokeLinecap="round"
                    />
                  </svg>
                </div>
              </CardContent>
            </Card>

            {/* Card 2: Active Loans / Borrowed */}
            <Card className="bg-white">
              <CardContent className="p-5">
                <div className="flex items-center justify-between">
                  <span className="flex items-center gap-1.5 text-xs font-medium text-slate-500">
                    <ArrowLeftRight className="h-3.5 w-3.5 text-slate-400" aria-hidden="true" />
                    <span>{isStaff ? "Active Loans" : "My Active Loans"}</span>
                  </span>
                  {summary.metrics.overdueLoans > 0 ? (
                    <span className="rounded-full bg-[#feecef] px-2 py-0.5 text-[10px] font-semibold text-[#be123c]">
                      {summary.metrics.overdueLoans} overdue
                    </span>
                  ) : null}
                </div>
                <p className="mt-2.5 text-3xl font-bold tabular-nums tracking-tight text-slate-900">
                  {summary.metrics.activeLoans}
                </p>
                <p className="mt-1 text-xs text-slate-500">
                  {summary.inventory.borrowedEquipment} checked out lab-wide
                </p>
                <div
                  aria-hidden="true"
                  className="mt-3 h-1.5 w-full overflow-hidden rounded-full bg-slate-100"
                >
                  <div
                    className="h-full rounded-full bg-rose-500 transition-all"
                    style={{ width: `${Math.max(overdueRatio, summary.metrics.overdueLoans > 0 ? 15 : 0)}%` }}
                  />
                </div>
              </CardContent>
            </Card>

            {/* Card 3: Damaged / In Maintenance */}
            <Card className="bg-white">
              <CardContent className="p-5">
                <div className="flex items-center justify-between">
                  <span className="flex items-center gap-1.5 text-xs font-medium text-slate-500">
                    <Wrench className="h-3.5 w-3.5 text-slate-400" aria-hidden="true" />
                    <span>In Maintenance</span>
                  </span>
                  {summary.metrics.openDamageReports > 0 ? (
                    <span className="rounded-full bg-[#fef6dd] px-2 py-0.5 text-[10px] font-semibold text-[#a16207]">
                      Open: {summary.metrics.openDamageReports}
                    </span>
                  ) : null}
                </div>
                <p className="mt-2.5 text-3xl font-bold tabular-nums tracking-tight text-slate-900">
                  {summary.inventory.damagedOrMaintenanceEquipment}
                </p>
                <p className="mt-1 text-xs text-slate-500">
                  {summary.metrics.pendingVerificationReports} pending
                  verification
                </p>
              </CardContent>
            </Card>

            {/* Card 4: Pending Approvals / Requests */}
            <Card className="bg-white">
              <CardContent className="p-5">
                <div className="flex items-center justify-between">
                  <span className="flex items-center gap-1.5 text-xs font-medium text-slate-500">
                    <AlertTriangle className="h-3.5 w-3.5 text-slate-400" aria-hidden="true" />
                    <span>
                      {isStaff ? "Pending Approvals" : "My Pending Requests"}
                    </span>
                  </span>
                  <span className="rounded-full bg-[#e5f2ff] px-2 py-0.5 text-[10px] font-semibold text-[#0369a1]">
                    7-day max
                  </span>
                </div>
                <p className="mt-2.5 text-3xl font-bold tabular-nums tracking-tight text-slate-900">
                  {summary.metrics.pendingApprovals}
                </p>
                <p className="mt-1 text-xs text-slate-500">
                  <Link
                    href="/borrowings"
                    className="font-medium text-[#0284c7] hover:underline"
                  >
                    {isStaff ? "Review borrow queue" : "Track your requests"}
                  </Link>
                </p>
              </CardContent>
            </Card>
          </section>

          {isAdmin ? (
            <Card className="bg-white">
              <CardContent className="flex flex-col gap-3 p-4 sm:flex-row sm:items-center sm:justify-between">
                <div>
                  <h2 className="text-sm font-semibold text-slate-900">
                    Administrator Controls
                  </h2>
                  <p className="text-xs text-slate-500">
                    Manage lab user roles, categories &amp; locations, and
                    immutable system audit trails.
                  </p>
                </div>
                <div className="flex flex-wrap gap-2">
                  <Button
                    size="sm"
                    variant="outline"
                    className="rounded-xl"
                    asChild
                  >
                    <Link href="/admin/users">
                      <Users className="h-4 w-4" aria-hidden="true" />
                      <span>Users</span>
                    </Link>
                  </Button>
                  <Button
                    size="sm"
                    variant="outline"
                    className="rounded-xl"
                    asChild
                  >
                    <Link href="/admin/taxonomy">
                      <FolderTree className="h-4 w-4" aria-hidden="true" />
                      <span>Categories &amp; Locations</span>
                    </Link>
                  </Button>
                  <Button
                    size="sm"
                    variant="outline"
                    className="rounded-xl"
                    asChild
                  >
                    <Link href="/admin/audit-logs">
                      <ScrollText className="h-4 w-4" aria-hidden="true" />
                      <span>Audit Logs</span>
                    </Link>
                  </Button>
                </div>
              </CardContent>
            </Card>
          ) : null}

          {isStaff ? (
            <section
              aria-label="Staff action queues"
              className="grid gap-6 lg:grid-cols-2"
            >
              <Card className="bg-white">
                <CardHeader className="flex flex-row items-center justify-between pb-4">
                  <div>
                    <CardTitle className="text-base">
                      Pending Borrow Approvals
                    </CardTitle>
                    <CardDescription>
                      Oldest pending student requests awaiting review
                    </CardDescription>
                  </div>
                  <Button
                    size="sm"
                    variant="outline"
                    className="rounded-xl"
                    asChild
                  >
                    <Link href="/borrowings">Open Queue</Link>
                  </Button>
                </CardHeader>
                <CardContent>
                  {summary.queues.pendingApprovalItems.length === 0 ? (
                    <EmptyState
                      icon={
                        <ClipboardList className="h-5 w-5" aria-hidden="true" />
                      }
                      title="No pending approvals"
                      description="All student borrow requests have been processed."
                    />
                  ) : (
                    <ul className="divide-y divide-slate-100">
                      {summary.queues.pendingApprovalItems.map((item) => (
                        <li
                          key={item.id}
                          className="flex flex-col gap-1.5 py-3 first:pt-0 last:pb-0 sm:flex-row sm:items-center sm:justify-between"
                        >
                          <div className="min-w-0">
                            <Link
                              href={`/equipment/${item.equipment.id}`}
                              className="text-sm font-medium text-slate-900 hover:text-[#0284c7] hover:underline"
                            >
                              <span className="font-mono text-xs text-slate-600">
                                {item.equipment.assetCode}
                              </span>{" "}
                              — {item.equipment.name}
                            </Link>
                            <p className="text-xs text-slate-500">
                              {item.student.name} · Due{" "}
                              {formatDate(item.dueDate)}
                            </p>
                          </div>
                          <BorrowStatusBadge
                            status={item.status}
                            dueDate={item.dueDate}
                          />
                        </li>
                      ))}
                    </ul>
                  )}
                </CardContent>
              </Card>

              <Card className="bg-white">
                <CardHeader className="flex flex-row items-center justify-between pb-4">
                  <div>
                    <CardTitle className="text-base">Overdue Loans</CardTitle>
                    <CardDescription>
                      Issued equipment past its scheduled return date
                    </CardDescription>
                  </div>
                  <Button
                    size="sm"
                    variant="outline"
                    className="rounded-xl"
                    asChild
                  >
                    <Link href="/borrowings">Manage Loans</Link>
                  </Button>
                </CardHeader>
                <CardContent>
                  {summary.queues.overdueLoanItems.length === 0 ? (
                    <EmptyState
                      icon={
                        <CheckCircle2 className="h-5 w-5" aria-hidden="true" />
                      }
                      title="No overdue loans"
                      description="All currently issued lab equipment is within its return window."
                    />
                  ) : (
                    <ul className="divide-y divide-slate-100">
                      {summary.queues.overdueLoanItems.map((item) => (
                        <li
                          key={item.id}
                          className="flex flex-col gap-1.5 py-3 first:pt-0 last:pb-0 sm:flex-row sm:items-center sm:justify-between"
                        >
                          <div className="min-w-0">
                            <Link
                              href={`/equipment/${item.equipment.id}`}
                              className="text-sm font-medium text-slate-900 hover:text-[#0284c7] hover:underline"
                            >
                              <span className="font-mono text-xs text-slate-600">
                                {item.equipment.assetCode}
                              </span>{" "}
                              — {item.equipment.name}
                            </Link>
                            <p className="text-xs text-rose-700">
                              {item.student.name} · Due{" "}
                              {formatDate(item.dueDate)}
                            </p>
                          </div>
                          <BorrowStatusBadge
                            status={item.status}
                            dueDate={item.dueDate}
                          />
                        </li>
                      ))}
                    </ul>
                  )}
                </CardContent>
              </Card>

              <Card className="bg-white lg:col-span-2">
                <CardHeader className="flex flex-row items-center justify-between pb-4">
                  <div>
                    <CardTitle className="text-base">
                      Damage Reports Pending Verification
                    </CardTitle>
                    <CardDescription>
                      Student-submitted fault reports requiring staff inspection
                    </CardDescription>
                  </div>
                  <Button
                    size="sm"
                    variant="outline"
                    className="rounded-xl"
                    asChild
                  >
                    <Link href="/maintenance">Open Maintenance</Link>
                  </Button>
                </CardHeader>
                <CardContent>
                  {summary.queues.pendingDamageReports.length === 0 ? (
                    <EmptyState
                      icon={<Wrench className="h-5 w-5" aria-hidden="true" />}
                      title="No unverified damage reports"
                      description="All submitted equipment fault reports have been verified."
                    />
                  ) : (
                    <ul className="divide-y divide-slate-100">
                      {summary.queues.pendingDamageReports.map((report) => (
                        <li
                          key={report.id}
                          className="flex flex-col gap-2 py-3 first:pt-0 last:pb-0 sm:flex-row sm:items-center sm:justify-between"
                        >
                          <div className="min-w-0">
                            <Link
                              href={`/equipment/${report.equipment.id}`}
                              className="text-sm font-medium text-slate-900 hover:text-[#0284c7] hover:underline"
                            >
                              <span className="font-mono text-xs text-slate-600">
                                {report.equipment.assetCode}
                              </span>{" "}
                              — {report.equipment.name}
                            </Link>
                            <p className="line-clamp-1 text-xs text-slate-600">
                              {report.description}
                            </p>
                            <p className="text-xs text-slate-400">
                              Reported by {report.reportedBy.name} on{" "}
                              {formatDate(report.createdAt)}
                            </p>
                          </div>
                          <DamageStatusBadge status={report.status} />
                        </li>
                      ))}
                    </ul>
                  )}
                </CardContent>
              </Card>
            </section>
          ) : (
            <section
              aria-label="Student borrowing activity"
              className="grid gap-6 lg:grid-cols-2"
            >
              <Card className="bg-white">
                <CardHeader className="flex flex-row items-center justify-between pb-4">
                  <div>
                    <CardTitle className="text-base">My Overdue Loans</CardTitle>
                    <CardDescription>
                      Items that should be returned to the lab desk immediately
                    </CardDescription>
                  </div>
                  <Button
                    size="sm"
                    variant="outline"
                    className="rounded-xl"
                    asChild
                  >
                    <Link href="/borrowings">View All</Link>
                  </Button>
                </CardHeader>
                <CardContent>
                  {summary.queues.overdueLoanItems.length === 0 ? (
                    <EmptyState
                      icon={
                        <CheckCircle2 className="h-5 w-5" aria-hidden="true" />
                      }
                      title="No overdue items"
                      description="You have no overdue lab equipment."
                    />
                  ) : (
                    <ul className="divide-y divide-slate-100">
                      {summary.queues.overdueLoanItems.map((item) => (
                        <li
                          key={item.id}
                          className="flex flex-col gap-1.5 py-3 first:pt-0 last:pb-0 sm:flex-row sm:items-center sm:justify-between"
                        >
                          <div>
                            <Link
                              href={`/equipment/${item.equipment.id}`}
                              className="text-sm font-medium text-slate-900 hover:text-[#0284c7] hover:underline"
                            >
                              {item.equipment.assetCode} — {item.equipment.name}
                            </Link>
                            <p className="text-xs text-rose-700">
                              Due {formatDate(item.dueDate)}
                            </p>
                          </div>
                          <BorrowStatusBadge
                            status={item.status}
                            dueDate={item.dueDate}
                          />
                        </li>
                      ))}
                    </ul>
                  )}
                </CardContent>
              </Card>

              <Card className="bg-white">
                <CardHeader className="flex flex-row items-center justify-between pb-4">
                  <div>
                    <CardTitle className="text-base">
                      My Recent Borrow Requests
                    </CardTitle>
                    <CardDescription>
                      Your latest equipment reservations and active checkouts
                    </CardDescription>
                  </div>
                  <Button
                    size="sm"
                    variant="outline"
                    className="rounded-xl"
                    asChild
                  >
                    <Link href="/borrowings">Manage Requests</Link>
                  </Button>
                </CardHeader>
                <CardContent>
                  {summary.queues.recentBorrowRequests.length === 0 ? (
                    <EmptyState
                      icon={<Clock className="h-5 w-5" aria-hidden="true" />}
                      title="No borrowing activity yet"
                      description="Browse the equipment catalog or scan a lab QR label to submit your first borrow request."
                      action={
                        <Button size="sm" asChild>
                          <Link href="/equipment">Browse Equipment</Link>
                        </Button>
                      }
                    />
                  ) : (
                    <ul className="divide-y divide-slate-100">
                      {summary.queues.recentBorrowRequests.map((item) => (
                        <li
                          key={item.id}
                          className="flex flex-col gap-1.5 py-3 first:pt-0 last:pb-0 sm:flex-row sm:items-center sm:justify-between"
                        >
                          <div>
                            <Link
                              href={`/equipment/${item.equipment.id}`}
                              className="text-sm font-medium text-slate-900 hover:text-[#0284c7] hover:underline"
                            >
                              {item.equipment.assetCode} — {item.equipment.name}
                            </Link>
                            <p className="text-xs text-slate-500">
                              Due {formatDate(item.dueDate)}
                            </p>
                          </div>
                          <BorrowStatusBadge
                            status={item.status}
                            dueDate={item.dueDate}
                          />
                        </li>
                      ))}
                    </ul>
                  )}
                </CardContent>
              </Card>
            </section>
          )}
        </div>

        {/* Image 2 Right Context Rail */}
        <QuickscanRail
          activities={railActivities}
          activityTitle={isAdmin ? "Recent Audit Log" : "Recent Lab Activity"}
          activityHref={isAdmin ? "/admin/audit-logs" : "/borrowings"}
          actionItems={railActionItems}
          actionTitle={isStaff ? "Action Queue" : "Attention Needed"}
          actionSubtitle={
            isStaff
              ? "Pending approvals & damage verifications"
              : "Overdue items requiring return"
          }
          actionEmptyText={
            isStaff
              ? "No pending approvals or unverified damage reports."
              : "You are all caught up — no overdue items."
          }
        />
      </div>
    </div>
  );
}
