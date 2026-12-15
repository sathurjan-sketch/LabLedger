import Link from "next/link";
import { CheckCircle2 } from "lucide-react";
import { BorrowStatusBadge } from "@/components/features/borrowings/BorrowStatusBadge";
import { DamageStatusBadge } from "@/components/features/maintenance/DamageStatusBadge";
import { cn } from "@/lib/utils";
import type { NeedsAttentionItem } from "@/server/services/dashboard.service";

export interface NeedsAttentionTableProps {
  items: ReadonlyArray<NeedsAttentionItem>;
  isStaff: boolean;
}

function formatCompactDate(date: Date): string {
  return date.toLocaleDateString("en-US", {
    month: "short",
    day: "numeric",
    year: "numeric",
    timeZone: "UTC",
  });
}

export function NeedsAttentionTable({
  items,
  isStaff,
}: NeedsAttentionTableProps) {
  return (
    <section
      aria-labelledby="needs-attention-heading"
      className="w-full overflow-hidden rounded-[8px] border border-[#E1E6ED] bg-white shadow-[0_1px_2px_rgba(22,38,59,0.03)]"
    >
      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[#E1E6ED] px-4 py-3">
        <div className="flex items-center gap-2">
          <h2
            id="needs-attention-heading"
            className="text-sm font-semibold text-[#172335]"
          >
            Needs Attention
          </h2>
          <span className="inline-flex min-w-[22px] items-center justify-center rounded-[4px] border border-[#E1E6ED] bg-[#F3F5F8] px-1.5 py-0.5 font-mono text-[11px] font-medium tabular-nums text-[#172335]">
            {items.length}
          </span>
        </div>
        <p className="text-xs text-[#64748B]">
          {isStaff
            ? "Overdue returns, pending borrow requests, and damage reports awaiting verification"
            : "Your overdue returns, pending loan requests, and unverified fault reports"}
        </p>
      </div>

      {items.length === 0 ? (
        <div className="flex flex-col items-center justify-center px-6 py-10 text-center">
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
        <div className="w-full overflow-x-auto">
          <table className="w-full min-w-[880px] border-collapse text-left text-sm">
            <thead>
              <tr className="border-b border-[#E1E6ED] bg-[#F8FAFC] text-[11px] font-semibold uppercase tracking-wider text-[#64748B]">
                <th
                  scope="col"
                  className="min-w-[115px] whitespace-nowrap px-3.5 py-2.5"
                >
                  Asset ID
                </th>
                <th
                  scope="col"
                  className="min-w-[220px] whitespace-nowrap px-3.5 py-2.5"
                >
                  Equipment Name
                </th>
                <th
                  scope="col"
                  className="min-w-[160px] whitespace-nowrap px-3.5 py-2.5"
                >
                  Issue Type
                </th>
                <th
                  scope="col"
                  className="min-w-[170px] whitespace-nowrap px-3.5 py-2.5"
                >
                  Requested By / Custodian
                </th>
                <th
                  scope="col"
                  className="min-w-[125px] whitespace-nowrap px-3.5 py-2.5"
                >
                  Date
                </th>
                <th
                  scope="col"
                  className="min-w-[165px] whitespace-nowrap px-3.5 py-2.5"
                >
                  Status
                </th>
                <th
                  scope="col"
                  className="min-w-[115px] whitespace-nowrap px-3.5 py-2.5 text-right"
                >
                  Action
                </th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#E1E6ED]/80 bg-white">
              {items.map((item) => {
                const subMeta = [
                  item.equipment.category?.name ?? null,
                  item.equipment.location?.name ?? null,
                ]
                  .filter(Boolean)
                  .join(" · ");

                const isOverdueRow = item.kind === "OVERDUE_RETURN";

                return (
                  <tr
                    key={item.id}
                    className="transition-colors duration-150 hover:bg-slate-50/80"
                  >
                    <td className="whitespace-nowrap px-3.5 py-2.5 align-middle">
                      <Link
                        href={`/equipment/${item.equipment.id}`}
                        prefetch={false}
                        className="font-mono text-xs font-medium tabular-nums text-[#356AE6] hover:underline"
                      >
                        {item.equipment.assetCode}
                      </Link>
                    </td>

                    <td className="px-3.5 py-2.5 align-middle">
                      <Link
                        href={`/equipment/${item.equipment.id}`}
                        prefetch={false}
                        className="block font-medium text-[#172335] hover:text-[#356AE6] hover:underline"
                      >
                        {item.equipment.name}
                      </Link>
                      {subMeta ? (
                        <p className="mt-0.5 text-xs text-slate-500">
                          {subMeta}
                        </p>
                      ) : item.detailNote ? (
                        <p className="mt-0.5 line-clamp-1 text-xs text-slate-500">
                          {item.detailNote}
                        </p>
                      ) : null}
                    </td>

                    <td className="whitespace-nowrap px-3.5 py-2.5 align-middle text-xs font-medium text-slate-700">
                      {item.issueType}
                    </td>

                    <td className="px-3.5 py-2.5 align-middle">
                      <p className="whitespace-nowrap text-xs font-medium text-slate-900">
                        {item.userName}
                      </p>
                      <p className="whitespace-nowrap text-[11px] text-slate-500">
                        {item.userEmail}
                      </p>
                    </td>

                    <td className="whitespace-nowrap px-3.5 py-2.5 align-middle">
                      <p
                        className={cn(
                          "font-mono text-xs tabular-nums",
                          isOverdueRow
                            ? "font-medium text-[#C44747]"
                            : "text-[#172335]"
                        )}
                      >
                        {formatCompactDate(item.date)}
                      </p>
                      <p className="text-[11px] text-slate-400">
                        {item.dateContext}
                      </p>
                    </td>

                    <td className="whitespace-nowrap px-3.5 py-2.5 align-middle">
                      {item.borrowStatus && item.dueDate ? (
                        <BorrowStatusBadge
                          status={item.borrowStatus}
                          dueDate={item.dueDate}
                          className="flex-nowrap"
                        />
                      ) : item.damageStatus ? (
                        <DamageStatusBadge status={item.damageStatus} />
                      ) : null}
                    </td>

                    <td className="whitespace-nowrap px-3.5 py-2.5 text-right align-middle">
                      <Link
                        href={item.actionHref}
                        prefetch={false}
                        className="inline-flex h-7 items-center rounded-[6px] border border-[#E1E6ED] bg-white px-2.5 text-xs font-medium text-[#172335] transition-colors hover:border-[#356AE6] hover:bg-[#F3F5F8] hover:text-[#356AE6]"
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
