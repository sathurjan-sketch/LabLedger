export default function DashboardLoading() {
  return (
    <div
      role="status"
      aria-live="polite"
      aria-label="Loading workspace content"
      className="mx-auto max-w-[1440px] space-y-5"
    >
      {/* Row 1: Header Skeleton */}
      <div className="flex items-center justify-between border-b border-[#E1E6ED] pb-4">
        <div className="space-y-2">
          <div className="h-6 w-48 animate-pulse rounded-[6px] bg-[#E1E6ED]" />
          <div className="h-3.5 w-80 max-w-full animate-pulse rounded-[4px] bg-[#E1E6ED]/70" />
        </div>
        <div className="h-6 w-24 animate-pulse rounded-[4px] bg-[#E1E6ED]/70" />
      </div>

      {/* 4-Column Operational Metrics Strip Skeleton */}
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        {[0, 1, 2, 3].map((slot) => (
          <div
            key={slot}
            className="rounded-[8px] border border-[#E1E6ED] bg-white p-4 shadow-[0_1px_2px_rgba(22,38,59,0.03)]"
          >
            <div className="h-3 w-28 animate-pulse rounded-[4px] bg-[#E1E6ED]" />
            <div className="mt-2.5 h-7 w-14 animate-pulse rounded-[4px] bg-[#E1E6ED]" />
            <div className="mt-2 h-3 w-32 animate-pulse rounded-[4px] bg-[#F3F5F8]" />
          </div>
        ))}
      </div>

      {/* Row 2: Full-Width Needs Attention Table Skeleton */}
      <div className="overflow-hidden rounded-[8px] border border-[#E1E6ED] bg-white shadow-[0_1px_2px_rgba(22,38,59,0.03)]">
        <div className="flex items-center justify-between border-b border-[#E1E6ED] px-4 py-3">
          <div className="h-4 w-32 animate-pulse rounded-[4px] bg-[#E1E6ED]" />
          <div className="h-3 w-56 animate-pulse rounded-[4px] bg-[#F3F5F8]" />
        </div>
        <div className="divide-y divide-[#E1E6ED]/70">
          {[0, 1, 2].map((row) => (
            <div key={row} className="flex items-center gap-4 px-4 py-3">
              <div className="h-3.5 w-24 animate-pulse rounded-[4px] bg-[#E1E6ED]" />
              <div className="h-3.5 flex-1 animate-pulse rounded-[4px] bg-[#F3F5F8]" />
              <div className="h-5 w-28 animate-pulse rounded-[4px] bg-[#F3F5F8]" />
              <div className="h-7 w-24 animate-pulse rounded-[6px] bg-[#F3F5F8]" />
            </div>
          ))}
        </div>
      </div>

      {/* Row 3: 7/5 Operational Breakdown Split Skeleton */}
      <div className="grid grid-cols-1 items-start gap-4 lg:grid-cols-12">
        <div className="space-y-4 lg:col-span-7">
          <div className="h-52 animate-pulse rounded-[8px] border border-[#E1E6ED] bg-white p-4 shadow-[0_1px_2px_rgba(22,38,59,0.03)]" />
          <div className="h-52 animate-pulse rounded-[8px] border border-[#E1E6ED] bg-white p-4 shadow-[0_1px_2px_rgba(22,38,59,0.03)]" />
        </div>
        <div className="h-[432px] animate-pulse rounded-[8px] border border-[#E1E6ED] bg-white p-4 shadow-[0_1px_2px_rgba(22,38,59,0.03)] lg:col-span-5" />
      </div>
    </div>
  );
}
