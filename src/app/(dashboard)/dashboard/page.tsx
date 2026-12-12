import { redirect } from "next/navigation";
import { NeedsAttentionTable } from "@/components/features/dashboard/NeedsAttentionTable";
import { RecentActivityPanel } from "@/components/features/dashboard/RecentActivityPanel";
import { requireUser } from "@/lib/auth";
import { UnauthorizedError } from "@/lib/errors";
import { cn } from "@/lib/utils";
import {
  buildNeedsAttentionItems,
  getDashboardSummary,
  getRecentDashboardActivity,
  getStudentPendingDamageReports,
} from "@/server/services/dashboard.service";

export const dynamic = "force-dynamic";

function formatHeaderDate(date: Date): string {
  return date.toLocaleDateString("en-US", {
    weekday: "long",
    year: "numeric",
    month: "long",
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

  const isAdmin = user.role === "ADMIN";
  const isStudent = user.role === "STUDENT";

  const [summary, recentActivities, studentPendingDamage] = await Promise.all([
    getDashboardSummary({
      id: user.id,
      role: user.role,
    }),
    getRecentDashboardActivity({
      id: user.id,
      role: user.role,
    }),
    isStudent ? getStudentPendingDamageReports(user.id) : Promise.resolve([]),
  ]);

  const isStaff = summary.roleScope === "STAFF";
  const needsAttentionItems = buildNeedsAttentionItems(
    summary,
    studentPendingDamage
  );
  const hasOverdue = summary.metrics.overdueLoans > 0;
  const formattedToday = formatHeaderDate(new Date());

  return (
    <div className="mx-auto max-w-[1440px] space-y-5">
      {/* Page Header */}
      <header className="flex flex-col gap-1 border-b border-slate-200 pb-4">
        <h1 className="text-xl font-semibold tracking-tight text-slate-900">
          Laboratory Overview
        </h1>
        <p className="text-xs text-slate-600">
          <span>{formattedToday}</span>
          <span className="mx-2 text-slate-300" aria-hidden="true">
            •
          </span>
          <span>
            {isStaff
              ? "Real-time equipment custody, active loans, and maintenance status"
              : "Real-time laboratory availability, your active loans, and fault reports"}
          </span>
        </p>
      </header>

      {/* Compact 4-Column Operational Metrics Strip */}
      <section
        aria-label="Operational metrics"
        className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4"
      >
        <div className="rounded-md border border-slate-200 bg-white p-4">
          <p className="text-xs font-medium text-slate-500">Total Assets</p>
          <p className="mt-1.5 font-mono text-2xl font-semibold tabular-nums tracking-tight text-slate-900">
            {summary.inventory.totalEquipment}
          </p>
          <p className="mt-1 text-xs text-slate-600">
            {summary.inventory.availableEquipment} available
          </p>
        </div>

        <div className="rounded-md border border-slate-200 bg-white p-4">
          <p className="text-xs font-medium text-slate-500">
            Equipment Currently Issued
          </p>
          <p className="mt-1.5 font-mono text-2xl font-semibold tabular-nums tracking-tight text-slate-900">
            {summary.inventory.borrowedEquipment}
          </p>
          <p className="mt-1 text-xs text-slate-600">
            {isStaff
              ? `${summary.metrics.pendingApprovals} pending borrow approvals`
              : `${summary.metrics.activeLoans} currently issued to you`}
          </p>
        </div>

        <div
          className={cn(
            "rounded-md border p-4",
            hasOverdue
              ? "border-red-300 bg-red-50/40"
              : "border-slate-200 bg-white"
          )}
        >
          <p
            className={cn(
              "text-xs font-medium",
              hasOverdue ? "text-red-700" : "text-slate-500"
            )}
          >
            Overdue Returns
          </p>
          <p
            className={cn(
              "mt-1.5 font-mono text-2xl font-semibold tabular-nums tracking-tight",
              hasOverdue ? "text-red-700" : "text-slate-900"
            )}
          >
            {summary.metrics.overdueLoans}
          </p>
          <p
            className={cn(
              "mt-1 text-xs",
              hasOverdue ? "text-red-700" : "text-slate-600"
            )}
          >
            {hasOverdue
              ? "Past expected return date"
              : "All active loans within due window"}
          </p>
        </div>

        <div className="rounded-md border border-slate-200 bg-white p-4">
          <p className="text-xs font-medium text-slate-500">
            Open Maintenance Requests
          </p>
          <p className="mt-1.5 font-mono text-2xl font-semibold tabular-nums tracking-tight text-slate-900">
            {summary.metrics.openDamageReports}
          </p>
          <p className="mt-1 text-xs text-slate-600">
            {summary.inventory.damagedOrMaintenanceEquipment} units offline ·{" "}
            {summary.metrics.pendingVerificationReports} awaiting verification
          </p>
        </div>
      </section>

      {/* Main Split: Consolidated Operational Table + Compact Activity Log */}
      <div className="grid items-start gap-5 xl:grid-cols-12">
        <div className="min-w-0 xl:col-span-8">
          <NeedsAttentionTable items={needsAttentionItems} isStaff={isStaff} />
        </div>
        <div className="min-w-0 xl:col-span-4">
          <RecentActivityPanel
            items={recentActivities}
            viewAllHref={isAdmin ? "/admin/audit-logs" : "/borrowings"}
            viewAllLabel={isAdmin ? "Audit Logs" : "All Activity"}
          />
        </div>
      </div>
    </div>
  );
}
