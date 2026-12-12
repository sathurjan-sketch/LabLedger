import Link from "next/link";
import { ArrowUpRight, Clock } from "lucide-react";
import type { RecentActivityItem } from "@/server/services/dashboard.service";

export interface RecentActivityPanelProps {
  items: ReadonlyArray<RecentActivityItem>;
  viewAllHref: string;
  viewAllLabel: string;
}

function formatActivityTimestamp(date: Date): string {
  return date.toLocaleString("en-US", {
    month: "short",
    day: "numeric",
    hour: "2-digit",
    minute: "2-digit",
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
      className="overflow-hidden rounded-lg border border-slate-200 bg-white"
    >
      <div className="flex items-center justify-between gap-2 border-b border-slate-200 bg-slate-50 px-4 py-3">
        <div className="flex items-center gap-2">
          <Clock className="h-4 w-4 stroke-[1.75] text-slate-500" aria-hidden="true" />
          <h2
            id="recent-activity-heading"
            className="text-sm font-semibold text-slate-900"
          >
            Recent Activity
          </h2>
        </div>
        <Link
          href={viewAllHref}
          className="inline-flex items-center gap-1 text-xs font-medium text-blue-700 hover:underline"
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
            Borrow requests, issuances, returns, and maintenance updates appear
            here automatically.
          </p>
        </div>
      ) : (
        <ol className="divide-y divide-slate-200/70">
          {items.map((entry) => (
            <li
              key={entry.id}
              className="px-4 py-3 transition-colors hover:bg-slate-50/60"
            >
              <div className="flex items-baseline justify-between gap-2">
                <p className="truncate text-xs font-semibold text-slate-900">
                  {entry.userName}
                </p>
                <time
                  dateTime={entry.timestamp.toISOString()}
                  className="shrink-0 font-mono text-[11px] tabular-nums text-slate-500"
                >
                  {formatActivityTimestamp(entry.timestamp)}
                </time>
              </div>

              <p className="mt-0.5 text-xs text-slate-700">{entry.activity}</p>

              {entry.asset ? (
                <div className="mt-1.5 flex items-center gap-1.5 text-xs">
                  <Link
                    href={`/equipment/${entry.asset.id}`}
                    className="inline-flex max-w-full items-center gap-1.5 truncate rounded border border-slate-200 bg-slate-50 px-1.5 py-0.5 text-[11px] transition-colors hover:border-blue-300 hover:bg-white"
                  >
                    <span className="font-mono font-medium text-blue-700">
                      {entry.asset.assetCode}
                    </span>
                    <span className="truncate text-slate-600">
                      {entry.asset.name}
                    </span>
                  </Link>
                </div>
              ) : entry.entityMeta ? (
                <p className="mt-1 truncate font-mono text-[11px] text-slate-500">
                  {entry.entityMeta}
                </p>
              ) : null}
            </li>
          ))}
        </ol>
      )}
    </section>
  );
}
