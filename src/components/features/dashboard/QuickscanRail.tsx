"use client";

import { useState, type FormEvent } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  ArrowRight,
  ClipboardCheck,
  QrCode,
  Search,
  Wrench,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { cn } from "@/lib/utils";

export interface RailActivityItem {
  id: string;
  timestamp: string;
  headline: string;
  detail: string;
  tone: "sky" | "emerald" | "amber" | "rose" | "slate";
}

export interface RailActionItem {
  id: string;
  title: string;
  subtitle: string;
  href: string;
  badgeText: string;
  kind: "borrow" | "damage";
}

export interface QuickscanRailProps {
  activities: ReadonlyArray<RailActivityItem>;
  activityTitle: string;
  activityHref?: string;
  actionItems: ReadonlyArray<RailActionItem>;
  actionTitle: string;
  actionSubtitle: string;
  actionEmptyText: string;
}

const DOT_TONES: Record<RailActivityItem["tone"], string> = {
  sky: "bg-sky-500",
  emerald: "bg-emerald-500",
  amber: "bg-amber-500",
  rose: "bg-rose-500",
  slate: "bg-slate-400",
};

const CUID_PATTERN = /^c[a-z0-9]{20,}$/i;

export function QuickscanRail({
  activities,
  activityTitle,
  activityHref,
  actionItems,
  actionTitle,
  actionSubtitle,
  actionEmptyText,
}: QuickscanRailProps) {
  const router = useRouter();
  const [lookupValue, setLookupValue] = useState("");

  function handleLookup(event: FormEvent<HTMLFormElement>): void {
    event.preventDefault();
    const trimmed = lookupValue.trim();
    if (!trimmed) {
      router.push("/equipment");
      return;
    }
    if (CUID_PATTERN.test(trimmed)) {
      router.push(`/equipment/${encodeURIComponent(trimmed)}`);
      return;
    }
    router.push(`/equipment?search=${encodeURIComponent(trimmed)}`);
  }

  return (
    <aside
      aria-label="Quickscan and activity rail"
      className="space-y-5 xl:w-80 xl:shrink-0"
    >
      {/* QR Asset Lookup Quickscan */}
      <Card className="bg-white">
        <CardHeader className="pb-3">
          <CardTitle className="text-sm font-semibold text-slate-900">
            QR Asset Lookup Quickscan
          </CardTitle>
        </CardHeader>
        <CardContent className="space-y-3">
          <div
            aria-hidden="true"
            className="relative flex h-28 items-center justify-center overflow-hidden rounded-xl bg-gradient-to-br from-slate-800 via-slate-900 to-slate-800"
          >
            <div className="relative flex h-16 w-20 items-center justify-center">
              <span className="absolute left-0 top-0 h-4 w-4 rounded-tl-md border-l-2 border-t-2 border-white/90" />
              <span className="absolute right-0 top-0 h-4 w-4 rounded-tr-md border-r-2 border-t-2 border-white/90" />
              <span className="absolute bottom-0 left-0 h-4 w-4 rounded-bl-md border-b-2 border-l-2 border-white/90" />
              <span className="absolute bottom-0 right-0 h-4 w-4 rounded-br-md border-b-2 border-r-2 border-white/90" />
              <QrCode className="h-7 w-7 text-sky-300/80" />
              <span className="absolute inset-x-1 top-1/2 h-0.5 bg-sky-400/90 shadow-[0_0_8px_#38bdf8]" />
            </div>
          </div>

          <form onSubmit={handleLookup} className="space-y-2.5">
            <label htmlFor="quickscan-asset-input" className="sr-only">
              Scan or paste Asset Code or ID
            </label>
            <div className="relative">
              <Search
                className="pointer-events-none absolute left-3 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-slate-400"
                aria-hidden="true"
              />
              <input
                id="quickscan-asset-input"
                type="text"
                value={lookupValue}
                onChange={(event) => setLookupValue(event.target.value)}
                placeholder="Scan or paste ID: LL-OSC-..."
                className="h-9 w-full rounded-xl border border-slate-200/90 bg-slate-50/70 pl-8 pr-3 font-mono text-xs text-slate-900 placeholder:font-sans placeholder:text-slate-400 focus:border-sky-300 focus:bg-white focus:outline-none focus:ring-2 focus:ring-sky-500/20"
              />
            </div>

            <Button
              type="submit"
              size="sm"
              className="w-full rounded-xl bg-[#4f8ff7] text-white shadow-sm hover:bg-[#3b7ef2]"
            >
              <QrCode className="h-3.5 w-3.5" aria-hidden="true" />
              <span>Quick Asset Lookup</span>
            </Button>
          </form>

          <Button
            size="sm"
            variant="outline"
            className="w-full rounded-xl border-slate-200/90 text-slate-700 hover:bg-slate-50"
            asChild
          >
            <Link href="/equipment">Browse Equipment &amp; QR Labels</Link>
          </Button>
        </CardContent>
      </Card>

      {/* Recent Activity / Audit Log */}
      <Card className="bg-white">
        <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-3">
          <CardTitle className="text-sm font-semibold text-slate-900">
            {activityTitle}
          </CardTitle>
          {activityHref ? (
            <Link
              href={activityHref}
              className="text-xs font-medium text-[#0284c7] hover:underline"
            >
              View all
            </Link>
          ) : null}
        </CardHeader>
        <CardContent>
          {activities.length === 0 ? (
            <p className="text-xs text-slate-500">No recent activity yet.</p>
          ) : (
            <ol className="relative space-y-3.5 border-l border-slate-200/80 pl-4">
              {activities.map((entry) => (
                <li key={entry.id} className="relative">
                  <span
                    className={cn(
                      "absolute -left-[21px] top-1.5 h-2 w-2 rounded-full ring-4 ring-white",
                      DOT_TONES[entry.tone]
                    )}
                    aria-hidden="true"
                  />
                  <p className="font-mono text-[11px] text-slate-400">
                    {entry.timestamp}
                  </p>
                  <p className="text-xs font-medium leading-snug text-slate-800">
                    {entry.headline}
                  </p>
                  <p className="truncate text-[11px] text-slate-500">
                    {entry.detail}
                  </p>
                </li>
              ))}
            </ol>
          )}
        </CardContent>
      </Card>

      {/* Action Queue */}
      <Card className="bg-white">
        <CardHeader className="pb-3">
          <CardTitle className="text-sm font-semibold text-slate-900">
            {actionTitle}
          </CardTitle>
          <p className="text-xs text-slate-500">{actionSubtitle}</p>
        </CardHeader>
        <CardContent>
          {actionItems.length === 0 ? (
            <p className="text-xs text-slate-500">{actionEmptyText}</p>
          ) : (
            <div className="space-y-2.5">
              {actionItems.map((item) => (
                <div
                  key={item.id}
                  className="rounded-xl border border-slate-200/80 bg-[#f8fafc] p-3"
                >
                  <div className="flex items-start justify-between gap-2">
                    <div className="min-w-0">
                      <p className="truncate text-xs font-semibold text-slate-900">
                        {item.title}
                      </p>
                      <p className="mt-0.5 truncate text-[11px] text-slate-500">
                        {item.subtitle}
                      </p>
                    </div>
                    <span className="inline-flex shrink-0 items-center gap-1 rounded-full bg-white px-2 py-0.5 text-[10px] font-medium text-slate-700 ring-1 ring-slate-200/80">
                      {item.kind === "borrow" ? (
                        <ClipboardCheck
                          className="h-3 w-3 text-[#0284c7]"
                          aria-hidden="true"
                        />
                      ) : (
                        <Wrench
                          className="h-3 w-3 text-amber-600"
                          aria-hidden="true"
                        />
                      )}
                      <span>{item.badgeText}</span>
                    </span>
                  </div>
                  <div className="mt-2.5">
                    <Link
                      href={item.href}
                      className="inline-flex items-center gap-1 text-xs font-medium text-[#0284c7] hover:underline"
                    >
                      <span>Open in queue</span>
                      <ArrowRight className="h-3 w-3" aria-hidden="true" />
                    </Link>
                  </div>
                </div>
              ))}
            </div>
          )}
        </CardContent>
      </Card>
    </aside>
  );
}
