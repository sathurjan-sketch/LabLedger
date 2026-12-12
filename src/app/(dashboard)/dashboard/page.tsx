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
import { getDashboardSummary } from "@/server/services/dashboard.service";

export const dynamic = "force-dynamic";

function formatDate(date: Date): string {
  return date.toLocaleDateString(undefined, {
    year: "numeric",
    month: "short",
    day: "numeric",
  });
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

  const summary = await getDashboardSummary({
    id: user.id,
    role: user.role,
  });

  const isStaff = summary.roleScope === "STAFF";
  const isAdmin = user.role === "ADMIN";

  const inventoryMetrics = [
    {
      label: "Total Equipment",
      value: summary.inventory.totalEquipment,
      helper: "Active non-archived assets",
      icon: Package,
      accent: "text-slate-600",
    },
    {
      label: "Available",
      value: summary.inventory.availableEquipment,
      helper: "Ready to borrow",
      icon: CheckCircle2,
      accent: "text-emerald-600",
    },
    {
      label: "Borrowed",
      value: summary.inventory.borrowedEquipment,
      helper: "Currently checked out",
      icon: ArrowLeftRight,
      accent: "text-sky-600",
    },
    {
      label: "Damaged / Maintenance",
      value: summary.inventory.damagedOrMaintenanceEquipment,
      helper: "Under inspection or repair",
      icon: Wrench,
      accent: "text-amber-600",
    },
    {
      label: isStaff ? "Overdue Loans" : "My Overdue Loans",
      value: summary.metrics.overdueLoans,
      helper: isStaff ? "Lab-wide past due" : "Your items past due",
      icon: AlertTriangle,
      accent:
        summary.metrics.overdueLoans > 0 ? "text-rose-600" : "text-slate-600",
    },
  ];

  const roleMetrics = isStaff
    ? [
        {
          label: "Pending Borrow Approvals",
          value: summary.metrics.pendingApprovals,
          href: "/borrowings",
          cta: "Review requests",
        },
        {
          label: "Active Issued Loans",
          value: summary.metrics.activeLoans,
          href: "/borrowings",
          cta: "View active loans",
        },
        {
          label: "Open Damage Reports",
          value: summary.metrics.openDamageReports,
          href: "/maintenance",
          cta: `${summary.metrics.pendingVerificationReports} pending verification`,
        },
      ]
    : [
        {
          label: "My Active Loans",
          value: summary.metrics.activeLoans,
          href: "/borrowings",
          cta: "View my loans",
        },
        {
          label: "My Pending Requests",
          value: summary.metrics.pendingApprovals,
          href: "/borrowings",
          cta: "Track requests",
        },
        {
          label: "My Open Damage Reports",
          value: summary.metrics.openDamageReports,
          href: "/maintenance",
          cta: "View my reports",
        },
      ];

  return (
    <div className="mx-auto max-w-6xl space-y-8">
      <section className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <div className="flex flex-wrap items-center gap-3">
            <h1 className="text-2xl font-bold tracking-tight text-slate-900 sm:text-3xl">
              Welcome back, {user.name}
            </h1>
            <RoleBadge role={user.role} />
          </div>
          <p className="mt-1 text-sm text-slate-600">
            {isStaff
              ? "Monitor laboratory inventory, approve borrowing requests, track overdue loans, and verify damage reports."
              : "Check laboratory equipment availability, manage your borrowing requests, and report equipment faults."}
          </p>
        </div>

        <div className="flex flex-wrap gap-2">
          <Button asChild>
            <Link href="/equipment">Browse Equipment</Link>
          </Button>
          <Button variant="outline" asChild>
            <Link href="/borrowings">Borrowings</Link>
          </Button>
          <Button variant="outline" asChild>
            <Link href="/maintenance">Maintenance</Link>
          </Button>
        </div>
      </section>

      <section
        aria-label="Laboratory summary metrics"
        className="grid gap-4 sm:grid-cols-2 lg:grid-cols-5"
      >
        {inventoryMetrics.map((metric) => {
          const Icon = metric.icon;
          return (
            <Card key={metric.label} className="bg-white">
              <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
                <CardTitle className="text-sm font-medium text-slate-600">
                  {metric.label}
                </CardTitle>
                <Icon
                  className={`h-4 w-4 ${metric.accent}`}
                  aria-hidden="true"
                />
              </CardHeader>
              <CardContent>
                <p className="text-2xl font-bold text-slate-900">
                  {metric.value}
                </p>
                <CardDescription className="mt-1 text-xs">
                  {metric.helper}
                </CardDescription>
              </CardContent>
            </Card>
          );
        })}
      </section>

      <section
        aria-label="Role workflow summary"
        className="grid gap-4 sm:grid-cols-3"
      >
        {roleMetrics.map((item) => (
          <Card key={item.label} className="bg-white">
            <CardHeader className="pb-2">
              <CardTitle className="text-sm font-medium text-slate-600">
                {item.label}
              </CardTitle>
            </CardHeader>
            <CardContent className="flex items-end justify-between">
              <p className="text-3xl font-bold text-slate-900">{item.value}</p>
              <Link
                href={item.href}
                className="text-xs font-medium text-primary underline-offset-4 hover:underline"
              >
                {item.cta}
              </Link>
            </CardContent>
          </Card>
        ))}
      </section>

      {isAdmin ? (
        <section
          aria-label="Administrator shortcuts"
          className="rounded-lg border bg-white p-4"
        >
          <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
            <div>
              <h2 className="text-sm font-semibold text-slate-900">
                Administrator Controls
              </h2>
              <p className="text-xs text-slate-600">
                Manage user access, lab taxonomy, and system audit trails.
              </p>
            </div>
            <div className="flex flex-wrap gap-2">
              <Button size="sm" variant="outline" asChild>
                <Link href="/admin/users">
                  <Users className="h-4 w-4" aria-hidden="true" />
                  <span>Users</span>
                </Link>
              </Button>
              <Button size="sm" variant="outline" asChild>
                <Link href="/admin/taxonomy">
                  <FolderTree className="h-4 w-4" aria-hidden="true" />
                  <span>Categories &amp; Locations</span>
                </Link>
              </Button>
              <Button size="sm" variant="outline" asChild>
                <Link href="/admin/audit-logs">
                  <ScrollText className="h-4 w-4" aria-hidden="true" />
                  <span>Audit Logs</span>
                </Link>
              </Button>
            </div>
          </div>
        </section>
      ) : null}

      {isStaff ? (
        <section
          aria-label="Staff action queues"
          className="grid gap-6 lg:grid-cols-2"
        >
          <Card className="bg-white">
            <CardHeader className="flex flex-row items-center justify-between">
              <div>
                <CardTitle className="text-base">
                  Pending Borrow Approvals
                </CardTitle>
                <CardDescription>
                  Oldest pending student requests awaiting review
                </CardDescription>
              </div>
              <Button size="sm" variant="outline" asChild>
                <Link href="/borrowings">Open Queue</Link>
              </Button>
            </CardHeader>
            <CardContent>
              {summary.queues.pendingApprovalItems.length === 0 ? (
                <EmptyState
                  icon={<ClipboardList className="h-5 w-5" aria-hidden="true" />}
                  title="No pending approvals"
                  description="All student borrow requests have been processed."
                />
              ) : (
                <ul className="divide-y">
                  {summary.queues.pendingApprovalItems.map((item) => (
                    <li
                      key={item.id}
                      className="flex flex-col gap-1 py-3 first:pt-0 last:pb-0 sm:flex-row sm:items-center sm:justify-between"
                    >
                      <div className="min-w-0">
                        <Link
                          href={`/equipment/${item.equipment.id}`}
                          className="text-sm font-medium text-slate-900 hover:underline"
                        >
                          {item.equipment.assetCode} — {item.equipment.name}
                        </Link>
                        <p className="text-xs text-slate-500">
                          {item.student.name} · Due {formatDate(item.dueDate)}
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
            <CardHeader className="flex flex-row items-center justify-between">
              <div>
                <CardTitle className="text-base">Overdue Loans</CardTitle>
                <CardDescription>
                  Issued equipment past its scheduled return date
                </CardDescription>
              </div>
              <Button size="sm" variant="outline" asChild>
                <Link href="/borrowings">Manage Loans</Link>
              </Button>
            </CardHeader>
            <CardContent>
              {summary.queues.overdueLoanItems.length === 0 ? (
                <EmptyState
                  icon={<CheckCircle2 className="h-5 w-5" aria-hidden="true" />}
                  title="No overdue loans"
                  description="All currently issued lab equipment is within its return window."
                />
              ) : (
                <ul className="divide-y">
                  {summary.queues.overdueLoanItems.map((item) => (
                    <li
                      key={item.id}
                      className="flex flex-col gap-1 py-3 first:pt-0 last:pb-0 sm:flex-row sm:items-center sm:justify-between"
                    >
                      <div className="min-w-0">
                        <Link
                          href={`/equipment/${item.equipment.id}`}
                          className="text-sm font-medium text-slate-900 hover:underline"
                        >
                          {item.equipment.assetCode} — {item.equipment.name}
                        </Link>
                        <p className="text-xs text-rose-700">
                          {item.student.name} · Due {formatDate(item.dueDate)}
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
            <CardHeader className="flex flex-row items-center justify-between">
              <div>
                <CardTitle className="text-base">
                  Damage Reports Pending Verification
                </CardTitle>
                <CardDescription>
                  Student-submitted fault reports requiring staff inspection
                </CardDescription>
              </div>
              <Button size="sm" variant="outline" asChild>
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
                <ul className="divide-y">
                  {summary.queues.pendingDamageReports.map((report) => (
                    <li
                      key={report.id}
                      className="flex flex-col gap-2 py-3 first:pt-0 last:pb-0 sm:flex-row sm:items-center sm:justify-between"
                    >
                      <div className="min-w-0">
                        <Link
                          href={`/equipment/${report.equipment.id}`}
                          className="text-sm font-medium text-slate-900 hover:underline"
                        >
                          {report.equipment.assetCode} — {report.equipment.name}
                        </Link>
                        <p className="line-clamp-1 text-xs text-slate-600">
                          {report.description}
                        </p>
                        <p className="text-xs text-slate-500">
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
            <CardHeader className="flex flex-row items-center justify-between">
              <div>
                <CardTitle className="text-base">My Overdue Loans</CardTitle>
                <CardDescription>
                  Items that should be returned to the lab desk immediately
                </CardDescription>
              </div>
              <Button size="sm" variant="outline" asChild>
                <Link href="/borrowings">View All</Link>
              </Button>
            </CardHeader>
            <CardContent>
              {summary.queues.overdueLoanItems.length === 0 ? (
                <EmptyState
                  icon={<CheckCircle2 className="h-5 w-5" aria-hidden="true" />}
                  title="No overdue items"
                  description="You have no overdue lab equipment."
                />
              ) : (
                <ul className="divide-y">
                  {summary.queues.overdueLoanItems.map((item) => (
                    <li
                      key={item.id}
                      className="flex flex-col gap-1 py-3 first:pt-0 last:pb-0 sm:flex-row sm:items-center sm:justify-between"
                    >
                      <div>
                        <Link
                          href={`/equipment/${item.equipment.id}`}
                          className="text-sm font-medium text-slate-900 hover:underline"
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
            <CardHeader className="flex flex-row items-center justify-between">
              <div>
                <CardTitle className="text-base">
                  My Recent Borrow Requests
                </CardTitle>
                <CardDescription>
                  Your latest equipment reservations and active checkouts
                </CardDescription>
              </div>
              <Button size="sm" variant="outline" asChild>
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
                <ul className="divide-y">
                  {summary.queues.recentBorrowRequests.map((item) => (
                    <li
                      key={item.id}
                      className="flex flex-col gap-1 py-3 first:pt-0 last:pb-0 sm:flex-row sm:items-center sm:justify-between"
                    >
                      <div>
                        <Link
                          href={`/equipment/${item.equipment.id}`}
                          className="text-sm font-medium text-slate-900 hover:underline"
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
  );
}
