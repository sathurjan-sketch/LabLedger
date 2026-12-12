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
      className="overflow-hidden rounded-lg border border-slate-200 bg-white"
    >
      <div className="flex items-center justify-between gap-2 border-b border-slate-200 bg-slate-50 px-4 py-3">
        <div className="flex items-center gap-2">
          <FolderTree
            className="h-4 w-4 stroke-[1.75] text-slate-500"
            aria-hidden="true"
          />
          <h2
            id="category-availability-heading"
            className="text-sm font-semibold text-slate-900"
          >
            Equipment Availability by Category
          </h2>
        </div>
        <Link
          href="/equipment"
          className="inline-flex items-center gap-1 text-xs font-medium text-blue-700 hover:underline"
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
              <tr className="border-b border-slate-200 bg-slate-50/70 text-[11px] font-semibold uppercase tracking-wider text-slate-500">
                <th scope="col" className="px-4 py-2">
                  Category
                </th>
                <th scope="col" className="px-3 py-2 text-right">
                  Available / Total
                </th>
                <th scope="col" className="px-3 py-2 text-right">
                  On Loan
                </th>
                <th scope="col" className="px-3 py-2 text-right">
                  Maintenance
                </th>
                <th scope="col" className="w-36 px-4 py-2">
                  Availability
                </th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-200/70">
              {categories.map((row) => (
                <tr
                  key={row.categoryId}
                  className="transition-colors hover:bg-slate-50/70"
                >
                  <td className="px-4 py-2.5 font-medium text-slate-900">
                    {row.categoryName}
                  </td>
                  <td className="whitespace-nowrap px-3 py-2.5 text-right font-mono tabular-nums text-slate-700">
                    <span className="font-semibold text-slate-900">
                      {row.available}
                    </span>
                    <span className="text-slate-400"> / {row.total}</span>
                  </td>
                  <td className="whitespace-nowrap px-3 py-2.5 text-right font-mono tabular-nums text-slate-600">
                    {row.borrowed}
                  </td>
                  <td className="whitespace-nowrap px-3 py-2.5 text-right font-mono tabular-nums text-slate-600">
                    {row.maintenance}
                  </td>
                  <td className="px-4 py-2.5">
                    <div className="flex items-center gap-2">
                      <div
                        className="h-1.5 flex-1 overflow-hidden rounded-sm bg-slate-100"
                        aria-hidden="true"
                      >
                        <div
                          className="h-full rounded-sm bg-blue-700"
                          style={{ width: `${row.availabilityPercent}%` }}
                        />
                      </div>
                      <span className="w-9 text-right font-mono text-[11px] tabular-nums text-slate-600">
                        {row.availabilityPercent}%
                      </span>
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </section>
  );
}
