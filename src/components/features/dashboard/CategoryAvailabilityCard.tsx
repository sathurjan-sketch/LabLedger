import Link from "next/link";
import { ArrowUpRight, FolderTree } from "lucide-react";
import type { CategoryAvailabilityRow } from "@/server/services/dashboard.service";

export interface CategoryAvailabilityCardProps {
  categories: ReadonlyArray<CategoryAvailabilityRow>;
}

export function CategoryAvailabilityCard({
  categories,
}: CategoryAvailabilityCardProps) {
  return (
    <section
      aria-labelledby="category-availability-heading"
      className="overflow-hidden rounded-[8px] border border-[#E1E6ED] bg-white shadow-[0_1px_2px_rgba(22,38,59,0.03)]"
    >
      <div className="flex items-center justify-between gap-2 border-b border-[#E1E6ED] bg-[#F3F5F8]/60 px-4 py-3">
        <div className="flex items-center gap-2">
          <FolderTree
            className="h-4 w-4 stroke-[1.75] text-[#64748B]"
            aria-hidden="true"
          />
          <h2
            id="category-availability-heading"
            className="text-sm font-semibold text-[#172335]"
          >
            Equipment Availability by Category
          </h2>
        </div>
        <Link
          href="/equipment"
          prefetch={false}
          className="inline-flex items-center gap-1 text-xs font-medium text-[#356AE6] hover:underline"
        >
          <span>Full Inventory</span>
          <ArrowUpRight className="h-3.5 w-3.5" aria-hidden="true" />
        </Link>
      </div>

      {categories.length === 0 ? (
        <div className="px-4 py-8 text-center text-xs text-slate-500">
          No active laboratory assets categorized yet.
        </div>
      ) : (
        <div className="overflow-x-auto">
          <table className="w-full min-w-[500px] border-collapse text-left text-xs">
            <thead>
              <tr className="border-b border-[#E1E6ED] bg-[#F8FAFC] text-[11px] font-semibold uppercase tracking-wider text-[#64748B]">
                <th scope="col" className="px-4 py-2">
                  Category
                </th>
                <th scope="col" className="px-3 py-2 text-right">
                  Available / Total
                </th>
                <th scope="col" className="px-3 py-2 text-right">
                  Issued
                </th>
                <th scope="col" className="px-3 py-2 text-right">
                  Maintenance
                </th>
                <th scope="col" className="w-40 px-4 py-2">
                  Availability
                </th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#E1E6ED]/80">
              {categories.map((row) => {
                const availPct =
                  row.total > 0 ? (row.available / row.total) * 100 : 0;
                const borrowedPct =
                  row.total > 0 ? (row.borrowed / row.total) * 100 : 0;
                const maintPct =
                  row.total > 0 ? (row.maintenance / row.total) * 100 : 0;

                return (
                  <tr
                    key={row.categoryId}
                    className="transition-colors hover:bg-[#F8FAFC]"
                  >
                    <td className="px-4 py-2.5 font-medium text-[#172335]">
                      {row.categoryName}
                    </td>
                    <td className="whitespace-nowrap px-3 py-2.5 text-right font-mono tabular-nums text-[#64748B]">
                      <span className="font-semibold text-[#172335]">
                        {row.available}
                      </span>
                      <span className="text-slate-400"> / {row.total}</span>
                    </td>
                    <td className="whitespace-nowrap px-3 py-2.5 text-right font-mono tabular-nums text-[#64748B]">
                      {row.borrowed}
                    </td>
                    <td className="whitespace-nowrap px-3 py-2.5 text-right font-mono tabular-nums text-[#64748B]">
                      {row.maintenance}
                    </td>
                    <td className="px-4 py-2.5">
                      <div className="flex items-center gap-2">
                        <div
                          className="flex h-1.5 flex-1 overflow-hidden rounded-[2px] bg-[#E1E6ED]"
                          aria-hidden="true"
                        >
                          {availPct > 0 ? (
                            <div
                              className="h-full bg-[#16835D]"
                              style={{ width: `${availPct}%` }}
                            />
                          ) : null}
                          {borrowedPct > 0 ? (
                            <div
                              className="h-full bg-[#356AE6]"
                              style={{ width: `${borrowedPct}%` }}
                            />
                          ) : null}
                          {maintPct > 0 ? (
                            <div
                              className="h-full bg-[#C18A27]"
                              style={{ width: `${maintPct}%` }}
                            />
                          ) : null}
                        </div>
                        <span className="w-9 text-right font-mono text-[11px] tabular-nums text-[#64748B]">
                          {row.availabilityPercent}%
                        </span>
                      </div>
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
