export default function DashboardLoading() {
  return (
    <div
      role="status"
      aria-live="polite"
      aria-label="Loading workspace content"
      className="mx-auto max-w-[1400px]"
    >
      <div className="grid gap-6 xl:grid-cols-[minmax(0,1fr)_20rem]">
        <div className="min-w-0 space-y-6">
          <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
            <div className="space-y-2">
              <div className="h-7 w-56 animate-pulse rounded-xl bg-white/90" />
              <div className="h-4 w-80 max-w-full animate-pulse rounded-lg bg-white/70" />
            </div>
            <div className="flex gap-2">
              <div className="h-9 w-32 animate-pulse rounded-xl bg-white/90" />
              <div className="h-9 w-24 animate-pulse rounded-xl bg-white/80" />
            </div>
          </div>

          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
            {[0, 1, 2, 3].map((slot) => (
              <div
                key={slot}
                className="h-28 animate-pulse rounded-2xl border border-slate-200/80 bg-white p-5 shadow-[0_1px_3px_rgba(15,23,42,0.03)]"
              >
                <div className="flex items-center justify-between">
                  <div className="h-3.5 w-20 rounded bg-slate-200" />
                  <div className="h-4 w-12 rounded-full bg-slate-100" />
                </div>
                <div className="mt-4 h-7 w-16 rounded bg-slate-200" />
                <div className="mt-2 h-3 w-28 rounded bg-slate-100" />
              </div>
            ))}
          </div>

          <div className="rounded-2xl border border-slate-200/80 bg-white p-6 shadow-[0_1px_3px_rgba(15,23,42,0.03)]">
            <div className="mb-4 flex flex-wrap gap-3">
              <div className="h-9 w-56 animate-pulse rounded-xl bg-slate-100" />
              <div className="h-9 w-32 animate-pulse rounded-xl bg-slate-100" />
              <div className="h-9 w-32 animate-pulse rounded-xl bg-slate-100" />
            </div>
            <div className="space-y-3">
              {[0, 1, 2, 3, 4].map((row) => (
                <div
                  key={row}
                  className="h-12 animate-pulse rounded-xl bg-[#f6f8fb]"
                />
              ))}
            </div>
          </div>
        </div>

        <div className="hidden space-y-5 xl:block">
          <div className="h-64 animate-pulse rounded-2xl border border-slate-200/80 bg-white p-5 shadow-[0_1px_3px_rgba(15,23,42,0.03)]">
            <div className="h-4 w-40 rounded bg-slate-200" />
            <div className="mt-4 h-28 rounded-xl bg-slate-200/80" />
            <div className="mt-3 h-9 rounded-xl bg-slate-100" />
          </div>
          <div className="h-56 animate-pulse rounded-2xl border border-slate-200/80 bg-white p-5 shadow-[0_1px_3px_rgba(15,23,42,0.03)]">
            <div className="h-4 w-32 rounded bg-slate-200" />
            <div className="mt-4 space-y-3">
              <div className="h-8 rounded-lg bg-slate-100" />
              <div className="h-8 rounded-lg bg-slate-100" />
              <div className="h-8 rounded-lg bg-slate-100" />
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
