export default function DashboardLoading() {
  return (
    <div
      role="status"
      aria-live="polite"
      aria-label="Loading workspace content"
      className="mx-auto max-w-[1440px] space-y-5"
    >
      {/* Page Header Skeleton */}
      <div className="space-y-2 border-b border-slate-200 pb-4">
        <div className="h-6 w-48 animate-pulse rounded-md bg-slate-200" />
        <div className="h-3.5 w-80 max-w-full animate-pulse rounded bg-slate-200/70" />
      </div>

      {/* 4-Column Operational Metrics Strip Skeleton */}
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        {[0, 1, 2, 3].map((slot) => (
          <div
            key={slot}
            className="rounded-md border border-slate-200 bg-white p-4"
          >
            <div className="h-3 w-28 animate-pulse rounded bg-slate-200" />
            <div className="mt-2.5 h-7 w-14 animate-pulse rounded bg-slate-200" />
            <div className="mt-2 h-3 w-32 animate-pulse rounded bg-slate-100" />
          </div>
        ))}
      </div>

      {/* 12-Column Split Skeleton */}
      <div className="grid items-start gap-5 xl:grid-cols-12">
        <div className="overflow-hidden rounded-lg border border-slate-200 bg-white xl:col-span-8">
          <div className="flex items-center justify-between border-b border-slate-200 px-4 py-3">
            <div className="h-4 w-32 animate-pulse rounded bg-slate-200" />
            <div className="h-3 w-48 animate-pulse rounded bg-slate-100" />
          </div>
          <div className="border-b border-slate-200 bg-slate-50 px-3 py-2.5">
            <div className="grid grid-cols-6 gap-3">
              {[0, 1, 2, 3, 4, 5].map((col) => (
                <div
                  key={col}
                  className="h-3 animate-pulse rounded bg-slate-200/80"
                />
              ))}
            </div>
          </div>
          <div className="divide-y divide-slate-200/70">
            {[0, 1, 2, 3, 4].map((row) => (
              <div key={row} className="flex items-center gap-4 px-3 py-3">
                <div className="h-3.5 w-20 animate-pulse rounded bg-slate-200" />
                <div className="h-3.5 flex-1 animate-pulse rounded bg-slate-100" />
                <div className="h-5 w-24 animate-pulse rounded-md bg-slate-100" />
                <div className="h-7 w-20 animate-pulse rounded-md bg-slate-100" />
              </div>
            ))}
          </div>
        </div>

        <div className="overflow-hidden rounded-lg border border-slate-200 bg-white xl:col-span-4">
          <div className="flex items-center justify-between border-b border-slate-200 bg-slate-50 px-4 py-3">
            <div className="h-4 w-28 animate-pulse rounded bg-slate-200" />
            <div className="h-3 w-16 animate-pulse rounded bg-slate-200" />
          </div>
          <div className="divide-y divide-slate-200/70">
            {[0, 1, 2, 3, 4].map((row) => (
              <div key={row} className="space-y-2 px-4 py-3">
                <div className="flex justify-between gap-2">
                  <div className="h-3 w-28 animate-pulse rounded bg-slate-200" />
                  <div className="h-3 w-16 animate-pulse rounded bg-slate-100" />
                </div>
                <div className="h-3 w-44 animate-pulse rounded bg-slate-100" />
                <div className="h-4 w-32 animate-pulse rounded bg-slate-100" />
              </div>
            ))}
          </div>
        </div>
      </div>
    </div>
  );
}
