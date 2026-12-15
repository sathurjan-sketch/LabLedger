import { Suspense } from "react";
import { redirect } from "next/navigation";
import type { Role } from "@prisma/client";
import { CategoryAvailabilityCard } from "@/components/features/dashboard/CategoryAvailabilityCard";
import { NeedsAttentionTable } from "@/components/features/dashboard/NeedsAttentionTable";
import { RecentActivityPanel } from "@/components/features/dashboard/RecentActivityPanel";
import { RecentlyAddedAssetsCard } from "@/components/features/dashboard/RecentlyAddedAssetsCard";
import { requireUser } from "@/lib/auth";
import { UnauthorizedError } from "@/lib/errors";
import { cn } from "@/lib/utils";
import {
  buildNeedsAttentionItems,
  getDashboardOperationalBreakdown,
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
    timeZone: "UTC",
  });
}

async function DashboardOperationalSection({
  userId,
  userRole,
}: {
  userId: string;
  userRole: Role;
}) {
  const isAdmin = userRole === "ADMIN";
  const [operationalBreakdown, recentActivities] = await Promise.all([
    getDashboardOperationalBreakdown(),
    getRecentDashboardActivity({
      id: userId,
      role: userRole,
    }),
  ]);

  return (
    <div className="grid grid-cols-1 items-start gap-4 lg:grid-cols-12">
      <div className="min-w-0 space-y-4 lg:col-span-7">
        <CategoryAvailabilityCard
          categories={operationalBreakdown.categoryAvailability}
        />
        <RecentlyAddedAssetsCard
          assets={operationalBreakdown.recentlyAddedAssets}
        />
      </div>
      <div className="min-w-0 lg:col-span-5">
        <RecentActivityPanel
          items={recentActivities}
          viewAllHref={isAdmin ? "/admin/audit-logs" : "/borrowings"}
          viewAllLabel={isAdmin ? "Audit Logs" : "All Activity"}
        />
      </div>
    </div>
  );
}

function OperationalSectionFallback() {
  return (
    <div
      aria-busy="true"
      aria-label="Loading category availability and recent activity"
      className="grid grid-cols-1 items-start gap-4 lg:grid-cols-12"
    >
      <div className="min-w-0 space-y-4 lg:col-span-7">
        <div className="h-[260px] animate-pulse rounded-[8px] border border-[#E1E6ED] bg-white" />
        <div className="h-[240px] animate-pulse rounded-[8px] border border-[#E1E6ED] bg-white" />
      </div>
      <div className="min-w-0 lg:col-span-5">
        <div className="h-[516px] animate-pulse rounded-[8px] border border-[#E1E6ED] bg-white" />
      </div>
    </div>
  );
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

  const isStudent = user.role === "STUDENT";

  const [summary, studentPendingDamage] = await Promise.all([
    getDashboardSummary({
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
  const availabilityPercent =
    summary.inventory.totalEquipment > 0
      ? Math.round(
          (summary.inventory.availableEquipment /
            summary.inventory.totalEquipment) *
            100
        )
      : 0;
  const formattedToday = formatHeaderDate(new Date());

  return (
    <div className="mx-auto max-w-[1440px] space-y-5">
      {/* Row 1: Header & Operational Metrics Strip */}
      <header className="flex flex-col gap-2 border-b border-[#E1E6ED] pb-4 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="text-xl font-semibold tracking-tight text-[#172335]">
            Laboratory Overview
          </h1>
          <p className="mt-0.5 text-xs text-[#64748B]">
            Engineering Faculty • Main Laboratory • {formattedToday}
          </p>
        </div>

        <span className="inline-flex w-fit items-center gap-1.5 rounded-[4px] border border-[#16835D]/25 bg-[#16835D]/10 px-2.5 py-1 font-mono text-[11px] font-medium text-[#16835D]">
          <span
            className="h-1.5 w-1.5 rounded-full bg-[#16835D]"
            aria-hidden="true"
          />
          <span>Operational</span>
        </span>
      </header>

      <section
        aria-label="Operational metrics"
        className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4"
      >
        <div className="rounded-[8px] border border-[#E1E6ED] bg-white p-4 shadow-[0_1px_2px_rgba(22,38,59,0.03)]">
          <p className="text-xs font-medium text-[#64748B]">Total Assets</p>
          <p className="mt-1.5 font-mono text-2xl font-semibold tabular-nums tracking-tight text-[#172335]">
            {summary.inventory.totalEquipment}
          </p>
          <p className="mt-1 text-xs text-[#64748B]">
            {summary.inventory.availableEquipment} available
          </p>
        </div>

        <div className="rounded-[8px] border border-[#E1E6ED] bg-white p-4 shadow-[0_1px_2px_rgba(22,38,59,0.03)]">
          <p className="text-xs font-medium text-[#64748B]">Available</p>
          <p className="mt-1.5 font-mono text-2xl font-semibold tabular-nums tracking-tight text-[#16835D]">
            {summary.inventory.availableEquipment}
          </p>
          <p className="mt-1 text-xs text-[#64748B]">
            <span className="font-mono font-medium text-[#172335]">
              {availabilityPercent}%
            </span>{" "}
            of active inventory ready
          </p>
        </div>

        <div className="rounded-[8px] border border-[#E1E6ED] bg-white p-4 shadow-[0_1px_2px_rgba(22,38,59,0.03)]">
          <p className="text-xs font-medium text-[#64748B]">Equipment Issued</p>
          <p className="mt-1.5 font-mono text-2xl font-semibold tabular-nums tracking-tight text-[#172335]">
            {summary.inventory.borrowedEquipment}
          </p>
          <p className="mt-1 text-xs text-[#64748B]">
            {isStaff
              ? `${summary.metrics.pendingApprovals} pending borrow approvals`
              : `${summary.metrics.activeLoans} issued to your account`}
          </p>
        </div>

        <div
          className={cn(
            "rounded-[8px] border p-4 shadow-[0_1px_2px_rgba(22,38,59,0.03)]",
            hasOverdue
              ? "border-[#C44747]/35 bg-[#C44747]/[0.05]"
              : "border-[#E1E6ED] bg-white"
          )}
        >
          <p
            className={cn(
              "text-xs font-medium",
              hasOverdue ? "text-[#C44747]" : "text-[#64748B]"
            )}
          >
            Maintenance &amp; Overdue
          </p>
          <p
            className={cn(
              "mt-1.5 font-mono text-2xl font-semibold tabular-nums tracking-tight",
              hasOverdue ? "text-[#C44747]" : "text-[#172335]"
            )}
          >
            {summary.metrics.overdueLoans +
              summary.inventory.damagedOrMaintenanceEquipment}
          </p>
          <p
            className={cn(
              "mt-1 text-xs",
              hasOverdue ? "text-[#C44747]" : "text-[#64748B]"
            )}
          >
            <span className="font-mono font-medium">
              {summary.metrics.overdueLoans}
            </span>{" "}
            overdue •{" "}
            <span className="font-mono font-medium">
              {summary.inventory.damagedOrMaintenanceEquipment}
            </span>{" "}
            maintenance
          </p>
        </div>
      </section>

      {/* Row 2: Full-Width Needs Attention Operational Table */}
      <NeedsAttentionTable items={needsAttentionItems} isStaff={isStaff} />

      {/* Row 3: Streamed 2-Column Operational Breakdown */}
      <Suspense fallback={<OperationalSectionFallback />}>
        <DashboardOperationalSection userId={user.id} userRole={user.role} />
      </Suspense>
    </div>
  );
}
