import Link from "next/link";
import { ArrowUpRight, Package } from "lucide-react";
import { EquipmentStatusBadge } from "@/components/features/equipment/EquipmentStatusBadge";
import type { RecentlyAddedAssetItem } from "@/server/services/dashboard.service";

export interface RecentlyAddedAssetsCardProps {
  assets: ReadonlyArray<RecentlyAddedAssetItem>;
}

export function RecentlyAddedAssetsCard({
  assets,
}: RecentlyAddedAssetsCardProps) {
  return (
    <section
      aria-labelledby="recently-added-assets-heading"
      className="overflow-hidden rounded-[8px] border border-[#E1E6ED] bg-white shadow-[0_1px_2px_rgba(22,38,59,0.03)]"
    >
      <div className="flex items-center justify-between gap-2 border-b border-[#E1E6ED] bg-[#F3F5F8]/60 px-4 py-3">
        <div className="flex items-center gap-2">
          <Package
            className="h-4 w-4 stroke-[1.75] text-[#64748B]"
            aria-hidden="true"
          />
          <h2
            id="recently-added-assets-heading"
            className="text-sm font-semibold text-[#172335]"
          >
            Recently Added Assets
          </h2>
        </div>
        <Link
          href="/equipment"
          prefetch={false}
          className="inline-flex items-center gap-1 text-xs font-medium text-[#356AE6] hover:underline"
        >
          <span>Browse All</span>
          <ArrowUpRight className="h-3.5 w-3.5" aria-hidden="true" />
        </Link>
      </div>

      {assets.length === 0 ? (
        <div className="px-4 py-8 text-center text-xs text-slate-500">
          No laboratory assets registered yet.
        </div>
      ) : (
        <div className="overflow-x-auto">
          <table className="w-full min-w-[560px] border-collapse text-left text-xs">
            <thead>
              <tr className="border-b border-[#E1E6ED] bg-[#F8FAFC] text-[11px] font-semibold uppercase tracking-wider text-[#64748B]">
                <th scope="col" className="whitespace-nowrap px-4 py-2">
                  Asset ID
                </th>
                <th scope="col" className="px-3 py-2">
                  Equipment Name
                </th>
                <th scope="col" className="whitespace-nowrap px-3 py-2">
                  Category
                </th>
                <th scope="col" className="whitespace-nowrap px-3 py-2">
                  Laboratory Location
                </th>
                <th scope="col" className="whitespace-nowrap px-4 py-2 text-right">
                  Status
                </th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#E1E6ED]/80">
              {assets.map((asset) => (
                <tr
                  key={asset.id}
                  className="transition-colors hover:bg-slate-50/70"
                >
                  <td className="whitespace-nowrap px-4 py-2.5">
                    <Link
                      href={`/equipment/${asset.id}`}
                      prefetch={false}
                      className="font-mono font-medium text-[#356AE6] hover:underline"
                    >
                      {asset.assetCode}
                    </Link>
                  </td>
                  <td className="px-3 py-2.5 font-medium text-[#172335]">
                    <Link
                      href={`/equipment/${asset.id}`}
                      prefetch={false}
                      className="hover:text-[#356AE6] hover:underline"
                    >
                      {asset.name}
                    </Link>
                  </td>
                  <td className="whitespace-nowrap px-3 py-2.5 text-slate-600">
                    {asset.categoryName}
                  </td>
                  <td className="whitespace-nowrap px-3 py-2.5 text-slate-600">
                    {asset.locationName}
                  </td>
                  <td className="whitespace-nowrap px-4 py-2.5 text-right">
                    <EquipmentStatusBadge status={asset.status} />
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
