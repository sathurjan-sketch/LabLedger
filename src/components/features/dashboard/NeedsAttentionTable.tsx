import Link from "next/link";
import { CheckCircle2 } from "lucide-react";
import { BorrowStatusBadge } from "@/components/features/borrowings/BorrowStatusBadge";
import { DamageStatusBadge } from "@/components/features/maintenance/DamageStatusBadge";
import type { NeedsAttentionItem } from "@/server/services/dashboard.service";
import { cn } from "@/lib/utils";

export interface NeedsAttentionTableProps {
  items: ReadonlyArray<NeedsAttentionItem>;
  isStaff: boolean;
}

function formatCompactDate(date: Date): string {
  return date.toLocaleDateString("en-US", {
    month: "short",
    day: "numeric",
    year: "numeric",
  });
}

export function NeedsAttentionTable({
  items,
  isStaff,
}: NeedsAttentionTableProps) {
  return (
    <section
      aria-labelledby="needs-attention-heading"
      className="overflow-hidden rounded-lg border border-slate-200 bg-white"
    >
      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-200 px-4 py-3">
        <div className="flex items-center gap-2">
          <h2
            id="needs-attention-heading"
            className="text-sm font-semibold text-slate-900"
          >
            Needs Attention
          </h2>
          <span className="inline-flex min-w-[22px] items-center justify-center rounded border border-slate-200 bg-slate-50 px-1.5 py-0.5 font-mono text-[11px] font-medium tabular-nums text-slate-700">
            {items.length}
          </span>
        </div>
        <p className="text-xs text-slate-500">
          {isStaff
            ? "Overdue returns, pending loan approvals, and unverified damage reports"
            : "Your overdue returns, pending loan requests, and unverified reports"}
        </p>
      </div>

      {items.length === 0 ? (
        <div className="flex flex-col items-center justify-center px-6 py-12 text-center">
          <div className="mb-3 inline-flex h-9 w-9 items-center justify-center rounded-md border border-emerald-200 bg-emerald-50 text-emerald-700">
            <CheckCircle2 className="h-4 w-4" aria-hidden="true" />
          </div>
          <p className="text-sm font-semibold text-slate-900">
            All operational queues are clear
          </p>
          <p className="mt-1 max-w-md text-xs text-slate-500">
            {isStaff
              ? "There are no overdue returns, pending borrow requests, or unverified damage reports requiring action."
              : "You have no overdue equipment, pending borrow requests, or open fault verifications."}
          </p>
        </div>
      ) : (
        <div className="overflow-x-auto">
          <table className="w-full border-collapse text-left text-sm">
            <thead>
              <tr className="border-b border-slate-200 bg-slate-50 text-[11px] font-semibold uppercase tracking-wider text-slate-500">
                <th scope="col" className="whitespace-nowrap px-3 py-2.5">
                  Asset ID
                </th>
                <th scope="col" className="whitespace-nowrap px-3 py-2.5">
                  Equipment Name
                </th>
                <th scope="col" className="whitespace-nowrap px-3 py-2.5">
                  Issue Type
                </th>
                <th scope="col" className="whitespace-nowrap px-3 py-2.5">
                  Requested By / Assigned User
                </th>
                <th scope="col" className="whitespace-nowrap px-3 py-2.5">
                  Date
                </th>
                <th scope="col" className="whitespace-nowrap px-3 py-2.5">
                  Status
                </th>
                <th
                  scope="col"
                  className="whitespace-nowrap px-3 py-2.5 text-right"
                >
                  Action
                </th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-200/70 bg-white">
              {items.map((item) => {
                const subMeta = [
                  item.equipment.serialNumber
                    ? `S/N ${item.equipment.serialNumber}`
                    : null,
                  item.equipment.location?.name ?? null,
                ]
                  .filter(Boolean)
                  .join(" · ");

                const isOverdueRow = item.kind === "OVERDUE_RETURN";

                return (
                  <tr
                    key={item.id}
                    className="transition-colors hover:bg-slate-50/80"
                  >
                    <td className="whitespace-nowrap px-3 py-2.5 align-top">
                      <Link
                        href={`/equipment/${item.equipment.id}`}
                        className="font-mono text-xs font-medium text-blue-700 hover:underline"
                      >
                        {item.equipment.assetCode}
                      </Link>
                    </td>

                    <td className="min-w-[180px] px-3 py-2.5 align-top">
                      <Link
                        href={`/equipment/${item.equipment.id}`}
                        className="block font-medium text-slate-900 hover:text-blue-700 hover:underline"
                      >
                        {item.equipment.name}
                      </Link>
                      {subMeta ? (
                        <p className="mt-0.5 font-mono text-[11px] text-slate-500">
                          {subMeta}
                        </p>
                      ) : item.detailNote ? (
                        <p className="mt-0.5 line-clamp-1 text-xs text-slate-500">
                          {item.detailNote}
                        </p>
                      ) : null}
                    </td>

                    <td className="whitespace-nowrap px-3 py-2.5 align-top text-xs font-medium text-slate-700">
                      {item.issueType}
                    </td>

                    <td className="px-3 py-2.5 align-top">
                      <p className="whitespace-nowrap text-xs font-medium text-slate-900">
                        {item.userName}
                      </p>
                      <p className="whitespace-nowrap text-[11px] text-slate-500">
                        {item.userEmail}
                      </p>
                    </td>

                    <td className="whitespace-nowrap px-3 py-2.5 align-top">
                      <p
                        className={cn(
                          "font-mono text-xs tabular-nums",
                          isOverdueRow
                            ? "font-medium text-red-700"
                            : "text-slate-700"
                        )}
                      >
                        {formatCompactDate(item.date)}
                      </p>
                      <p className="text-[11px] text-slate-400">
                        {item.dateContext}
                      </p>
                    </td>

                    <td className="whitespace-nowrap px-3 py-2.5 align-top">
                      {item.borrowStatus && item.dueDate ? (
                        <BorrowStatusBadge
                          status={item.borrowStatus}
                          dueDate={item.dueDate}
                        />
                      ) : item.damageStatus ? (
                        <DamageStatusBadge status={item.damageStatus} />
                      ) : null}
                    </td>

                    <td className="whitespace-nowrap px-3 py-2.5 text-right align-top">
                      <Link
                        href={item.actionHref}
                        className="inline-flex h-7 items-center rounded-md border border-slate-200 bg-white px-2.5 text-xs font-medium text-slate-700 transition-colors hover:border-blue-300 hover:bg-slate-50 hover:text-blue-700"
                      >
                        {item.actionLabel}
                      </Link>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      )}
    </section>
  );
}
