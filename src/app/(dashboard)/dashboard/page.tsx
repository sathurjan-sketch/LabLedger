import Link from "next/link";
import {
  AlertTriangle,
  ArrowLeftRight,
  CheckCircle2,
  Clock,
  Package,
  Wrench,
} from "lucide-react";
import { EmptyState } from "@/components/features/layout/EmptyState";
import { RoleBadge } from "@/components/features/layout/RoleBadge";
import { Button } from "@/components/ui/button";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { requireUser } from "@/lib/auth";

export const dynamic = "force-dynamic";

const placeholderMetrics = [
  {
    label: "Total Assets",
    value: "—",
    helper: "Active trackable lab items",
    icon: Package,
  },
  {
    label: "Available",
    value: "—",
    helper: "Ready to borrow",
    icon: CheckCircle2,
  },
  {
    label: "Borrowed",
    value: "—",
    helper: "Currently issued",
    icon: ArrowLeftRight,
  },
  {
    label: "Damaged / Maintenance",
    value: "—",
    helper: "Under inspection or repair",
    icon: Wrench,
  },
  {
    label: "Overdue Loans",
    value: "—",
    helper: "Past due date",
    icon: AlertTriangle,
  },
];

export default async function DashboardPage() {
  const user = await requireUser();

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
            Track laboratory equipment availability, active loans, and
            maintenance activity from your LabLedger workspace.
          </p>
        </div>
        <Button asChild>
          <Link href="/equipment">Browse Equipment</Link>
        </Button>
      </section>

      <section
        aria-label="Laboratory summary metrics"
        className="grid gap-4 sm:grid-cols-2 lg:grid-cols-5"
      >
        {placeholderMetrics.map((metric) => {
          const Icon = metric.icon;
          return (
            <Card key={metric.label} className="bg-white">
              <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
                <CardTitle className="text-sm font-medium text-slate-600">
                  {metric.label}
                </CardTitle>
                <Icon
                  className="h-4 w-4 text-slate-500"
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

      <section aria-label="Quick activity overview">
        <EmptyState
          icon={<Clock className="h-6 w-6" aria-hidden="true" />}
          title="Live metrics & action queues coming soon"
          description="Inventory counts, pending borrow approvals, overdue alerts, and maintenance verification queues will appear here once core features are connected."
        />
      </section>
    </div>
  );
}
