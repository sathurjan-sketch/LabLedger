import Link from "next/link";
import type { Role } from "@prisma/client";
import {
  Activity,
  AlertTriangle,
  ArrowLeftRight,
  ArrowUpRight,
  CheckCircle2,
  Clock,
  PackageCheck,
  PackagePlus,
  Wrench,
  type LucideIcon,
} from "lucide-react";
import { cn } from "@/lib/utils";
import type {
  ActivityEventType,
  RecentActivityItem,
} from "@/server/services/dashboard.service";

export interface RecentActivityPanelProps {
  items: ReadonlyArray<RecentActivityItem>;
  viewAllHref: string;
  viewAllLabel: string;
}

interface EventStyle {
  Icon: LucideIcon;
  containerClass: string;
}

const EVENT_STYLES: Readonly<Record<ActivityEventType, EventStyle>> = {
  ASSET_REGISTERED: {
    Icon: PackagePlus,
    containerClass: "border-[#E1E6ED] bg-[#F3F5F8] text-[#16263B]",
  },
  BORROW_APPROVED: {
    Icon: CheckCircle2,
    containerClass: "border-[#356AE6]/25 bg-[#356AE6]/10 text-[#356AE6]",
  },
  EQUIPMENT_ISSUED: {
    Icon: ArrowLeftRight,
    containerClass: "border-[#356AE6]/25 bg-[#356AE6]/10 text-[#356AE6]",
  },
  EQUIPMENT_RETURNED: {
    Icon: PackageCheck,
    containerClass: "border-[#16835D]/25 bg-[#16835D]/10 text-[#16835D]",
  },
  DAMAGE_REPORTED: {
    Icon: AlertTriangle,
    containerClass: "border-[#C18A27]/30 bg-[#C18A27]/[0.12] text-[#9A6B16]",
  },
  MAINTENANCE_RESOLVED: {
    Icon: Wrench,
    containerClass: "border-[#16835D]/25 bg-[#16835D]/10 text-[#16835D]",
  },
  SYSTEM_EVENT: {
    Icon: Activity,
    containerClass: "border-[#E1E6ED] bg-[#F3F5F8] text-[#64748B]",
  },
};

const ROLE_SHORT_LABEL: Readonly<Record<Role, string>> = {
  ADMIN: "Admin",
  LAB_ASSISTANT: "Lab Assistant",
  STUDENT: "Student",
};

function formatActivityTimestamp(date: Date): string {
  return date.toLocaleString("en-US", {
    month: "short",
    day: "numeric",
    hour: "2-digit",
    minute: "2-digit",
    hour12: true,
    timeZone: "UTC",
  });
}

export function RecentActivityPanel({
  items,
  viewAllHref,
  viewAllLabel,
}: RecentActivityPanelProps) {
  return (
    <section
      aria-labelledby="recent-activity-heading"
      className="overflow-hidden rounded-[8px] border border-[#E1E6ED] bg-white shadow-[0_1px_2px_rgba(22,38,59,0.03)]"
    >
      <div className="flex items-center justify-between gap-2 border-b border-[#E1E6ED] bg-[#F3F5F8]/60 px-4 py-3">
        <div className="flex items-center gap-2">
          <Clock
            className="h-4 w-4 stroke-[1.75] text-[#64748B]"
            aria-hidden="true"
          />
          <h2
            id="recent-activity-heading"
            className="text-sm font-semibold text-[#172335]"
          >
            Recent Equipment Activity
          </h2>
        </div>
        <Link
          href={viewAllHref}
          prefetch={false}
          className="inline-flex items-center gap-1 text-xs font-medium text-[#356AE6] hover:underline"
        >
          <span>{viewAllLabel}</span>
          <ArrowUpRight className="h-3.5 w-3.5" aria-hidden="true" />
        </Link>
      </div>

      {items.length === 0 ? (
        <div className="px-4 py-10 text-center">
          <p className="text-xs font-medium text-slate-700">
            No recent laboratory activity recorded.
          </p>
          <p className="mt-1 text-xs text-slate-500">
            Asset registrations, loan approvals, issuances, returns, and
            maintenance updates appear here automatically.
          </p>
        </div>
      ) : (
        <ol className="divide-y divide-slate-200/70">
          {items.map((entry) => {
            const { Icon, containerClass } = EVENT_STYLES[entry.eventType];

            return (
              <li
                key={entry.id}
                className="flex items-start gap-3 px-4 py-3 transition-colors hover:bg-slate-50/60"
              >
                <span
                  className={cn(
                    "mt-0.5 inline-flex h-7 w-7 shrink-0 items-center justify-center rounded-md border",
                    containerClass
                  )}
                  aria-hidden="true"
                >
                  <Icon className="h-4 w-4 stroke-[1.75]" />
                </span>

                <div className="min-w-0 flex-1">
                  <div className="flex items-baseline justify-between gap-2">
                    <div className="flex min-w-0 items-center gap-1.5">
                      <p className="truncate text-xs font-semibold text-slate-900">
                        {entry.userName}
                      </p>
                      {entry.userRole ? (
                        <span className="shrink-0 rounded border border-slate-200 bg-slate-50 px-1.5 py-0 text-[10px] font-medium text-slate-600">
                          {ROLE_SHORT_LABEL[entry.userRole]}
                        </span>
                      ) : null}
                    </div>
                    <time
                      dateTime={entry.timestamp.toISOString()}
                      className="shrink-0 font-mono text-[11px] tabular-nums text-slate-500"
                    >
                      {formatActivityTimestamp(entry.timestamp)}
                    </time>
                  </div>

                  <p className="mt-0.5 text-xs text-slate-700">
                    {entry.activity}
                  </p>

                  {entry.asset ? (
                    <div className="mt-1.5 flex items-center gap-1.5 text-xs">
                      <Link
                        href={`/equipment/${entry.asset.id}`}
                        prefetch={false}
                        className="inline-flex max-w-full items-center gap-1.5 truncate rounded-[4px] border border-[#E1E6ED] bg-[#F3F5F8] px-1.5 py-0.5 text-[11px] transition-colors hover:border-[#356AE6] hover:bg-white"
                      >
                        <span className="font-mono font-medium text-[#356AE6]">
                          {entry.asset.assetCode}
                        </span>
                        <span className="truncate text-[#64748B]">
                          {entry.asset.name}
                        </span>
                      </Link>
                    </div>
                  ) : entry.entityMeta ? (
                    <p className="mt-1 truncate font-mono text-[11px] text-slate-500">
                      {entry.entityMeta}
                    </p>
                  ) : null}
                </div>
              </li>
            );
          })}
        </ol>
      )}
    </section>
  );
}
